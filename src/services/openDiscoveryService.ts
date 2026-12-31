import {findStaticPlaceLocation} from '../data/turkishPlaces';
import type {
  CorridorRouteInfo,
  HighlightPoi,
  LatLngPoint,
  PoiCategoryKey,
  RouteEndpoint,
  TravelModeKey,
} from '../types';
import {
  buildCumulativeDistances,
  haversineMeters,
  projectPointOntoPath,
  sampleRouteCorridor,
  sanitizeImageUrl,
} from '../utils/geo';

const geocodeCache: Record<string, LatLngPoint> = {};
const corridorCache: Record<string, CorridorRouteInfo> = {};
const poiCache: Record<string, HighlightPoi[]> = {};

function isAbortLikeError(err: unknown): boolean {
  if (!err) return false;
  if (err instanceof DOMException && err.name === 'AbortError') return true;
  const msg = err instanceof Error ? err.message : String(err);
  return /aborted|abort|timed out|timeout/i.test(msg);
}

function toFriendlyError(err: unknown, fallback: string): string {
  if (isAbortLikeError(err)) {
    return 'Açık kaynak servis zaman aşımına uğradı. Lütfen birkaç saniye sonra tekrar deneyin.';
  }
  if (err instanceof TypeError) {
    return 'Açık kaynak servise ulaşılamadı. İnternet bağlantınızı kontrol edip tekrar deneyin.';
  }
  return err instanceof Error && err.message ? err.message : fallback;
}

async function fetchWithTimeout(
  url: string,
  timeoutMs: number,
  options?: RequestInit
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {...options, signal: controller.signal});
  } finally {
    window.clearTimeout(timer);
  }
}

