import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { ArrowUp, Mic, Trash2, X, Zap } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { useReducedMotion } from 'motion/react';
import { AiRecorder } from '@/components/ui/tweenly-ai-recorder';
import { api, type AssistantCard } from '@/lib/api';
import { DEFAULT_MATCH_ID } from '@/routes/pages';
import { useAppSelector } from '@/store/hooks';
import { OPEN_ASSISTANT } from '@/ui/assistant/open';
import { TypingIndicator } from '@/ui/typing-indicator';
import { AssistantCardView } from './components/AssistantCardView';
import { BURST_PATH } from './lib/burst';
import { useFlowerBurst } from './hooks/useFlowerBurst';

interface Turn {
  id: number;
  role: 'user' | 'assistant';
  text: string;
  card?: AssistantCard;
}

interface SpeechAlternative {
  transcript: string;
  confidence: number;
}

interface SpeechResultEvent {
  resultIndex?: number;
  results: ArrayLike<{ isFinal: boolean; length: number; [index: number]: SpeechAlternative }>;
}

interface SpeechErrorEvent {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((e: SpeechResultEvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: SpeechErrorEvent) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

const GREETING =
  'Hello! I am the Krikbuzz assistant. Ask me about live scores, the scorecard, predictions, fan chat, graphs, or your account.';
const FAILED =
  'I could not reach the assistant just now. Please try again. If it still fails, contact support@krikbuzz.com.';
const CHIPS = ['Live score', 'Last 5 matches', 'Standings', 'Match venue', 'Top scorer', 'Who built this?'];

let nextId = 1;

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionInstance) | undefined {
  if (typeof window === 'undefined') return undefined;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

/** Floating ask-AI widget. Answers website questions; unknown topics get the support line. */
export function Assistant() {
  const tab = useAppSelector((s) => s.match.tab);
  const signedIn = useAppSelector((s) => Boolean(s.auth.user));
  const reduced = Boolean(useReducedMotion());
  const { field, button, bloom, burst, stop } = useFlowerBurst(reduced);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [micPermission, setMicPermission] = useState<'granted' | 'prompt' | 'denied'>('prompt');
  const [micDialogOpen, setMicDialogOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([{ id: 0, role: 'assistant', text: GREETING }]);
  const logRef = useRef<HTMLDivElement>(null);
  const recRef = useRef<SpeechRecognitionInstance | null>(null);
  const transcriptRef = useRef('');
  const submittedRef = useRef(false);

  const SpeechRecognitionCtor = getSpeechRecognitionCtor();

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.permissions?.query) return;
    let statusObj: PermissionStatus | null = null;
    navigator.permissions
      .query({ name: 'microphone' as PermissionName })
      .then((status) => {
        statusObj = status;
        setMicPermission(status.state === 'granted' ? 'granted' : status.state === 'denied' ? 'denied' : 'prompt');
        status.onchange = () => {
          setMicPermission(status.state === 'granted' ? 'granted' : status.state === 'denied' ? 'denied' : 'prompt');
        };
      })
      .catch(() => undefined);
    return () => {
      if (statusObj) statusObj.onchange = null;
    };
  }, []);

