import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowDown, Loader2, MessageSquare, RotateCcw, Send, ShieldAlert, Zap } from 'lucide-react';
import { ApiError, api } from '@/lib/api';
import { useAuthGate } from '@/hooks/useAuthGate';
import { mark } from '@/lib/match';
import { addChat, loadChat } from '@/store/matchSlice';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import type { Ball, ChatMessageView } from '@/types/api';
import { openAssistant } from '@/ui/assistant/open';
import { LoginRequired, LoginRequiredSkeleton } from '@/ui/login-required';
import { EmptyState } from '@/ui/empty';

const primaryEmojis = [
  { emoji: '🔥', label: 'Fire', code: '1f525' },
  { emoji: '👏', label: 'Clap', code: '1f44f' },
  { emoji: '🫶', label: 'Love', code: '1faf6' },
  { emoji: '👎', label: 'Dislike', code: '1f44e' },
  { emoji: '😡', label: 'Angry', code: '1f621' },
] as const;
const extraEmojis = [
  { emoji: '🎉', label: 'Celebration', code: '1f389' },
  { emoji: '💪', label: 'Strong', code: '1f4aa' },
  { emoji: '🙌', label: 'Hands up', code: '1f64c' },
  { emoji: '🤘', label: 'Rock on', code: '1f918' },
  { emoji: '🤙', label: 'Call me', code: '1f919' },
  { emoji: '🙏', label: 'Praying', code: '1f64f' },
  { emoji: '😭', label: 'Crying', code: '1f62d' },
  { emoji: '❤️', label: 'Heart', code: '2764_fe0f' },
  { emoji: '👍', label: 'Thumbs up', code: '1f44d' },
  { emoji: '😂', label: 'Laugh', code: '1f602' },
  { emoji: '🏏', label: 'Bat', code: '1f3cf' },
  { emoji: '🎯', label: 'Bullseye', code: '1f3af' },
  { emoji: '⚡', label: 'Lightning', code: '26a1' },
  { emoji: '💯', label: 'Hundred', code: '1f4af' },
  { emoji: '👑', label: 'Crown', code: '1f451' },
  { emoji: '🤩', label: 'Star struck', code: '1f929' },
  { emoji: '🥳', label: 'Party', code: '1f973' },
  { emoji: '🤯', label: 'Mind blown', code: '1f92f' },
  { emoji: '😱', label: 'Shocked', code: '1f631' },
  { emoji: '😎', label: 'Cool', code: '1f60e' },
  { emoji: '🫡', label: 'Salute', code: '1fae1' },
  { emoji: '💥', label: 'Boom', code: '1f4a5' },
  { emoji: '🏆', label: 'Trophy', code: '1f3c6' },
  { emoji: '🥇', label: 'Gold medal', code: '1f947' },
  { emoji: '💃', label: 'Dance', code: '1f483' },
  { emoji: '🕺', label: 'Disco', code: '1f57a' },
  { emoji: '👀', label: 'Eyes', code: '1f440' },
  { emoji: '💔', label: 'Heartbreak', code: '1f494' },
  { emoji: '😤', label: 'Fired up', code: '1f624' },
] as const;
const reactionEmojis = [...primaryEmojis, ...extraEmojis];
const reactionSet = new Set<string>(reactionEmojis.map((item) => item.emoji));
const emojiFor = (text: string) => reactionEmojis.find((item) => item.emoji === text);

const BUBBLE_COLORS = ['#b45309', '#0e7490', '#7e22ce', '#15803d', '#b91c1c', '#1d4ed8', '#a16207'];

