import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { MessageSquare, Send, ShieldCheck } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuthGate } from '@/hooks/useAuthGate';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { loadChat } from '@/store/matchSlice';
import { LoginRequired, LoginRequiredSkeleton } from '@/ui/login-required';
import { EmptyState } from '@/ui/empty';
import { CricketError } from '@/ui/cricket-error';

const animatedEmojis = [
  { emoji: '🔥', label: 'Fire', code: '1f525', mood: 'love' },
  { emoji: '🎉', label: 'Celebration', code: '1f389', mood: 'love' },
  { emoji: '👏', label: 'Clap', code: '1f44f', mood: 'love' },
  { emoji: '💪', label: 'Strong', code: '1f4aa', mood: 'love' },
  { emoji: '🫶', label: 'Love', code: '1faf6', mood: 'love' },
  { emoji: '🙌', label: 'Hands up', code: '1f64c', mood: 'love' },
  { emoji: '🤘', label: 'Rock on', code: '1f918', mood: 'love' },
  { emoji: '🤙', label: 'Call me', code: '1f919', mood: 'love' },
  { emoji: '🙏', label: 'Praying', code: '1f64f', mood: 'love' },
  { emoji: '👎', label: 'Dislike', code: '1f44e', mood: 'hate' },
  { emoji: '😭', label: 'Crying', code: '1f62d', mood: 'hate' },
  { emoji: '😡', label: 'Angry', code: '1f621', mood: 'hate' },
] as const;
const quickPlays = ['1', '2', '4', '6', 'W'] as const;
const emojiFor = (text: string) => animatedEmojis.find((item) => item.emoji === text);

function EmojiImage({ code, label, size = 28 }: { code: string; label: string; size?: number }) {
  const base = `https://fonts.gstatic.com/s/e/notoemoji/latest/${code}`;
  return (
    <picture className="inline-flex shrink-0 items-center justify-center" aria-label={label}>
      <source srcSet={`${base}/512.webp`} type="image/webp" />
      <img src={`${base}/512.gif`} alt={label} width={size} height={size} loading="lazy" className="size-7 object-contain" />
    </picture>
  );
}

