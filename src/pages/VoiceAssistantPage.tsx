import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  MapPin,
  Mic,
  MicOff,
  Send,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { UrgencyBadge } from '../components/StatusBadges';
import { useRelief } from '../context/ReliefContext';
import {
  AI_RETRYING_MESSAGE,
  GEMINI_RETRY_DELAYS_MS,
  HttpStatusError,
  RETRYABLE_HTTP_STATUSES,
  formatAssistantHttpError,
  withGeminiRetry,
} from '../lib/geminiRetry';
import { detectCurrentPosition } from '../lib/geolocation';
import type { AssistantExtractedData, Language, SOSRequest, UrgencyLevel } from '../types';

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [subIndex: number]: { transcript: string };
    };
  };
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getSpeechRecognitionCtor(): (new () => BrowserSpeechRecognition) | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

const SPEECH_LANG_MAP: Record<Language, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  kn: 'kn-IN',
};

export function VoiceAssistantPage() {
  const {
    t,
    language,
    setLanguage,
    authorizedFetch,
    createSOSRequest,
    navigate,
    setSelectedTrackingId,
    deviceLocation,
    setDeviceLocation,
    addToast,
  } = useRelief();

  const speechSupported = Boolean(getSpeechRecognitionCtor());
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const [inputMode, setInputMode] = useState<'voice' | 'text-form'>(
    speechSupported ? 'voice' : 'text-form'
  );
  const [listening, setListening] = useState(false);
  const [editableTranscript, setEditableTranscript] = useState('');
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [textInput, setTextInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [retryStatusMessage, setRetryStatusMessage] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const [messages, setMessages] = useState<ChatTurn[]>([
    {
      id: 'greet',
      role: 'assistant',
      text: t.voiceAssistant.greetingMessage,
    },
  ]);

  const [extracted, setExtracted] = useState<AssistantExtractedData>({
    citizenName: null,
    phone: null,
    peopleCount: null,
    description: null,
    injuries: null,
    hasChildren: null,
    hasElderly: null,
    hasDisabled: null,
    locationMentioned: null,
    urgency: 'High',
    summary: null,
    readyToConfirm: false,
    missingFields: [],
  });

  // Confirmation & fallback SOS fields
  const [citizenName, setCitizenName] = useState('');
  const [phone, setPhone] = useState('');
  const [manualAddress, setManualAddress] = useState('');
  const [fallbackPeopleCount, setFallbackPeopleCount] = useState(1);
  const [fallbackDescription, setFallbackDescription] = useState('');
  const [fallbackMedical, setFallbackMedical] = useState('');
  const [fallbackHasChildren, setFallbackHasChildren] = useState(false);
  const [fallbackHasElderly, setFallbackHasElderly] = useState(false);
  const [fallbackHasDisabled, setFallbackHasDisabled] = useState(false);

  const [confirmedAccurate, setConfirmedAccurate] = useState(false);
  const [locationShared, setLocationShared] = useState(Boolean(deviceLocation));
  const [detectedAddress, setDetectedAddress] = useState('');
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [locationDenied, setLocationDenied] = useState(false);
  const [isSubmittingSos, setIsSubmittingSos] = useState(false);
  const [sosSubmitError, setSosSubmitError] = useState<string | null>(null);
  const [submittedReq, setSubmittedReq] = useState<SOSRequest | null>(null);
  const [isPlayingTts, setIsPlayingTts] = useState(false);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const transcriptBufferRef = useRef('');
  const latestTranscriptRef = useRef('');
  const hasDispatchedSpeechRef = useRef(false);
  const isSendingRef = useRef(false);
  const retryAbortRef = useRef<AbortController | null>(null);
  const unmountedRef = useRef(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const lastSubmittedRef = useRef<{ text: string; source: 'voice' | 'text' | 'sample' } | null>(
    null
  );
  const fallbackEditedRef = useRef({
    people: false,
    description: false,
    medical: false,
    children: false,
    elderly: false,
    disabled: false,
  });

  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  const extractedRef = useRef(extracted);
  extractedRef.current = extracted;
  const languageRef = useRef(language);
  languageRef.current = language;
  const autoSpeakRef = useRef(autoSpeak);
  autoSpeakRef.current = autoSpeak;
  const locationSharedRef = useRef(locationShared);
  locationSharedRef.current = locationShared;
  const citizenNameRef = useRef(citizenName);
  citizenNameRef.current = citizenName;
  const phoneRef = useRef(phone);
  phoneRef.current = phone;
  const manualAddressRef = useRef(manualAddress);
  manualAddressRef.current = manualAddress;
  const detectedAddressRef = useRef(detectedAddress);
  detectedAddressRef.current = detectedAddress;

  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const ttsSequenceRef = useRef(0);

  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id === 'greet') {
        const next = [{ id: 'greet', role: 'assistant' as const, text: t.voiceAssistant.greetingMessage }];
        messagesRef.current = next;
        return next;
      }
      return prev;
    });
  }, [t.voiceAssistant.greetingMessage]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length, isSending]);

  const stopSpeaking = () => {
    ttsSequenceRef.current += 1;
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current.currentTime = 0;
      activeAudioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlayingTts(false);
  };

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      retryAbortRef.current?.abort();
      recognitionRef.current?.stop();
      if (activeAudioRef.current) {
        activeAudioRef.current.pause();
        activeAudioRef.current = null;
      }
      if (ttsSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [ttsSupported]);

  const speakText = async (text: string) => {
    const cleanText = text.trim();
    if (!cleanText) return;
    stopSpeaking();
    const seq = ttsSequenceRef.current;
    setIsPlayingTts(true);

    try {
      const resp = await authorizedFetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: cleanText, language: languageRef.current }),
      });
      if (unmountedRef.current || seq !== ttsSequenceRef.current) return;
      if (resp.ok) {
        const data = (await resp.json()) as { audioBase64?: string };
        if (data.audioBase64) {
          const audio = new Audio(`data:audio/wav;base64,${data.audioBase64}`);
          activeAudioRef.current = audio;
          audio.onended = () => {
            if (activeAudioRef.current === audio) activeAudioRef.current = null;
            if (!unmountedRef.current && seq === ttsSequenceRef.current) setIsPlayingTts(false);
          };
          audio.onerror = () => {
            if (activeAudioRef.current === audio) activeAudioRef.current = null;
            if (!unmountedRef.current && seq === ttsSequenceRef.current) setIsPlayingTts(false);
          };
          await audio.play();
          return;
        }
      }
    } catch {
      // fall through to browser speechSynthesis
    }

    if (unmountedRef.current || seq !== ttsSequenceRef.current) return;

    if (ttsSupported) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(cleanText);
        utter.lang = SPEECH_LANG_MAP[languageRef.current];
        utter.onend = () => {
          if (!unmountedRef.current && seq === ttsSequenceRef.current) setIsPlayingTts(false);
        };
        utter.onerror = () => {
          if (!unmountedRef.current && seq === ttsSequenceRef.current) setIsPlayingTts(false);
        };
        window.speechSynthesis.speak(utter);
      } catch {
        setIsPlayingTts(false);
      }
    } else {
      setIsPlayingTts(false);
    }
  };

  const sendToAssistant = async (
    userText: string,
    options: { source?: 'voice' | 'text' | 'sample' } = {}
  ) => {
    const trimmed = userText.trim();
    if (!trimmed || isSendingRef.current) return;

    const source = options.source ?? 'text';
    isSendingRef.current = true;
    setIsSending(true);
    setRetryStatusMessage(null);
    setAiError(null);
    lastSubmittedRef.current = { text: trimmed, source };

    const currentMessages = messagesRef.current;
    const lastTurn = currentMessages[currentMessages.length - 1];
    const alreadyHasSameLastUserTurn =
      lastTurn && lastTurn.role === 'user' && lastTurn.text.trim() === trimmed;

    const nextHistory: ChatTurn[] = alreadyHasSameLastUserTurn
      ? currentMessages
      : [
          ...currentMessages,
          {
            id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            role: 'user',
            text: trimmed,
          },
        ];

    if (!alreadyHasSameLastUserTurn) {
      messagesRef.current = nextHistory;
      setMessages(nextHistory);
    }

    const controller = new AbortController();
    retryAbortRef.current = controller;

    const knownContextData: AssistantExtractedData = {
      ...extractedRef.current,
      citizenName: citizenNameRef.current.trim() || extractedRef.current.citizenName || null,
      phone: phoneRef.current.trim() || extractedRef.current.phone || null,
      locationMentioned:
        manualAddressRef.current.trim() ||
        detectedAddressRef.current.trim() ||
        extractedRef.current.locationMentioned ||
        null,
    };

    try {
      const data = await withGeminiRetry(
        async () => {
          const attemptController = new AbortController();
          let timedOut = false;
          const onParentAbort = () => attemptController.abort();
          controller.signal.addEventListener('abort', onParentAbort, { once: true });
          const timeoutId = setTimeout(() => {
            timedOut = true;
            attemptController.abort();
          }, 30_000);

          let response: Response;
          try {
            response = await authorizedFetch('/api/ai/assistant', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'X-Client-Retry': '1',
              },
              signal: attemptController.signal,
              body: JSON.stringify({
                language: languageRef.current,
                locationShared: locationSharedRef.current,
                currentData: knownContextData,
                messages: nextHistory
                  .filter((m) => m.id !== 'greet')
                  .map((m) => ({ role: m.role, text: m.text })),
              }),
            });
          } catch (fetchErr: unknown) {
            if (timedOut) {
              throw new HttpStatusError(
                'AI assistant request timed out.',
                504,
                'TIMEOUT',
                true
              );
            }
            if (fetchErr instanceof Error && fetchErr.name === 'AbortError') {
              throw fetchErr;
            }
            throw new HttpStatusError(
              fetchErr instanceof Error ? fetchErr.message : 'Network error reaching AI assistant.',
              503,
              'NETWORK_ERROR',
              true
            );
          } finally {
            clearTimeout(timeoutId);
            controller.signal.removeEventListener('abort', onParentAbort);
          }

          const payload = (await response.json().catch(() => ({}))) as {
            reply?: string;
            extracted?: Partial<AssistantExtractedData>;
            error?: string;
            code?: string;
            retryable?: boolean;
            isQuotaExhausted?: boolean;
            retryAfterMs?: number;
          };

          if (!response.ok) {
            const serverRetryable =
              typeof payload.retryable === 'boolean'
                ? payload.retryable
                : RETRYABLE_HTTP_STATUSES.has(response.status);
            throw new HttpStatusError(
              payload.error || `Assistant request failed (${response.status})`,
              response.status,
              payload.code,
              serverRetryable,
              Boolean(payload.isQuotaExhausted),
              typeof payload.retryAfterMs === 'number' ? payload.retryAfterMs : undefined
            );
          }

          const reply = typeof payload.reply === 'string' ? payload.reply.trim() : '';
          if (!reply) {
            throw new HttpStatusError(
              'AI assistant did not return a valid reply.',
              502,
              'INVALID_AI_RESPONSE',
              true
            );
          }

          return {
            reply,
            extracted: payload.extracted,
          };
        },
        {
          delaysMs: GEMINI_RETRY_DELAYS_MS,
          signal: controller.signal,
          shouldRetry: (err) =>
            err instanceof HttpStatusError &&
            err.retryable === true &&
            !err.isQuotaExhausted &&
            RETRYABLE_HTTP_STATUSES.has(err.status),
          onRetry: () => {
            if (!unmountedRef.current) {
              setRetryStatusMessage(AI_RETRYING_MESSAGE);
            }
          },
        }
      );

      if (unmountedRef.current) return;

      setRetryStatusMessage(null);
      setAiError(null);
      lastSubmittedRef.current = null;
      if (source === 'voice') {
        setEditableTranscript('');
        transcriptBufferRef.current = '';
        latestTranscriptRef.current = '';
      } else if (source === 'text') {
        setTextInput('');
      }

      const assistantTurn: ChatTurn = {
        id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'assistant',
        text: data.reply,
      };
      const updatedHistory = [...messagesRef.current, assistantTurn];
      messagesRef.current = updatedHistory;
      setMessages(updatedHistory);

      if (autoSpeakRef.current) {
        void speakText(data.reply);
      }

      if (data.extracted) {
        const ext = data.extracted;
        const merged: AssistantExtractedData = {
          ...extractedRef.current,
          ...ext,
          citizenName: ext.citizenName || extractedRef.current.citizenName || null,
          phone: ext.phone || extractedRef.current.phone || null,
          peopleCount: ext.peopleCount ?? extractedRef.current.peopleCount ?? null,
          description: ext.description || extractedRef.current.description || null,
          injuries: ext.injuries ?? extractedRef.current.injuries ?? null,
          hasChildren:
            ext.hasChildren !== null && ext.hasChildren !== undefined
              ? ext.hasChildren
              : extractedRef.current.hasChildren,
          hasElderly:
            ext.hasElderly !== null && ext.hasElderly !== undefined
              ? ext.hasElderly
              : extractedRef.current.hasElderly,
          hasDisabled:
            ext.hasDisabled !== null && ext.hasDisabled !== undefined
              ? ext.hasDisabled
              : extractedRef.current.hasDisabled,
          locationMentioned: ext.locationMentioned || extractedRef.current.locationMentioned || null,
          urgency: (ext.urgency as UrgencyLevel) || extractedRef.current.urgency || 'High',
          summary: ext.summary || extractedRef.current.summary || null,
          readyToConfirm:
            typeof ext.readyToConfirm === 'boolean'
              ? ext.readyToConfirm
              : extractedRef.current.readyToConfirm,
          missingFields: Array.isArray(ext.missingFields)
            ? ext.missingFields
            : extractedRef.current.missingFields,
        };
        extractedRef.current = merged;
        setExtracted(merged);

        if (merged.citizenName && !citizenNameRef.current.trim()) {
          setCitizenName(merged.citizenName);
        }
        if (merged.phone && !phoneRef.current.trim()) {
          setPhone(merged.phone);
        }
        if (merged.locationMentioned && !manualAddressRef.current.trim()) {
          setManualAddress(merged.locationMentioned);
        }
        if (merged.peopleCount && !fallbackEditedRef.current.people) {
          setFallbackPeopleCount(merged.peopleCount);
        }
        if ((merged.description || merged.summary) && !fallbackEditedRef.current.description) {
          setFallbackDescription(merged.description || merged.summary || '');
        }
        if (merged.injuries && !fallbackEditedRef.current.medical) {
          setFallbackMedical(merged.injuries);
        }
        if (typeof merged.hasChildren === 'boolean' && !fallbackEditedRef.current.children) {
          setFallbackHasChildren(merged.hasChildren);
        }
        if (typeof merged.hasElderly === 'boolean' && !fallbackEditedRef.current.elderly) {
          setFallbackHasElderly(merged.hasElderly);
        }
        if (typeof merged.hasDisabled === 'boolean' && !fallbackEditedRef.current.disabled) {
          setFallbackHasDisabled(merged.hasDisabled);
        }
      }
    } catch (err: unknown) {
      if (
        unmountedRef.current ||
        (err instanceof Error && err.name === 'AbortError')
      ) {
        return;
      }

      setRetryStatusMessage(null);
      if (source === 'voice') {
        setEditableTranscript(trimmed);
        transcriptBufferRef.current = trimmed;
        latestTranscriptRef.current = trimmed;
      }

      if (err instanceof HttpStatusError) {
        setAiError(formatAssistantHttpError(err, languageRef.current));
      } else {
        setAiError(
          formatAssistantHttpError(
            {
              status: 503,
              message: err instanceof Error ? err.message : 'Unable to reach AI assistant.',
            },
            languageRef.current
          )
        );
      }
    } finally {
      retryAbortRef.current = null;
      isSendingRef.current = false;
      if (!unmountedRef.current) {
        setIsSending(false);
      }
    }
  };

  const startListening = () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor || listening || isSendingRef.current) return;
    stopSpeaking();
    setSpeechError(null);
    setAiError(null);
    transcriptBufferRef.current = '';
    latestTranscriptRef.current = '';
    hasDispatchedSpeechRef.current = false;

    try {
      const rec = new Ctor();
      rec.lang = SPEECH_LANG_MAP[language];
      rec.continuous = false;
      rec.interimResults = true;

      rec.onresult = (event) => {
        const segments: string[] = [];
        for (let i = 0; i < event.results.length; i += 1) {
          const piece = event.results[i]?.[0]?.transcript;
          if (piece) segments.push(piece);
        }
        const combined = segments.join(' ').replace(/\s+/g, ' ').trim();
        latestTranscriptRef.current = combined;
        transcriptBufferRef.current = combined;
        setEditableTranscript(combined);
      };

      rec.onerror = (ev) => {
        setSpeechError(`${t.voiceAssistant.speechErrorPrefix} ${ev.error}`);
        setListening(false);
      };

      rec.onend = () => {
        setListening(false);
        const captured = latestTranscriptRef.current.trim();
        if (captured && !hasDispatchedSpeechRef.current && !isSendingRef.current) {
          hasDispatchedSpeechRef.current = true;
          void sendToAssistant(captured, { source: 'voice' });
        }
      };

      recognitionRef.current = rec;
      rec.start();
      setListening(true);
    } catch (err: unknown) {
      setSpeechError(err instanceof Error ? err.message : 'Microphone failed to start');
      setListening(false);
    }
  };

  const stopListening = () => {
    recognitionRef.current?.stop();
    setListening(false);
  };

  const handleShareLocation = async () => {
    setSosSubmitError(null);
    if (locationDenied) {
      addToast(t.sos.locationDenied, 'error');
      return;
    }
    setIsDetectingLocation(true);
    try {
      const result = await detectCurrentPosition({ sessionDenied: locationDenied });
      if (!result.ok) {
        if (result.reason === 'denied') {
          setLocationDenied(true);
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
        return;
      }

      const coords = { lat: result.coords.lat, lng: result.coords.lng };
      setDeviceLocation(coords);
      setLocationShared(true);

      if (!result.offline) {
        try {
          const resp = await authorizedFetch(
            `/api/geocode/reverse?lat=${coords.lat}&lng=${coords.lng}&lang=${language}`
          );
          if (resp.status === 429) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          }
          if (resp.ok) {
            const data = (await resp.json()) as { address?: string };
            if (data.address) {
              setDetectedAddress(data.address);
              setManualAddress(data.address);
            }
          }
        } catch {
          // Coordinates still saved even if reverse lookup fails
        }
      }
      addToast(t.notifications.locationShared, 'success');
    } finally {
      setIsDetectingLocation(false);
    }
  };

  const buildReadBackText = () => {
    const people =
      inputMode === 'text-form' ? fallbackPeopleCount : extracted.peopleCount || 1;
    const loc =
      detectedAddress.trim() ||
      manualAddress.trim() ||
      extracted.locationMentioned?.trim() ||
      (deviceLocation ? 'GPS coordinates captured' : 'not yet provided');
    const injuries =
      inputMode === 'text-form'
        ? fallbackMedical.trim() || 'none reported'
        : extracted.injuries || 'none reported';
    const urgencyLabel = t.urgency[(extracted.urgency as UrgencyLevel) || 'High'];
    const summaryLine =
      inputMode === 'text-form'
        ? fallbackDescription.trim() || 'Flood emergency assistance requested'
        : extracted.summary || 'Flood emergency assistance requested';

    if (language === 'hi') {
      return `पुष्टि के लिए आपका सारांश: ${people} लोगों को सहायता चाहिए। गंभीरता स्तर: ${urgencyLabel}। चिकित्सा विवरण: ${injuries}। स्थान: ${loc}। फ़ोन: ${phone.trim() || 'अभी दर्ज नहीं'}। विवरण: ${summaryLine}। कृपया जांचें और SOS भेजने की पुष्टि करें।`;
    }
    if (language === 'kn') {
      return `ದೃಢೀಕರಣಕ್ಕಾಗಿ ನಿಮ್ಮ ಸಾರಾಂಶ: ${people} ಜನರಿಗೆ ರಕ್ಷಣೆ ಅಗತ್ಯವಿದೆ. ಗಂಭೀರತೆ: ${urgencyLabel}. ವೈದ್ಯಕೀಯ ಮಾಹಿತಿ: ${injuries}. ಸ್ಥಳ: ${loc}. ಫೋನ್: ${phone.trim() || 'ಇನ್ನೂ ನೀಡಿಲ್ಲ'}. ವಿವರ: ${summaryLine}. ದಯವಿಟ್ಟು ಪರಿಶೀಲಿಸಿ ಮತ್ತು SOS ಕಳುಹಿಸಲು ದೃಢೀಕರಿಸಿ.`;
    }
    return `Here is your collected SOS summary for confirmation. People needing rescue: ${people}. Urgency level: ${urgencyLabel}. Medical needs: ${injuries}. Location: ${loc}. Contact phone: ${phone.trim() || 'not provided yet'}. Summary: ${summaryLine}. Please confirm to send your SOS.`;
  };

  const handleConfirmSos = async () => {
    if (isSubmittingSos) return;
    setSosSubmitError(null);

    const digits = phone.replace(/\D/g, '');
    if (digits.length < 7) {
      setSosSubmitError(t.sos.errors.phoneInvalid);
      return;
    }

    const hasCoords = Boolean(deviceLocation);
    const resolvedManual =
      manualAddress.trim() || detectedAddress.trim() || extracted.locationMentioned?.trim() || '';
    if (!hasCoords && resolvedManual.length < 3) {
      setSosSubmitError(t.sos.errors.locationRequired);
      return;
    }

    const userMessages = messages
      .filter((m) => m.role === 'user')
      .map((m) => m.text.trim())
      .filter(Boolean)
      .join(' ');

    const finalPeople =
      inputMode === 'text-form' ? fallbackPeopleCount : extracted.peopleCount || 1;
    if (!Number.isFinite(finalPeople) || finalPeople < 1) {
      setSosSubmitError(t.sos.errors.peopleInvalid);
      return;
    }

    const finalDescription =
      inputMode === 'text-form'
        ? fallbackDescription.trim()
        : extracted.description?.trim() || extracted.summary?.trim() || userMessages;
    if (!finalDescription || finalDescription.length < 3) {
      setSosSubmitError(t.sos.errors.descriptionRequired);
      return;
    }

    const validUrgency: UrgencyLevel =
      extracted.urgency === 'Critical' ||
      extracted.urgency === 'High' ||
      extracted.urgency === 'Medium' ||
      extracted.urgency === 'Low'
        ? extracted.urgency
        : 'High';

    const resolvedAddress =
      resolvedManual ||
      (deviceLocation ? `${deviceLocation.lat.toFixed(5)}, ${deviceLocation.lng.toFixed(5)}` : '');

    const finalName = citizenName.trim() || extracted.citizenName?.trim() || undefined;
    const finalMedical =
      inputMode === 'text-form'
        ? fallbackMedical.trim() || undefined
        : extracted.injuries || undefined;

    setIsSubmittingSos(true);
    try {
      const created = await createSOSRequest({
        citizenName: finalName,
        phone: phone.trim(),
        peopleCount: finalPeople,
        description: finalDescription,
        medicalInfo: finalMedical,
        hasChildren:
          inputMode === 'text-form' ? fallbackHasChildren : Boolean(extracted.hasChildren),
        hasElderly:
          inputMode === 'text-form' ? fallbackHasElderly : Boolean(extracted.hasElderly),
        hasDisabled:
          inputMode === 'text-form' ? fallbackHasDisabled : Boolean(extracted.hasDisabled),
        preferredLanguage: language,
        urgency: validUrgency,
        aiSummary: extracted.summary || undefined,
        location: {
          label: resolvedAddress,
          address: resolvedAddress,
          sector: extracted.locationMentioned?.trim() || 'Voice Intake Area',
          x: 50,
          y: 50,
          lat: deviceLocation?.lat,
          lng: deviceLocation?.lng,
          source: deviceLocation ? 'gps' : 'manual_address',
          permissionGranted: Boolean(deviceLocation),
          isDeviceLocation: Boolean(deviceLocation),
        },
      });
      setSubmittedReq(created);
    } catch (err: unknown) {
      setSosSubmitError(
        err instanceof Error ? err.message : t.sos.errors.locationRequired
      );
    } finally {
      setIsSubmittingSos(false);
    }
  };

  const latestAssistantMsg =
    [...messages].reverse().find((m) => m.role === 'assistant')?.text || '';
  const hasUserSpokenOrTyped = messages.some((m) => m.role === 'user');
  const canSubmitConfirmation =
    confirmedAccurate &&
    (inputMode === 'text-form' || hasUserSpokenOrTyped || editableTranscript.trim().length > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            {t.voiceAssistant.title}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 max-w-3xl">
            {t.voiceAssistant.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label htmlFor="va-lang" className="text-xs font-semibold text-slate-600">
            {t.languageLabel}:
          </label>
          <select
            id="va-lang"
            value={language}
            onChange={(e) => setLanguage(e.target.value as Language)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
          >
            <option value="en">{t.languages.en}</option>
            <option value="hi">{t.languages.hi}</option>
            <option value="kn">{t.languages.kn}</option>
          </select>
        </div>
      </div>

      {/* Mode Switcher: Voice Assistant vs Normal Text SOS Form Fallback */}
      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 gap-1">
        <button
          type="button"
          onClick={() => setInputMode('voice')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer transition-colors ${
            inputMode === 'voice'
              ? 'bg-teal-600 text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Mic className="w-4 h-4" />
          <span>{t.voiceAssistant.voiceModeTab}</span>
        </button>
        <button
          type="button"
          onClick={() => setInputMode('text-form')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer transition-colors ${
            inputMode === 'text-form'
              ? 'bg-[#0B192C] text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>{t.voiceAssistant.textFallbackToggle}</span>
        </button>
      </div>

      {!speechSupported && inputMode === 'voice' && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-amber-950">
          <span>{t.voiceAssistant.micUnsupported}</span>
          <button
            type="button"
            onClick={() => setInputMode('text-form')}
            className="px-3.5 py-2 rounded-lg bg-[#0B192C] text-white text-xs font-semibold shrink-0 cursor-pointer"
          >
            {t.voiceAssistant.textFallbackToggle}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Voice + Editable Transcript OR Direct Text SOS Fallback */}
        <div className="lg:col-span-7 space-y-5">
          {inputMode === 'text-form' ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-lg font-bold text-slate-900">
                  {t.voiceAssistant.textFallbackToggle}
                </h2>
                <button
                  type="button"
                  onClick={() => navigate('sos')}
                  className="text-xs font-semibold text-teal-700 hover:text-teal-900 underline cursor-pointer"
                >
                  {t.nav.sos}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="va-fb-people" className="block text-xs font-semibold text-slate-700">
                    {t.sos.peopleCount}
                  </label>
                  <input
                    id="va-fb-people"
                    type="number"
                    min={1}
                    max={100}
                    value={fallbackPeopleCount}
                    onChange={(e) => {
                      fallbackEditedRef.current.people = true;
                      setFallbackPeopleCount(Math.max(1, Number(e.target.value) || 1));
                    }}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="va-fb-urgency" className="block text-xs font-semibold text-slate-700">
                    {t.sos.urgencyLabel}
                  </label>
                  <select
                    id="va-fb-urgency"
                    value={extracted.urgency || 'High'}
                    onChange={(e) =>
                      setExtracted((prev) => ({
                        ...prev,
                        urgency: e.target.value as UrgencyLevel,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    <option value="Critical">{t.urgency.Critical}</option>
                    <option value="High">{t.urgency.High}</option>
                    <option value="Medium">{t.urgency.Medium}</option>
                    <option value="Low">{t.urgency.Low}</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="va-fb-desc" className="block text-xs font-semibold text-slate-700">
                  {t.sos.description}
                </label>
                <textarea
                  id="va-fb-desc"
                  rows={3}
                  value={fallbackDescription}
                  onChange={(e) => {
                    fallbackEditedRef.current.description = true;
                    setFallbackDescription(e.target.value);
                  }}
                  placeholder={t.sos.descriptionPlaceholder}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="va-fb-med" className="block text-xs font-semibold text-slate-700">
                  {t.sos.medicalInfo}
                </label>
                <textarea
                  id="va-fb-med"
                  rows={2}
                  value={fallbackMedical}
                  onChange={(e) => {
                    fallbackEditedRef.current.medical = true;
                    setFallbackMedical(e.target.value);
                  }}
                  placeholder={t.sos.medicalInfoPlaceholder}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fallbackHasChildren}
                    onChange={(e) => {
                      fallbackEditedRef.current.children = true;
                      setFallbackHasChildren(e.target.checked);
                    }}
                    className="rounded border-slate-300 text-teal-600"
                  />
                  <span>{t.common.children}</span>
                </label>
                <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fallbackHasElderly}
                    onChange={(e) => {
                      fallbackEditedRef.current.elderly = true;
                      setFallbackHasElderly(e.target.checked);
                    }}
                    className="rounded border-slate-300 text-teal-600"
                  />
                  <span>{t.common.elderly}</span>
                </label>
                <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fallbackHasDisabled}
                    onChange={(e) => {
                      fallbackEditedRef.current.disabled = true;
                      setFallbackHasDisabled(e.target.checked);
                    }}
                    className="rounded border-slate-300 text-teal-600"
                  />
                  <span>{t.voiceAssistant.hasDisabledLabel}</span>
                </label>
              </div>
            </div>
          ) : (
            <>
              {/* Voice Controls & Editable Transcript Card */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
                <div className="flex flex-col sm:flex-row items-center gap-5">
                  <button
                    type="button"
                    disabled={!speechSupported || (!listening && isSending)}
                    onClick={listening ? stopListening : startListening}
                    aria-label={
                      listening ? t.voiceAssistant.stopListening : t.voiceAssistant.startListening
                    }
                    className={`w-20 h-20 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      listening
                        ? 'bg-red-600 hover:bg-red-700 text-white ring-8 ring-red-100'
                        : 'bg-teal-600 hover:bg-teal-700 text-white ring-8 ring-teal-50'
                    }`}
                  >
                    {listening ? <MicOff className="w-8 h-8" /> : <Mic className="w-8 h-8" />}
                  </button>

                  <div className="flex-1 text-center sm:text-left space-y-2">
                    <p className="text-sm font-semibold text-slate-900">
                      {!speechSupported
                        ? t.voiceAssistant.micUnsupported
                        : listening
                          ? t.voiceAssistant.micListening
                          : t.voiceAssistant.micReady}
                    </p>
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                      <button
                        type="button"
                        disabled={!speechSupported || listening || isSending}
                        onClick={startListening}
                        className="px-4 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-40 text-white text-sm font-semibold cursor-pointer"
                      >
                        {t.voiceAssistant.startListening}
                      </button>
                      <button
                        type="button"
                        disabled={!speechSupported || !listening}
                        onClick={stopListening}
                        className="px-4 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-40 text-white text-sm font-semibold cursor-pointer"
                      >
                        {t.voiceAssistant.stopListening}
                      </button>
                      <button
                        type="button"
                        onClick={() => void speakText(latestAssistantMsg)}
                        disabled={!latestAssistantMsg || isPlayingTts}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium cursor-pointer disabled:opacity-50"
                      >
                        <Volume2 className="w-4 h-4 text-teal-700" />
                        <span>{t.voiceAssistant.playLatestVoice}</span>
                      </button>
                      {isPlayingTts && (
                        <button
                          type="button"
                          onClick={stopSpeaking}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-red-300 bg-red-50 hover:bg-red-100 text-red-800 text-sm font-semibold cursor-pointer"
                        >
                          <Square className="w-3.5 h-3.5 fill-current" />
                          <span>Stop Speaking</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoSpeak}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setAutoSpeak(checked);
                        if (!checked && isPlayingTts) {
                          stopSpeaking();
                        }
                      }}
                      className="rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                    />
                    {autoSpeak ? (
                      <Volume2 className="w-4 h-4 text-teal-600" />
                    ) : (
                      <VolumeX className="w-4 h-4 text-slate-400" />
                    )}
                    <span>{t.voiceAssistant.speakResponseToggle}</span>
                  </label>

                  {speechError && (
                    <span className="text-xs font-medium text-red-600">{speechError}</span>
                  )}
                </div>

                {/* Editable Speech-to-Text Transcript Box */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="va-editable-transcript"
                      className="text-xs font-bold text-slate-700"
                    >
                      {t.voiceAssistant.editableTranscriptLabel}
                    </label>
                    <span className="text-[11px] text-slate-500">
                      {t.voiceAssistant.editableTranscriptHint}
                    </span>
                  </div>
                  <textarea
                    id="va-editable-transcript"
                    rows={3}
                    value={editableTranscript}
                    onChange={(e) => {
                      setEditableTranscript(e.target.value);
                      transcriptBufferRef.current = e.target.value;
                      latestTranscriptRef.current = e.target.value;
                    }}
                    placeholder={t.voiceAssistant.liveTranscriptEmpty}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={isSending || !editableTranscript.trim()}
                      onClick={() => void sendToAssistant(editableTranscript, { source: 'voice' })}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
                    >
                      {isSending ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      <span>{t.voiceAssistant.sendTranscriptBtn}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Conversation History + Quick Chat Input */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-slate-900">
                    {t.voiceAssistant.conversationHistory}
                  </h2>
                  <button
                    type="button"
                    onClick={() =>
                      void sendToAssistant(t.voiceAssistant.samplePromptText, { source: 'sample' })
                    }
                    disabled={isSending}
                    className="text-xs font-semibold text-teal-700 hover:text-teal-800 underline cursor-pointer disabled:opacity-40"
                  >
                    {t.voiceAssistant.trySampleBtn}
                  </button>
                </div>

                <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={`rounded-xl px-4 py-3 text-sm leading-relaxed ${
                        m.role === 'user'
                          ? 'bg-[#0B192C] text-white ml-8'
                          : 'bg-teal-50 border border-teal-200 text-slate-900 mr-8'
                      }`}
                    >
                      <p className="text-[11px] font-semibold opacity-75 mb-1">
                        {m.role === 'user' ? t.roles.citizen : 'ReliefMesh AI'}
                      </p>
                      <p>{m.text}</p>
                    </div>
                  ))}
                  {isSending && (
                    <div
                      role="status"
                      className="rounded-xl px-4 py-3 text-sm bg-slate-100 text-slate-700 mr-8 flex items-center gap-2"
                    >
                      <Loader2 className="w-4 h-4 animate-spin text-teal-700 shrink-0" />
                      <span>{retryStatusMessage || t.common.loading}</span>
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {aiError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-800 flex flex-wrap items-center justify-between gap-2"
                  >
                    <span className="flex-1 min-w-[200px]">{aiError}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      {lastSubmittedRef.current && !isSending && (
                        <button
                          type="button"
                          onClick={() => {
                            const last = lastSubmittedRef.current;
                            if (last) void sendToAssistant(last.text, { source: last.source });
                          }}
                          className="px-2.5 py-1 rounded bg-red-700 hover:bg-red-800 text-white font-semibold cursor-pointer"
                        >
                          Retry
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setInputMode('text-form')}
                        className="px-2.5 py-1 rounded border border-red-300 bg-white hover:bg-red-100 text-red-900 font-semibold cursor-pointer"
                      >
                        {t.voiceAssistant.textFallbackToggle}
                      </button>
                    </div>
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void sendToAssistant(textInput, { source: 'text' });
                  }}
                  className="flex gap-2 pt-2 border-t border-slate-100"
                >
                  <input
                    type="text"
                    value={textInput}
                    onChange={(e) => setTextInput(e.target.value)}
                    placeholder={t.voiceAssistant.textInputPlaceholder}
                    className="flex-1 rounded-xl border border-slate-300 px-4 py-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  <button
                    type="submit"
                    disabled={isSending || !textInput.trim()}
                    className="inline-flex items-center gap-1.5 px-5 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-40 text-white text-sm font-semibold cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>{t.voiceAssistant.sendMessageBtn}</span>
                  </button>
                </form>

                <p className="text-xs text-slate-500">
                  <span className="font-semibold">{t.voiceAssistant.samplePromptLabel}</span>{' '}
                  “{t.voiceAssistant.samplePromptText}”
                </p>
              </div>
            </>
          )}
        </div>

        {/* Right Column: Structured SOS Extraction, Read-Back & Explicit Confirmation */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-lg font-bold text-slate-900">
              {t.voiceAssistant.triageSummaryTitle}
            </h2>
            {extracted.urgency && (
              <UrgencyBadge urgency={(extracted.urgency as UrgencyLevel) || 'High'} />
            )}
          </div>

          {submittedReq ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 space-y-4">
              <div className="flex items-center gap-2 text-emerald-900 font-bold">
                <CheckCircle2 className="w-5 h-5" />
                <span>{t.voiceAssistant.submittedBanner}</span>
              </div>
              <p className="text-2xl font-mono font-bold text-slate-900">{submittedReq.id}</p>
              <p className="text-xs text-emerald-950 leading-relaxed">{t.sos.savedOnDeviceNote}</p>
              <button
                type="button"
                onClick={() => {
                  setSelectedTrackingId(submittedReq.id);
                  navigate('track');
                }}
                className="w-full py-3 rounded-xl bg-[#0B192C] hover:bg-[#132946] text-white font-semibold text-sm cursor-pointer"
              >
                {t.sos.trackNowBtn}
              </button>
            </div>
          ) : (
            <>
              <dl className="space-y-3 text-sm">
                <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                  <dt className="text-slate-500">{t.voiceAssistant.confirmNameLabel}</dt>
                  <dd className="font-medium text-slate-900 text-right">
                    {citizenName.trim() || extracted.citizenName || '—'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                  <dt className="text-slate-500">{t.voiceAssistant.confirmPhoneLabel}</dt>
                  <dd className="font-mono font-medium text-slate-900 text-right">
                    {phone.trim() || extracted.phone || '—'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                  <dt className="text-slate-500">{t.common.location}</dt>
                  <dd className="font-medium text-slate-900 text-right">
                    {manualAddress.trim() ||
                      detectedAddress.trim() ||
                      extracted.locationMentioned ||
                      (deviceLocation
                        ? `${deviceLocation.lat.toFixed(4)}, ${deviceLocation.lng.toFixed(4)}`
                        : '—')}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                  <dt className="text-slate-500">{t.common.people}</dt>
                  <dd className="font-mono font-semibold text-slate-900">
                    {inputMode === 'text-form'
                      ? fallbackPeopleCount
                      : extracted.peopleCount ?? '—'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                  <dt className="text-slate-500">{t.common.medical}</dt>
                  <dd className="font-medium text-slate-900 text-right">
                    {inputMode === 'text-form'
                      ? fallbackMedical || '—'
                      : extracted.injuries || '—'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                  <dt className="text-slate-500">{t.common.children}</dt>
                  <dd className="font-medium text-slate-900">
                    {inputMode === 'text-form'
                      ? fallbackHasChildren
                        ? t.common.yes
                        : t.common.no
                      : extracted.hasChildren === null || extracted.hasChildren === undefined
                        ? '—'
                        : extracted.hasChildren
                          ? t.common.yes
                          : t.common.no}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                  <dt className="text-slate-500">{t.common.elderly}</dt>
                  <dd className="font-medium text-slate-900">
                    {inputMode === 'text-form'
                      ? fallbackHasElderly
                        ? t.common.yes
                        : t.common.no
                      : extracted.hasElderly === null || extracted.hasElderly === undefined
                        ? '—'
                        : extracted.hasElderly
                          ? t.common.yes
                          : t.common.no}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                  <dt className="text-slate-500">{t.voiceAssistant.hasDisabledLabel}</dt>
                  <dd className="font-medium text-slate-900">
                    {inputMode === 'text-form'
                      ? fallbackHasDisabled
                        ? t.common.yes
                        : t.common.no
                      : extracted.hasDisabled === null || extracted.hasDisabled === undefined
                        ? '—'
                        : extracted.hasDisabled
                          ? t.common.yes
                          : t.common.no}
                  </dd>
                </div>
                <div className="space-y-1 pt-1">
                  <dt className="text-slate-500">{t.command.aiSummaryTitle}</dt>
                  <dd className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-slate-800 text-xs leading-relaxed">
                    {inputMode === 'text-form'
                      ? fallbackDescription.trim() || t.sos.descriptionPlaceholder
                      : extracted.summary || t.voiceAssistant.greetingMessage}
                  </dd>
                </div>
              </dl>

              {/* Read Collected Info Aloud Button */}
              <button
                type="button"
                onClick={() => void speakText(buildReadBackText())}
                disabled={isPlayingTts}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-teal-300 bg-teal-50 hover:bg-teal-100 text-teal-950 text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                <Volume2 className="w-4 h-4 text-teal-700" />
                <span>
                  {isPlayingTts
                    ? t.voiceAssistant.readingBackLabel
                    : t.voiceAssistant.readBackSummaryBtn}
                </span>
              </button>

              <div className="space-y-3 pt-2 border-t border-slate-100">
                <p className="text-xs font-bold text-slate-800">
                  {t.voiceAssistant.confirmPromptTitle}
                </p>

                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={`${t.voiceAssistant.confirmPhoneLabel} *`}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />

                <input
                  type="text"
                  value={citizenName}
                  onChange={(e) => setCitizenName(e.target.value)}
                  placeholder={`${t.voiceAssistant.confirmNameLabel} (${t.sos.citizenName})`}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />

                <button
                  type="button"
                  onClick={() => void handleShareLocation()}
                  disabled={isDetectingLocation || locationDenied}
                  className={`w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                    locationShared
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                      : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-800'
                  }`}
                >
                  <MapPin className="w-4 h-4" />
                  <span>
                    {isDetectingLocation
                      ? t.sos.locationRequesting
                      : locationShared
                        ? t.voiceAssistant.locationSharedTag
                        : t.voiceAssistant.confirmLocationBtn}
                  </span>
                </button>

                {locationDenied && (
                  <p className="text-xs text-orange-800 bg-orange-50 border border-orange-200 rounded-lg px-3 py-2">
                    {t.sos.locationDenied}
                  </p>
                )}

                <input
                  type="text"
                  value={manualAddress}
                  onChange={(e) => setManualAddress(e.target.value)}
                  placeholder={t.voiceAssistant.manualAddressPlaceholder}
                  aria-label={t.voiceAssistant.manualAddressLabel}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />

                {(detectedAddress || deviceLocation) && (
                  <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 space-y-0.5">
                    {deviceLocation && (
                      <p className="font-mono tabular-nums text-teal-800 font-semibold">
                        {deviceLocation.lat.toFixed(6)}, {deviceLocation.lng.toFixed(6)}
                      </p>
                    )}
                    {detectedAddress && <p>{detectedAddress}</p>}
                  </div>
                )}

                <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmedAccurate}
                    onChange={(e) => setConfirmedAccurate(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                  />
                  <span className="font-medium leading-relaxed">
                    {t.voiceAssistant.confirmPromptCheckbox}
                  </span>
                </label>

                {sosSubmitError && (
                  <p className="text-xs font-medium text-red-600">{sosSubmitError}</p>
                )}

                <button
                  type="button"
                  onClick={() => void handleConfirmSos()}
                  disabled={!canSubmitConfirmation || isSubmittingSos}
                  className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-40 text-white font-bold text-sm cursor-pointer"
                >
                  <AlertCircle className="w-4 h-4" />
                  <span>{isSubmittingSos ? t.sos.submitting : t.voiceAssistant.confirmSubmitSos}</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
