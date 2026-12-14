import React, { useEffect, useRef, useState } from 'react';
import {
  Languages,
  Mic,
  Play,
  Send,
  Square,
  Volume2,
} from 'lucide-react';
import { useRelief } from '../context/ReliefContext';
import type { Language, VoiceNoteMessage } from '../types';

const SPEECH_LANG_MAP: Record<Language, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  kn: 'kn-IN',
};

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const base64 = result.split(',')[1] || '';
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export function VoiceNotesPage() {
  const {
    t,
    language,
    authUser,
    authorizedFetch,
    requests,
    voiceNotes,
    refreshVoiceNotes,
    addVoiceNote,
    updateVoiceNoteTranslation,
    addToast,
  } = useRelief();

  const [linkedRequestId, setLinkedRequestId] = useState<string>(
    requests[0]?.id || ''
  );
  const [originalLanguage, setOriginalLanguage] = useState<Language>('kn');
  const [targetLanguage, setTargetLanguage] = useState<Language>(language);
  const [transcript, setTranscript] = useState('');

  const [isRecording, setIsRecording] = useState(false);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [translatingId, setTranslatingId] = useState<string | null>(null);
  const [playingTtsId, setPlayingTtsId] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    void refreshVoiceNotes();
  }, [refreshVoiceNotes]);

  useEffect(() => {
    if (!linkedRequestId && requests[0]?.id) {
      setLinkedRequestId(requests[0].id);
    }
  }, [requests, linkedRequestId]);

  const startRecording = async () => {
    setMicError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMicError(t.voiceNotes.micPermissionError);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        const url = URL.createObjectURL(blob);
        setRecordedBlob(blob);
        setRecordedAudioUrl(url);
        stream.getTracks().forEach((tr) => tr.stop());
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setMicError(t.voiceNotes.micPermissionError);
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
  };

  const handleTranscribeRecording = async () => {
    if (!recordedBlob || isTranscribing) return;
    setIsTranscribing(true);
    try {
      const audioBase64 = await blobToBase64(recordedBlob);
      const resp = await authorizedFetch('/api/ai/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64,
          mimeType: recordedBlob.type || 'audio/webm',
          language: originalLanguage,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Transcription unavailable');
      }
      if (data.transcript) {
        setTranscript(data.transcript);
      }
    } catch (err: unknown) {
      addToast(err instanceof Error ? err.message : 'Transcription error', 'error');
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleSendNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transcript.trim() || !linkedRequestId || isSending) return;
    setIsSending(true);

    const translations: Partial<Record<Language, string>> = {};
    if (originalLanguage !== targetLanguage) {
      try {
        const resp = await authorizedFetch('/api/ai/translate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: transcript.trim(),
            sourceLanguage: originalLanguage,
            targetLanguage,
          }),
        });
        const data = await resp.json();
        if (resp.ok && data.translatedText) {
          translations[targetLanguage] = data.translatedText;
        } else if (!resp.ok) {
          addToast(data.error || 'Translation error', 'error');
        }
      } catch {
        addToast('Translation service error', 'error');
      }
    }

    try {
      await addVoiceNote({
        requestId: linkedRequestId,
        originalLanguage,
        originalTranscript: transcript.trim(),
        translations,
        audioDataUrl: recordedAudioUrl || undefined,
      });

      setTranscript('');
      setRecordedAudioUrl(null);
      setRecordedBlob(null);
    } catch (err: unknown) {
      addToast(err instanceof Error ? err.message : 'Unable to save voice note', 'error');
    } finally {
      setIsSending(false);
    }
  };

  const handleTranslateExisting = async (note: VoiceNoteMessage) => {
    if (note.originalLanguage === targetLanguage || translatingId === note.id) return;
    setTranslatingId(note.id);
    try {
      const resp = await authorizedFetch('/api/ai/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: note.originalTranscript,
          sourceLanguage: note.originalLanguage,
          targetLanguage,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Translation failed');
      }
      if (data.translatedText) {
        await updateVoiceNoteTranslation(note.id, targetLanguage, data.translatedText);
      }
    } catch (err: unknown) {
      addToast(err instanceof Error ? err.message : 'Translation failed', 'error');
    } finally {
      setTranslatingId(null);
    }
  };

  const playSpeech = async (id: string, text: string, lang: Language) => {
    setPlayingTtsId(id);
    try {
      const resp = await authorizedFetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, language: lang }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { audioBase64?: string };
        if (data.audioBase64) {
          const audio = new Audio(`data:audio/wav;base64,${data.audioBase64}`);
          audio.onended = () => setPlayingTtsId(null);
          audio.onerror = () => setPlayingTtsId(null);
          await audio.play();
          return;
        }
      }
    } catch {
      // fallback to browser speechSynthesis
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = SPEECH_LANG_MAP[lang];
      utter.onend = () => setPlayingTtsId(null);
      utter.onerror = () => setPlayingTtsId(null);
      window.speechSynthesis.speak(utter);
    } else {
      setPlayingTtsId(null);
      addToast(t.voiceNotes.noAudioNotice, 'info');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            {t.voiceNotes.title}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 max-w-3xl">
            {t.voiceNotes.subtitle}
          </p>
        </div>

        {/* Rescue Team Preferred Language Selector */}
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 flex items-center gap-2.5 shrink-0">
          <Languages className="w-4 h-4 text-teal-700" />
          <label htmlFor="vn-target-lang" className="text-xs font-semibold text-teal-950">
            {t.voiceNotes.targetLanguageLabel}:
          </label>
          <select
            id="vn-target-lang"
            value={targetLanguage}
            onChange={(e) => setTargetLanguage(e.target.value as Language)}
            className="rounded-lg border border-teal-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-900 focus:outline-none"
          >
            <option value="en">{t.languages.en}</option>
            <option value="hi">{t.languages.hi}</option>
            <option value="kn">{t.languages.kn}</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Composer & Recorder */}
        <form
          onSubmit={(e) => void handleSendNote(e)}
          className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <h2 className="text-lg font-bold text-slate-900">{t.voiceNotes.composerTitle}</h2>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              {t.voiceNotes.linkedRequest}
            </label>
            <select
              value={linkedRequestId}
              onChange={(e) => setLinkedRequestId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {requests.length === 0 ? (
                <option value="">{t.common.noResults}</option>
              ) : (
                requests.map((req) => (
                  <option key={req.id} value={req.id}>
                    {req.id} — {req.citizenName}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                {t.voiceNotes.senderRoleLabel}
              </label>
              <div className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-800 truncate">
                {authUser?.name || t.voiceNotes.operatorSpeaker}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                {t.voiceNotes.originalLanguageLabel}
              </label>
              <select
                value={originalLanguage}
                onChange={(e) => setOriginalLanguage(e.target.value as Language)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900"
              >
                <option value="kn">{t.languages.kn}</option>
                <option value="hi">{t.languages.hi}</option>
                <option value="en">{t.languages.en}</option>
              </select>
            </div>
          </div>

          {/* Audio Recorder */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              {!isRecording ? (
                <button
                  type="button"
                  onClick={() => void startRecording()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <Mic className="w-4 h-4" />
                  <span>{t.voiceNotes.recordVoiceBtn}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopRecording}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                >
                  <Square className="w-4 h-4" />
                  <span>{t.voiceNotes.stopRecordingBtn}</span>
                </button>
              )}

              {isRecording && (
                <span className="text-xs font-semibold text-red-700">
                  {t.voiceNotes.recordingInProgress}
                </span>
              )}
            </div>

            {micError && <p className="text-xs text-red-600 font-medium">{micError}</p>}

            {recordedAudioUrl && (
              <div className="space-y-2 pt-1">
                <audio controls src={recordedAudioUrl} className="w-full h-9" />
                <button
                  type="button"
                  onClick={() => void handleTranscribeRecording()}
                  disabled={isTranscribing}
                  className="w-full py-2 rounded-lg border border-teal-300 bg-teal-50 hover:bg-teal-100 text-teal-900 text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {isTranscribing
                    ? t.voiceNotes.transcribing
                    : t.voiceNotes.transcribeAudioBtn}
                </button>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              {t.voiceNotes.transcriptLabel}
            </label>
            <textarea
              rows={4}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder={t.voiceNotes.transcriptPlaceholder}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <button
            type="submit"
            disabled={!transcript.trim() || !linkedRequestId || isSending}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-40 text-white text-sm font-semibold cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>{isSending ? t.voiceNotes.translating : t.voiceNotes.sendNoteBtn}</span>
          </button>
        </form>

        {/* Bilingual Preserved Voice Notes Feed */}
        <div className="lg:col-span-7 space-y-4">
          {voiceNotes.map((note) => {
            const translatedText =
              note.originalLanguage === targetLanguage
                ? note.originalTranscript
                : note.translations[targetLanguage];

            return (
              <div
                key={note.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div className="text-xs text-slate-600">
                    <span className="font-mono font-bold text-slate-900">{note.requestId}</span>
                    <span className="mx-1.5">·</span>
                    <span className="font-semibold text-slate-800">{note.senderName}</span>
                    <span className="mx-1.5">·</span>
                    <span>
                      {note.isDemoRecord ? t.common.demoRecordTag : t.common.userRecordTag}
                    </span>
                  </div>
                  <span className="text-xs font-mono text-slate-500">
                    {new Date(note.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>

                {/* Preserved Original Transcript */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-700">
                      {t.voiceNotes.originalMessageHeader} · {t.languages[note.originalLanguage]}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (note.audioDataUrl) {
                          const audio = new Audio(note.audioDataUrl);
                          void audio.play();
                        } else {
                          void playSpeech(
                            `orig-${note.id}`,
                            note.originalTranscript,
                            note.originalLanguage
                          );
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-800 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>
                        {playingTtsId === `orig-${note.id}`
                          ? t.voiceNotes.generatingTts
                          : t.voiceNotes.playOriginalAudio}
                      </span>
                    </button>
                  </div>
                  <p className="text-sm text-slate-900 leading-relaxed">{note.originalTranscript}</p>
                </div>

                {/* Translated Transcript */}
                <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-teal-900">
                      {t.voiceNotes.translatedMessageHeader} · {t.languages[targetLanguage]}
                    </span>

                    {translatedText ? (
                      <button
                        type="button"
                        onClick={() =>
                          void playSpeech(`tr-${note.id}`, translatedText, targetLanguage)
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-teal-300 bg-white hover:bg-teal-50 text-xs font-semibold text-teal-900 cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>
                          {playingTtsId === `tr-${note.id}`
                            ? t.voiceNotes.generatingTts
                            : t.voiceNotes.playTranslatedAudio}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleTranslateExisting(note)}
                        disabled={translatingId === note.id}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        <Languages className="w-3.5 h-3.5" />
                        <span>
                          {translatingId === note.id
                            ? t.voiceNotes.translating
                            : t.voiceNotes.translateBtn}
                        </span>
                      </button>
                    )}
                  </div>

                  {translatedText && (
                    <p className="text-sm text-slate-900 leading-relaxed">{translatedText}</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