function colorFor(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return BUBBLE_COLORS[hash % BUBBLE_COLORS.length];
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

// Chat is plain text: old or hostile HTML tags must not show as words.
function plainText(value: string): string {
  return value.replace(/<[^>]*>/g, '').trim();
}

function clock(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function EmojiImage({ code, emoji, label, size = 28 }: { code: string; emoji: string; label: string; size?: number }) {
  const [broken, setBroken] = useState(false);
  if (broken) {
    return (
      <span className="inline-flex shrink-0 items-center justify-center leading-none" style={{ fontSize: Math.round(size * 0.85), width: size, height: size }} aria-label={label || undefined}>
        {emoji}
      </span>
    );
  }
  const base = `https://fonts.gstatic.com/s/e/notoemoji/latest/${code}`;
  return (
    <picture className="inline-flex shrink-0 items-center justify-center">
      <source srcSet={`${base}/512.webp`} type="image/webp" />
      <img
        src={`${base}/512.gif`}
        alt={label}
        width={size}
        height={size}
        loading="lazy"
        onError={() => setBroken(true)}
        className="object-contain"
        style={{ width: size, height: size }}
      />
    </picture>
  );
}

type Outbox = { tempId: string; text: string; status: 'sending' | 'failed' | 'held'; at: number };
type Row =
  | { kind: 'msg'; key: string; id: number; userId: string; name: string; text: string; at: number; mine: boolean }
  | { kind: 'outbox'; key: string; tempId: string; text: string; status: Outbox['status']; at: number }
  | { kind: 'event'; key: string; tone: 'four' | 'six' | 'wicket'; name: string; over: string; at: number };

const toneStyle: Record<'four' | 'six' | 'wicket', string> = {
  four: 'border-brand text-brand-dark',
  six: 'border-[#f59e0b] text-[#b45309]',
  wicket: 'border-danger text-danger',
};

export function FanChat({ matchId, readOnly = false }: { matchId: string; readOnly?: boolean }) {
  const { user, loading } = useAuthGate();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const token = useAppSelector((s) => s.auth.token);
  const messages = useAppSelector((s) => s.match.chat);
  const view = useAppSelector((s) => s.match.view);
  const connection = useAppSelector((s) => s.match.connection);
  const [text, setText] = useState('');
  const [outbox, setOutbox] = useState<Outbox[]>([]);
  const [floats, setFloats] = useState<{ id: number; emoji: string }[]>([]);
  const [nearBottom, setNearBottom] = useState(true);
  const [unseen, setUnseen] = useState(0);
  const [retryAt, setRetryAt] = useState(0);
  const [retryLeft, setRetryLeft] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const lastKey = useRef('');
  const tempCounter = useRef(0);
  const floatCounter = useRef(0);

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
    if (!retryAt) return;
    const tick = () => {
      const left = Math.max(0, Math.ceil((retryAt - Date.now()) / 1000));
      setRetryLeft(left);
      if (left === 0) setRetryAt(0);
    };
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [retryAt]);

  const send = useMutation({
    mutationFn: (value: string) => api.sendChat(matchId, token!, value),
  });

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of messages) {
      if (reactionSet.has(m.text)) map.set(m.text, (map.get(m.text) ?? 0) + 1);
    }
    return map;
  }, [messages]);

  const rows = useMemo<Row[]>(() => {
    const list: Row[] = [];
    for (const m of messages) {
      list.push({
        kind: 'msg',
        key: `m-${m.id}`,
        id: m.id,
        userId: m.user.id,
        name: m.user.name,
        text: m.text,
        at: Date.parse(m.createdAt) || 0,
        mine: m.user.id === user?.id,
      });
    }
    for (const item of outbox) {
      list.push({ kind: 'outbox', key: item.tempId, tempId: item.tempId, text: item.text, status: item.status, at: item.at });
    }
    const notable = (view?.balls ?? []).filter((ball) => {
      const tone = mark(ball).tone;
      return tone === 'boundary' || tone === 'wicket';
    });
    for (const ball of notable) {
      const tone = ball.wicket ? 'wicket' : ball.runsBat === 6 ? 'six' : 'four';
      list.push({
        kind: 'event',
        key: `e-${ball.seq}`,
        tone,
        name: ball.batter.name,
        over: `${ball.over}.${ball.ballInOver}`,
        at: Date.parse(ball.createdAt) || 0,
      });
    }
    list.sort((a, b) => a.at - b.at);
    return list.slice(-500);
  }, [messages, outbox, view?.balls, user?.id]);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const key = rows.at(-1)?.key ?? '';
    if (key === lastKey.current) return;
    const isInitial = lastKey.current === '';
    lastKey.current = key;
    if (isInitial) {
      el.scrollTop = el.scrollHeight;
    } else if (nearBottom) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    } else {
      setUnseen((value) => value + 1);
    }
  }, [rows, nearBottom]);

  const onScroll = () => {
    const el = listRef.current;
    if (!el) return;
    const bottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    setNearBottom(bottom);
    if (bottom) setUnseen(0);
  };

  const jumpToLatest = () => {
    const el = listRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    setNearBottom(true);
    setUnseen(0);
  };

  const floatReaction = (emoji: string) => {
    const id = floatCounter.current++;
    setFloats((prev) => [...prev, { id, emoji }]);
    window.setTimeout(() => setFloats((prev) => prev.filter((item) => item.id !== id)), 900);
  };

  const sendText = (raw: string) => {
    const value = plainText(raw);
    if (!value || retryLeft > 0 || send.isPending) return;
    const isReaction = reactionSet.has(value);
    const tempId = `t-${Date.now()}-${tempCounter.current++}`;
    if (!isReaction) {
      setOutbox((prev) => [...prev, { tempId, text: value, status: 'sending', at: Date.now() }]);
    }
    if (raw.trim() === text.trim()) setText('');
    send.mutate(value, {
      onSuccess: (data) => {
        dispatch(addChat(data.message));
        setOutbox((prev) => prev.filter((item) => item.tempId !== tempId));
        setNearBottom(true);
        setUnseen(0);
      },
      onError: (error: Error) => {
        const status = error instanceof ApiError && error.status === 422 ? 'held' : 'failed';
        setOutbox((prev) => {
          const exists = prev.some((item) => item.tempId === tempId);
          return exists
            ? prev.map((item) => (item.tempId === tempId ? { ...item, status } : item))
            : [...prev, { tempId, text: value, status, at: Date.now() }];
        });
        const wait = /Wait (\d+) s/i.exec(error.message);
        if (error instanceof ApiError && error.status === 429 && wait) {
          setRetryAt(Date.now() + Number(wait[1]) * 1000);
        }
      },
    });
  };

  const react = (emoji: string) => {
    floatReaction(emoji);
    sendText(emoji);
  };

  const retry = (tempId: string) => {
    const item = outbox.find((entry) => entry.tempId === tempId);
    if (!item) return;
    setOutbox((prev) => prev.filter((entry) => entry.tempId !== tempId));
    sendText(item.text);
  };

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (text.trim()) sendText(text);
  };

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

  const sending = send.isPending || outbox.some((item) => item.status === 'sending');
  const rateLimited = retryLeft > 0;
  const list = connection === 'reconnecting' ? 'Reconnecting to the chat…' : null;

  return (
    <section className="flex h-[clamp(380px,calc(100dvh-360px),620px)] flex-col overflow-hidden rounded-lg border border-line bg-white" aria-labelledby="chat-title">
      <header className="flex items-center justify-between gap-2 border-b border-line px-3 py-2.5">
        <h2 id="chat-title" className="inline-flex items-center gap-1.5 text-base font-extrabold text-gray-900">
          <MessageSquare size={17} aria-hidden="true" /> Fan Chat
        </h2>
      </header>

      <div
        ref={listRef}
        onScroll={onScroll}
        role="log"
        aria-live="polite"
        aria-label="Chat messages"
        className="relative flex-1 space-y-1 overflow-y-auto bg-[#f7f9f8] px-2.5 py-3"
      >
        {history.isLoading && (
          <div className="flex flex-col gap-2" role="status">
            <div className="h-10 w-2/3 animate-pulse rounded-2xl bg-[#e7ecea]" />
            <div className="ml-auto h-10 w-1/2 animate-pulse rounded-2xl bg-[#e7ecea]" />
            <div className="h-10 w-3/5 animate-pulse rounded-2xl bg-[#e7ecea]" />
            <span className="sr-only">Loading the chat…</span>
          </div>
        )}
        {!history.isLoading && rows.length === 0 && (
          <EmptyState compact title="No messages yet" description="Say hello and start the conversation." />
        )}
        {list && (
          <p className="mx-auto w-fit rounded-full bg-amber-50 px-3 py-1 text-[0.72rem] font-semibold text-amber-800" role="status">
            {list}
          </p>
        )}

        {rows.map((row, index) => {
          if (row.kind === 'event') {
            const eventBg =
              row.tone === 'wicket'
                ? 'border-danger/25 bg-red-50 text-danger'
                : row.tone === 'six'
                  ? 'border-[#f59e0b]/35 bg-amber-50 text-[#b45309]'
                  : 'border-brand/25 bg-brand-soft text-brand-dark';
            const eventLabel = row.tone === 'wicket' ? 'WICKET' : row.tone === 'six' ? 'SIX' : 'FOUR';
            return (
              <div
                key={row.key}
                className="flex items-start gap-2 py-1"
                role="separator"
                aria-label={`${eventLabel} by ${row.name} at over ${row.over}`}
              >
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand text-white" aria-hidden="true">
                  <Zap size={13} />
                </span>
                <div className="flex max-w-[82%] flex-col items-start">
                  <p className="mb-0.5 text-[0.68rem] font-bold text-brand-dark">Krikbuzz AI</p>
                  <p className={`rounded-2xl rounded-bl-md border px-3 py-1.5 text-[0.8rem] font-bold leading-snug ${eventBg}`}>
                    {eventLabel} | {row.name} | Over {row.over}
                  </p>
                </div>
              </div>
            );
          }

          if (row.kind === 'outbox') {
            return (
              <div key={row.key} className="flex justify-end">
                <div className="max-w-[82%] text-right">
                  <p className={`inline-block whitespace-pre-wrap break-words rounded-2xl rounded-br-md px-3 py-2 text-[0.84rem] ${row.status === 'held' ? 'border border-dashed border-amber-400 bg-amber-50 text-amber-900' : 'bg-brand text-white'}`}>
                    {plainText(row.text)}
                  </p>
                  <p className="mt-0.5 text-[0.66rem] text-muted" role="status">
                    {row.status === 'sending' && <><Loader2 size={10} className="mr-1 inline animate-spin" aria-hidden="true" />Sending…</>}
                    {row.status === 'held' && <><ShieldAlert size={10} className="mr-1 inline" aria-hidden="true" />Held by moderator. Only you can see this.</>}
                    {row.status === 'failed' && (
                      <>
                        Not sent.{' '}
                        <button type="button" onClick={() => retry(row.tempId)} className="inline-flex items-center gap-0.5 font-bold text-brand-dark underline">
                          <RotateCcw size={10} aria-hidden="true" /> Retry
                        </button>
                      </>
                    )}
                  </p>
                </div>
              </div>
            );
          }

          const prev = rows[index - 1];
          const grouped = prev?.kind === 'msg' && prev.userId === row.userId;
          const color = row.mine ? '#009270' : colorFor(row.userId);
          const clean = plainText(row.text);
          const reaction = emojiFor(clean);
          return (
            <div key={row.key} className={`flex gap-2 ${row.mine ? 'flex-row-reverse' : ''}`}>
              <div className="w-7 shrink-0">
                {!grouped && (
                  <span
                    className="grid size-7 place-items-center rounded-full text-[0.62rem] font-extrabold text-white"
                    style={{ background: color }}
                    aria-hidden="true"
                  >
                    {initials(plainText(row.name))}
                  </span>
                )}
              </div>
              <div className={`flex max-w-[80%] flex-col ${row.mine ? 'items-end' : 'items-start'}`}>
                {!grouped && (
                  <p className="mb-0.5 flex items-center gap-1.5 text-[0.68rem] font-bold" style={{ color }}>
                    {plainText(row.name)}
                    <span className="font-normal text-muted">{clock(new Date(row.at).toISOString())}</span>
                  </p>
                )}
                <div className={`whitespace-pre-wrap break-words rounded-2xl px-3 py-1.5 text-[0.84rem] leading-snug ${row.mine ? 'rounded-br-md bg-brand-soft text-brand-dark' : 'rounded-bl-md border border-line bg-white text-ink'}`}>
                  {reaction ? <EmojiImage code={reaction.code} emoji={reaction.emoji} label={reaction.label} size={28} /> : clean}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {!nearBottom && unseen > 0 && (
        <div className="relative">
          <button
            type="button"
            onClick={jumpToLatest}
            className="absolute -top-11 left-1/2 z-10 inline-flex min-h-9 -translate-x-1/2 items-center gap-1 rounded-full bg-ink px-3 text-[0.74rem] font-bold text-white shadow-lg"
          >
            <ArrowDown size={13} aria-hidden="true" /> {unseen} new message{unseen === 1 ? '' : 's'}
          </button>
        </div>
      )}

      <div className="relative w-full min-w-0 overflow-hidden border-t border-line bg-white px-2.5 pb-2.5 pt-2">
        {floats.map((item) => (
          <span key={item.id} className="pointer-events-none absolute right-5 bottom-20 animate-rise-up text-2xl" aria-hidden="true">
            {item.emoji}
          </span>
        ))}

        {/* One touch row: all reactions lined up together, scrolling sideways. */}
        <div
          className="flex w-full min-w-0 flex-nowrap items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="group"
          aria-label="Fan reactions"
        >
          {reactionEmojis.map((item) => (
            <button
              key={item.emoji}
              type="button"
              disabled={readOnly || sending || rateLimited}
              onClick={() => react(item.emoji)}
              aria-label={`Send ${item.label} reaction`}
              title={readOnly ? 'Match already ended' : item.label}
              className="relative inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl border border-line bg-[#f7f9f8] px-1.5 transition-colors hover:border-brand hover:bg-brand-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-50"
            >
              <EmojiImage code={item.code} emoji={item.emoji} label="" size={24} />
            </button>
          ))}
        </div>

        <form className="mt-2 flex items-center gap-2" onSubmit={submit}>
          <label htmlFor="fan-chat-input" className="sr-only">Your message</label>
          <input
            id="fan-chat-input"
            className="min-h-11 min-w-0 flex-1 rounded-xl border border-line-strong bg-white px-3 py-2 text-[0.88rem] focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:opacity-70"
            type="text"
            value={text}
            maxLength={280}
            onChange={(e) => setText(e.target.value)}
            placeholder={readOnly ? 'Match already ended — chat is closed' : rateLimited ? `Wait ${retryLeft}s before sending…` : 'Say something about the match…'}
            aria-label="Your message"
            title={readOnly ? 'Match already ended' : undefined}
            disabled={readOnly || sending || rateLimited}
          />
          <button
            type="submit"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl bg-brand text-white transition-colors hover:bg-brand-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:opacity-50"
            disabled={readOnly || sending || rateLimited || text.trim().length === 0}
            title={readOnly ? 'Match already ended' : undefined}
            aria-label="Send message"
          >
            {sending ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Send size={16} aria-hidden="true" />}
          </button>
        </form>
      </div>
    </section>
  );
}
