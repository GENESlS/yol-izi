/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowUpDown,
  Bike,
  Car,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Footprints,
  Loader2,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RotateCcw,
  Route as RouteIcon,
  X,
} from 'lucide-react';
import {LocationInput} from './components/LocationInput';
import {OpenMapCanvas} from './components/OpenMapCanvas';
import {PoiDetailOverlay} from './components/PoiDetailOverlay';
import {SidebarStopRow} from './components/SidebarStopRow';
import {
  fetchCorridorPath,
  fetchCorridorPois,
} from './services/openDiscoveryService';
import {
  BASEMAP_OPTIONS,
  QUICK_ROUTE_PRESETS,
  type BasemapStyleKey,
  type CorridorRouteInfo,
  type HighlightPoi,
  type PhotoFilterMode,
  type QuickRoutePreset,
  type RouteEndpoint,
  type TravelModeKey,
  type WaypointDraft,
} from './types';
import {
  buildGoogleMapsExternalDirectionsUrl,
  formatDistance,
  formatDurationSeconds,
  haversineMeters,
} from './utils/geo';

const MAX_WAYPOINTS = 6;
const DEFAULT_PRESET = QUICK_ROUTE_PRESETS[1]; // İzmir → Antalya (Sahil)

function makeWaypointId(counter: number): string {
  return `wp-${Date.now()}-${counter}`;
}

const TRAVEL_MODES: Array<{
  key: TravelModeKey;
  label: string;
  icon: typeof Car;
}> = [
  {key: 'driving', label: 'Araba', icon: Car},
  {key: 'walking', label: 'Yürüyüş', icon: Footprints},
  {key: 'bicycling', label: 'Bisiklet', icon: Bike},
];

