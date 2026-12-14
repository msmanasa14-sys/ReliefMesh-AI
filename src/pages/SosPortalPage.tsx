import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  MapPin,
  Navigation,
  RefreshCw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { GoogleMapsLocationPicker } from '../components/GoogleMapsLocationPicker';
import { useRelief } from '../context/ReliefContext';
import {
  detectCurrentPosition,
  isDeviceOnline,
  isGeolocationSupported,
  isSecureLocationContext,
  queryGeolocationPermission,
  subscribeGeolocationPermission,
} from '../lib/geolocation';
import type {
  CriticalAssessment,
  Language,
  LocationSource,
  SOSRequest,
  UrgencyLevel,
  WorseningSpeed,
} from '../types';

type GeoStatusType =
  | 'idle'
  | 'requesting'
  | 'granted'
  | 'denied'
  | 'insecure'
  | 'unavailable'
  | 'unsupported'
  | 'timeout'
  | 'offline';

export function SosPortalPage() {
  const {
    t,
    language,
    authorizedFetch,
    createSOSRequest,
    navigate,
    setSelectedTrackingId,
    deviceLocation,
    setDeviceLocation,
    addToast,
  } = useRelief();

  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

  const [citizenName, setCitizenName] = useState('');
  const [phone, setPhone] = useState('');
  const [peopleCount, setPeopleCount] = useState(1);
  const [description, setDescription] = useState('');
  const [medicalInfo, setMedicalInfo] = useState('');
  const [hasChildren, setHasChildren] = useState(false);
  const [hasElderly, setHasElderly] = useState(false);
  const [hasDisabled, setHasDisabled] = useState(false);
  const [preferredLanguage, setPreferredLanguage] = useState<Language>(language);
  const [urgency, setUrgency] = useState<UrgencyLevel>('Critical');
  const [city, setCity] = useState('');
  const [immediateLifeThreat, setImmediateLifeThreat] = useState(false);
  const [worseningSpeed, setWorseningSpeed] = useState<WorseningSpeed>('rapid');
  const [canEvacuateIndependently, setCanEvacuateIndependently] = useState(false);
  const [honeypot, setHoneypot] = useState('');

  const [selectedCoords, setSelectedCoords] = useState<{ lat: number; lng: number } | null>(
    deviceLocation ?? null
  );
  const [gpsAccuracyMeters, setGpsAccuracyMeters] = useState<number | null>(null);
  const [sectorPin, setSectorPin] = useState<{ x: number; y: number } | null>(null);
  const [locationSource, setLocationSource] = useState<LocationSource>(
    deviceLocation ? 'gps' : 'manual_address'
  );
  const [locationLabel, setLocationLabel] = useState('');
  const [detectedAddress, setDetectedAddress] = useState('');
  const [sector, setSector] = useState('');
  const [panCounter, setPanCounter] = useState(0);
  const [locationConfirmed, setLocationConfirmed] = useState(false);

  const [geoStatus, setGeoStatus] = useState<GeoStatusType>(() => {
    if (!isSecureLocationContext()) return 'insecure';
    if (!isGeolocationSupported()) return 'unsupported';
    if (deviceLocation) return 'granted';
    if (!isDeviceOnline()) return 'offline';
    return 'idle';
  });
  const [isReverseGeocoding, setIsReverseGeocoding] = useState(false);
  const [reverseGeocodeError, setReverseGeocodeError] = useState<string | null>(null);
  const [mapsError, setMapsError] = useState(false);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedRequest, setSubmittedRequest] = useState<SOSRequest | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cleanupPerm: (() => void) | null = null;
    let active = true;

    void queryGeolocationPermission().then((perm) => {
      if (!active) return;
      if (perm === 'denied') {
        setGeoStatus('denied');
      }
    });

    void subscribeGeolocationPermission((nextState) => {
      if (!active) return;
      if (nextState === 'denied') {
        setGeoStatus('denied');
      } else {
        setGeoStatus((prev) => (prev === 'denied' ? 'idle' : prev));
      }
    }).then((unsub) => {
      if (active) {
        cleanupPerm = unsub;
      } else {
        unsub?.();
      }
    });

    const onOffline = () => {
      setGeoStatus((prev) => (prev === 'granted' || prev === 'denied' ? prev : 'offline'));
    };
    const onOnline = () => {
      setGeoStatus((prev) => (prev === 'offline' ? 'idle' : prev));
    };

    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      active = false;
      cleanupPerm?.();
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  const reverseGeocode = useCallback(
    async (lat: number, lng: number) => {
      if (!isDeviceOnline()) {
        setReverseGeocodeError(t.sos.locationOfflineGpsCaptured);
        return;
      }

      setIsReverseGeocoding(true);
      setReverseGeocodeError(null);
      try {
        const resp = await authorizedFetch(
          `/api/geocode/reverse?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}&lang=${language}`
        );
        const data = (await resp.json().catch(() => ({}))) as {
          address?: string;
          sector?: string;
          code?: string;
        };

        if (resp.status === 429 || data.code === 'QUOTA_EXCEEDED') {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          setReverseGeocodeError(t.sos.locationReverseGeocodeError);
          return;
        }
        if (
          resp.status === 503 ||
          resp.status === 403 ||
          data.code === 'MISSING_API_KEY' ||
          data.code === 'INVALID_API_KEY'
        ) {
          setReverseGeocodeError(t.sos.locationReverseGeocodeError);
          return;
        }
        if (!resp.ok || !data.address) {
          setReverseGeocodeError(t.sos.locationReverseGeocodeError);
          return;
        }

        setDetectedAddress(data.address);
        setLocationLabel(data.address);
        if (data.sector) setSector(data.sector);
        setErrors((prev) => {
          const copy = { ...prev };
          delete copy.location;
          return copy;
        });
      } catch {
        setReverseGeocodeError(t.sos.locationReverseGeocodeError);
      } finally {
        setIsReverseGeocoding(false);
      }
    },
    [authorizedFetch, language, t.sos.locationOfflineGpsCaptured, t.sos.locationReverseGeocodeError]
  );

  const runGpsDetection = useCallback(
    async (allowRecheckAfterDenial = false) => {
      setSubmitError(null);
      setReverseGeocodeError(null);

      // Do not repeatedly request permission if the user already denied it
      if (geoStatus === 'denied' && !allowRecheckAfterDenial) {
        addToast(t.sos.locationDenied, 'error');
        return;
      }

      setGeoStatus('requesting');
      const result = await detectCurrentPosition({
        sessionDenied: geoStatus === 'denied',
        allowRecheckAfterDenial,
      });

      if (result.ok) {
        const coords = { lat: result.coords.lat, lng: result.coords.lng };
        setDeviceLocation(coords);
        setSelectedCoords(coords);
        setGpsAccuracyMeters(result.coords.accuracy ?? null);
        setLocationSource('gps');
        setGeoStatus('granted');
        setLocationConfirmed(false);
        setPanCounter((c) => c + 1);
        setErrors((prev) => {
          const copy = { ...prev };
          delete copy.location;
          return copy;
        });
        addToast(t.notifications.locationShared, 'success');

        if (result.offline) {
          setReverseGeocodeError(t.sos.locationOfflineGpsCaptured);
        } else {
          void reverseGeocode(coords.lat, coords.lng);
        }
        return;
      }

      switch (result.reason) {
        case 'insecure_context':
          setGeoStatus('insecure');
          addToast(t.sos.locationInsecureContext, 'error');
          break;
        case 'unsupported':
          setGeoStatus('unsupported');
          addToast(t.sos.locationUnsupported, 'error');
          break;
        case 'denied':
          setGeoStatus('denied');
          addToast(t.sos.locationDenied, 'error');
          break;
        case 'timeout':
          setGeoStatus('timeout');
          addToast(t.sos.locationTimeout, 'error');
          break;
        default:
          setGeoStatus('unavailable');
          addToast(t.sos.locationUnavailable, 'error');
          break;
      }
    },
    [
      addToast,
      geoStatus,
      reverseGeocode,
      setDeviceLocation,
      t.notifications.locationShared,
      t.sos.locationDenied,
      t.sos.locationInsecureContext,
      t.sos.locationOfflineGpsCaptured,
      t.sos.locationTimeout,
      t.sos.locationUnavailable,
      t.sos.locationUnsupported,
    ]
  );

  const handleRecheckPermission = useCallback(async () => {
    const perm = await queryGeolocationPermission();
    if (perm === 'denied') {
      setGeoStatus('denied');
      addToast(t.sos.locationDenied, 'error');
      return;
    }
    await runGpsDetection(true);
  }, [addToast, runGpsDetection, t.sos.locationDenied]);

  const handleMapSelectLocation = useCallback(
    (
      lat: number,
      lng: number,
      source: Extract<LocationSource, 'map_click' | 'map_drag' | 'search'>,
      resolvedAddress?: string,
      resolvedSector?: string
    ) => {
      setSelectedCoords({ lat, lng });
      setGpsAccuracyMeters(null);
      setLocationSource(source);
      setLocationConfirmed(false);
      setSubmitError(null);
      setReverseGeocodeError(null);
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy.location;
        return copy;
      });

      if (source === 'search') {
        setPanCounter((c) => c + 1);
      }

      if (resolvedAddress) {
        setDetectedAddress(resolvedAddress);
        setLocationLabel(resolvedAddress);
        if (resolvedSector) setSector(resolvedSector);
      } else {
        void reverseGeocode(lat, lng);
      }
    },
    [reverseGeocode]
  );

  const handleOfflineSectorPinMove = useCallback(
    (x: number, y: number, inferredSector: string) => {
      setSectorPin({ x, y });
      setSector(inferredSector);
      setLocationConfirmed(false);
      setSubmitError(null);
      if (!selectedCoords) {
        setLocationSource('map_drag');
      }
      setLocationLabel((prev) => {
        const trimmed = prev.trim();
        if (!trimmed || trimmed.startsWith('Sector ')) {
          return inferredSector;
        }
        return prev;
      });
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy.location;
        return copy;
      });
    },
    [selectedCoords]
  );

  const hasValidCoords =
    selectedCoords !== null &&
    Number.isFinite(selectedCoords.lat) &&
    Number.isFinite(selectedCoords.lng);
  const hasLocationInput = hasValidCoords || locationLabel.trim().length >= 3 || sectorPin !== null;

  const handleConfirmSelectedLocation = () => {
    if (!hasLocationInput) {
      setErrors((prev) => ({ ...prev, location: t.sos.errors.locationRequired }));
      return;
    }
    setErrors((prev) => {
      const copy = { ...prev };
      delete copy.location;
      return copy;
    });
    setLocationConfirmed(true);
    addToast(t.sos.locationConfirmedBadge, 'success');
  };

  // Emergency-first validation: only phone, peopleCount, and location are mandatory
  const validate = () => {
    const next: Record<string, string> = {};
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 7) next.phone = t.sos.errors.phoneInvalid;
    if (!peopleCount || peopleCount < 1) next.peopleCount = t.sos.errors.peopleInvalid;

    const hasManualAddress = locationLabel.trim().length >= 3;

    if (!hasValidCoords && !hasManualAddress) {
      next.location = t.sos.errors.locationRequired;
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setSubmitError(null);

    if (!validate()) return;

    const finalAddress =
      locationLabel.trim() ||
      detectedAddress.trim() ||
      (selectedCoords
        ? `${selectedCoords.lat.toFixed(5)}, ${selectedCoords.lng.toFixed(5)}`
        : '');

    const resolvedSource: LocationSource = selectedCoords
      ? locationSource === 'manual_address'
        ? 'map_click'
        : locationSource
      : sectorPin
        ? 'map_click'
        : 'manual_address';

    setIsSubmitting(true);
    try {
      const criticalAssessment: CriticalAssessment | undefined =
        urgency === 'Critical'
          ? {
              immediateLifeThreat,
              worseningSpeed,
              canEvacuateIndependently,
              ...(city.trim() ? { city: city.trim() } : {}),
            }
          : undefined;

      const payload = {
        citizenName: citizenName.trim() || undefined,
        phone: phone.trim(),
        peopleCount: Number(peopleCount),
        description: description.trim() || undefined,
        medicalInfo: medicalInfo.trim() || undefined,
        hasChildren,
        hasElderly,
        hasDisabled,
        preferredLanguage,
        urgency,
        ...(city.trim() ? { city: city.trim() } : {}),
        ...(criticalAssessment ? { criticalAssessment } : {}),
        ...(honeypot ? { website: honeypot } : {}),
        location: {
          label: finalAddress,
          address: finalAddress,
          sector:
            sector.trim() || finalAddress.split(',').slice(0, 2).join(', ') || 'Reported Zone',
          ...(city.trim() ? { city: city.trim() } : {}),
          x: sectorPin?.x ?? 50,
          y: sectorPin?.y ?? 50,
          lat: selectedCoords?.lat,
          lng: selectedCoords?.lng,
          source: resolvedSource,
          permissionGranted: geoStatus === 'granted',
          isDeviceLocation: resolvedSource === 'gps',
        },
      };
      const created = await createSOSRequest(payload);
      setSubmittedRequest(created);
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : t.sos.errors.locationRequired);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyId = async () => {
    if (!submittedRequest) return;
    try {
      await navigator.clipboard.writeText(submittedRequest.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleResetForm = () => {
    setSubmittedRequest(null);
    setCitizenName('');
    setPhone('');
    setPeopleCount(1);
    setDescription('');
    setMedicalInfo('');
    setHasChildren(false);
    setHasElderly(false);
    setHasDisabled(false);
    setCity('');
    setImmediateLifeThreat(false);
    setWorseningSpeed('rapid');
    setCanEvacuateIndependently(false);
    setSelectedCoords(null);
    setGpsAccuracyMeters(null);
    setSectorPin(null);
    setLocationLabel('');
    setDetectedAddress('');
    setSector('');
    setLocationConfirmed(false);
    setGeoStatus((prev) => (prev === 'denied' || prev === 'insecure' || prev === 'unsupported' ? prev : 'idle'));
    setReverseGeocodeError(null);
    setSubmitError(null);
    setErrors({});
  };

  const getGeoBanner = () => {
    switch (geoStatus) {
      case 'granted':
        return {
          cls: 'border-emerald-200 bg-emerald-50 text-emerald-900',
          text: t.sos.locationGranted,
        };
      case 'requesting':
        return {
          cls: 'border-teal-200 bg-teal-50 text-teal-900',
          text: t.sos.locationRequesting,
        };
      case 'denied':
        return {
          cls: 'border-orange-300 bg-orange-50 text-orange-950',
          text: t.sos.locationDenied,
        };
      case 'insecure':
        return {
          cls: 'border-red-200 bg-red-50 text-red-950',
          text: t.sos.locationInsecureContext,
        };
      case 'unavailable':
        return {
          cls: 'border-orange-200 bg-orange-50 text-orange-950',
          text: t.sos.locationUnavailable,
        };
      case 'unsupported':
        return {
          cls: 'border-orange-200 bg-orange-50 text-orange-950',
          text: t.sos.locationUnsupported,
        };
      case 'timeout':
        return {
          cls: 'border-orange-200 bg-orange-50 text-orange-950',
          text: t.sos.locationTimeout,
        };
      case 'offline':
        return {
          cls: 'border-orange-200 bg-orange-50 text-orange-950',
          text: t.sos.locationOffline,
        };
      default:
        return {
          cls: 'border-slate-200 bg-slate-50 text-slate-700',
          text: t.sos.locationNotGranted,
        };
    }
  };

  const geoBanner = getGeoBanner();

  if (submittedRequest) {
    return (
      <div className="max-w-2xl mx-auto py-6">
        <div className="rounded-2xl border border-emerald-200 bg-white p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-xl bg-emerald-50 text-emerald-700 shrink-0">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold text-emerald-800">{t.common.userRecordTag}</p>
              <h1 className="text-2xl font-bold text-slate-900">{t.sos.successTitle}</h1>
              <p className="text-sm text-slate-600">{t.sos.successSubtitle}</p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-500">{t.sos.yourRequestId}</p>
              <p className="text-2xl font-mono font-bold text-slate-900 mt-1">
                {submittedRequest.id}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyId}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-sm font-semibold text-slate-800 cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? t.common.copied : t.common.copyId}</span>
            </button>
          </div>

          <div className="rounded-xl border border-teal-200 bg-teal-50 p-4 text-xs sm:text-sm text-teal-950 leading-relaxed">
            {t.sos.savedOnDeviceNote}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm border-t border-slate-200 pt-4">
            <div>
              <span className="text-slate-500 block">{t.sos.citizenName}</span>
              <span className="font-semibold text-slate-900">{submittedRequest.citizenName}</span>
            </div>
            <div>
              <span className="text-slate-500 block">{t.common.people}</span>
              <span className="font-semibold font-mono text-slate-900">
                {submittedRequest.peopleCount}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">{t.common.urgency}</span>
              <span className="font-semibold text-slate-900">
                {t.urgency[submittedRequest.urgency]}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">{t.common.location}</span>
              <span className="font-semibold text-slate-900">
                {submittedRequest.location.address || submittedRequest.location.label}
              </span>
              {typeof submittedRequest.location.lat === 'number' &&
                typeof submittedRequest.location.lng === 'number' && (
                  <span className="block text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                    {submittedRequest.location.lat.toFixed(6)},{' '}
                    {submittedRequest.location.lng.toFixed(6)}
                  </span>
                )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setSelectedTrackingId(submittedRequest.id);
                navigate('track');
              }}
              className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-[#0B192C] hover:bg-[#132946] text-white font-semibold text-sm cursor-pointer"
            >
              <Search className="w-4 h-4" />
              <span>{t.sos.trackNowBtn}</span>
            </button>
            <button
              type="button"
              onClick={handleResetForm}
              className="flex-1 inline-flex items-center justify-center px-5 py-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-sm cursor-pointer"
            >
              {t.sos.submitAnotherBtn}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t.sos.title}</h1>
        <p className="text-sm sm:text-base text-slate-600">{t.sos.subtitle}</p>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-6">
        {/* Spam protection honeypot field */}
        <input
          type="text"
          name="website"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="hidden"
        />

        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
          {/* Contact & Optional Name */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label htmlFor="sos-phone" className="block text-sm font-semibold text-slate-800">
                {t.sos.phone} *
              </label>
              <input
                id="sos-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={t.sos.phonePlaceholder}
                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
              />
              {errors.phone && (
                <p className="text-xs font-medium text-red-600">{errors.phone}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sos-name" className="block text-sm font-semibold text-slate-800">
                {t.sos.citizenName}
              </label>
              <input
                id="sos-name"
                type="text"
                value={citizenName}
                onChange={(e) => setCitizenName(e.target.value)}
                placeholder={t.sos.citizenNamePlaceholder}
                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div className="space-y-1.5">
              <label htmlFor="sos-people" className="block text-sm font-semibold text-slate-800">
                {t.sos.peopleCount} *
              </label>
              <input
                id="sos-people"
                type="number"
                min={1}
                max={100}
                value={peopleCount}
                onChange={(e) => setPeopleCount(Math.max(1, Number(e.target.value) || 1))}
                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
              {errors.peopleCount && (
                <p className="text-xs font-medium text-red-600">{errors.peopleCount}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sos-lang" className="block text-sm font-semibold text-slate-800">
                {t.sos.preferredLanguage}
              </label>
              <select
                id="sos-lang"
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value as Language)}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="en">{t.languages.en}</option>
                <option value="hi">{t.languages.hi}</option>
                <option value="kn">{t.languages.kn}</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sos-urgency" className="block text-sm font-semibold text-slate-800">
                {t.sos.urgencyLabel}
              </label>
              <select
                id="sos-urgency"
                value={urgency}
                onChange={(e) => setUrgency(e.target.value as UrgencyLevel)}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="Critical">{t.urgency.Critical}</option>
                <option value="High">{t.urgency.High}</option>
                <option value="Medium">{t.urgency.Medium}</option>
                <option value="Low">{t.urgency.Low}</option>
              </select>
            </div>
          </div>

          {/* Emergency Description (Optional for speed in critical situations) */}
          <div className="space-y-1.5">
            <label htmlFor="sos-desc" className="block text-sm font-semibold text-slate-800">
              {t.sos.description}
            </label>
            <textarea
              id="sos-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t.sos.descriptionPlaceholder}
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          {/* Medical Info (Optional) */}
          <div className="space-y-1.5">
            <label htmlFor="sos-medical" className="block text-sm font-semibold text-slate-800">
              {t.sos.medicalInfo}
            </label>
            <textarea
              id="sos-medical"
              rows={2}
              value={medicalInfo}
              onChange={(e) => setMedicalInfo(e.target.value)}
              placeholder={t.sos.medicalInfoPlaceholder}
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          {/* Vulnerable Persons Checkboxes: Children, Elderly, Persons with Disabilities */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 cursor-pointer hover:bg-slate-100">
              <input
                type="checkbox"
                checked={hasChildren}
                onChange={(e) => setHasChildren(e.target.checked)}
                className="w-5 h-5 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
              />
              <span className="text-sm font-semibold text-slate-800">{t.sos.hasChildren}</span>
            </label>

            <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 cursor-pointer hover:bg-slate-100">
              <input
                type="checkbox"
                checked={hasElderly}
                onChange={(e) => setHasElderly(e.target.checked)}
                className="w-5 h-5 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
              />
              <span className="text-sm font-semibold text-slate-800">{t.sos.hasElderly}</span>
            </label>

            <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 cursor-pointer hover:bg-slate-100">
              <input
                type="checkbox"
                checked={hasDisabled}
                onChange={(e) => setHasDisabled(e.target.checked)}
                className="w-5 h-5 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
              />
              <span className="text-sm font-semibold text-slate-800">{t.sos.hasDisabled}</span>
            </label>
          </div>

          {/* Optional Critical Life-Safety & City Signals */}
          {urgency === 'Critical' && (
            <div className="rounded-xl border border-red-200 bg-red-50/50 p-4 space-y-3">
              <p className="text-xs font-bold text-red-900">
                Critical Triage Details (Optional — helps prioritize immediate dispatch)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex items-center gap-2.5 rounded-lg border border-red-200 bg-white px-3.5 py-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={immediateLifeThreat}
                    onChange={(e) => setImmediateLifeThreat(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-red-600 focus:ring-red-600"
                  />
                  <span className="text-xs font-semibold text-slate-800">
                    Immediate threat to life (drowning, collapse, severe injury)
                  </span>
                </label>

                <label className="flex items-center gap-2.5 rounded-lg border border-red-200 bg-white px-3.5 py-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!canEvacuateIndependently}
                    onChange={(e) => setCanEvacuateIndependently(!e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-red-600 focus:ring-red-600"
                  />
                  <span className="text-xs font-semibold text-slate-800">
                    Unable to evacuate independently (trapped / mobility limited)
                  </span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="sos-worsening" className="block text-xs font-semibold text-slate-700">
                    Condition Worsening Speed
                  </label>
                  <select
                    id="sos-worsening"
                    value={worseningSpeed}
                    onChange={(e) => setWorseningSpeed(e.target.value as WorseningSpeed)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900"
                  >
                    <option value="rapid">Rapidly worsening (water rising fast)</option>
                    <option value="moderate">Moderately worsening</option>
                    <option value="stable">Water level currently stable</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label htmlFor="sos-city" className="block text-xs font-semibold text-slate-700">
                    City / District (optional)
                  </label>
                  <input
                    id="sos-city"
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Bengaluru, Davangere"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Location Section: GPS Detection + Google Maps / Offline Map Selection + Manual Address + Confirm */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">{t.sos.locationTitle}</h2>
              <p className="text-xs text-slate-500 mt-0.5">{t.sos.locationPinHint}</p>
            </div>
            <button
              type="button"
              onClick={() => void runGpsDetection(false)}
              disabled={geoStatus === 'requesting' || geoStatus === 'denied'}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold text-sm shrink-0 cursor-pointer"
            >
              {geoStatus === 'requesting' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Navigation className="w-4 h-4" />
              )}
              <span>
                {geoStatus === 'requesting'
                  ? t.sos.locationRequesting
                  : t.sos.shareLocationBtn}
              </span>
            </button>
          </div>

          <div
            className={`rounded-xl border px-4 py-3 text-xs sm:text-sm font-medium flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${geoBanner.cls}`}
          >
            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{geoBanner.text}</span>
            </div>
            {(geoStatus === 'timeout' || geoStatus === 'unavailable') && (
              <button
                type="button"
                onClick={() => void runGpsDetection(false)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-orange-300 hover:bg-orange-100 text-orange-950 text-xs font-semibold shrink-0 cursor-pointer self-start sm:self-auto"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{t.sos.locationRetryBtn}</span>
              </button>
            )}
          </div>

          {geoStatus === 'denied' && (
            <div className="rounded-xl border border-orange-300 bg-orange-50/70 p-4 space-y-2.5 text-xs text-orange-950">
              <div className="flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-orange-700 shrink-0 mt-0.5" />
                <p className="leading-relaxed">{t.sos.locationDeniedInstructions}</p>
              </div>
              <button
                type="button"
                onClick={() => void handleRecheckPermission()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-orange-300 hover:bg-orange-100 text-orange-950 text-xs font-semibold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{t.sos.locationCheckPermissionBtn}</span>
              </button>
            </div>
          )}

          <GoogleMapsLocationPicker
            apiKey={mapsApiKey}
            language={language}
            t={t}
            selectedPosition={selectedCoords}
            onSelectLocation={handleMapSelectLocation}
            sectorPin={sectorPin}
            onSelectSectorPin={handleOfflineSectorPinMove}
            deviceLocation={deviceLocation}
            onMapsErrorStateChange={setMapsError}
            shouldPanCounter={panCounter}
            fetchFn={authorizedFetch}
          />

          {(selectedCoords || sectorPin || isReverseGeocoding || reverseGeocodeError) && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs sm:text-sm">
              {selectedCoords && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-600">
                    {t.sos.locationDetectedCoords}:
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {selectedCoords.lat.toFixed(6)}, {selectedCoords.lng.toFixed(6)}
                    {gpsAccuracyMeters !== null ? ` (±${gpsAccuracyMeters} m)` : ''}
                  </span>
                </div>
              )}

              {!selectedCoords && sectorPin && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-600">Offline Sector Pin:</span>
                  <span className="font-medium text-slate-900">
                    {sector || 'Sector Selected'} ({sectorPin.x}%, {sectorPin.y}%)
                  </span>
                </div>
              )}

              {isReverseGeocoding && (
                <div className="flex items-center gap-2 text-teal-700 font-medium">
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  <span>{t.sos.locationReverseGeocoding}</span>
                </div>
              )}

              {!isReverseGeocoding && detectedAddress && (
                <div className="space-y-0.5">
                  <span className="font-semibold text-slate-600 block">
                    {t.sos.locationDetectedAddress}:
                  </span>
                  <span className="text-slate-900 font-medium">{detectedAddress}</span>
                </div>
              )}

              {reverseGeocodeError && (
                <p className="text-xs font-medium text-orange-800">{reverseGeocodeError}</p>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="sos-area" className="block text-sm font-semibold text-slate-800">
              {t.sos.locationAreaLabel} *
            </label>
            <input
              id="sos-area"
              type="text"
              value={locationLabel}
              onChange={(e) => {
                setLocationLabel(e.target.value);
                setLocationConfirmed(false);
                if (!selectedCoords && !sectorPin) {
                  setLocationSource('manual_address');
                }
                if (e.target.value.trim().length >= 3) {
                  setErrors((prev) => {
                    const copy = { ...prev };
                    delete copy.location;
                    return copy;
                  });
                }
              }}
              placeholder={t.sos.locationAddressPlaceholder}
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
            {(geoStatus === 'denied' ||
              geoStatus === 'insecure' ||
              geoStatus === 'unavailable' ||
              geoStatus === 'timeout' ||
              geoStatus === 'unsupported' ||
              geoStatus === 'offline' ||
              mapsError) && (
              <p className="text-xs text-slate-600">{t.sos.locationManualFallbackHint}</p>
            )}
            {errors.location && (
              <p className="text-xs font-medium text-red-600">{errors.location}</p>
            )}
          </div>

          {hasLocationInput && (
            <div
              className={`rounded-xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                locationConfirmed
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                  : 'border-slate-200 bg-slate-50 text-slate-900'
              }`}
            >
              {locationConfirmed ? (
                <>
                  <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>{t.sos.locationConfirmedBadge}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLocationConfirmed(false)}
                    className="text-xs font-semibold text-emerald-800 hover:text-emerald-950 underline cursor-pointer self-start sm:self-auto"
                  >
                    {t.sos.locationChangeBtn}
                  </button>
                </>
              ) : (
                <>
                  <p className="text-xs text-slate-700 font-medium">
                    {locationLabel.trim() ||
                      detectedAddress.trim() ||
                      (selectedCoords
                        ? `${selectedCoords.lat.toFixed(5)}, ${selectedCoords.lng.toFixed(5)}`
                        : sector)}
                  </p>
                  <button
                    type="button"
                    onClick={handleConfirmSelectedLocation}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B192C] hover:bg-[#132946] text-white text-xs font-semibold cursor-pointer shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{t.sos.locationConfirmBtn}</span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {submitError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
            {submitError}
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <p className="text-xs text-slate-500 max-w-md">{t.prototypeDisclaimerBody}</p>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-bold text-base shadow-sm min-h-[56px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 shrink-0"
          >
            {isSubmitting ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <AlertCircle className="w-5 h-5" />
            )}
            <span>{isSubmitting ? t.sos.submitting : t.sos.submitSosBtn}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
