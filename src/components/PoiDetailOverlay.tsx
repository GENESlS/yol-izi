import {useState} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ExternalLink,
  MapPin,
  Plus,
  X,
} from 'lucide-react';
import type {HighlightPoi} from '../types';
import {buildGoogleSearchUrl, formatDistance} from '../utils/geo';

interface PoiDetailOverlayProps {
  poi: HighlightPoi;
  totalCount: number;
  isInRoute: boolean;
  canAddMore: boolean;
  onPrev: () => void;
  onNext: () => void;
  onAddToRoute: (poi: HighlightPoi) => void;
  onClose: () => void;
}

/**
 * Bir durak pinine veya listedeki satıra tıklandığında haritanın sağ alt köşesinde açılan yüzen kart.
 */
export function PoiDetailOverlay({
  poi,
  totalCount,
  isInRoute,
  canAddMore,
  onPrev,
  onNext,
  onAddToRoute,
  onClose,
}: PoiDetailOverlayProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(poi.thumbnailUrl) && !imgFailed;
  const googleSearchUrl = buildGoogleSearchUrl(`${poi.name} Türkiye`);

  return (
    <aside
      aria-label={`${poi.name} detayları`}
      className="pointer-events-auto w-[310px] max-w-[calc(100vw-24px)] overflow-hidden rounded-2xl border border-slate-200/90 bg-white/95 shadow-2xl backdrop-blur-md"
    >
      <div className="relative h-36 w-full bg-slate-100">
        {showImage ? (
          <img
            src={poi.thumbnailUrl!}
            alt={poi.name}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-400">
            <MapPin className="h-8 w-8" aria-hidden="true" />
          </div>
        )}

        <div className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-slate-950/45 to-transparent" />

        <span className="tabular-nums absolute top-2.5 left-2.5 inline-flex items-center rounded-md bg-slate-950/80 px-2 py-0.5 text-[11px] font-semibold text-white">
          Durak {poi.order} / {totalCount}
        </span>

        <button
          type="button"
          onClick={onClose}
          aria-label="Detay kartını kapat"
          className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-slate-950/65 text-white transition-colors hover:bg-slate-950 cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="space-y-2.5 p-3.5">
        <div>
          <h3 className="text-sm font-bold leading-snug text-slate-950">
            {poi.name}
          </h3>
          <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
            {poi.category} · Başlangıçtan {formatDistance(poi.distanceFromStartMeters)} ·{' '}
            {poi.source}
          </p>
        </div>

        {poi.description && (
          <p className="line-clamp-3 text-xs leading-relaxed text-slate-600">
            {poi.description}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <button
            type="button"
            disabled={isInRoute || !canAddMore}
            onClick={() => onAddToRoute(poi)}
            className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 cursor-pointer whitespace-nowrap"
          >
            {isInRoute ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Rotada</span>
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Rotaya ekle</span>
              </>
            )}
          </button>

          <a
            href={googleSearchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-950 whitespace-nowrap"
          >
            <span>Google’da ara</span>
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 pt-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onPrev}
              aria-label="Önceki durak"
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <ArrowLeft className="h-3 w-3" aria-hidden="true" />
              <span>Önceki</span>
            </button>
            <button
              type="button"
              onClick={onNext}
              aria-label="Sonraki durak"
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <span>Sonraki</span>
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>

          {poi.sourceUrl && (
            <a
              href={poi.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 hover:underline whitespace-nowrap"
            >
              <span>{poi.source}</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </aside>
  );
}