export function FanChat({ matchId }: { matchId: string }) {
  const { user, loading } = useAuthGate();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const token = useAppSelector((s) => s.auth.token);
  const messages = useAppSelector((s) => s.match.chat);
  const [text, setText] = useState('');
  const log = useRef<HTMLDivElement>(null);

  const history = useQuery({
    queryKey: ['chat', matchId],
    queryFn: () => api.chatHistory(matchId),
    enabled: Boolean(user),
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (history.data) dispatch(loadChat(history.data.messages));
  }, [history.data, dispatch]);

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages.length]);

  const send = useMutation({
    mutationFn: (value: string) => api.sendChat(matchId, token!, value),
    onSuccess: () => setText(''),
  });

  if (loading) return <LoginRequiredSkeleton />;

  if (!user) {
    return (
      <LoginRequired
        label="Chat"
        title="Join the match conversation"
        description="Talk with other fans ball by ball. Log in to take part in the chat."
        sideHeading="What fans talk about"
        examples={['React to the last over', 'Cheer for your team', 'Debate the big moments']}
        lockedInputText="Log in to send a message"
        onLogin={() => navigate('/login')}
        onSignup={() => navigate('/login?mode=signup')}
      />
    );
  }

  const failure = send.error instanceof Error ? send.error.message : null;

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const value = text.trim();
    if (value) send.mutate(value);
  };

  return (
    <section className="rounded-lg border border-line bg-white p-3" aria-labelledby="chat-title">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
        <h2 id="chat-title" className="inline-flex items-center gap-1.5 text-base font-extrabold text-gray-900">
          <MessageSquare size={17} aria-hidden="true" /> Live Fan Chat
        </h2>
        <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-[0.7rem] font-extrabold text-brand-dark">
          <ShieldCheck size={12} aria-hidden="true" /> Moderated
        </span>
      </div>

      <div
        ref={log}
        className="mb-3 flex max-h-[320px] min-h-[180px] flex-col gap-2 overflow-y-auto rounded-md bg-[#f7f9f8] p-2.5"
        role="log"
        aria-live="polite"
        aria-label="Chat messages"
      >
        {history.isLoading && <p className="text-[0.82rem] text-muted">Loading the chat…</p>}
        {!history.isLoading && messages.length === 0 && (
          <EmptyState compact title="No messages yet" description="Say hello and start the conversation." />
        )}
        {messages.map((m) => (
          <p key={m.id} className="text-[0.84rem] leading-snug text-ink">
            <span className="mr-1.5 font-extrabold text-brand-dark">{m.user.name}</span>
            {emojiFor(m.text) ? <EmojiImage code={emojiFor(m.text)!.code} label={emojiFor(m.text)!.label} /> : (
              <span className={quickPlays.includes(m.text as (typeof quickPlays)[number]) ? 'inline-flex min-w-7 items-center justify-center rounded-full bg-brand px-2 py-1 font-extrabold text-white' : ''}>{m.text}</span>
            )}
          </p>
        ))}
      </div>

      <div className="mb-2 rounded-lg border border-line bg-white px-2 py-2">
        <p className="mb-1.5 text-[0.68rem] font-extrabold uppercase tracking-[0.06em] text-muted">Quick ball reactions</p>
        <div className="mb-2 flex gap-1.5" role="group" aria-label="Quick cricket reactions">
          {quickPlays.map((reaction) => (
            <button
              key={reaction}
              type="button"
              disabled={send.isPending}
              onClick={() => send.mutate(reaction)}
              aria-label={`Send ${reaction} reaction`}
              className={`inline-flex size-9 shrink-0 items-center justify-center rounded-full font-extrabold transition-[transform,background-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:scale-105 hover:shadow-md disabled:opacity-50 ${reaction === 'W' ? 'bg-red-600 text-white hover:bg-red-700' : 'bg-brand text-white hover:bg-brand-dark'}`}
            >
              {reaction}
            </button>
          ))}
        </div>
        <p className="mb-1.5 text-[0.68rem] font-extrabold uppercase tracking-[0.06em] text-muted">Fan reactions · love it or call it out</p>
        <div className="flex gap-1.5 overflow-x-auto overscroll-x-contain pb-1" role="group" aria-label="Animated fan reactions">
          {animatedEmojis.map((item) => (
            <button
              key={item.emoji}
              type="button"
              disabled={send.isPending}
              onClick={() => send.mutate(item.emoji)}
              aria-label={`Send ${item.label} reaction`}
              title={item.label}
              className={`inline-flex size-10 shrink-0 items-center justify-center rounded-lg border transition-[transform,background-color,border-color] duration-200 hover:-translate-y-0.5 hover:scale-105 disabled:opacity-50 ${item.mood === 'hate' ? 'border-red-100 bg-red-50 hover:border-red-300' : 'border-line bg-[#f7f9f8] hover:border-brand hover:bg-brand-soft'}`}
            >
              <EmojiImage code={item.code} label="" />
            </button>
          ))}
        </div>
        <p className="mt-1 text-right text-[0.62rem] text-muted">
          <a href="https://googlefonts.github.io/noto-emoji-animation/" target="_blank" rel="noreferrer" className="underline decoration-line-strong underline-offset-2">Animated Noto Emoji · CC BY 4.0</a>
        </p>
      </div>

      <form className="flex flex-col gap-1.5" onSubmit={submit}>
        <div className="flex gap-2">
          <input
            className="min-w-0 flex-1 rounded-lg border border-line-strong bg-white px-3 py-2.5 text-[0.88rem] disabled:opacity-70"
            type="text"
            value={text}
            maxLength={280}
            onChange={(e) => setText(e.target.value)}
            placeholder="Say something about the match…"
            aria-label="Your message"
            disabled={send.isPending}
          />
          <button
            type="submit"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg bg-brand text-white transition-colors hover:bg-brand-dark disabled:opacity-50"
            disabled={send.isPending || text.trim().length === 0}
            aria-label="Send message"
          >
            <Send size={16} aria-hidden="true" />
          </button>
        </div>
        {failure && (
          <CricketError title="Your message did not get through">{failure}</CricketError>
        )}
        <p className="text-[0.72rem] text-muted">5 messages per 10 seconds. Abuse is blocked.</p>
      </form>
    </section>
  );
}
