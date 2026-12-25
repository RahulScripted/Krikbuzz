import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { ArrowUp, Mic, MicOff, Sparkles, X } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { useReducedMotion } from 'motion/react';
import { api } from '@/lib/api';
import { DEFAULT_MATCH_ID } from '@/routes/pages';
import { useAppSelector } from '@/store/hooks';
import { OPEN_ASSISTANT } from '@/ui/assistant/open';
import { TypingIndicator } from '@/ui/typing-indicator';
import { BURST_PATH } from './lib/burst';
import { useFlowerBurst } from './hooks/useFlowerBurst';

interface Turn {
  id: number;
  role: 'user' | 'assistant';
  text: string;
}

const GREETING =
  'Hello! I am the Krikbuzz assistant. Ask me about live scores, the scorecard, predictions, fan chat, graphs, or your account.';
const FAILED =
  'I could not reach the assistant just now. Please try again. If it still fails, contact support@krikbuzz.com.';
const CHIPS = ['What is Krikbuzz?', 'How do predictions work?', 'Is the match data real?', 'How do I create an account?'];

let nextId = 1;

/** Floating ask-AI widget. Answers website questions; unknown topics get the support line. */
export function Assistant() {
  const tab = useAppSelector((s) => s.match.tab);
  const signedIn = useAppSelector((s) => Boolean(s.auth.user));
  const reduced = Boolean(useReducedMotion());
  const { field, button, bloom, burst, stop } = useFlowerBurst(reduced);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([{ id: 0, role: 'assistant', text: GREETING }]);
  const logRef = useRef<HTMLDivElement>(null);

  const SpeechRecognitionCtor =
    typeof window !== 'undefined'
      ? ((window as unknown as { SpeechRecognition?: new () => { lang: string; interimResults: boolean; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; onerror: () => void; start: () => void; stop: () => void }; webkitSpeechRecognition?: new () => { lang: string; interimResults: boolean; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; onerror: () => void; start: () => void; stop: () => void } }).SpeechRecognition ??
         (window as unknown as { webkitSpeechRecognition?: new () => { lang: string; interimResults: boolean; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; onerror: () => void; start: () => void; stop: () => void } }).webkitSpeechRecognition)
      : undefined;

  const startVoice = () => {
    if (!SpeechRecognitionCtor || listening || ask.isPending) return;
    try {
      const rec = new SpeechRecognitionCtor();
      rec.lang = 'en-IN';
      rec.interimResults = false;
      rec.onresult = (e) => {
        const transcript = e.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          setText(transcript);
        }
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const ask = useMutation({
    mutationFn: (question: string) => api.assistant(question, DEFAULT_MATCH_ID),
  });

  const send = (question: string) => {
    const value = question.trim();
    if (!value || ask.isPending) return;
    setTurns((prev) => [...prev, { id: nextId++, role: 'user', text: value }]);
    setText('');
    ask.mutate(value, {
      onSuccess: (data) => setTurns((prev) => [...prev, { id: nextId++, role: 'assistant', text: data.answer }]),
      onError: () => setTurns((prev) => [...prev, { id: nextId++, role: 'assistant', text: FAILED }]),
    });
  };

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
          className="fixed bottom-3 right-3 z-[80] flex w-[min(380px,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-[0_18px_50px_rgba(16,24,40,0.22)] sm:bottom-20 sm:right-4"
          role="dialog"
          aria-label="Krikbuzz assistant"
        >
          <header className="flex items-center gap-2.5 border-b border-line bg-[#f7faf8] px-3.5 py-3">
            <span className="grid size-8 place-items-center rounded-lg bg-brand text-white" aria-hidden="true">
              <Sparkles size={16} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[0.9rem] font-extrabold text-ink">Krikbuzz Assistant</p>
              <p className="flex items-center gap-1.5 text-[0.7rem] text-muted">
                <span className={`size-1.5 rounded-full ${ask.isPending ? 'animate-pulse bg-amber-400' : 'bg-emerald-500'}`} aria-hidden="true" />
                {ask.isPending ? 'Typing' : 'Online'}
              </p>
            </div>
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
            className="flex max-h-[320px] min-h-[180px] flex-col gap-2 overflow-y-auto px-3.5 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {turns.map((turn) => (
              <p
                key={turn.id}
                className={`max-w-[86%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-[0.82rem] leading-relaxed ${
                  turn.role === 'user'
                    ? 'self-end rounded-br-md bg-brand text-white'
                    : 'self-start rounded-bl-md bg-[#f1f4f2] text-ink'
                }`}
              >
                {turn.text}
              </p>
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
            <div className="flex items-end gap-1.5 rounded-xl border border-line-strong bg-[#fafcfb] p-1.5 focus-within:border-brand">
              <label htmlFor="assistant-input" className="sr-only">Your question</label>
              <textarea
                id="assistant-input"
                rows={1}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={onKeyDown}
                maxLength={500}
                placeholder="Ask about Krikbuzz…"
                className="max-h-24 min-h-9 flex-1 resize-none bg-transparent px-1.5 py-1.5 text-[0.85rem] text-ink outline-none placeholder:text-[#9aa3a0]"
              />
              {SpeechRecognitionCtor && (
                <button
                  type="button"
                  onClick={startVoice}
                  disabled={ask.isPending || listening}
                  aria-label={listening ? 'Listening for voice question' : 'Ask by voice'}
                  title={listening ? 'Listening…' : 'Ask by voice'}
                  className={`grid size-8 shrink-0 place-items-center rounded-lg transition-colors ${
                    listening ? 'bg-red-500 text-white animate-pulse' : 'bg-[#eef2f0] text-ink hover:bg-brand-soft hover:text-brand-dark'
                  }`}
                >
                  {listening ? <MicOff size={15} aria-hidden="true" /> : <Mic size={15} aria-hidden="true" />}
                </button>
              )}
              <button
                type="submit"
                disabled={ask.isPending || text.trim().length === 0}
                aria-label="Send question"
                className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-400"
              >
                <ArrowUp size={16} aria-hidden="true" />
              </button>
            </div>
            <p className="mt-1.5 text-center text-[0.66rem] text-muted">Enter to send · Shift + Enter for a new line</p>
          </form>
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
              className="flower-cta relative z-10 grid size-[76px] place-items-center rounded-full text-center text-white outline-none transition-transform duration-300 ease-out hover:scale-105 active:scale-95 sm:size-[92px]"
            >
              <svg
                aria-hidden="true"
                viewBox="-50 -50 100 100"
                className="flower-cta-shape absolute inset-0 size-full drop-shadow-[0_10px_24px_rgba(0,146,112,0.34)]"
              >
                <path d={BURST_PATH} className="fill-brand" />
                <circle r="35" fill="none" strokeWidth="0.8" strokeDasharray="1.6 2.4" className="stroke-white/40" />
              </svg>
              <span className="relative flex flex-col items-center gap-0.5 text-[10px] font-extrabold uppercase leading-tight tracking-[0.12em] sm:text-[11px]">
                <Sparkles size={15} aria-hidden="true" />
                Ask AI
              </span>
            </button>
          </span>
        </div>
      )}
    </>
  );
}
