import {useEffect, useRef} from 'react';
import L from 'leaflet';
import type {BasemapStyleKey, CorridorRouteInfo, HighlightPoi} from '../types';

interface OpenMapCanvasProps {
  corridorInfo: CorridorRouteInfo | null;
  pois: HighlightPoi[];
  activePoiId: string | null;
  hoveredPoiId: string | null;
  basemap: BasemapStyleKey;
  fitRouteTrigger: number;
  onSelectPoi: (poi: HighlightPoi) => void;
  onHoverPoi: (poiId: string | null) => void;
}

const TILE_LAYERS: Record<
  BasemapStyleKey,
  {url: string; attribution: string; maxZoom: number}
> = {
  osm: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '© OpenStreetMap katkıcıları',
    maxZoom: 19,
  },
  topo: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Harita: Esri, © OpenStreetMap katkıcıları',
    maxZoom: 19,
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Uydu: Esri, Maxar, Earthstar Geographics',
    maxZoom: 19,
  },
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function createBadgeIcon(
  label: string,
  variant: 'start' | 'end' | 'waypoint' | 'poi' | 'poi-active'
): L.DivIcon {
  if (variant === 'start') {
    return L.divIcon({
      className: 'yolizi-pin-icon',
      iconSize: [28, 28],
      iconAnchor: [14, 14],
      html: `<div style="width:28px;height:28px;border-radius:9999px;background:#ffffff;border:3px solid #047857;color:#047857;font-weight:700;font-size:12px;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(15,23,42,0.22);">A</div>`,
    });
  }
  if (variant === 'end') {
    return L.divIcon({
      className: 'yolizi-pin-icon',
      iconSize: [28, 28],
      iconAnchor: [14, 14],
      html: `<div style="width:28px;height:28px;border-radius:9999px;background:#0f172a;border:2.5px solid #ffffff;color:#ffffff;font-weight:700;font-size:12px;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(15,23,42,0.26);">B</div>`,
    });
  }
  if (variant === 'waypoint') {
    return L.divIcon({
      className: 'yolizi-pin-icon',
      iconSize: [20, 20],
      iconAnchor: [10, 10],
      html: `<div style="width:20px;height:20px;border-radius:9999px;background:#ffffff;border:3px solid #0f766e;box-shadow:0 2px 8px rgba(15,23,42,0.22);"></div>`,
    });
  }

  const active = variant === 'poi-active';
  const size = active ? 32 : 24;
  return L.divIcon({
    className: 'yolizi-pin-icon',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div style="min-width:${size}px;height:${size}px;padding:0 5px;border-radius:9999px;background:${
      active ? '#047857' : '#0f172a'
    };border:${active ? '3px' : '2px'} solid #ffffff;color:#ffffff;font-weight:700;font-size:${
      active ? 11 : 10
    }px;display:inline-flex;align-items:center;justify-content:center;box-shadow:${
      active
        ? '0 0 0 4px rgba(4,120,87,0.24), 0 6px 14px rgba(15,23,42,0.28)'
        : '0 2px 8px rgba(15,23,42,0.24)'
    };font-variant-numeric:tabular-nums;white-space:nowrap;">${escapeHtml(label)}</div>`,
  });
}

/**
 * API anahtarı gerektirmeyen etkileşimli Leaflet haritası.
 * OSRM rota çizgisi, A/B ve ara durak işaretçileri ile numaralı durak pinlerini gösterir.
 */
