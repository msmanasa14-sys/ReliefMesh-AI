import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  ArrowRight,
  Info,
  MapPin,
  Navigation,
  Search,
  Truck,
  Users,
  WifiOff,
} from 'lucide-react';
import { SectorMapCanvas } from '../components/SectorMapCanvas';
import { AvailabilityBadge, StatusBadge, UrgencyBadge } from '../components/StatusBadges';
import { useRelief } from '../context/ReliefContext';
import { detectCurrentPosition } from '../lib/geolocation';
import type { SOSRequest, UrgencyLevel } from '../types';

const DEFAULT_CENTER = { lat: 12.9716, lng: 77.5946 };

const URGENCY_PIN_COLORS: Record<
  UrgencyLevel,
  { background: string; borderColor: string; glyphColor: string }
> = {
  Critical: { background: '#dc2626', borderColor: '#7f1d1d', glyphColor: '#ffffff' },
  High: { background: '#ea580c', borderColor: '#9a3412', glyphColor: '#ffffff' },
  Medium: { background: '#f59e0b', borderColor: '#b45309', glyphColor: '#ffffff' },
  Low: { background: '#334155', borderColor: '#0f172a', glyphColor: '#ffffff' },
};

function IncidentAdvancedMarker({
  incident,
  isSelected,
  onSelect,
}: {
  incident: SOSRequest;
  isSelected: boolean;
  onSelect: (id: string, marker: google.maps.marker.AdvancedMarkerElement | null) => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  if (typeof incident.location.lat !== 'number' || typeof incident.location.lng !== 'number') {
    return null;
  }

  const colors = URGENCY_PIN_COLORS[incident.urgency];

  return (
    <AdvancedMarker
      ref={markerRef}
      position={{ lat: incident.location.lat, lng: incident.location.lng }}
      zIndex={isSelected ? 1000 : incident.urgency === 'Critical' ? 200 : 100}
      title={`${incident.id} · ${incident.citizenName}`}
      onClick={() => onSelect(incident.id, marker)}
    >
      <Pin
        background={colors.background}
        borderColor={isSelected ? '#0f766e' : colors.borderColor}
        glyphColor={colors.glyphColor}
        scale={isSelected ? 1.25 : 1}
      />
    </AdvancedMarker>
  );
}

function OperationsMapController({
  selectedIncident,
  deviceLocation,
}: {
  selectedIncident: SOSRequest | null;
  deviceLocation: { lat: number; lng: number } | null;
}) {
  const map = useMap();
  const lastTargetRef = useRef<string | null>(null);

  useEffect(() => {
    if (!map || !selectedIncident) return;
    const { lat, lng } = selectedIncident.location;
    if (typeof lat !== 'number' || typeof lng !== 'number') return;
    const targetKey = `${selectedIncident.id}:${lat}:${lng}`;
    if (lastTargetRef.current !== targetKey) {
      lastTargetRef.current = targetKey;
      map.panTo({ lat, lng });
    }
  }, [map, selectedIncident]);

  useEffect(() => {
    if (!map || !deviceLocation) return;
    const devKey = `dev:${deviceLocation.lat}:${deviceLocation.lng}`;
    if (lastTargetRef.current === null) {
      lastTargetRef.current = devKey;
      map.panTo(deviceLocation);
    }
  }, [map, deviceLocation]);

  return null;
}

export function RescueMapPage() {
  const {
    t,
    requests,
    teams,
    selectedIncidentId,
    setSelectedIncidentId,
    deviceLocation,
    setDeviceLocation,
    navigate,
    addToast,
    refreshRequests,
    refreshTeams,
  } = useRelief();

  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

  const [search, setSearch] = useState('');
  const [urgencyFilter, setUrgencyFilter] = useState<'ALL' | UrgencyLevel>('ALL');
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [mapsAuthFailed, setMapsAuthFailed] = useState(false);
  const [activeMarker, setActiveMarker] =
    useState<google.maps.marker.AdvancedMarkerElement | null>(null);
  const [infoWindowOpen, setInfoWindowOpen] = useState(false);

  useEffect(() => {
    void refreshRequests();
    void refreshTeams();
  }, [refreshRequests, refreshTeams]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onAuthError = () => setMapsAuthFailed(true);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('gmp-auth-error', onAuthError);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('gmp-auth-error', onAuthError);
    };
  }, []);

  const visibleIncidents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (urgencyFilter !== 'ALL' && r.urgency !== urgencyFilter) return false;
      if (!q) return true;
      return (
        r.id.toLowerCase().includes(q) ||
        r.citizenName.toLowerCase().includes(q) ||
        r.location.label.toLowerCase().includes(q) ||
        (r.location.address || '').toLowerCase().includes(q) ||
        r.location.sector.toLowerCase().includes(q)
      );
    });
  }, [requests, search, urgencyFilter]);

  const mappableIncidents = useMemo(
    () =>
      visibleIncidents.filter(
        (r) => typeof r.location.lat === 'number' && typeof r.location.lng === 'number'
      ),
    [visibleIncidents]
  );

  const selectedIncident = useMemo(
    () =>
      visibleIncidents.find((r) => r.id === selectedIncidentId) ??
      visibleIncidents[0] ??
      null,
    [visibleIncidents, selectedIncidentId]
  );

  const assignedTeam = selectedIncident?.assignedTeamId
    ? teams.find((tm) => tm.id === selectedIncident.assignedTeamId)
    : undefined;

  const initialCenter = useMemo(() => {
    if (
      selectedIncident &&
      typeof selectedIncident.location.lat === 'number' &&
      typeof selectedIncident.location.lng === 'number'
    ) {
      return { lat: selectedIncident.location.lat, lng: selectedIncident.location.lng };
    }
    const firstWithCoords = mappableIncidents[0];
    if (
      firstWithCoords &&
      typeof firstWithCoords.location.lat === 'number' &&
      typeof firstWithCoords.location.lng === 'number'
    ) {
      return { lat: firstWithCoords.location.lat, lng: firstWithCoords.location.lng };
    }
    return deviceLocation ?? DEFAULT_CENTER;
  }, [selectedIncident, mappableIncidents, deviceLocation]);

  const handleMarkerSelect = useCallback(
    (id: string, marker: google.maps.marker.AdvancedMarkerElement | null) => {
      setSelectedIncidentId(id);
      setActiveMarker(marker);
      setInfoWindowOpen(Boolean(marker));
    },
    [setSelectedIncidentId]
  );

  const locationDeniedRef = useRef(false);

  const handleShareDeviceLocation = async () => {
    if (locationDeniedRef.current) {
      addToast(t.sos.locationDenied, 'error');
      return;
    }
    const result = await detectCurrentPosition({ sessionDenied: locationDeniedRef.current });
    if (result.ok) {
      setDeviceLocation({ lat: result.coords.lat, lng: result.coords.lng });
      addToast(t.notifications.locationShared, 'success');
      return;
    }
    if (result.reason === 'denied') {
      locationDeniedRef.current = true;
      addToast(t.sos.locationDenied, 'error');
    } else if (result.reason === 'insecure_context') {
      addToast(t.sos.locationInsecureContext, 'error');
    } else if (result.reason === 'unsupported') {
      addToast(t.sos.locationUnsupported, 'error');
    } else if (result.reason === 'timeout') {
      addToast(t.sos.locationTimeout, 'error');
    } else {
      addToast(t.sos.locationUnavailable, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t.map.title}</h1>
          <p className="text-sm sm:text-base text-slate-600">{t.map.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => void handleShareDeviceLocation()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold cursor-pointer shrink-0"
        >
          <Navigation className="w-4 h-4" />
          <span>{t.map.shareDeviceLocation}</span>
        </button>
      </div>

      {/* Live Map Coordinates Notice */}
      <div className="rounded-xl border border-amber-300 bg-amber-50/90 px-4 py-3 flex items-start gap-3 text-xs sm:text-sm text-amber-950">
        <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <span>{t.map.prototypeNotice}</span>
      </div>

      {/* Filter & Legend Strip */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.map.searchPlaceholder}
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          <select
            value={urgencyFilter}
            onChange={(e) => setUrgencyFilter(e.target.value as 'ALL' | UrgencyLevel)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-600"
          >
            <option value="ALL">{t.map.filterAllUrgency}</option>
            <option value="Critical">{t.urgency.Critical}</option>
            <option value="High">{t.urgency.High}</option>
            <option value="Medium">{t.urgency.Medium}</option>
            <option value="Low">{t.urgency.Low}</option>
          </select>
        </div>

        {/* Urgency Legend + Device Location Status */}
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
          <span className="font-semibold text-slate-900">{t.map.legendTitle}:</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-red-600" />
            {t.urgency.Critical}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-orange-600" />
            {t.urgency.High}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-amber-500" />
            {t.urgency.Medium}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-slate-700" />
            {t.urgency.Low}
          </span>
          <span className="text-slate-400">·</span>
          <span
            className={`font-semibold ${
              deviceLocation ? 'text-teal-700' : 'text-slate-500'
            }`}
          >
            {deviceLocation ? t.map.deviceLocationActive : t.map.deviceLocationInactive}
          </span>
        </div>
      </div>

      {/* Main Map + Side Info Panels */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 space-y-4">
          {!isOnline || !mapsApiKey || mapsAuthFailed ? (
            <div className="space-y-3">
              <div
                className={`rounded-xl border px-4 py-3 flex items-center gap-2.5 text-xs sm:text-sm ${
                  !isOnline
                    ? 'border-orange-200 bg-orange-50 text-orange-950'
                    : 'border-amber-300 bg-amber-50 text-amber-950'
                }`}
              >
                {!isOnline ? (
                  <WifiOff className="w-4 h-4 text-orange-700 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                )}
                <span className="font-semibold">
                  {!isOnline ? t.sos.locationOffline : t.sos.locationMapsKeyError}
                </span>
              </div>

              <SectorMapCanvas
                mode="operations"
                incidents={visibleIncidents}
                selectedIncidentId={selectedIncident?.id ?? null}
                onSelectIncident={(id) => setSelectedIncidentId(id)}
                deviceLocation={deviceLocation}
                heightClass="h-[420px] sm:h-[480px]"
              />
            </div>
          ) : (
            <div className="h-[460px] sm:h-[520px] w-full rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
              <APIProvider
                apiKey={mapsApiKey}
                libraries={['marker']}
                onError={() => setMapsAuthFailed(true)}
              >
                <GoogleMap
                  mapId="DEMO_MAP_ID"
                  defaultCenter={initialCenter}
                  defaultZoom={11}
                  gestureHandling="greedy"
                  streetViewControl={false}
                  internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                  onClick={() => setInfoWindowOpen(false)}
                >
                  <OperationsMapController
                    selectedIncident={selectedIncident}
                    deviceLocation={deviceLocation}
                  />

                  {mappableIncidents.map((inc) => (
                    <IncidentAdvancedMarker
                      key={inc.id}
                      incident={inc}
                      isSelected={selectedIncident?.id === inc.id}
                      onSelect={handleMarkerSelect}
                    />
                  ))}

                  {deviceLocation && (
                    <AdvancedMarker
                      position={deviceLocation}
                      title={t.map.deviceMarkerTag}
                      zIndex={900}
                    >
                      <Pin
                        background="#0d9488"
                        borderColor="#134e4a"
                        glyphColor="#ffffff"
                      />
                    </AdvancedMarker>
                  )}

                  {infoWindowOpen && activeMarker && selectedIncident && (
                    <InfoWindow
                      anchor={activeMarker}
                      pixelOffset={[0, -4]}
                      onCloseClick={() => setInfoWindowOpen(false)}
                    >
                      <div className="p-1 max-w-[240px] space-y-1 text-slate-900">
                        <p className="font-mono text-xs font-bold text-slate-700">
                          {selectedIncident.id} · {t.urgency[selectedIncident.urgency]}
                        </p>
                        <p className="text-sm font-bold">{selectedIncident.citizenName}</p>
                        <p className="text-xs text-slate-600">
                          {selectedIncident.location.address || selectedIncident.location.label}
                        </p>
                        {typeof selectedIncident.location.lat === 'number' &&
                          typeof selectedIncident.location.lng === 'number' && (
                            <p className="text-[11px] font-mono tabular-nums text-slate-500">
                              {selectedIncident.location.lat.toFixed(5)},{' '}
                              {selectedIncident.location.lng.toFixed(5)}
                            </p>
                          )}
                      </div>
                    </InfoWindow>
                  )}
                </GoogleMap>
              </APIProvider>
            </div>
          )}

          {/* Quick Marker Directory */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {visibleIncidents.map((inc) => (
              <button
                key={inc.id}
                type="button"
                onClick={() => {
                  setSelectedIncidentId(inc.id);
                  setInfoWindowOpen(false);
                }}
                className={`text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${
                  selectedIncident?.id === inc.id
                    ? 'border-teal-600 bg-teal-50/70'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-slate-900">{inc.id}</span>
                  <UrgencyBadge urgency={inc.urgency} />
                </div>
                <p className="text-sm font-semibold text-slate-900 mt-1.5">{inc.citizenName}</p>
                <p className="text-xs text-slate-600 truncate">
                  {inc.location.address || inc.location.label}
                </p>
                {typeof inc.location.lat === 'number' && typeof inc.location.lng === 'number' && (
                  <p className="text-[11px] font-mono tabular-nums text-slate-400 mt-1">
                    {inc.location.lat.toFixed(4)}, {inc.location.lng.toFixed(4)}
                  </p>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Right Column: Selected Incident Panel + Team Overview */}
        <div className="xl:col-span-4 space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3">
              {t.map.incidentPanelTitle}
            </h2>

            {!selectedIncident ? (
              <p className="text-sm text-slate-500">{t.map.selectMarkerHint}</p>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-medium text-slate-500">
                      {selectedIncident.isDemoRecord
                        ? t.map.sampleMarkerTag
                        : t.common.userRecordTag}
                    </p>
                    <p className="text-lg font-mono font-bold text-slate-900">
                      {selectedIncident.id}
                    </p>
                  </div>
                  <StatusBadge status={selectedIncident.status} />
                </div>

                <div className="space-y-1.5 text-sm">
                  <p className="font-semibold text-slate-900">{selectedIncident.citizenName}</p>
                  <p className="text-xs text-slate-700 flex items-start gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    <span>
                      {selectedIncident.location.address || selectedIncident.location.label}
                    </span>
                  </p>
                  {typeof selectedIncident.location.lat === 'number' &&
                  typeof selectedIncident.location.lng === 'number' ? (
                    <p className="text-xs font-mono tabular-nums text-teal-800 bg-teal-50 border border-teal-200 rounded-md px-2.5 py-1 inline-block">
                      {selectedIncident.location.lat.toFixed(6)},{' '}
                      {selectedIncident.location.lng.toFixed(6)}
                    </p>
                  ) : (
                    <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1 inline-block">
                      Manual address entry (no GPS pin)
                    </p>
                  )}
                  <p className="text-xs text-slate-600 flex items-center gap-1.5 pt-1">
                    <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="font-mono">{selectedIncident.peopleCount}</span>{' '}
                    <span>{t.common.people}</span>
                  </p>
                </div>

                <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-3">
                  {selectedIncident.description}
                </p>

                <div className="text-xs space-y-1">
                  <p className="text-slate-500 font-semibold">{t.track.assignedTeamLabel}</p>
                  <p className="font-semibold text-slate-900">
                    {assignedTeam
                      ? `${assignedTeam.id} · ${assignedTeam.name}`
                      : t.track.unassignedTeam}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedIncidentId(selectedIncident.id);
                    navigate('command');
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#0B192C] hover:bg-[#132946] text-white text-xs font-semibold cursor-pointer"
                >
                  <span>{t.map.inspectInCommand}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Rescue Teams Directory Summary */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
              <Truck className="w-4 h-4 text-teal-700" />
              <span>{t.map.teamsPanelTitle}</span>
            </h2>
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {teams.map((tm) => (
                <div
                  key={tm.id}
                  className="rounded-xl border border-slate-200 p-3 space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-slate-900">{tm.id}</span>
                    <AvailabilityBadge availability={tm.availability} />
                  </div>
                  <p className="font-semibold text-slate-800">{tm.name}</p>
                  <p className="text-slate-500">
                    {t.teamCategories[tm.category]} · {tm.baseZone}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
