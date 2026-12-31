import {useState} from 'react';
import {MapPin} from 'lucide-react';
import type {HighlightPoi} from '../types';
import {formatDistance} from '../utils/geo';

interface SidebarStopRowProps {
  poi: HighlightPoi;
  isActive: boolean;
  onSelect: (poi: HighlightPoi) => void;
  onHoverChange: (poiId: string | null) => void;
}

/**
 * Harita üzerindeki sol yüzen panelde yer alan kompakt numaralı durak satırı.
 */
export function SidebarStopRow({
  poi,
  isActive,
  onSelect,
  onHoverChange,
}: SidebarStopRowProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(poi.thumbnailUrl) && !imgFailed;

  return (
    <button
      type="button"
      onClick={() => onSelect(poi)}
      onMouseEnter={() => onHoverChange(poi.id)}
      onMouseLeave={() => onHoverChange(null)}
      className={`group flex w-full items-center gap-2.5 rounded-lg border p-2 text-left transition-all cursor-pointer ${
        isActive
          ? 'border-emerald-700 bg-emerald-50/70 shadow-xs'
          : 'border-transparent bg-transparent hover:border-slate-200 hover:bg-slate-50'
      }`}
    >
      <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-md bg-slate-100">
        {showImage ? (
          <img
            src={poi.thumbnailUrl!}
            alt={poi.name}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-slate-400">
            <MapPin className="h-4 w-4" aria-hidden="true" />
          </div>
        )}
        <span
          className={`tabular-nums absolute top-0.5 left-0.5 flex h-4 min-w-4 items-center justify-center rounded px-1 text-[9px] font-bold leading-none ${
            isActive
              ? 'bg-emerald-700 text-white'
              : 'bg-slate-900/90 text-white'
          }`}
        >
          {poi.order}
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <div
          className={`truncate text-xs font-semibold leading-snug ${
            isActive ? 'text-emerald-950' : 'text-slate-900'
          }`}
        >
          {poi.name}
        </div>
        <div className="mt-0.5 truncate text-[11px] text-slate-500 tabular-nums">
          {poi.category} · {formatDistance(poi.distanceFromStartMeters)}
        </div>
      </div>
    </button>
  );
}
