export const GEMINI_RETRY_DELAYS_MS = [1000, 2000, 4000] as const;

export const RETRYABLE_HTTP_STATUSES = new Set([503, 429, 500, 502, 504]);
export const NON_RETRYABLE_HTTP_STATUSES = new Set([400, 401, 403, 404, 422]);

export const AI_RETRYING_MESSAGE = 'Our AI assistant is temporarily busy. Please wait...';
export const AI_UNAVAILABLE_MESSAGE =
  'The AI assistant is temporarily unavailable. Please try again shortly. If this is an emergency, contact emergency services.';

export interface GeminiErrorInfo {
  status: number;
  code: string;
  message: string;
  retryable: boolean;
  isQuotaExhausted?: boolean;
  retryAfterMs?: number;
}

export class HttpStatusError extends Error {
  status: number;
  code?: string;
  retryable?: boolean;
  isQuotaExhausted?: boolean;
  retryAfterMs?: number;

  constructor(
    message: string,
    status: number,
    code?: string,
    retryable?: boolean,
    isQuotaExhausted?: boolean,
    retryAfterMs?: number
  ) {
    super(message);
    this.name = 'HttpStatusError';
    this.status = status;
    this.code = code;
    this.retryable = retryable;
    this.isQuotaExhausted = isQuotaExhausted;
    this.retryAfterMs = retryAfterMs;
  }
}

