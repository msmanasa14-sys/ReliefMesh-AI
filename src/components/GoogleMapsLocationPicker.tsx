import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import type { MapMouseEvent } from '@vis.gl/react-google-maps';
import { AlertTriangle, Loader2, MapPin, Search, WifiOff } from 'lucide-react';
import type { TranslationBundle } from '../i18n/translations';
import type { Language, LocationSource } from '../types';
import { SectorMapCanvas } from './SectorMapCanvas';

const DEFAULT_VIEWPORT_CENTER = { lat: 12.9716, lng: 77.5946 };

interface GoogleMapsLocationPickerProps {
  apiKey: string;
  language: Language;
  t: TranslationBundle;
  selectedPosition: { lat: number; lng: number } | null;
  onSelectLocation: (
    lat: number,
    lng: number,
    source: Extract<LocationSource, 'map_click' | 'map_drag' | 'search'>,
    resolvedAddress?: string,
    resolvedSector?: string
  ) => void;
  sectorPin?: { x: number; y: number } | null;
  onSelectSectorPin?: (x: number, y: number, inferredSector: string) => void;
  deviceLocation?: { lat: number; lng: number } | null;
  onMapsErrorStateChange?: (hasError: boolean) => void;
  shouldPanCounter: number;
  fetchFn?: typeof fetch;
}

function MapPanController({
  position,
  panCounter,
}: {
  position: { lat: number; lng: number } | null;
  panCounter: number;
}) {
  const map = useMap();
  const lastPannedCounterRef = useRef<number>(0);

  useEffect(() => {
    if (!map || !position) return;
    if (panCounter !== lastPannedCounterRef.current) {
      lastPannedCounterRef.current = panCounter;
      map.panTo(position);
      const currentZoom = map.getZoom();
      if (!currentZoom || currentZoom < 15) {
        map.setZoom(15);
      }
    }
  }, [map, position, panCounter]);

  return null;
}

