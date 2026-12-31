import type {LatLngPoint, TravelModeKey} from '../types';

const EARTH_RADIUS_METERS = 6371000;

export function haversineMeters(a: LatLngPoint, b: LatLngPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function buildCumulativeDistances(path: LatLngPoint[]): number[] {
  const cumulative: number[] = [0];
  for (let i = 1; i < path.length; i++) {
    cumulative.push(cumulative[i - 1] + haversineMeters(path[i - 1], path[i]));
  }
  return cumulative;
}

export interface RouteProjection {
  distanceFromStartMeters: number;
  detourMeters: number;
}

export function projectPointOntoPath(
  point: LatLngPoint,
  path: LatLngPoint[],
  cumulativeDistances: number[]
): RouteProjection {
  if (path.length === 0) {
    return {distanceFromStartMeters: 0, detourMeters: Infinity};
  }
  let bestIndex = 0;
  let bestDist = Infinity;

  const step = path.length > 600 ? Math.floor(path.length / 400) : 1;
  for (let i = 0; i < path.length; i += step) {
    const d = haversineMeters(point, path[i]);
    if (d < bestDist) {
      bestDist = d;
      bestIndex = i;
    }
  }

  if (step > 1) {
    const start = Math.max(0, bestIndex - step);
    const end = Math.min(path.length - 1, bestIndex + step);
    for (let i = start; i <= end; i++) {
      const d = haversineMeters(point, path[i]);
      if (d < bestDist) {
        bestDist = d;
        bestIndex = i;
      }
    }
  }

  return {
    distanceFromStartMeters: cumulativeDistances[bestIndex] ?? 0,
    detourMeters: bestDist,
  };
}

export function sampleRouteCorridor(
  path: LatLngPoint[],
  totalDistanceMeters: number
): Array<{center: LatLngPoint; radiusMeters: number}> {
  if (path.length === 0) return [];
  if (path.length === 1) {
    return [{center: path[0], radiusMeters: 4000}];
  }

  const cumulative = buildCumulativeDistances(path);
  const pathLength = cumulative[cumulative.length - 1] || totalDistanceMeters;

  const fractions =
    pathLength < 8000
      ? [0.5]
      : pathLength < 35000
        ? [0.22, 0.55, 0.85]
        : pathLength < 120000
          ? [0.16, 0.38, 0.6, 0.82]
          : pathLength < 300000
            ? [0.12, 0.28, 0.45, 0.62, 0.78, 0.9]
            : [0.09, 0.22, 0.35, 0.48, 0.61, 0.74, 0.86, 0.94];

  const baseRadius = Math.min(
    10000,
    Math.max(2500, Math.round(pathLength / (fractions.length * 1.8)))
  );

  return fractions.map((fraction) => {
    const target = pathLength * fraction;
    let idx = 0;
    while (idx < cumulative.length - 1 && cumulative[idx] < target) {
      idx++;
    }
    return {
      center: path[idx],
      radiusMeters: baseRadius,
    };
  });
}

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return '—';
  if (meters < 1000) return `${Math.round(meters)} m`;
  const km = meters / 1000;
  return km >= 100 ? `${Math.round(km)} km` : `${km.toFixed(1).replace('.', ',')} km`;
}

export function formatDurationSeconds(durationSeconds: number): string {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) return '—';
  const totalMinutes = Math.max(1, Math.round(durationSeconds / 60));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes} dk`;
  if (minutes === 0) return `${hours} sa`;
  return `${hours} sa ${minutes} dk`;
}

export function buildGoogleMapsExternalDirectionsUrl(
  origin: string,
  destination: string,
  travelMode: TravelModeKey,
  waypoints: string[] = []
): string {
  const params = new URLSearchParams({
    api: '1',
    origin,
    destination,
    travelmode: travelMode,
  });
  if (waypoints.length > 0) {
    params.set('waypoints', waypoints.join('|'));
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function buildGoogleSearchUrl(query: string): string {
  const params = new URLSearchParams({q: query});
  return `https://www.google.com/search?${params.toString()}`;
}

export function sanitizeImageUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}