function tryParseJsonMessage(raw: string): { code?: number; status?: string; message?: string } | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('{')) return null;
  try {
    const parsed = JSON.parse(trimmed) as {
      error?: { code?: number; status?: string; message?: string };
      code?: number;
      status?: string;
      message?: string;
    };
    if (parsed.error && typeof parsed.error === 'object') {
      return parsed.error;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function extractRetryAfterMs(message: string): number | undefined {
  const secMatch = message.match(/retry in\s+(\d+(?:\.\d+)?)\s*s/i);
  if (secMatch) {
    const ms = Math.ceil(Number(secMatch[1]) * 1000);
    if (Number.isFinite(ms) && ms > 0) return ms;
  }
  return undefined;
}

export function isQuotaExhaustionMessage(message: string): boolean {
  if (/requests per minute|per minute limit|\brpm\b|retry in\s+\d+(?:\.\d+)?\s*s\b/i.test(message)) {
    return false;
  }
  return /requests per day|free_tier_requests|limit:\s*0\b|retry in\s+\d+\s*h|daily quota/i.test(
    message
  );
}

export function sanitizePublicErrorMessage(message: string): string {
  return message
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED_KEY]')
    .replace(/Bearer\s+[0-9A-Za-z._-]+/gi, 'Bearer [REDACTED]')
    .trim();
}

export function extractGeminiErrorInfo(err: unknown): GeminiErrorInfo {
  if (err instanceof HttpStatusError) {
    const retryable =
      typeof err.retryable === 'boolean'
        ? err.retryable
        : RETRYABLE_HTTP_STATUSES.has(err.status);
    return {
      status: err.status,
      code: err.code || (retryable ? 'TRANSIENT_ERROR' : 'REQUEST_ERROR'),
      message: sanitizePublicErrorMessage(err.message),
      retryable,
      isQuotaExhausted: err.isQuotaExhausted,
      retryAfterMs: err.retryAfterMs,
    };
  }

  const anyErr = err as {
    name?: unknown;
    status?: unknown;
    statusCode?: unknown;
    code?: unknown;
    message?: unknown;
    response?: { status?: unknown };
  } | null;

  const rawMessage =
    typeof anyErr?.message === 'string'
      ? anyErr.message
      : err instanceof Error
        ? err.message
        : String(err || 'AI service error');

  const embedded = tryParseJsonMessage(rawMessage);
  const cleanMessageRaw =
    typeof embedded?.message === 'string' && embedded.message.trim()
      ? embedded.message.trim()
      : rawMessage;

  let status = 500;
  if (typeof anyErr?.status === 'number' && anyErr.status >= 400) {
    status = anyErr.status;
  } else if (typeof anyErr?.statusCode === 'number' && anyErr.statusCode >= 400) {
    status = anyErr.statusCode;
  } else if (typeof anyErr?.response?.status === 'number' && anyErr.response.status >= 400) {
    status = anyErr.response.status;
  } else if (typeof embedded?.code === 'number' && embedded.code >= 400) {
    status = embedded.code;
  } else if (
    anyErr?.name === 'TimeoutError' ||
    /\b504\b|DEADLINE_EXCEEDED|timed out|request timeout/i.test(rawMessage)
  ) {
    status = 504;
  } else if (/\b503\b|UNAVAILABLE|high demand/i.test(rawMessage)) {
    status = 503;
  } else if (/\b429\b|RESOURCE_EXHAUSTED|Too Many Requests|quota/i.test(rawMessage)) {
    status = 429;
  } else if (/\b401\b|UNAUTHENTICATED/i.test(rawMessage)) {
    status = 401;
  } else if (/\b403\b|PERMISSION_DENIED/i.test(rawMessage)) {
    status = 403;
  } else if (/\b404\b|NOT_FOUND/i.test(rawMessage)) {
    status = 404;
  } else if (/\b400\b|INVALID_ARGUMENT|API_KEY_INVALID/i.test(rawMessage)) {
    status = 400;
  }

  const quotaExhausted = status === 429 && isQuotaExhaustionMessage(cleanMessageRaw);
  const retryAfterMs = status === 429 && !quotaExhausted ? extractRetryAfterMs(cleanMessageRaw) : undefined;

  const code =
    quotaExhausted
      ? 'QUOTA_EXHAUSTED'
      : typeof embedded?.status === 'string' && embedded.status
        ? embedded.status
        : typeof anyErr?.code === 'string' && anyErr.code
          ? anyErr.code
          : status === 504
            ? 'TIMEOUT'
            : status === 503
              ? 'UNAVAILABLE'
              : status === 429
                ? 'RESOURCE_EXHAUSTED'
                : status === 401 || status === 403
                  ? 'AUTH_ERROR'
                  : status === 400
                    ? 'INVALID_ARGUMENT'
                    : status === 404
                      ? 'NOT_FOUND'
                      : 'INTERNAL';

  const retryable =
    !NON_RETRYABLE_HTTP_STATUSES.has(status) &&
    !quotaExhausted &&
    RETRYABLE_HTTP_STATUSES.has(status);

  return {
    status,
    code,
    message: sanitizePublicErrorMessage(cleanMessageRaw),
    retryable,
    isQuotaExhausted: quotaExhausted,
    retryAfterMs,
  };
}

export function formatAssistantHttpError(
  info: { status: number; code?: string; message?: string; isQuotaExhausted?: boolean },
  language: 'en' | 'hi' | 'kn' = 'en'
): string {
  const { status, code, isQuotaExhausted } = info;

  if (status === 400) {
    if (language === 'hi') {
      return 'संदेश प्रारूप अमान्य था। कृपया छोटा स्पष्ट संदेश लिखें या नीचे टेक्स्ट SOS फॉर्म का उपयोग करें।';
    }
    if (language === 'kn') {
      return 'ಸಂದೇಶದ ಸ್ವರೂಪ ಅಮಾನ್ಯವಾಗಿದೆ. ದಯವಿಟ್ಟು ಸ್ಪಷ್ಟ ಸಂದೇಶ ಕಳುಹಿಸಿ ಅಥವಾ ಕೆಳಗಿನ ಪಠ್ಯ SOS ಅರ್ಜಿಯನ್ನು ಬಳಸಿ.';
    }
    return 'The request could not be processed (HTTP 400). Please rephrase your message or switch to the Text SOS Form.';
  }

  if (status === 401 || status === 403) {
    if (language === 'hi') {
      return 'AI सेवा प्रमाणीकरण उपलब्ध नहीं है। कृपया तुरंत नीचे टेक्स्ट SOS फॉर्म से अपना SOS भेजें।';
    }
    if (language === 'kn') {
      return 'AI ಸೇವೆಯ ದೃಢೀಕರಣ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ತಕ್ಷಣ ಪಠ್ಯ SOS ಅರ್ಜಿಯನ್ನು ಬಳಸಿ SOS ಸಲ್ಲಿಸಿ.';
    }
    return 'AI service authorization is currently unavailable. Please use the Text SOS Form to submit your emergency immediately.';
  }

  if (status === 404) {
    if (language === 'hi') {
      return 'AI मॉडल अभी उपलब्ध नहीं है। कृपया नीचे टेक्स्ट SOS फॉर्म से अपना अनुरोध भेजें।';
    }
    if (language === 'kn') {
      return 'AI ಮಾದರಿ ಪ್ರಸ್ತುತ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ಪಠ್ಯ SOS ಅರ್ಜಿಯ ಮೂಲಕ ನಿಮ್ಮ ವಿನಂತಿಯನ್ನು ಸಲ್ಲಿಸಿ.';
    }
    return 'The configured AI assistant model is unavailable. Please use the Text SOS Form to submit your SOS.';
  }

  if (status === 429) {
    if (isQuotaExhausted || code === 'QUOTA_EXHAUSTED') {
      if (language === 'hi') {
        return 'AI सेवा की वर्तमान उपयोग सीमा पूरी हो गई है। आपकी बातचीत सुरक्षित है — कृपया "टेक्स्ट SOS फॉर्म" से तुरंत SOS जमा करें।';
      }
      if (language === 'kn') {
        return 'AI ಸೇವೆಯ ಬಳಕೆಯ ಮಿತಿ ಮುಗಿದಿದೆ. ನಿಮ್ಮ ಸಂಭಾಷಣೆ ಉಳಿಸಲಾಗಿದೆ — ದಯವಿಟ್ಟು "ಪಠ್ಯ SOS ಅರ್ಜಿ" ಮೂಲಕ ತಕ್ಷಣ SOS ಸಲ್ಲಿಸಿ.';
      }
      return 'AI service quota limit has been reached. Your conversation is preserved — please use the Text SOS Form or Retry shortly.';
    }
    if (language === 'hi') {
      return 'बहुत अधिक अनुरोध भेजे गए हैं। कुछ सेकंड रुककर "पुनः प्रयास करें" दबाएं या टेक्स्ट SOS फॉर्म उपयोग करें।';
    }
    if (language === 'kn') {
      return 'ಹೆಚ್ಚು ವಿನಂತಿಗಳು ಬಂದಿವೆ. ಕೆಲವು ಕ್ಷಣಗಳ ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ ಅಥವಾ ಪಠ್ಯ SOS ಅರ್ಜಿ ಬಳಸಿ.';
    }
    return 'AI rate limit reached due to high request volume. Please wait a moment and click Retry, or use the Text SOS Form.';
  }

  if (status === 504) {
    if (language === 'hi') {
      return 'AI उत्तर देने में बहुत समय लगा। कृपया "पुनः प्रयास करें" दबाएं या टेक्स्ट SOS फॉर्म से SOS भेजें।';
    }
    if (language === 'kn') {
      return 'AI ಪ್ರತಿಕ್ರಿಯಿಸಲು ಹೆಚ್ಚು ಸಮಯ ತೆಗೆದುಕೊಂಡಿತು. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ ಅಥವಾ ಪಠ್ಯ SOS ಅರ್ಜಿಯನ್ನು ಬಳಸಿ.';
    }
    return 'The AI assistant request timed out. Please click Retry or switch to the Text SOS Form.';
  }

  if (language === 'hi') {
    return 'AI सहायक अभी अस्थायी रूप से व्यस्त या अनुपलब्ध है। आपकी बातचीत सुरक्षित है — कृपया पुनः प्रयास करें या टेक्स्ट SOS फॉर्म से SOS भेजें।';
  }
  if (language === 'kn') {
    return 'AI ಸಹಾಯಕ ತಾತ್ಕಾಲಿಕವಾಗಿ ಲಭ್ಯವಿಲ್ಲ. ನಿಮ್ಮ ಸಂಭಾಷಣೆ ಉಳಿಸಲಾಗಿದೆ — ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ ಅಥವಾ ಪಠ್ಯ SOS ಅರ್ಜಿ ಬಳಸಿ.';
  }
  return AI_UNAVAILABLE_MESSAGE;
}

export function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new DOMException('Aborted', 'AbortError'));
  }
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export interface RetryOptions {
  delaysMs?: readonly number[];
  shouldRetry?: (err: unknown) => boolean;
  onRetry?: (info: {
    attempt: number;
    maxRetries: number;
    delayMs: number;
    error: unknown;
  }) => void;
  signal?: AbortSignal;
}

