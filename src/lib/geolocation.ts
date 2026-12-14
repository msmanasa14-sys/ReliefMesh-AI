export type GeoPermissionState = 'granted' | 'prompt' | 'denied' | 'unsupported';

export type GeolocationFailureReason =
  | 'insecure_context'
  | 'unsupported'
  | 'denied'
  | 'timeout'
  | 'unavailable';

export interface DetectedCoordinates {
  lat: number;
  lng: number;
  accuracy?: number;
}

export type GeolocationDetectResult =
  | {
      ok: true;
      coords: DetectedCoordinates;
      offline: boolean;
    }
  | {
      ok: false;
      reason: GeolocationFailureReason;
      offline: boolean;
      rawMessage?: string;
    };

export function isDeviceOnline(): boolean {
  return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
}

export function isGeolocationSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    'geolocation' in navigator &&
    typeof navigator.geolocation?.getCurrentPosition === 'function'
  );
}

export function isSecureLocationContext(): boolean {
  if (typeof window === 'undefined') return true;
  if (window.isSecureContext === true) return true;
  const host = window.location?.hostname || '';
  const isLoopback = host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
  if (window.location?.protocol === 'https:' || isLoopback) {
    return window.isSecureContext !== false;
  }
  return false;
}

export async function queryGeolocationPermission(): Promise<GeoPermissionState> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.permissions ||
    typeof navigator.permissions.query !== 'function'
  ) {
    return 'unsupported';
  }
  try {
    const status = await navigator.permissions.query({
      name: 'geolocation' as PermissionName,
    });
    if (status.state === 'granted' || status.state === 'prompt' || status.state === 'denied') {
      return status.state;
    }
    return 'unsupported';
  } catch {
    return 'unsupported';
  }
}

export async function subscribeGeolocationPermission(
  onChange: (state: 'granted' | 'prompt' | 'denied') => void
): Promise<(() => void) | null> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.permissions ||
    typeof navigator.permissions.query !== 'function'
  ) {
    return null;
  }
  try {
    const status = await navigator.permissions.query({
      name: 'geolocation' as PermissionName,
    });
    const handler = () => {
      if (status.state === 'granted' || status.state === 'prompt' || status.state === 'denied') {
        onChange(status.state);
      }
    };
    status.addEventListener?.('change', handler);
    return () => {
      status.removeEventListener?.('change', handler);
    };
  } catch {
    return null;
  }
}

function getCurrentPositionPromise(options: PositionOptions): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

function mapPositionError(err: unknown): {
  reason: GeolocationFailureReason;
  rawMessage?: string;
} {
  const geoErr = err as { code?: number; message?: string; PERMISSION_DENIED?: number; TIMEOUT?: number } | null;
  const code = geoErr?.code;
  const rawMessage = typeof geoErr?.message === 'string' ? geoErr.message : undefined;
  if (code === 1) {
    return { reason: 'denied', rawMessage };
  }
  if (code === 3) {
    return { reason: 'timeout', rawMessage };
  }
  return { reason: 'unavailable', rawMessage };
}

function extractValidCoords(pos: GeolocationPosition): DetectedCoordinates | null {
  const lat = pos?.coords?.latitude;
  const lng = pos?.coords?.longitude;
  if (
    typeof lat !== 'number' ||
    typeof lng !== 'number' ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return null;
  }
  const accuracy =
    typeof pos.coords.accuracy === 'number' && Number.isFinite(pos.coords.accuracy)
      ? Math.round(pos.coords.accuracy)
      : undefined;
  return { lat, lng, accuracy };
}

export async function detectCurrentPosition(options?: {
  sessionDenied?: boolean;
  allowRecheckAfterDenial?: boolean;
}): Promise<GeolocationDetectResult> {
  const offline = !isDeviceOnline();

  if (!isSecureLocationContext()) {
    return { ok: false, reason: 'insecure_context', offline };
  }

  if (!isGeolocationSupported()) {
    return { ok: false, reason: 'unsupported', offline };
  }

  const permState = await queryGeolocationPermission();
  if (permState === 'denied') {
    return { ok: false, reason: 'denied', offline };
  }
  if (permState === 'unsupported' && options?.sessionDenied && !options?.allowRecheckAfterDenial) {
    return { ok: false, reason: 'denied', offline };
  }

  try {
    const pos = await getCurrentPositionPromise({
      enableHighAccuracy: true,
      timeout: 12000,
      maximumAge: 0,
    });
    const coords = extractValidCoords(pos);
    if (!coords) {
      return { ok: false, reason: 'unavailable', offline };
    }
    return { ok: true, coords, offline };
  } catch (primaryErr) {
    const primaryMapped = mapPositionError(primaryErr);
    if (primaryMapped.reason === 'denied') {
      return {
        ok: false,
        reason: 'denied',
        offline,
        rawMessage: primaryMapped.rawMessage,
      };
    }

    // Coarse / cached fallback if high-accuracy GPS timed out or was temporarily unavailable indoors
    try {
      const fallbackPos = await getCurrentPositionPromise({
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 30000,
      });
      const coords = extractValidCoords(fallbackPos);
      if (coords) {
        return { ok: true, coords, offline };
      }
      return {
        ok: false,
        reason: primaryMapped.reason,
        offline,
        rawMessage: primaryMapped.rawMessage,
      };
    } catch (fallbackErr) {
      const fallbackMapped = mapPositionError(fallbackErr);
      return {
        ok: false,
        reason: fallbackMapped.reason,
        offline,
        rawMessage: fallbackMapped.rawMessage || primaryMapped.rawMessage,
      };
    }
  }
}