function buildWikimediaThumb(rawUrl: string | null | undefined, width = 420): string | null {
  const clean = sanitizeImageUrl(rawUrl);
  if (!clean) return null;
  const httpsUrl = clean.replace(/^http:\/\//i, 'https://');
  if (httpsUrl.includes('Special:FilePath/')) {
    return httpsUrl.includes('?') ? httpsUrl : `${httpsUrl}?width=${width}`;
  }
  return httpsUrl;
}

/**
 * Önce yerel statik Türkiye listesinden ve oturum önbelleğinden çözer (0 API isteği).
 * Yalnızca listede yoksa tek bir Photon/Nominatim sorgusu ile ilk eşleşen sonucu alır.
 */
async function geocodeEndpoint(endpoint: RouteEndpoint): Promise<LatLngPoint> {
  if (endpoint.location) return endpoint.location;

  const trimmed = endpoint.query.trim();
  const key = trimmed.toLowerCase();
  if (geocodeCache[key]) return geocodeCache[key];

  const staticHit = findStaticPlaceLocation(trimmed);
  if (staticHit) {
    geocodeCache[key] = staticHit;
    return staticHit;
  }

  // Fallback 1: Tek sorguda ilk sonuç (Photon)
  try {
    const params = new URLSearchParams({
      q: trimmed,
      limit: '1',
      lat: '39.0',
      lon: '35.0',
    });
    const res = await fetchWithTimeout(
      `https://photon.komoot.io/api/?${params.toString()}`,
      10000
    );
    if (res.ok) {
      const data = (await res.json()) as {
        features?: Array<{geometry?: {coordinates?: [number, number]}}>;
      };
      const coords = data.features?.[0]?.geometry?.coordinates;
      if (coords && Number.isFinite(coords[0]) && Number.isFinite(coords[1])) {
        const pt = {lat: coords[1], lng: coords[0]};
        geocodeCache[key] = pt;
        return pt;
      }
    }
  } catch {
    // Nominatim yedeğine geç
  }

  // Fallback 2: Tek sorguda ilk sonuç (Nominatim)
  const params = new URLSearchParams({
    q: trimmed,
    format: 'jsonv2',
    limit: '1',
    'accept-language': 'tr',
  });
  const res = await fetchWithTimeout(
    `https://nominatim.openstreetmap.org/search?${params.toString()}`,
    12000
  );
  if (!res.ok) {
    throw new Error(`"${trimmed}" konumu çözümlenemedi. Lütfen listeden bir il/ilçe seçin.`);
  }
  const rows = (await res.json()) as Array<{lat?: string; lon?: string}>;
  const first = rows[0];
  if (!first?.lat || !first?.lon) {
    throw new Error(`"${trimmed}" bulunamadı. Lütfen daha sade bir il veya ilçe adı yazın.`);
  }
  const pt = {lat: Number(first.lat), lng: Number(first.lon)};
  geocodeCache[key] = pt;
  return pt;
}

function osrmEndpoint(mode: TravelModeKey): {primary: string; fallback: string} {
  if (mode === 'walking') {
    return {
      primary: 'https://routing.openstreetmap.de/routed-foot/route/v1/driving',
      fallback: 'https://router.project-osrm.org/route/v1/foot',
    };
  }
  if (mode === 'bicycling') {
    return {
      primary: 'https://routing.openstreetmap.de/routed-bike/route/v1/driving',
      fallback: 'https://router.project-osrm.org/route/v1/bike',
    };
  }
  return {
    primary: 'https://routing.openstreetmap.de/routed-car/route/v1/driving',
    fallback: 'https://router.project-osrm.org/route/v1/driving',
  };
}

/**
 * Açık kaynak OSRM üzerinden yol çizgisi, mesafe ve tahmini süreyi getirir.
 */
export async function fetchCorridorPath(
  origin: RouteEndpoint,
  destination: RouteEndpoint,
  mode: TravelModeKey,
  waypoints: RouteEndpoint[] = []
): Promise<CorridorRouteInfo> {
  try {
    const originPoint = await geocodeEndpoint(origin);
    const waypointEntries = await Promise.all(
      waypoints.map(async (wp) => ({
        label: wp.label,
        location: await geocodeEndpoint(wp),
      }))
    );
    const destinationPoint = await geocodeEndpoint(destination);

    const allPoints = [
      originPoint,
      ...waypointEntries.map((w) => w.location),
      destinationPoint,
    ];
    const cacheKey = `${allPoints.map((p) => `${p.lat.toFixed(3)},${p.lng.toFixed(3)}`).join('|')}:${mode}`;
    if (corridorCache[cacheKey]) return corridorCache[cacheKey];

    const coordString = allPoints
      .map((p) => `${p.lng.toFixed(5)},${p.lat.toFixed(5)}`)
      .join(';');
    const urls = osrmEndpoint(mode);
    const query = '?overview=simplified&geometries=geojson';

    let payload: {
      code?: string;
      routes?: Array<{
        distance?: number;
        duration?: number;
        geometry?: {coordinates?: Array<[number, number]>};
      }>;
    } | null = null;

    for (const base of [urls.primary, urls.fallback]) {
      try {
        const res = await fetchWithTimeout(`${base}/${coordString}${query}`, 14000);
        if (!res.ok) continue;
        const json = await res.json();
        if (json?.code === 'Ok' && json?.routes?.[0]?.geometry?.coordinates?.length) {
          payload = json;
          break;
        }
      } catch {
        continue;
      }
    }

    if (!payload?.routes?.[0]) {
      throw new Error('Rota açık kaynak OSRM servisinden alınamadı. Tekrar deneyebilirsiniz.');
    }

    const r = payload.routes[0];
    const path: LatLngPoint[] = (r.geometry?.coordinates ?? []).map(
      ([lng, lat]) => ({lat, lng})
    );

    const info: CorridorRouteInfo = {
      originPoint,
      destinationPoint,
      waypointPoints: waypointEntries,
      distanceMeters: r.distance ?? 0,
      durationSeconds: r.duration ?? 0,
      path,
    };
    corridorCache[cacheKey] = info;
    return info;
  } catch (err) {
    throw new Error(toFriendlyError(err, 'Rota şu anda hesaplanamadı.'));
  }
}

const WIKIDATA_TYPES: Record<PoiCategoryKey, string[]> = {
  popular: [
    'wd:Q570116',
    'wd:Q33506',
    'wd:Q23413',
    'wd:Q46169',
    'wd:Q40080',
    'wd:Q839954',
    'wd:Q22698',
    'wd:Q4989906',
    'wd:Q32815',
    'wd:Q16970',
    'wd:Q34038',
    'wd:Q15284',
  ],
  cities: ['wd:Q515', 'wd:Q3957', 'wd:Q15284', 'wd:Q1147395'],
  parks: [
    'wd:Q22698',
    'wd:Q46169',
    'wd:Q40080',
    'wd:Q179049',
    'wd:Q34038',
    'wd:Q23397',
    'wd:Q39594',
  ],
  landmarks: [
    'wd:Q570116',
    'wd:Q839954',
    'wd:Q23413',
    'wd:Q4989906',
    'wd:Q32815',
    'wd:Q16970',
    'wd:Q16560',
    'wd:Q12518',
  ],
  culture: ['wd:Q33506', 'wd:Q207694', 'wd:Q7075', 'wd:Q24354', 'wd:Q1007870'],
};

const CATEGORY_LABELS: Record<PoiCategoryKey, string> = {
  popular: 'Öne çıkan',
  cities: 'Şehir & İlçe',
  parks: 'Park & Sahil',
  landmarks: 'Tarihi & Gezi',
  culture: 'Müze & Kültür',
};

function parseWktPoint(wkt: string | undefined): LatLngPoint | null {
  if (!wkt) return null;
  const m = wkt.match(/Point\(([-\d.]+)\s+([-\d.]+)\)/);
  if (!m) return null;
  const lng = Number(m[1]);
  const lat = Number(m[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return {lat, lng};
}

function normalizeTitle(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

async function fetchWikidataCorridorPois(
  path: LatLngPoint[],
  category: PoiCategoryKey
): Promise<Array<Omit<HighlightPoi, 'order' | 'distanceFromStartMeters' | 'detourMeters'>>> {
  if (path.length === 0) return [];
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;

  for (const pt of path) {
    if (pt.lat < minLat) minLat = pt.lat;
    if (pt.lat > maxLat) maxLat = pt.lat;
    if (pt.lng < minLng) minLng = pt.lng;
    if (pt.lng > maxLng) maxLng = pt.lng;
  }

  const pad = 0.22;
  const qIds = WIKIDATA_TYPES[category].join(' ');
  const sparql = `
SELECT DISTINCT ?item ?itemLabel ?itemDescription ?coord ?image ?sitelinks WHERE {
  VALUES ?type { ${qIds} }
  ?item wdt:P31 ?type ;
        wdt:P625 ?coord ;
        wikibase:sitelinks ?sitelinks .
  FILTER(?sitelinks >= 2)
  SERVICE wikibase:box {
    ?item wdt:P625 ?coord .
    bd:serviceParam wikibase:cornerSouthWest "Point(${(minLng - pad).toFixed(3)} ${(minLat - pad).toFixed(3)})"^^geo:wktLiteral .
    bd:serviceParam wikibase:cornerNorthEast "Point(${(maxLng + pad).toFixed(3)} ${(maxLat + pad).toFixed(3)})"^^geo:wktLiteral .
  }
  OPTIONAL { ?item wdt:P18 ?image . }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "tr,en". }
}
ORDER BY DESC(?sitelinks)
LIMIT 90`;

  try {
    const res = await fetchWithTimeout(
      `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(sparql)}`,
      18000,
      {headers: {Accept: 'application/sparql-results+json'}}
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      results?: {
        bindings?: Array<{
          item?: {value?: string};
          itemLabel?: {value?: string};
          itemDescription?: {value?: string};
          coord?: {value?: string};
          image?: {value?: string};
          sitelinks?: {value?: string};
        }>;
      };
    };

    const items: Array<
      Omit<HighlightPoi, 'order' | 'distanceFromStartMeters' | 'detourMeters'>
    > = [];
    for (const row of data.results?.bindings ?? []) {
      const label = row.itemLabel?.value?.trim();
      const loc = parseWktPoint(row.coord?.value);
      if (!label || !loc || /^Q\d+$/.test(label)) continue;

      const sitelinks = Number(row.sitelinks?.value ?? '0');
      const thumb = buildWikimediaThumb(row.image?.value, 420);
      const qUrl = row.item?.value ?? null;

      items.push({
        id: `wd-${qUrl?.split('/').pop() ?? label}`,
        name: label,
        category: CATEGORY_LABELS[category],
        description: row.itemDescription?.value?.trim() || '',
        location: loc,
        thumbnailUrl: thumb,
        source: 'Wikimedia',
        sourceUrl: qUrl,
        notabilityScore: sitelinks * 4 + (thumb ? 18 : 0),
      });
    }
    return items;
  } catch {
    return [];
  }
}

async function fetchWikiGeoSearch(
  lang: 'tr' | 'en',
  center: LatLngPoint,
  radiusMeters: number
): Promise<Array<Omit<HighlightPoi, 'order' | 'distanceFromStartMeters' | 'detourMeters'>>> {
  try {
    const params = new URLSearchParams({
      action: 'query',
      format: 'json',
      origin: '*',
      generator: 'geosearch',
      ggscoord: `${center.lat.toFixed(5)}|${center.lng.toFixed(5)}`,
      ggsradius: String(Math.min(10000, Math.max(1000, Math.round(radiusMeters)))),
      ggslimit: '10',
      prop: 'coordinates|pageimages|description|info',
      inprop: 'url',
      piprop: 'thumbnail',
      pithumbsize: '420',
    });

    const res = await fetchWithTimeout(
      `https://${lang}.wikipedia.org/w/api.php?${params.toString()}`,
      11000
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      error?: {code?: string};
      query?: {
        pages?: Record<
          string,
          {
            pageid?: number;
            title?: string;
            description?: string;
            fullurl?: string;
            coordinates?: Array<{lat?: number; lon?: number}>;
            thumbnail?: {source?: string};
          }
        >;
      };
    };

    if (data.error || !data.query?.pages) return [];

    const out: Array<
      Omit<HighlightPoi, 'order' | 'distanceFromStartMeters' | 'detourMeters'>
    > = [];
    for (const page of Object.values(data.query.pages)) {
      const coord = page.coordinates?.[0];
      if (!page.title || !coord || coord.lat == null || coord.lon == null) continue;
      const thumb = sanitizeImageUrl(page.thumbnail?.source);
      out.push({
        id: `wiki-${lang}-${page.pageid ?? page.title}`,
        name: page.title,
        category: lang === 'tr' ? 'Vikipedi durağı' : 'Bilinen yer',
        description: page.description?.trim() || '',
        location: {lat: coord.lat, lng: coord.lon},
        thumbnailUrl: thumb,
        source: 'Vikipedi',
        sourceUrl: page.fullurl || null,
        notabilityScore: (lang === 'tr' ? 14 : 10) + (thumb ? 16 : 0),
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchCommonsGeoPhotos(
  center: LatLngPoint,
  radiusMeters: number
): Promise<Array<Omit<HighlightPoi, 'order' | 'distanceFromStartMeters' | 'detourMeters'>>> {
  try {
    const params = new URLSearchParams({
      action: 'query',
      format: 'json',
      origin: '*',
      generator: 'geosearch',
      ggsnamespace: '6',
      ggscoord: `${center.lat.toFixed(5)}|${center.lng.toFixed(5)}`,
      ggsradius: String(Math.min(10000, Math.max(1500, Math.round(radiusMeters)))),
      ggslimit: '8',
      prop: 'coordinates|imageinfo',
      iiprop: 'url|mime|extmetadata',
      iiurlwidth: '420',
    });

    const res = await fetchWithTimeout(
      `https://commons.wikimedia.org/w/api.php?${params.toString()}`,
      10000
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            pageid?: number;
            title?: string;
            coordinates?: Array<{lat?: number; lon?: number}>;
            imageinfo?: Array<{
              thumburl?: string;
              url?: string;
              descriptionurl?: string;
              mime?: string;
              extmetadata?: {
                ImageDescription?: {value?: string};
              };
            }>;
          }
        >;
      };
    };

    if (!data.query?.pages) return [];

    const out: Array<
      Omit<HighlightPoi, 'order' | 'distanceFromStartMeters' | 'detourMeters'>
    > = [];

    for (const page of Object.values(data.query.pages)) {
      const coord = page.coordinates?.[0];
      const info = page.imageinfo?.[0];
      if (!page.title || !coord || coord.lat == null || coord.lon == null || !info) {
        continue;
      }
      if (info.mime && !info.mime.startsWith('image/jpeg') && !info.mime.startsWith('image/png')) {
        continue;
      }
      const thumb = sanitizeImageUrl(info.thumburl || info.url);
      if (!thumb) continue;

      const cleanTitle = page.title
        .replace(/^File:/i, '')
        .replace(/\.[a-z0-9]+$/i, '')
        .replace(/_/g, ' ')
        .trim();
      if (cleanTitle.length < 4 || /^\d+[\s_-]*\d*$/.test(cleanTitle)) continue;

      const rawDesc = info.extmetadata?.ImageDescription?.value ?? '';
      const plainDesc = rawDesc.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

      out.push({
        id: `commons-${page.pageid ?? cleanTitle}`,
        name: cleanTitle.slice(0, 64),
        category: 'Wikimedia fotoğrafı',
        description: plainDesc.slice(0, 140),
        location: {lat: coord.lat, lng: coord.lon},
        thumbnailUrl: thumb,
        source: 'Wikimedia',
        sourceUrl: sanitizeImageUrl(info.descriptionurl),
        notabilityScore: 18,
      });
    }
    return out;
  } catch {
    return [];
  }
}

/**
 * Rota koridoru üzerindeki şehir, ilçe, sahil, park, müze ve tarihi yerleri
 * Wikidata + Vikipedi + Wikimedia Commons üzerinden açık kaynak olarak getirir.
 */
export async function fetchCorridorPois(
  route: CorridorRouteInfo,
  category: PoiCategoryKey
): Promise<HighlightPoi[]> {
  const key = `${route.originPoint.lat.toFixed(3)},${route.originPoint.lng.toFixed(3)}->${route.destinationPoint.lat.toFixed(3)},${route.destinationPoint.lng.toFixed(3)}:${Math.round(route.distanceMeters / 1000)}:${category}`;
  if (poiCache[key]) return poiCache[key];

  const cumulative = buildCumulativeDistances(route.path);
  const samples = sampleRouteCorridor(route.path, route.distanceMeters);
  const maxDetourMeters =
    route.distanceMeters > 200000
      ? 24000
      : route.distanceMeters > 60000
        ? 14000
        : 6500;

  const wikidataPromise = fetchWikidataCorridorPois(route.path, category);
  const wikiPromises =
    category === 'popular' || category === 'cities'
      ? samples.slice(0, 6).flatMap((sample) => [
          fetchWikiGeoSearch('en', sample.center, sample.radiusMeters),
          fetchWikiGeoSearch('tr', sample.center, sample.radiusMeters),
        ])
      : [];
  const commonsPromises =
    category === 'popular' || category === 'parks'
      ? samples.slice(0, 4).map((sample) =>
          fetchCommonsGeoPhotos(sample.center, sample.radiusMeters)
        )
      : [];

  const [wikidataItems, ...extraGroups] = await Promise.all([
    wikidataPromise,
    ...wikiPromises,
    ...commonsPromises,
  ]);

  const rawList = [...wikidataItems, ...extraGroups.flat()];
  const deduped: Record<string, HighlightPoi> = {};

  for (const item of rawList) {
    if (
      haversineMeters(item.location, route.originPoint) < 1200 ||
      haversineMeters(item.location, route.destinationPoint) < 1200
    ) {
      continue;
    }

    const norm = normalizeTitle(item.name);
    const proj = projectPointOntoPath(item.location, route.path, cumulative);
    if (proj.detourMeters > maxDetourMeters) continue;

    const existing = deduped[norm];
    if (existing) {
      const existingScore =
        existing.notabilityScore + (existing.description ? 5 : 0);
      const newScore = item.notabilityScore + (item.description ? 5 : 0);
      if (newScore <= existingScore) continue;
    }

    deduped[norm] = {
      ...item,
      order: 0,
      distanceFromStartMeters: proj.distanceFromStartMeters,
      detourMeters: proj.detourMeters,
    };
  }

  const ordered = Object.values(deduped).sort(
    (a, b) => a.distanceFromStartMeters - b.distanceFromStartMeters
  );
  poiCache[key] = ordered;
  return ordered;
}