export default function App() {
  const wpCounterRef = useRef(0);
  const nextWpId = () => makeWaypointId(++wpCounterRef.current);

  // Route inputs
  const initialOrigin: RouteEndpoint = {
    label: DEFAULT_PRESET.origin.split(',')[0],
    query: DEFAULT_PRESET.origin,
    location: DEFAULT_PRESET.originLocation,
  };
  const initialDest: RouteEndpoint = {
    label: DEFAULT_PRESET.destination.split(',')[0],
    query: DEFAULT_PRESET.destination,
    location: DEFAULT_PRESET.destinationLocation,
  };
  const initialWpDrafts: WaypointDraft[] = (DEFAULT_PRESET.waypoints ?? []).map(
    (wp, i) => ({
      id: `init-wp-${i}`,
      text: wp.query,
      endpoint: {label: wp.label, query: wp.query, location: wp.location},
    })
  );

  const [originText, setOriginText] = useState(DEFAULT_PRESET.origin);
  const [destinationText, setDestinationText] = useState(
    DEFAULT_PRESET.destination
  );
  const [originDraft, setOriginDraft] = useState<RouteEndpoint | null>(
    initialOrigin
  );
  const [destinationDraft, setDestinationDraft] =
    useState<RouteEndpoint | null>(initialDest);
  const [waypointDrafts, setWaypointDrafts] =
    useState<WaypointDraft[]>(initialWpDrafts);
  const [showWaypoints, setShowWaypoints] = useState(false);

  const [submittedOrigin, setSubmittedOrigin] =
    useState<RouteEndpoint>(initialOrigin);
  const [submittedDestination, setSubmittedDestination] =
    useState<RouteEndpoint>(initialDest);
  const [submittedWaypoints, setSubmittedWaypoints] = useState<RouteEndpoint[]>(
    () =>
      (DEFAULT_PRESET.waypoints ?? []).map((wp) => ({
        label: wp.label,
        query: wp.query,
        location: wp.location,
      }))
  );
  const [travelMode, setTravelMode] = useState<TravelModeKey>(
    DEFAULT_PRESET.travelMode
  );
  const [submittedTravelMode, setSubmittedTravelMode] = useState<TravelModeKey>(
    DEFAULT_PRESET.travelMode
  );
  const [routeTrigger, setRouteTrigger] = useState(0);
  const [fitRouteTrigger, setFitRouteTrigger] = useState(0);

  // Full-viewport map & floating sidebar state
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [basemap, setBasemap] = useState<BasemapStyleKey>('osm');
  const [corridorInfo, setCorridorInfo] = useState<CorridorRouteInfo | null>(
    null
  );
  const [routeError, setRouteError] = useState<string | null>(null);
  const [isRouteLoading, setIsRouteLoading] = useState(true);

  const [photoFilter, setPhotoFilter] = useState<PhotoFilterMode>('with-photo');
  const [rawPois, setRawPois] = useState<HighlightPoi[]>([]);
  const [isPoisLoading, setIsPoisLoading] = useState(false);
  const [poisError, setPoisError] = useState<string | null>(null);
  const [retrySeed, setRetrySeed] = useState(0);

  const [activePoiId, setActivePoiId] = useState<string | null>(null);
  const [hoveredPoiId, setHoveredPoiId] = useState<string | null>(null);

  const discoveryReqRef = useRef(0);

  // Fetch open-source OSRM route + Wikidata/Wikipedia/Wikimedia Commons stops
  useEffect(() => {
    const reqId = ++discoveryReqRef.current;
    setIsRouteLoading(true);
    setRouteError(null);
    setIsPoisLoading(true);
    setPoisError(null);

    fetchCorridorPath(
      submittedOrigin,
      submittedDestination,
      submittedTravelMode,
      submittedWaypoints
    )
      .then((info) => {
        if (discoveryReqRef.current !== reqId) return null;
        setCorridorInfo(info);
        setIsRouteLoading(false);
        return fetchCorridorPois(info, 'popular');
      })
      .then((items) => {
        if (discoveryReqRef.current !== reqId || items === null) return;
        setRawPois(items);
        setIsPoisLoading(false);
      })
      .catch((err: unknown) => {
        if (discoveryReqRef.current !== reqId) return;
        const message =
          err instanceof Error
            ? err.message
            : 'Açık kaynak rota veya durak listesi yüklenemedi.';
        setIsRouteLoading(false);
        setIsPoisLoading(false);
        setRouteError(message);
        setPoisError(message);
      });
  }, [
    submittedOrigin,
    submittedDestination,
    submittedWaypoints,
    submittedTravelMode,
    routeTrigger,
    retrySeed,
  ]);

  const withPhotoCount = useMemo(
    () => rawPois.filter((p) => Boolean(p.thumbnailUrl)).length,
    [rawPois]
  );

  const visiblePois = useMemo(() => {
    const filtered =
      photoFilter === 'with-photo'
        ? rawPois.filter((p) => Boolean(p.thumbnailUrl))
        : rawPois;

    return [...filtered]
      .sort((a, b) => a.distanceFromStartMeters - b.distanceFromStartMeters)
      .map((poi, idx) => ({...poi, order: idx + 1}));
  }, [rawPois, photoFilter]);

  const activePoiIndex = useMemo(
    () =>
      activePoiId ? visiblePois.findIndex((p) => p.id === activePoiId) : -1,
    [activePoiId, visiblePois]
  );
  const activePoi = activePoiIndex >= 0 ? visiblePois[activePoiIndex] : null;

  const draftsToEndpoints = (drafts: WaypointDraft[]): RouteEndpoint[] =>
    drafts
      .map((d) => {
        const trimmed = d.text.trim();
        if (!trimmed) return null;
        if (d.endpoint && d.endpoint.query === trimmed) return d.endpoint;
        return {label: trimmed.split(',')[0], query: trimmed};
      })
      .filter((item): item is RouteEndpoint => item !== null);

  const handleSubmitRoute = useCallback(() => {
    const trimmedOrigin = originText.trim();
    const trimmedDest = destinationText.trim();
    if (!trimmedOrigin || !trimmedDest) return;

    const nextOrigin: RouteEndpoint =
      originDraft && originDraft.query === trimmedOrigin
        ? originDraft
        : {label: trimmedOrigin.split(',')[0], query: trimmedOrigin};
    const nextDest: RouteEndpoint =
      destinationDraft && destinationDraft.query === trimmedDest
        ? destinationDraft
        : {label: trimmedDest.split(',')[0], query: trimmedDest};

    setSubmittedOrigin(nextOrigin);
    setSubmittedDestination(nextDest);
    setSubmittedWaypoints(draftsToEndpoints(waypointDrafts));
    setSubmittedTravelMode(travelMode);
    setActivePoiId(null);
    setRouteTrigger((n) => n + 1);
  }, [originText, destinationText, originDraft, destinationDraft, waypointDrafts, travelMode]);

  const handleSwapLocations = useCallback(() => {
    const reversed = [...waypointDrafts].reverse();
    setOriginText(destinationText);
    setDestinationText(originText);
    setOriginDraft(destinationDraft);
    setDestinationDraft(originDraft);
    setWaypointDrafts(reversed);

    if (destinationText.trim() && originText.trim()) {
      const nextOrigin: RouteEndpoint = destinationDraft ?? {
        label: destinationText.trim().split(',')[0],
        query: destinationText.trim(),
      };
      const nextDest: RouteEndpoint = originDraft ?? {
        label: originText.trim().split(',')[0],
        query: originText.trim(),
      };
      setSubmittedOrigin(nextOrigin);
      setSubmittedDestination(nextDest);
      setSubmittedWaypoints(draftsToEndpoints(reversed));
      setActivePoiId(null);
      setRouteTrigger((n) => n + 1);
    }
  }, [originText, destinationText, originDraft, destinationDraft, waypointDrafts]);

  const handleApplyPreset = useCallback((preset: QuickRoutePreset) => {
    const nextOrigin: RouteEndpoint = {
      label: preset.origin.split(',')[0],
      query: preset.origin,
      location: preset.originLocation,
    };
    const nextDest: RouteEndpoint = {
      label: preset.destination.split(',')[0],
      query: preset.destination,
      location: preset.destinationLocation,
    };
    const nextDrafts: WaypointDraft[] = (preset.waypoints ?? []).map((wp) => ({
      id: nextWpId(),
      text: wp.query,
      endpoint: {label: wp.label, query: wp.query, location: wp.location},
    }));

    setOriginText(preset.origin);
    setDestinationText(preset.destination);
    setOriginDraft(nextOrigin);
    setDestinationDraft(nextDest);
    setWaypointDrafts(nextDrafts);
    setShowWaypoints(false);
    setTravelMode(preset.travelMode);
    setSubmittedTravelMode(preset.travelMode);
    setSubmittedOrigin(nextOrigin);
    setSubmittedDestination(nextDest);
    setSubmittedWaypoints(draftsToEndpoints(nextDrafts));
    setActivePoiId(null);
    setRouteTrigger((n) => n + 1);
  }, []);

  const handleAddWaypoint = useCallback(() => {
    setShowWaypoints(true);
    setWaypointDrafts((prev) => {
      if (prev.length >= MAX_WAYPOINTS) return prev;
      return [...prev, {id: nextWpId(), text: '', endpoint: null}];
    });
  }, []);

  const handleWaypointTextChange = useCallback((id: string, text: string) => {
    setWaypointDrafts((prev) =>
      prev.map((wp) => (wp.id === id ? {...wp, text, endpoint: null} : wp))
    );
  }, []);

  const handleWaypointSelect = useCallback(
    (id: string, endpoint: RouteEndpoint) => {
      setWaypointDrafts((prev) =>
        prev.map((wp) =>
          wp.id === id ? {...wp, text: endpoint.query, endpoint} : wp
        )
      );
    },
    []
  );

  const handleRemoveWaypoint = useCallback(
    (id: string) => {
      const removed = waypointDrafts.find((wp) => wp.id === id);
      const next = waypointDrafts.filter((wp) => wp.id !== id);
      setWaypointDrafts(next);
      if (
        removed &&
        removed.text.trim() &&
        originText.trim() &&
        destinationText.trim()
      ) {
        setSubmittedWaypoints(draftsToEndpoints(next));
        setActivePoiId(null);
        setRouteTrigger((n) => n + 1);
      }
    },
    [waypointDrafts, originText, destinationText]
  );

  const handleMoveWaypoint = useCallback(
    (id: string, direction: 'up' | 'down') => {
      const idx = waypointDrafts.findIndex((wp) => wp.id === id);
      if (idx === -1) return;
      const target = direction === 'up' ? idx - 1 : idx + 1;
      if (target < 0 || target >= waypointDrafts.length) return;
      const next = [...waypointDrafts];
      [next[idx], next[target]] = [next[target], next[idx]];
      setWaypointDrafts(next);
      if (
        originText.trim() &&
        destinationText.trim() &&
        next[idx].text.trim() &&
        next[target].text.trim()
      ) {
        setSubmittedWaypoints(draftsToEndpoints(next));
        setActivePoiId(null);
        setRouteTrigger((n) => n + 1);
      }
    },
    [waypointDrafts, originText, destinationText]
  );

  const isPoiInRoute = useCallback(
    (poi: HighlightPoi): boolean => {
      const lower = poi.name.trim().toLowerCase();
      return submittedWaypoints.some((wp) => {
        if (wp.label.trim().toLowerCase() === lower) return true;
        if (wp.location && haversineMeters(wp.location, poi.location) < 800) {
          return true;
        }
        return false;
      });
    },
    [submittedWaypoints]
  );

  const handleAddStopToRoute = useCallback(
    (poi: HighlightPoi) => {
      if (isPoiInRoute(poi)) return;
      const filled = waypointDrafts.filter((d) => d.text.trim());
      if (filled.length >= MAX_WAYPOINTS) return;
      const nextDrafts: WaypointDraft[] = [
        ...filled,
        {
          id: nextWpId(),
          text: poi.name,
          endpoint: {label: poi.name, query: poi.name, location: poi.location},
        },
      ];
      setShowWaypoints(true);
      setWaypointDrafts(nextDrafts);
      setSubmittedWaypoints(draftsToEndpoints(nextDrafts));
      setActivePoiId(null);
      setRouteTrigger((n) => n + 1);
    },
    [isPoiInRoute, waypointDrafts]
  );

  const handlePrevPoi = useCallback(() => {
    if (visiblePois.length === 0) return;
    const nextIdx =
      activePoiIndex <= 0 ? visiblePois.length - 1 : activePoiIndex - 1;
    setActivePoiId(visiblePois[nextIdx].id);
  }, [activePoiIndex, visiblePois]);

  const handleNextPoi = useCallback(() => {
    if (visiblePois.length === 0) return;
    const nextIdx =
      activePoiIndex < 0 ? 0 : (activePoiIndex + 1) % visiblePois.length;
    setActivePoiId(visiblePois[nextIdx].id);
  }, [activePoiIndex, visiblePois]);

  const handleResetView = useCallback(() => {
    setActivePoiId(null);
    setFitRouteTrigger((n) => n + 1);
  }, []);

  const waypointQueryStrings = submittedWaypoints.map((w) => w.query);
  const externalDirectionsUrl = buildGoogleMapsExternalDirectionsUrl(
    submittedOrigin.query,
    submittedDestination.query,
    submittedTravelMode,
    waypointQueryStrings
  );

  const activePresetId =
    QUICK_ROUTE_PRESETS.find(
      (p) =>
        p.origin === submittedOrigin.query &&
        p.destination === submittedDestination.query &&
        (p.waypoints?.length ?? 0) === submittedWaypoints.length
    )?.id ?? null;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#e6ece8] text-slate-900">
      {/* Full-Viewport Keyless Leaflet Map Canvas */}
      <div className="absolute inset-0 z-0">
        <OpenMapCanvas
          corridorInfo={corridorInfo}
          pois={visiblePois}
          activePoiId={activePoiId}
          hoveredPoiId={hoveredPoiId}
          basemap={basemap}
          fitRouteTrigger={fitRouteTrigger}
          onSelectPoi={(poi) => setActivePoiId(poi.id)}
          onHoverPoi={setHoveredPoiId}
        />
      </div>

      {/* Floating Minimal Top Bar */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-[500] flex h-14 items-center justify-between gap-3 px-3 md:px-4">
        <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-slate-200/90 bg-white/95 px-3 py-1.5 shadow-md backdrop-blur-md">
          <button
            type="button"
            onClick={() => setSidebarOpen((s) => !s)}
            aria-label={sidebarOpen ? 'Paneli gizle' : 'Paneli aç'}
            title={sidebarOpen ? 'Paneli gizle' : 'Paneli aç'}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-950 cursor-pointer"
          >
            {sidebarOpen ? (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          <span className="text-sm font-bold tracking-tight text-slate-950 whitespace-nowrap">
            Yolİzi
          </span>
        </div>

        <nav
          aria-label="Örnek rotalar"
          className="pointer-events-auto hidden items-center gap-1 rounded-xl border border-slate-200/90 bg-white/95 p-1 shadow-md backdrop-blur-md md:flex"
        >
          {QUICK_ROUTE_PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleApplyPreset(preset)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-emerald-700 text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </nav>

        <div className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white/95 p-1 shadow-md backdrop-blur-md">
          <div role="group" aria-label="Harita katmanı" className="flex items-center gap-0.5">
            {BASEMAP_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setBasemap(opt.key)}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  basemap === opt.key
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {activePoi && (
            <button
              type="button"
              onClick={handleResetView}
              title="Rotaya dön"
              aria-label="Rotaya dön"
              className="hidden items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-emerald-800 sm:inline-flex cursor-pointer whitespace-nowrap"
            >
              <RouteIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Rotaya dön</span>
            </button>
          )}
        </div>
      </header>

      {/* Floating Left Sidebar (all route controls & on-road numbered stops inside map) */}
      {sidebarOpen && (
        <aside
          aria-label="Rota ve yol üzeri duraklar"
          className="pointer-events-auto fixed top-16 left-3 bottom-3 z-[450] flex w-[348px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white/95 shadow-2xl backdrop-blur-md md:left-4 md:bottom-4"
        >
          {/* Compact Route Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSubmitRoute();
            }}
            className="shrink-0 space-y-2 border-b border-slate-200/80 p-3"
          >
            {/* Mobile presets */}
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5 md:hidden">
              {QUICK_ROUTE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleApplyPreset(preset)}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    activePresetId === preset.id
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <div className="min-w-0 flex-1 space-y-1.5">
                <LocationInput
                  label="Başlangıç noktası"
                  placeholder="Başlangıç ili / ilçesi"
                  value={originText}
                  markerVariant="start"
                  compact
                  onChangeText={(t) => {
                    setOriginText(t);
                    setOriginDraft(null);
                    setWaypointDrafts([]);
                  }}
                  onSelectEndpoint={(ep) => {
                    setOriginDraft(ep);
                    setOriginText(ep.query);
                    setWaypointDrafts([]);
                  }}
                />
                <LocationInput
                  label="Varış noktası"
                  placeholder="Varış ili / ilçesi"
                  value={destinationText}
                  markerVariant="end"
                  compact
                  onChangeText={(t) => {
                    setDestinationText(t);
                    setDestinationDraft(null);
                    setWaypointDrafts([]);
                  }}
                  onSelectEndpoint={(ep) => {
                    setDestinationDraft(ep);
                    setDestinationText(ep.query);
                    setWaypointDrafts([]);
                  }}
                />
              </div>

              <button
                type="button"
                onClick={handleSwapLocations}
                aria-label="Yönü tersine çevir"
                title="Yönü tersine çevir"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-950 cursor-pointer"
              >
                <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            {/* Expandable waypoints */}
            {waypointDrafts.length > 0 && (
              <div className="rounded-lg bg-slate-50/90 px-2 py-1.5">
                <button
                  type="button"
                  onClick={() => setShowWaypoints((s) => !s)}
                  className="flex w-full items-center justify-between text-[11px] font-medium text-slate-600 hover:text-slate-950 cursor-pointer"
                >
                  <span>
                    Ara duraklar ({waypointDrafts.length}/{MAX_WAYPOINTS})
                  </span>
                  {showWaypoints ? (
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>

                {showWaypoints && (
                  <div className="mt-1.5 space-y-1.5">
                    {waypointDrafts.map((wp, idx) => (
                      <div key={wp.id} className="flex items-center gap-1">
                        <div className="min-w-0 flex-1">
                          <LocationInput
                            label={`Ara durak ${idx + 1}`}
                            placeholder={`Ara durak ${idx + 1}`}
                            value={wp.text}
                            markerVariant="waypoint"
                            compact
                            onChangeText={(t) =>
                              handleWaypointTextChange(wp.id, t)
                            }
                            onSelectEndpoint={(ep) =>
                              handleWaypointSelect(wp.id, ep)
                            }
                          />
                        </div>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveWaypoint(wp.id, 'up')}
                          aria-label={`Ara durak ${idx + 1} yukarı taşı`}
                          className="flex h-6 w-5 items-center justify-center rounded text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                        >
                          <ChevronUp className="h-3 w-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === waypointDrafts.length - 1}
                          onClick={() => handleMoveWaypoint(wp.id, 'down')}
                          aria-label={`Ara durak ${idx + 1} aşağı taşı`}
                          className="flex h-6 w-5 items-center justify-center rounded text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                        >
                          <ChevronDown className="h-3 w-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveWaypoint(wp.id)}
                          aria-label={`Ara durak ${idx + 1} kaldır`}
                          className="flex h-6 w-5 items-center justify-center rounded text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        >
                          <X className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Mode + Add stop + Submit */}
            <div className="flex items-center gap-1.5">
              <div
                role="group"
                aria-label="Ulaşım türü"
                className="flex flex-1 items-center gap-0.5 rounded-lg bg-slate-100 p-0.5"
              >
                {TRAVEL_MODES.map((m) => {
                  const Icon = m.icon;
                  const active = travelMode === m.key;
                  return (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => setTravelMode(m.key)}
                      title={m.label}
                      aria-label={m.label}
                      className={`inline-flex flex-1 items-center justify-center rounded-md py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-white text-slate-950 shadow-xs'
                          : 'text-slate-500 hover:text-slate-950'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleAddWaypoint}
                disabled={waypointDrafts.length >= MAX_WAYPOINTS}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2 text-[11px] font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                <span>Durak</span>
              </button>

              <button
                type="submit"
                disabled={!originText.trim() || !destinationText.trim()}
                className="inline-flex h-8 items-center justify-center rounded-lg bg-emerald-700 px-3 text-[11px] font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                Rotayı çiz
              </button>
            </div>
          </form>

          {/* Route Summary & Filters */}
          <div className="shrink-0 space-y-2 border-b border-slate-200/80 px-3 py-2.5">
            <div className="flex items-center justify-between text-xs">
              <div className="font-mono font-medium text-slate-900 tabular-nums">
                {isRouteLoading ? (
                  <span className="inline-flex items-center gap-1.5 text-slate-500 font-sans">
                    <Loader2 className="h-3 w-3 animate-spin text-emerald-700" aria-hidden="true" />
                    Rota hesaplanıyor…
                  </span>
                ) : corridorInfo ? (
                  <>
                    ~{formatDurationSeconds(corridorInfo.durationSeconds)} ·{' '}
                    {formatDistance(corridorInfo.distanceMeters)}
                  </>
                ) : (
                  <span className="font-sans text-slate-500">—</span>
                )}
              </div>

              <a
                href={externalDirectionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 hover:underline whitespace-nowrap"
              >
                <span>Google Maps</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>

            {/* Photo filter & count */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500 tabular-nums">
                {isPoisLoading
                  ? 'Duraklar aranıyor…'
                  : `${visiblePois.length} durak`}
              </span>
              <div
                role="group"
                aria-label="Fotoğraf filtresi"
                className="flex items-center gap-0.5 rounded-md bg-slate-100 p-0.5"
              >
                <button
                  type="button"
                  onClick={() => setPhotoFilter('with-photo')}
                  className={`rounded px-2 py-0.5 text-[10px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    photoFilter === 'with-photo'
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-500 hover:text-slate-950'
                  }`}
                >
                  Fotoğraflı ({withPhotoCount})
                </button>
                <button
                  type="button"
                  onClick={() => setPhotoFilter('all')}
                  className={`rounded px-2 py-0.5 text-[10px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    photoFilter === 'all'
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-500 hover:text-slate-950'
                  }`}
                >
                  Tümü ({rawPois.length})
                </button>
              </div>
            </div>
          </div>

          {/* Scrollable On-Road Stops List */}
          <div className="strip-scroll flex-1 overflow-y-auto p-2">
            {isPoisLoading && (
              <div className="space-y-2 p-1">
                {[0, 1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="flex h-16 animate-pulse items-center gap-2.5 rounded-lg p-2"
                  >
                    <div className="h-12 w-12 shrink-0 rounded-md bg-slate-100" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-3 w-3/4 rounded bg-slate-100" />
                      <div className="h-2.5 w-1/2 rounded bg-slate-100" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {!isPoisLoading && poisError && (
              <div className="p-4 text-center">
                <p className="text-xs text-slate-600">{poisError}</p>
                <button
                  type="button"
                  onClick={() => setRetrySeed((s) => s + 1)}
                  className="mt-2.5 inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-medium text-white hover:bg-slate-800 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Tekrar dene</span>
                </button>
              </div>
            )}

            {!isPoisLoading && !poisError && visiblePois.length === 0 && (
              <div className="p-4 text-center">
                <p className="text-xs text-slate-500">
                  {rawPois.length > 0 && photoFilter === 'with-photo'
                    ? `${rawPois.length} durak bulundu ancak fotoğraflı sonuç yok.`
                    : 'Bu güzergâhta durak bulunamadı.'}
                </p>
                {rawPois.length > 0 && photoFilter === 'with-photo' && (
                  <button
                    type="button"
                    onClick={() => setPhotoFilter('all')}
                    className="mt-2 rounded-md border border-slate-200 px-3 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Tümünü göster ({rawPois.length})
                  </button>
                )}
              </div>
            )}

            {!isPoisLoading && !poisError && visiblePois.length > 0 && (
              <div className="space-y-1">
                {visiblePois.map((poi) => (
                  <SidebarStopRow
                    key={poi.id}
                    poi={poi}
                    isActive={activePoiId === poi.id}
                    onSelect={(item) => setActivePoiId(item.id)}
                    onHoverChange={setHoveredPoiId}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="shrink-0 border-t border-slate-100 bg-slate-50/70 px-3 py-1.5 text-[10px] text-slate-400">
            OSRM · Wikidata · Vikipedi · Wikimedia Commons
          </div>
        </aside>
      )}

      {/* Floating POI Detail Overlay inside map viewport */}
      {activePoi && (
        <div className="pointer-events-none fixed right-3 bottom-10 z-[460] md:right-4">
          <PoiDetailOverlay
            poi={activePoi}
            totalCount={visiblePois.length}
            isInRoute={isPoiInRoute(activePoi)}
            canAddMore={
              waypointDrafts.filter((d) => d.text.trim()).length < MAX_WAYPOINTS
            }
            onPrev={handlePrevPoi}
            onNext={handleNextPoi}
            onAddToRoute={handleAddStopToRoute}
            onClose={handleResetView}
          />
        </div>
      )}

      {/* Route Error Toast inside map viewport */}
      {routeError && !sidebarOpen && (
        <div className="pointer-events-auto fixed top-16 left-1/2 z-[460] flex -translate-x-1/2 items-center gap-2 rounded-xl border border-slate-200 bg-white/95 px-3.5 py-2 text-xs text-slate-700 shadow-lg backdrop-blur-md">
          <span>{routeError}</span>
          <button
            type="button"
            onClick={() => setRetrySeed((s) => s + 1)}
            className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2 py-1 text-[11px] font-medium text-white cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>Tekrar dene</span>
          </button>
        </div>
      )}
    </div>
  );
}