export function OpenMapCanvas({
  corridorInfo,
  pois,
  activePoiId,
  hoveredPoiId,
  basemap,
  fitRouteTrigger,
  onSelectPoi,
  onHoverPoi,
}: OpenMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const poiLayerRef = useRef<L.LayerGroup | null>(null);
  const poiMarkersRef = useRef<Map<string, L.Marker>>(new Map());
  const onSelectRef = useRef(onSelectPoi);
  const onHoverRef = useRef(onHoverPoi);
  const lastRouteKeyRef = useRef<string>('');

  useEffect(() => {
    onSelectRef.current = onSelectPoi;
    onHoverRef.current = onHoverPoi;
  }, [onSelectPoi, onHoverPoi]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [38.0, 28.8],
      zoom: 7,
      zoomControl: false,
      scrollWheelZoom: true,
    });

    L.control.zoom({position: 'bottomright'}).addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    poiLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const handleResize = () => map.invalidateSize();
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      routeLayerRef.current = null;
      poiLayerRef.current = null;
      poiMarkersRef.current.clear();
    };
  }, []);

  // Switch keyless basemap layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const cfg = TILE_LAYERS[basemap];
    tileLayerRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
    }).addTo(map);
  }, [basemap]);

  // Render route polyline & endpoint/waypoint markers
  useEffect(() => {
    const map = mapRef.current;
    const layer = routeLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    if (!corridorInfo || corridorInfo.path.length === 0) return;

    const latLngs = corridorInfo.path.map(
      (pt) => [pt.lat, pt.lng] as [number, number]
    );

    // Outer white casing for crisp contrast on every basemap
    L.polyline(latLngs, {
      color: '#ffffff',
      weight: 8,
      opacity: 0.9,
      lineJoin: 'round',
      lineCap: 'round',
    }).addTo(layer);

    const routeLine = L.polyline(latLngs, {
      color: '#047857',
      weight: 4.5,
      opacity: 0.95,
      lineJoin: 'round',
      lineCap: 'round',
    }).addTo(layer);

    L.marker([corridorInfo.originPoint.lat, corridorInfo.originPoint.lng], {
      icon: createBadgeIcon('A', 'start'),
      zIndexOffset: 700,
    })
      .bindTooltip('Başlangıç', {direction: 'top', offset: [0, -14]})
      .addTo(layer);

    corridorInfo.waypointPoints.forEach((wp) => {
      L.marker([wp.location.lat, wp.location.lng], {
        icon: createBadgeIcon('', 'waypoint'),
        zIndexOffset: 650,
      })
        .bindTooltip(`Ara durak: ${wp.label}`, {direction: 'top', offset: [0, -10]})
        .addTo(layer);
    });

    L.marker(
      [corridorInfo.destinationPoint.lat, corridorInfo.destinationPoint.lng],
      {
        icon: createBadgeIcon('B', 'end'),
        zIndexOffset: 700,
      }
    )
      .bindTooltip('Varış', {direction: 'top', offset: [0, -14]})
      .addTo(layer);

    const routeKey = `${corridorInfo.originPoint.lat.toFixed(3)},${corridorInfo.originPoint.lng.toFixed(3)}->${corridorInfo.destinationPoint.lat.toFixed(3)},${corridorInfo.destinationPoint.lng.toFixed(3)}:${Math.round(corridorInfo.distanceMeters / 1000)}:${fitRouteTrigger}`;
    if (lastRouteKeyRef.current !== routeKey) {
      lastRouteKeyRef.current = routeKey;
      const bounds = routeLine.getBounds();
      if (bounds.isValid()) {
        const isDesktop = window.innerWidth >= 768;
        map.fitBounds(bounds, {
          paddingTopLeft: isDesktop ? [384, 80] : [28, 84],
          paddingBottomRight: [48, 48],
          maxZoom: 13,
        });
      }
    }
  }, [corridorInfo, fitRouteTrigger]);

  // Render numbered POI markers
  useEffect(() => {
    const layer = poiLayerRef.current;
    if (!layer) return;

    layer.clearLayers();
    poiMarkersRef.current.clear();

    for (const poi of pois) {
      const isHighlighted = poi.id === activePoiId || poi.id === hoveredPoiId;
      const marker = L.marker([poi.location.lat, poi.location.lng], {
        icon: createBadgeIcon(
          String(poi.order),
          isHighlighted ? 'poi-active' : 'poi'
        ),
        zIndexOffset: isHighlighted ? 900 : 400 + poi.order,
      });

      const desc = poi.description
        ? `<div style="color:#475569;margin-top:2px;">${escapeHtml(poi.description)}</div>`
        : '';
      marker.bindPopup(
        `<div style="min-width:160px;max-width:220px;"><div style="font-weight:700;color:#0f172a;">${poi.order}. ${escapeHtml(poi.name)}</div><div style="font-size:11px;color:#047857;margin-top:1px;">${escapeHtml(poi.category)} · ${escapeHtml(poi.source)}</div>${desc}</div>`,
        {className: 'yolizi-popup', offset: [0, -10]}
      );

      marker.on('click', () => onSelectRef.current(poi));
      marker.on('mouseover', () => onHoverRef.current(poi.id));
      marker.on('mouseout', () => onHoverRef.current(null));

      marker.addTo(layer);
      poiMarkersRef.current.set(poi.id, marker);
    }
  }, [pois, activePoiId, hoveredPoiId]);

  // Smoothly pan & open popup when a stop is selected
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !activePoiId) return;

    const poi = pois.find((p) => p.id === activePoiId);
    if (!poi) return;

    map.flyTo([poi.location.lat, poi.location.lng], Math.max(map.getZoom(), 11), {
      duration: 0.65,
    });
    const marker = poiMarkersRef.current.get(poi.id);
    if (marker) {
      marker.openPopup();
    }
  }, [activePoiId, pois]);

  return (
    <div
      ref={containerRef}
      aria-label="Açık kaynak etkileşimli rota haritası"
      className="h-full w-full"
    />
  );
}