function PlacesSearchBar({
  language,
  t,
  onSelectResult,
  onMapsAuthError,
  fetchFn,
}: {
  language: Language;
  t: TranslationBundle;
  onSelectResult: (lat: number, lng: number, address: string, sector?: string) => void;
  onMapsAuthError: () => void;
  fetchFn: typeof fetch;
}) {
  const placesLib = useMapsLibrary('places');
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);

  const resetSession = useCallback(() => {
    sessionTokenRef.current = null;
    lastFetchedKeyRef.current = null;
    setSuggestions([]);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!placesLib || trimmed.length < 3) {
      setSuggestions([]);
      return;
    }

    const requestKey = `${trimmed}::${language}`;
    if (lastFetchedKeyRef.current === requestKey) return;

    let cancelled = false;
    let completed = false;

    const timerId = window.setTimeout(() => {
      if (cancelled) return;
      lastFetchedKeyRef.current = requestKey;

      const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new AutocompleteSessionToken();
      }

      AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: trimmed,
        language,
        sessionToken: sessionTokenRef.current,
      })
        .then((res) => {
          if (cancelled) return;
          completed = true;
          setSuggestions(res.suggestions ?? []);
          setSearchError(null);
          setIsOpen(true);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          completed = true;
          setSuggestions([]);
          const msg = String(err);
          if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          } else if (msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
            onMapsAuthError();
          }
        });
    }, 280);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      if (!completed && lastFetchedKeyRef.current === requestKey) {
        lastFetchedKeyRef.current = null;
      }
    };
  }, [placesLib, query, language, onMapsAuthError]);

  const handlePickSuggestion = async (suggestion: google.maps.places.AutocompleteSuggestion) => {
    const pred = suggestion.placePrediction;
    if (!pred) return;
    setIsSearching(true);
    setSearchError(null);
    setIsOpen(false);
    try {
      const place = pred.toPlace();
      await place.fetchFields({
        fields: ['location', 'formattedAddress', 'displayName'],
      });
      const loc = place.location;
      if (loc) {
        const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
        const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
        const formatted = place.formattedAddress || pred.text.text;
        setQuery(formatted);
        onSelectResult(lat, lng, formatted);
      }
      resetSession();
    } catch (err: unknown) {
      const msg = String(err);
      if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      setSearchError(t.sos.locationReverseGeocodeError);
    } finally {
      setIsSearching(false);
    }
  };

  const handleManualGeocodeSearch = async () => {
    const trimmed = query.trim();
    if (trimmed.length < 2) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setSearchError(t.sos.locationOffline);
      return;
    }

    setIsSearching(true);
    setSearchError(null);
    setIsOpen(false);

    try {
      const resp = await fetchFn(
        `/api/geocode/search?address=${encodeURIComponent(trimmed)}&lang=${language}`
      );
      const data = (await resp.json().catch(() => ({}))) as {
        lat?: number;
        lng?: number;
        address?: string;
        sector?: string;
        code?: string;
        error?: string;
      };

      if (resp.status === 429 || data.code === 'QUOTA_EXCEEDED') {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        setSearchError(t.sos.locationMapsKeyError);
        return;
      }
      if (
        resp.status === 403 ||
        resp.status === 503 ||
        data.code === 'INVALID_API_KEY' ||
        data.code === 'MISSING_API_KEY'
      ) {
        onMapsAuthError();
        setSearchError(t.sos.locationMapsKeyError);
        return;
      }
      if (!resp.ok || typeof data.lat !== 'number' || typeof data.lng !== 'number') {
        setSearchError(data.error || t.common.noResults);
        return;
      }

      setQuery(data.address || trimmed);
      onSelectResult(data.lat, data.lng, data.address || trimmed, data.sector);
    } catch {
      setSearchError(t.sos.locationOffline);
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div className="relative space-y-1.5">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSearchError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleManualGeocodeSearch();
              }
            }}
            onFocus={() => {
              if (suggestions.length > 0) setIsOpen(true);
            }}
            placeholder={t.sos.locationSearchPlaceholder}
            className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>
        <button
          type="button"
          onClick={() => void handleManualGeocodeSearch()}
          disabled={isSearching || query.trim().length < 2}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0B192C] hover:bg-[#132946] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer shrink-0"
        >
          {isSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
          <span>{t.sos.locationSearchBtn}</span>
        </button>
      </div>

      {isOpen && suggestions.length > 0 && (
        <ul className="absolute z-30 left-0 right-0 mt-1 rounded-xl border border-slate-200 bg-white shadow-lg divide-y divide-slate-100 max-h-56 overflow-y-auto">
          {suggestions.map((suggestion) => {
            const pred = suggestion.placePrediction;
            if (!pred) return null;
            return (
              <li key={pred.placeId || pred.text.text}>
                <button
                  type="button"
                  onClick={() => void handlePickSuggestion(suggestion)}
                  className="w-full text-left px-4 py-2.5 text-sm text-slate-800 hover:bg-teal-50 flex items-center gap-2.5 cursor-pointer"
                >
                  <MapPin className="w-4 h-4 text-teal-600 shrink-0" />
                  <span className="truncate">{pred.text.text}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {searchError && <p className="text-xs font-medium text-orange-700">{searchError}</p>}
    </div>
  );
}

export function GoogleMapsLocationPicker({
  apiKey,
  language,
  t,
  selectedPosition,
  onSelectLocation,
  sectorPin,
  onSelectSectorPin,
  deviceLocation,
  onMapsErrorStateChange,
  shouldPanCounter,
  fetchFn = fetch,
}: GoogleMapsLocationPickerProps) {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true
  );
  const [mapsAuthFailed, setMapsAuthFailed] = useState(false);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    const handleAuthError = () => {
      setMapsAuthFailed(true);
      onMapsErrorStateChange?.(true);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('gmp-auth-error', handleAuthError);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('gmp-auth-error', handleAuthError);
    };
  }, [onMapsErrorStateChange]);

  const handleMapClick = useCallback(
    (ev: MapMouseEvent) => {
      const latLng = ev.detail.latLng;
      if (!latLng) return;
      onSelectLocation(latLng.lat, latLng.lng, 'map_click');
    },
    [onSelectLocation]
  );

  const handleMarkerDragEnd = useCallback(
    (ev: google.maps.MapMouseEvent) => {
      const latLng = ev.latLng;
      if (!latLng) return;
      onSelectLocation(latLng.lat(), latLng.lng(), 'map_drag');
    },
    [onSelectLocation]
  );

  if (!isOnline || !apiKey || mapsAuthFailed) {
    return (
      <div className="space-y-3">
        <div
          className={`rounded-xl border p-4 flex items-start gap-3 text-xs sm:text-sm ${
            !isOnline
              ? 'border-orange-200 bg-orange-50 text-orange-950'
              : 'border-amber-300 bg-amber-50 text-amber-950'
          }`}
        >
          {!isOnline ? (
            <WifiOff className="w-5 h-5 text-orange-700 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          )}
          <div className="space-y-1">
            <p className="font-semibold">
              {!isOnline ? t.sos.locationOffline : t.sos.locationMapsKeyError}
            </p>
            <p className="text-xs opacity-90">{t.sos.locationManualFallbackHint}</p>
          </div>
        </div>

        <SectorMapCanvas
          mode="picker"
          pin={sectorPin}
          onPinMove={onSelectSectorPin}
          deviceLocation={deviceLocation}
          heightClass="h-64 sm:h-72"
          emptyPickerHint={t.sos.locationOfflineMapHint}
        />
      </div>
    );
  }

  return (
    <APIProvider
      apiKey={apiKey}
      libraries={['marker', 'places']}
      language={language}
      onError={() => {
        setMapsAuthFailed(true);
        onMapsErrorStateChange?.(true);
      }}
    >
      <div className="space-y-3">
        <PlacesSearchBar
          language={language}
          t={t}
          onSelectResult={(lat, lng, addr, sector) =>
            onSelectLocation(lat, lng, 'search', addr, sector)
          }
          onMapsAuthError={() => {
            setMapsAuthFailed(true);
            onMapsErrorStateChange?.(true);
          }}
          fetchFn={fetchFn}
        />

        <div className="h-72 sm:h-80 w-full rounded-xl overflow-hidden border border-slate-200 relative bg-slate-100">
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={selectedPosition ?? DEFAULT_VIEWPORT_CENTER}
            defaultZoom={selectedPosition ? 15 : 12}
            gestureHandling="greedy"
            streetViewControl={false}
            mapTypeControl={false}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            onClick={handleMapClick}
          >
            <MapPanController position={selectedPosition} panCounter={shouldPanCounter} />

            {selectedPosition && (
              <AdvancedMarker
                position={selectedPosition}
                draggable={true}
                onDragEnd={handleMarkerDragEnd}
                title={t.sos.locationDetectedAddress}
              >
                <Pin
                  background="#dc2626"
                  borderColor="#7f1d1d"
                  glyphColor="#ffffff"
                />
              </AdvancedMarker>
            )}
          </GoogleMap>

          {!selectedPosition && (
            <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-lg bg-slate-900/85 text-white text-xs font-medium shadow whitespace-nowrap">
              {t.sos.locationClickMapPrompt}
            </div>
          )}
        </div>
      </div>
    </APIProvider>
  );
}
