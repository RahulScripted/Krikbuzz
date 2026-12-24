import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { Mic, Sparkles } from 'lucide-react';
import { SAMPLE_QUESTIONS } from './data/sampleQuestions';
import { api } from '@/lib/api';
import { useAuthGate } from '@/hooks/useAuthGate';
import { useAppSelector } from '@/store/hooks';
import { LoginRequired, LoginRequiredSkeleton } from '@/ui/login-required';
import { CricketError } from '@/ui/cricket-error';

export function AskAI({ matchId }: { matchId: string }) {
  const { user, loading } = useAuthGate();
  const navigate = useNavigate();
  const token = useAppSelector((s) => s.auth.token);
  const [q, setQ] = useState('');

  const ask = useMutation({
    mutationFn: (question: string) => api.ask(matchId, token!, question),
  });

  if (loading) return <LoginRequiredSkeleton />;

  if (!user) {
    return (
      <LoginRequired
        label="Ask AI"
        title="Ask anything about this match"
        description="The match AI answers from the stored ball data. Log in to ask your own question."
        sideHeading="What you can ask"
        examples={['Who has the momentum?', 'What changed in the last over?', 'What does the chasing side need?']}
        lockedInputText="Log in to type your question"
        onLogin={() => navigate('/login')}
        onSignup={() => navigate('/login?mode=signup')}
      />
    );
  }

  const failure = ask.error instanceof Error ? ask.error.message : null;

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const value = q.trim();
    if (value) ask.mutate(value);
  };

  return (
    <section className="rounded-lg border border-line bg-white p-3" aria-labelledby="ask-title">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
        <h2 id="ask-title" className="inline-flex items-center gap-1.5 text-base font-extrabold text-gray-900">
          <Sparkles size={17} aria-hidden="true" /> Ask the Match AI
        </h2>
        <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[0.7rem] font-extrabold text-brand-dark">
          Answers from stored balls only
        </span>
      </div>

      <p className="mb-3 text-[0.86rem] text-muted">
        Every answer comes from the stored ball data. If the data cannot answer, the AI says so.
      </p>

      <div className="mb-3 flex flex-wrap gap-1.5">
        {SAMPLE_QUESTIONS.map((item) => (
          <button
            key={item}
            type="button"
            className="min-h-9 rounded-full border border-line-strong bg-gray-50 px-2.5 py-1.5 text-[0.78rem] text-gray-700 transition-colors hover:border-brand hover:text-brand-dark"
            onClick={() => setQ(item)}
          >
            {item}
          </button>
        ))}
      </div>

      <form className="mb-3 flex gap-2" onSubmit={submit}>
        <input
          className="min-w-0 flex-1 rounded-lg border border-line-strong bg-white px-3 py-2.5 text-[0.88rem] disabled:opacity-70"
          type="text"
          value={q}
          maxLength={200}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Ask about scores, batters, bowlers, overs…"
          aria-label="Your question"
          disabled={ask.isPending}
        />
        <button
          type="button"
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-500"
          disabled
          title="Voice Ask (bonus feature)"
          aria-label="Voice Ask is not ready yet"
        >
          <Mic size={16} aria-hidden="true" />
        </button>
        <button
          type="submit"
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg bg-brand text-white transition-colors hover:bg-brand-dark disabled:opacity-50"
          disabled={ask.isPending || q.trim().length === 0}
          aria-label="Ask AI"
        >
          <Sparkles size={16} aria-hidden="true" />
        </button>
      </form>

      {ask.isPending && (
        <p className="text-[0.84rem] text-muted" role="status">
          Reading the ball data…
        </p>
      )}
      {failure && (
        <CricketError title="The match desk could not answer just now">{failure}</CricketError>
      )}
      {ask.data && (
        <div className="rounded-md border-l-[3px] border-brand bg-brand-soft px-3 py-2.5 text-[0.88rem] text-ink" role="status">
          {ask.data.answer}
        </div>
      )}
    </section>
  );
}