  const stopVoice = (abort = false) => {
    const rec = recRef.current;
    recRef.current = null;
    if (rec) {
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        if (abort) rec.abort();
        else rec.stop();
      } catch {
        // ignore if already stopped
      }
    }
    setListening(false);
  };

  const ask = useMutation({
    mutationFn: (question: string) => api.assistant(question, DEFAULT_MATCH_ID),
  });

  const send = (question: string) => {
    const value = question.trim();
    if (!value || ask.isPending) return;
    setTurns((prev) => [...prev, { id: nextId++, role: 'user', text: value }]);
    setText('');
    setVoiceError('');
    ask.mutate(value, {
      onSuccess: (data) =>
        setTurns((prev) => [...prev, { id: nextId++, role: 'assistant', text: data.answer, card: data.card }]),
      onError: () => setTurns((prev) => [...prev, { id: nextId++, role: 'assistant', text: FAILED }]),
    });
  };

  const handleVoiceStart = () => {
    if (!SpeechRecognitionCtor || ask.isPending) {
      setVoiceError('Voice input is not supported in this browser.');
      return;
    }
    setVoiceError('');
    transcriptRef.current = '';
    submittedRef.current = false;
    stopVoice(true);
    try {
      const rec = new SpeechRecognitionCtor();
      rec.lang = 'en-IN';
      rec.interimResults = true;
      rec.continuous = true;
      rec.maxAlternatives = 3;
      rec.onresult = (e) => {
        let finalText = '';
        let interimText = '';
        for (let i = 0; i < e.results.length; i += 1) {
          const res = e.results[i];
          // Pick the highest-confidence alternative for clearest recognition.
          let best = res[0];
          for (let j = 1; j < res.length; j += 1) {
            if ((res[j]?.confidence ?? 0) > (best?.confidence ?? 0)) best = res[j];
          }
          const part = (best?.transcript ?? '').trim();
          if (!part) continue;
          if (res.isFinal) finalText += `${finalText ? ' ' : ''}${part}`;
          else interimText += `${interimText ? ' ' : ''}${part}`;
        }
        const combined = [finalText, interimText].filter(Boolean).join(' ').trim();
        transcriptRef.current = combined;
        setText(combined);
      };
      rec.onerror = (e) => {
        if (e.error === 'not-allowed') {
          setVoiceError('Microphone access denied. Allow microphone permission in your browser settings.');
        } else if (e.error === 'service-not-allowed') {
          setVoiceError('Speech recognition service is blocked by this browser. Try Chrome or Edge.');
        } else if (e.error === 'audio-capture') {
          setVoiceError('No microphone detected on this device.');
        } else if (e.error === 'no-speech') {
          setVoiceError('No speech detected. Tap the mic and speak clearly.');
        } else if (e.error === 'network') {
          setVoiceError('Speech recognition needs an internet connection. Check your network and try again.');
        } else if (e.error !== 'aborted') {
          setVoiceError(`Voice capture failed (${e.error}). Please try again.`);
        }
        stopVoice(true);
      };
      rec.onend = () => {
        recRef.current = null;
        setListening(false);
        const pending = transcriptRef.current.trim();
        if (pending && !submittedRef.current) {
          submittedRef.current = true;
          send(pending);
        } else if (!pending && !submittedRef.current) {
          setVoiceError('No sound detected. Tap the mic and speak clearly.');
        }
      };
      recRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setVoiceError('Could not start voice capture. Please try again.');
      stopVoice(true);
    }
  };

  const handleRecorderCommit = () => {
    const pending = transcriptRef.current.trim();
    stopVoice(false);
    if (pending && !submittedRef.current) {
      submittedRef.current = true;
      send(pending);
    } else if (!pending && !submittedRef.current) {
      submittedRef.current = true;
      setVoiceError('No sound detected. Tap the mic and speak clearly.');
    }
  };

  const handleRecorderDiscard = () => {
    transcriptRef.current = '';
    submittedRef.current = true;
    setText('');
    setVoiceError('');
    stopVoice(true);
  };

  const handleRecorderError = (reason: 'denied' | 'unavailable') => {
    if (reason === 'denied') {
      setMicPermission('denied');
      setVoiceError('Microphone access denied. Allow microphone permission in your browser settings.');
    } else {
      setVoiceError('No microphone detected on this device.');
    }
    stopVoice(true);
  };

  const confirmMicPermission = async () => {
    setMicDialogOpen(false);
    setVoiceError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setVoiceError('Microphone is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setMicPermission('granted');
      // Wait briefly so the OS releases the mic before SpeechRecognition opens it.
      window.setTimeout(() => handleVoiceStart(), 150);
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setMicPermission('denied');
        setVoiceError('Microphone access denied. Allow microphone permission in your browser settings.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setVoiceError('No microphone detected on this device.');
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        setVoiceError('Microphone is busy in another app. Close it and try again.');
      } else {
        setVoiceError(`Could not access microphone${name ? ` (${name})` : ''}. Please try again.`);
      }
    }
  };

  useEffect(() => {
    if (!open && listening) stopVoice(true);
  }, [open, listening]);

  useEffect(() => () => stopVoice(true), []);

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    send(text);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send(text);
    }
  };

  useEffect(() => {
    const openIt = () => setOpen(true);
    window.addEventListener(OPEN_ASSISTANT, openIt);
    return () => window.removeEventListener(OPEN_ASSISTANT, openIt);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [turns, ask.isPending, open]);

  useEffect(() => {
    if (!signedIn) setOpen(false);
  }, [signedIn]);

  // Ask AI is only available after login; hide it completely when logged out.
  // A signed-in chat has its own Ask AI button in the header, and the floating one would cover
  // the composer. The opened panel always renders; only its launcher is hidden.
  if (!signedIn) return null;
  if (tab === 'chat' && !open) return null;

  return (
    <>
      {open && (
        <section
          className="fixed inset-0 z-[95] flex h-[100dvh] w-full flex-col overflow-hidden bg-white shadow-[0_18px_50px_rgba(16,24,40,0.22)] sm:inset-auto sm:bottom-20 sm:right-4 sm:h-[540px] sm:max-h-[calc(100vh-6rem)] sm:w-[380px] sm:rounded-2xl sm:border sm:border-line"
          role="dialog"
          aria-label="Krikbuzz assistant"
        >
          <header className="flex shrink-0 items-center gap-2.5 border-b border-line bg-[#f7faf8] px-3.5 py-3">
            <span className="grid size-8 place-items-center rounded-lg bg-brand text-white" aria-hidden="true">
              <Zap size={16} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[0.9rem] font-extrabold text-ink">Krikbuzz Assistant</p>
              <p className="flex items-center gap-1.5 text-[0.7rem] text-muted">
                <span className={`size-1.5 rounded-full ${ask.isPending ? 'animate-pulse bg-amber-400' : 'bg-emerald-500'}`} aria-hidden="true" />
                {ask.isPending ? 'Typing' : 'Online'}
              </p>
            </div>
            {turns.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  setTurns([{ id: 0, role: 'assistant', text: GREETING }]);
                  setVoiceError('');
                }}
                className="grid size-8 cursor-pointer place-items-center rounded-lg text-muted transition-colors hover:bg-red-50 hover:text-red-600"
                aria-label="Clear chat"
                title="Clear chat"
              >
                <Trash2 size={15} aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="grid size-8 place-items-center rounded-lg text-muted hover:bg-black/5 hover:text-ink"
              aria-label="Close assistant"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </header>

          <div
            ref={logRef}
            role="log"
            aria-live="polite"
            aria-label="Assistant conversation"
            className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-3.5 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {turns.map((turn) => (
              <div
                key={turn.id}
                className={`whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-[0.82rem] leading-relaxed ${
                  turn.role === 'user'
                    ? 'max-w-[86%] self-end rounded-br-md bg-brand text-white'
                    : `${turn.card ? 'w-[92%]' : 'max-w-[86%]'} self-start rounded-bl-md bg-[#f1f4f2] text-ink`
                }`}
              >
                <p>{turn.text}</p>
                {turn.card && <AssistantCardView card={turn.card} />}
              </div>
            ))}
            {ask.isPending && (
              <span className="inline-flex items-center self-start rounded-2xl rounded-bl-md bg-[#f1f4f2] px-3 py-2">
                <TypingIndicator label="Assistant is typing" />
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5 border-t border-line px-3.5 py-2">
            {CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => send(chip)}
                disabled={ask.isPending}
                className="rounded-full border border-line-strong bg-gray-50 px-2.5 py-1 text-[0.72rem] text-gray-700 transition-colors hover:border-brand hover:text-brand-dark disabled:opacity-50"
              >
                {chip}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="border-t border-line p-2.5">
            {listening && text.trim() && (
              <p className="mb-1.5 rounded-lg bg-[#f4fbf8] px-2.5 py-1.5 text-[0.78rem] font-medium text-ink" aria-live="polite">
                {text}
              </p>
            )}
            <div className="relative flex min-h-[44px] items-center gap-1.5 rounded-xl border border-line-strong bg-[#fafcfb] p-1.5 focus-within:border-brand">
              <label htmlFor="assistant-input" className="sr-only">Your question</label>
              {!listening && (
                <textarea
                  id="assistant-input"
                  rows={1}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={onKeyDown}
                  maxLength={500}
                  placeholder="Ask about Krikbuzz…"
                  className="max-h-24 min-h-8 flex-1 resize-none bg-transparent px-1.5 py-1 text-[0.85rem] text-ink outline-none placeholder:text-[#9aa3a0]"
                />
              )}
              {SpeechRecognitionCtor &&
                (micPermission === 'granted' ? (
                  <AiRecorder
                    active={listening}
                    disabled={ask.isPending}
                    size={36}
                    accent="#009270"
                    maxDuration={60}
                    onStart={handleVoiceStart}
                    onCommit={handleRecorderCommit}
                    onDiscard={handleRecorderDiscard}
                    onError={handleRecorderError}
                  />
                ) : (
                  <button
                    type="button"
                    disabled={ask.isPending}
                    onClick={() => setMicDialogOpen(true)}
                    aria-label="Ask by voice"
                    className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg bg-[#eef2f0] text-[#2b3a34] transition-colors hover:bg-brand-soft hover:text-brand-dark disabled:opacity-50"
                  >
                    <Mic size={16} strokeWidth={2} aria-hidden="true" />
                  </button>
                ))}
              {!listening && (
                <button
                  type="submit"
                  disabled={ask.isPending || text.trim().length === 0}
                  aria-label="Send question"
                  className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-400"
                >
                  <ArrowUp size={16} aria-hidden="true" />
                </button>
              )}
            </div>
            {voiceError && (
              <p role="alert" className="mt-1.5 px-1 text-[0.72rem] font-medium text-red-600">
                {voiceError}
              </p>
            )}
          </form>

          {micDialogOpen && (
            <div
              className="absolute inset-0 z-20 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
              role="dialog"
              aria-modal="true"
              aria-labelledby="mic-modal-title"
              onClick={(e) => {
                if (e.target === e.currentTarget) setMicDialogOpen(false);
              }}
            >
              <div className="w-full max-w-[300px] rounded-2xl border border-line bg-white p-5 text-ink shadow-[0_20px_50px_rgba(0,0,0,0.22)]">
                <div className="flex items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-brand" aria-hidden="true">
                    <Mic size={19} />
                  </span>
                  <div className="min-w-0">
                    <h3 id="mic-modal-title" className="text-[0.95rem] font-extrabold text-ink">
                      Enable Voice Questions
                    </h3>
                    <p className="mt-1 text-[0.78rem] leading-relaxed text-muted">
                      Allow microphone access so you can speak your questions directly to KRIQ. Your browser will ask once to confirm.
                    </p>
                  </div>
                </div>
                <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={() => setMicDialogOpen(false)}
                    className="min-h-9 rounded-lg border border-line-strong px-3.5 text-[0.8rem] font-bold text-ink transition-colors hover:bg-[#f4f6f5]"
                  >
                    Not now
                  </button>
                  <button
                    type="button"
                    onClick={() => void confirmMicPermission()}
                    className="min-h-9 rounded-lg bg-brand px-3.5 text-[0.8rem] font-bold text-white transition-colors hover:bg-brand-dark"
                  >
                    Allow mic
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {!open && (
        <div className="fixed right-3 bottom-3 z-[80] sm:right-6 sm:bottom-6">
          <span className="relative inline-flex">
            <span ref={field} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-visible" />
            <button
              ref={button}
              type="button"
              onClick={() => setOpen(true)}
              onPointerEnter={(e) => e.pointerType === 'mouse' && bloom()}
              onPointerLeave={stop}
              onFocus={(e) => e.currentTarget.matches(':focus-visible') && burst()}
              aria-expanded={false}
              aria-label="Open Krikbuzz assistant"
              className="flower-cta relative z-10 grid size-[54px] place-items-center rounded-full text-center text-white outline-none transition-transform duration-300 ease-out hover:scale-105 active:scale-95 sm:size-[62px]"
            >
              <svg
                aria-hidden="true"
                viewBox="-50 -50 100 100"
                className="flower-cta-shape absolute inset-0 size-full drop-shadow-[0_8px_18px_rgba(0,146,112,0.34)]"
              >
                <path d={BURST_PATH} className="fill-brand" />
                <circle r="35" fill="none" strokeWidth="0.8" strokeDasharray="1.6 2.4" className="stroke-white/40" />
              </svg>
              <span className="relative text-[9px] font-extrabold uppercase leading-none tracking-[0.14em] sm:text-[10px]">
                KRIQ
              </span>
            </button>
          </span>
        </div>
      )}
    </>
  );
}