export async function withGeminiRetry<T>(
  operation: (attempt: number) => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const delaysMs = options.delaysMs ?? GEMINI_RETRY_DELAYS_MS;
  const shouldRetry =
    options.shouldRetry ?? ((err: unknown) => extractGeminiErrorInfo(err).retryable);

  let attempt = 0;
  while (true) {
    if (options.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    try {
      return await operation(attempt);
    } catch (err: unknown) {
      if (
        err instanceof Error &&
        (err.name === 'AbortError' || options.signal?.aborted)
      ) {
        throw err;
      }

      const retryIndex = attempt;
      if (retryIndex >= delaysMs.length || !shouldRetry(err)) {
        throw err;
      }

      const baseDelayMs = delaysMs[retryIndex];
      const info = extractGeminiErrorInfo(err);
      const delayMs =
        delaysMs === GEMINI_RETRY_DELAYS_MS &&
        typeof info.retryAfterMs === 'number' &&
        info.retryAfterMs > baseDelayMs
          ? Math.min(15_000, info.retryAfterMs)
          : baseDelayMs;
      options.onRetry?.({
        attempt: retryIndex + 1,
        maxRetries: delaysMs.length,
        delayMs,
        error: err,
      });

      await sleepWithAbort(delayMs, options.signal);
      attempt += 1;
    }
  }
}
