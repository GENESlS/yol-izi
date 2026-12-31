import {useEffect, useId, useMemo, useRef, useState} from 'react';
import {MapPin, X} from 'lucide-react';
import {filterStaticPlaces} from '../data/turkishPlaces';
import type {PlaceSuggestion, RouteEndpoint} from '../types';

interface LocationInputProps {
  label: string;
  placeholder: string;
  value: string;
  markerVariant: 'start' | 'end' | 'waypoint';
  compact?: boolean;
  onChangeText: (text: string) => void;
  onSelectEndpoint: (endpoint: RouteEndpoint) => void;
}

/**
 * Yerel Türkiye listesi destekli konum giriş alanı.
 */
export function LocationInput({
  label,
  placeholder,
  value,
  markerVariant,
  compact = false,
  onChangeText,
  onSelectEndpoint,
}: LocationInputProps) {
  const inputId = useId();
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const suggestions = useMemo(
    () => (isOpen ? filterStaticPlaces(value, 8) : []),
    [isOpen, value]
  );

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
        setHighlightedIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleSelect = (item: PlaceSuggestion) => {
    setIsOpen(false);
    setHighlightedIndex(-1);
    onChangeText(item.fullLabel);
    onSelectEndpoint({
      label: item.name,
      query: item.fullLabel,
      location: item.location,
    });
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' && suggestions.length > 0) {
      event.preventDefault();
      setIsOpen(true);
      setHighlightedIndex((prev) => (prev + 1) % suggestions.length);
      return;
    }
    if (event.key === 'ArrowUp' && suggestions.length > 0) {
      event.preventDefault();
      setIsOpen(true);
      setHighlightedIndex((prev) =>
        prev <= 0 ? suggestions.length - 1 : prev - 1
      );
      return;
    }
    if (event.key === 'Escape') {
      setIsOpen(false);
      setHighlightedIndex(-1);
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      if (isOpen && highlightedIndex >= 0 && suggestions[highlightedIndex]) {
        handleSelect(suggestions[highlightedIndex]);
      } else {
        setIsOpen(false);
      }
    }
  };

  const trimmed = value.trim();

  return (
    <div ref={containerRef} className="relative">
      <label htmlFor={inputId} className="sr-only">
        {label}
      </label>

      <div
        className={`flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/80 transition-colors focus-within:border-emerald-700 focus-within:bg-white ${
          compact ? 'px-2.5 py-1.5' : 'px-3 py-2'
        }`}
      >
        {markerVariant === 'waypoint' ? (
          <span
            aria-hidden="true"
            className="flex h-4.5 w-4.5 shrink-0 items-center justify-center"
          >
            <span className="h-2.5 w-2.5 rounded-full border-2 border-emerald-700 bg-white" />
          </span>
        ) : (
          <span
            aria-hidden="true"
            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold leading-none ${
              markerVariant === 'start'
                ? 'border-2 border-emerald-700 bg-white text-emerald-700'
                : 'bg-slate-900 text-white'
            }`}
          >
            {markerVariant === 'start' ? 'A' : 'B'}
          </span>
        )}

        <input
          id={inputId}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-autocomplete="list"
          value={value}
          placeholder={placeholder}
          autoComplete="off"
          onFocus={() => setIsOpen(true)}
          onChange={(event) => {
            setIsOpen(true);
            setHighlightedIndex(-1);
            onChangeText(event.target.value);
          }}
          onKeyDown={handleKeyDown}
          className={`w-full min-w-0 bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none ${
            compact ? 'text-xs' : 'text-sm'
          }`}
        />

        {value && (
          <button
            type="button"
            onClick={() => {
              onChangeText('');
              setHighlightedIndex(-1);
              setIsOpen(true);
            }}
            aria-label={`${label} alanını temizle`}
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {isOpen && (
        <div
          id={listboxId}
          role="listbox"
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-[600] max-h-64 overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-xl"
        >
          {suggestions.length > 0 ? (
            <>
              {suggestions.map((item, index) => {
                const isActive = index === highlightedIndex;
                return (
                  <div
                    key={item.id}
                    role="option"
                    aria-selected={isActive}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    onMouseDown={(event) => {
                      event.preventDefault();
                      handleSelect(item);
                    }}
                    className={`flex cursor-pointer items-start gap-2.5 px-3 py-2 text-left transition-colors ${
                      isActive ? 'bg-slate-100' : 'hover:bg-slate-50'
                    }`}
                  >
                    <MapPin
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700"
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-slate-900">
                        {item.name}
                      </div>
                      <div className="truncate text-xs text-slate-500">
                        {item.subtitle}
                      </div>
                    </div>
                  </div>
                );
              })}
            </>
          ) : (
            trimmed.length > 0 && (
              <div className="px-3 py-2.5 text-xs text-slate-600">
                Listede eşleşme yok.{' '}
                <strong className="font-semibold text-slate-900">
                  Rotayı çiz
                </strong>{' '}
                düğmesiyle ilk eşleşen konum aranır.
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}
