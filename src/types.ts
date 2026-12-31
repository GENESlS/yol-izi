export type TravelModeKey = 'driving' | 'walking' | 'bicycling';

export type PoiCategoryKey =
  | 'popular'
  | 'cities'
  | 'parks'
  | 'landmarks'
  | 'culture';

export type PhotoFilterMode = 'all' | 'with-photo';

export type BasemapStyleKey = 'osm' | 'topo' | 'satellite';

export type PoiSourceType = 'Vikipedi' | 'Wikimedia';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface RouteEndpoint {
  label: string;
  query: string;
  location?: LatLngPoint;
}

export interface WaypointDraft {
  id: string;
  text: string;
  endpoint: RouteEndpoint | null;
}

export interface CorridorRouteInfo {
  originPoint: LatLngPoint;
  destinationPoint: LatLngPoint;
  waypointPoints: Array<{label: string; location: LatLngPoint}>;
  distanceMeters: number;
  durationSeconds: number;
  path: LatLngPoint[];
}

export interface HighlightPoi {
  id: string;
  order: number;
  name: string;
  category: string;
  description: string;
  location: LatLngPoint;
  thumbnailUrl: string | null;
  source: PoiSourceType;
  sourceUrl: string | null;
  notabilityScore: number;
  distanceFromStartMeters: number;
  detourMeters: number;
}

export interface PlaceSuggestion {
  id: string;
  name: string;
  subtitle: string;
  fullLabel: string;
  location: LatLngPoint;
}

export interface QuickRoutePreset {
  id: string;
  label: string;
  origin: string;
  destination: string;
  originLocation: LatLngPoint;
  destinationLocation: LatLngPoint;
  waypoints?: Array<{label: string; query: string; location: LatLngPoint}>;
  travelMode: TravelModeKey;
}

export const POI_CATEGORIES: Array<{
  key: PoiCategoryKey;
  label: string;
}> = [
  {key: 'popular', label: 'Popüler'},
  {key: 'cities', label: 'Şehir & İlçe'},
  {key: 'parks', label: 'Park & Sahil'},
  {key: 'landmarks', label: 'Tarihi & Gezi'},
  {key: 'culture', label: 'Müze & Kültür'},
];

export const BASEMAP_OPTIONS: Array<{
  key: BasemapStyleKey;
  label: string;
}> = [
  {key: 'osm', label: 'OSM'},
  {key: 'topo', label: 'Arazi'},
  {key: 'satellite', label: 'Uydu'},
];

export const QUICK_ROUTE_PRESETS: QuickRoutePreset[] = [
  {
    id: 'ist-izm',
    label: 'İstanbul → İzmir',
    origin: 'İstanbul, Türkiye',
    destination: 'İzmir, Türkiye',
    originLocation: {lat: 41.0082, lng: 28.9784},
    destinationLocation: {lat: 38.4237, lng: 27.1428},
    travelMode: 'driving',
  },
  {
    id: 'izm-ant',
    label: 'İzmir → Antalya (Sahil)',
    origin: 'İzmir, Türkiye',
    destination: 'Antalya, Türkiye',
    originLocation: {lat: 38.4237, lng: 27.1428},
    destinationLocation: {lat: 36.8969, lng: 30.7133},
    waypoints: [
      {
        label: 'Kuşadası',
        query: 'Kuşadası, Aydın, Türkiye',
        location: {lat: 37.8579, lng: 27.2562},
      },
      {
        label: 'Fethiye',
        query: 'Fethiye, Muğla, Türkiye',
        location: {lat: 36.6217, lng: 29.1164},
      },
      {
        label: 'Kaş',
        query: 'Kaş, Antalya, Türkiye',
        location: {lat: 36.2018, lng: 29.6377},
      },
    ],
    travelMode: 'driving',
  },
  {
    id: 'ist-ank',
    label: 'İstanbul → Ankara',
    origin: 'İstanbul, Türkiye',
    destination: 'Ankara, Türkiye',
    originLocation: {lat: 41.0082, lng: 28.9784},
    destinationLocation: {lat: 39.9334, lng: 32.8597},
    travelMode: 'driving',
  },
];
