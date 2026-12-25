import type { MatchTab } from '@/types/api';

const block = 'animate-pulse rounded-md bg-[#e7ece9] motion-reduce:animate-none';
const line = 'animate-pulse rounded bg-[#edf1ef] motion-reduce:animate-none';
const card = 'rounded-lg border border-line bg-white p-3';

function Box({ className = '' }: { className?: string }) {
  return <span aria-hidden="true" className={`${block} block ${className}`} />;
}

function TextLine({ className = '' }: { className?: string }) {
  return <span aria-hidden="true" className={`${line} block h-3 ${className}`} />;
}

function Circle({ className = '' }: { className?: string }) {
  return <span aria-hidden="true" className={`${block} block size-8 shrink-0 rounded-full ${className}`} />;
}

/** Top strip with the match chips. */
export function TickerSkeleton() {
  return (
    <div className="bg-[#111816] px-3 py-2" aria-hidden="true">
      <div className="mx-auto flex max-w-[1180px] items-center gap-2">
        <Box className="h-4 w-20 bg-white/15" />
        <Box className="h-4 w-32 bg-white/10" />
      </div>
    </div>
  );
}

export function MatchHeaderSkeleton() {
  return (
    <div className="rounded-t-lg border border-b-0 border-line bg-white px-3.5 pt-3 shadow-card">
      <Box className="h-6 w-3/4 max-w-[420px]" />
      <div className="mt-2 flex gap-2">
        <TextLine className="w-40" />
        <TextLine className="w-16" />
      </div>
      <TextLine className="mt-1.5 w-28" />
      <div className="mt-3 flex flex-wrap gap-2 border-b border-line pb-2">
        {['w-16', 'w-16', 'w-24', 'w-20', 'w-16', 'w-20', 'w-24', 'w-16'].map((w, i) => (
          <Box key={i} className={`h-7 ${w} bg-[#f1f4f2]`} />
        ))}
      </div>
    </div>
  );
}

export function HeroBoardSkeleton() {
  return (
    <section className="grid gap-3 sm:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]" aria-hidden="true">
      <div className="rounded-[10px] border border-line bg-white px-4 py-4 shadow-card sm:px-5">
        <div className="flex items-center justify-between">
          <Box className="h-5 w-20" />
          <Box className="h-5 w-24 bg-[#f1f4f2]" />
        </div>
        <div className="mt-4 flex items-end gap-3">
          <Box className="h-8 w-12" />
          <Box className="h-12 w-28" />
        </div>
        <TextLine className="mt-4 w-2/3" />
        <div className="mt-3 grid grid-cols-3 gap-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="rounded-lg border border-line bg-[#fafbfa] px-2.5 py-2">
              <TextLine className="h-2.5 w-16" />
              <Box className="mx-auto mt-3 h-5 w-12" />
            </div>
          ))}
        </div>
      </div>
      <div className="rounded-[10px] border border-line bg-white p-3 shadow-card">
        <TextLine className="mb-2 h-2.5 w-16" />
        {[0, 1].map((i) => (
          <div key={i} className="flex items-center gap-2 border-t border-[#f1f3f2] py-2.5">
            <Circle />
            <div className="flex-1">
              <TextLine className="w-28" />
              <TextLine className="mt-1.5 h-2 w-16" />
            </div>
            <Box className="h-3 w-8" />
          </div>
        ))}
        <TextLine className="mt-3 h-2.5 w-14" />
        <div className="mt-2 flex gap-2">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Box key={i} className="size-7 rounded-full" />
          ))}
        </div>
      </div>
    </section>
  );
}

export function OverFeedSkeleton() {
  return (
    <section className={card} aria-hidden="true">
      <Box className="h-4 w-36" />
      <div className="mt-3 rounded bg-[#f4f6f5] px-2.5 py-2">
        <TextLine className="w-48" />
      </div>
      <div className="mt-2 flex flex-col">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-2 border-b border-[#f4f6f5] py-2.5 last:border-b-0">
            <Box className="size-7 rounded-full" />
            <div className="flex-1">
              <TextLine className={i % 2 ? 'w-3/5' : 'w-4/5'} />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 border-t border-line pt-3">
        <div className="flex gap-1.5">
          {Array.from({ length: 8 }, (_, i) => (
            <Box key={i} className="size-6 rounded-full" />
          ))}
        </div>
      </div>
    </section>
  );
}

function TableRowsSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div aria-hidden="true">
      <div className="flex items-center justify-between rounded-t-md bg-[#dceee8] px-3 py-2.5">
        <Box className="h-4 w-32 bg-[#c6e2d9]" />
        <Box className="h-4 w-20 bg-[#c6e2d9]" />
      </div>
      <div className="flex gap-2 bg-[#eef1ef] px-2.5 py-2">
        <TextLine className="h-2.5 w-16" />
        <div className="ml-auto flex gap-4">
          {[0, 1, 2, 3, 4].map((i) => (
            <TextLine key={i} className="h-2.5 w-5" />
          ))}
        </div>
      </div>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-2 border-b border-[#edf0ee] px-2.5 py-2.5">
          <TextLine className={i % 2 ? 'w-32' : 'w-40'} />
          <div className="ml-auto flex gap-4">
            {[0, 1, 2, 3, 4].map((n) => (
              <TextLine key={n} className="h-3 w-6" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function ScorecardSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-hidden="true">
      <HeroBoardSkeleton />
      <section className={card}>
        <Box className="h-4 w-24" />
        <div className="mt-3">
          <TableRowsSkeleton />
        </div>
      </section>
    </div>
  );
}

export function SquadsSkeleton() {
  return (
    <section className="flex flex-col gap-3" aria-hidden="true">
      <Box className="h-5 w-48" />
      <div className="grid gap-3 sm:grid-cols-2">
        {[0, 1].map((t) => (
          <div key={t} className="overflow-hidden rounded-xl border border-line bg-white shadow-card">
            <div className="flex items-center gap-2.5 bg-[#e9f2ef] px-3 py-3.5">
              <Box className="size-10 rounded-full bg-[#d8e7e2]" />
              <Box className="h-4 w-28 bg-[#d8e7e2]" />
            </div>
            <div className="grid grid-cols-3 divide-x divide-line border-b border-line py-2.5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex flex-col items-center gap-1.5">
                  <Box className="h-5 w-8" />
                  <TextLine className="h-2 w-12" />
                </div>
              ))}
            </div>
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center gap-2.5 border-t border-[#f2f4f2] px-3 py-2.5">
                <Circle className="size-9" />
                <div className="flex-1">
                  <TextLine className="w-24" />
                  <TextLine className="mt-1 h-2 w-16" />
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

export function OversSkeleton() {
  return (
    <section className={card} aria-hidden="true">
      <div className="mb-3 flex items-center justify-between border-b border-line pb-2">
        <Box className="h-4 w-44" />
        <Box className="h-3 w-20" />
      </div>
      <div className="mb-3 flex gap-2">
        <Box className="h-8 w-28" />
        <Box className="h-8 w-28" />
      </div>
      <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fill,minmax(220px,1fr))]">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-lg border border-line bg-[#fcfdfd] p-2.5">
            <TextLine className="w-28" />
            <TextLine className="mt-2 h-2 w-20" />
            <div className="mt-2 flex gap-1.5">
              {[0, 1, 2, 3, 4, 5].map((n) => (
                <Box key={n} className="size-6 rounded-full" />
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function GraphsSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-hidden="true">
      <div className="flex flex-wrap gap-2">
        {['w-28', 'w-24', 'w-16', 'w-20', 'w-16'].map((w, i) => (
          <Box key={i} className={`h-7 ${w}`} />
        ))}
      </div>
      <section className="rounded-lg border border-line bg-white p-3.5">
        <div className="mb-3 flex items-center justify-between">
          <Box className="h-4 w-32" />
          <Box className="h-7 w-32" />
        </div>
        <div className="relative h-64 rounded-md bg-[#f7faf8]">
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              aria-hidden="true"
              className="absolute inset-x-3 border-t border-dashed border-[#e3e9e6]"
              style={{ top: `${20 + i * 20}%` }}
            />
          ))}
          <Box className="absolute bottom-8 left-6 h-32 w-2/3 rounded-t-xl bg-[#e3efe9]" />
        </div>
      </section>
    </div>
  );
}

export function PredictionsSkeleton() {
  return (
    <section className={card} aria-hidden="true">
      <div className="mb-3 flex items-center justify-between border-b border-line pb-2">
        <Box className="h-4 w-56" />
        <Box className="h-5 w-16 rounded-full" />
      </div>
      <TextLine className="w-4/5" />
      <div className="mt-3 grid grid-cols-3 gap-2.5">
        {[0, 1, 2].map((i) => (
          <Box key={i} className="h-16 rounded-lg bg-[#f4f7f5]" />
        ))}
      </div>
      <Box className="mt-3 h-11 w-56 rounded-md" />
      <div className="mt-5 rounded-lg border border-line bg-[#fbfcfb] p-3">
        <Box className="h-3.5 w-24" />
        <Box className="mt-2 h-16 w-full rounded-md bg-white" />
        <div className="mt-3 grid grid-cols-2 gap-2">
          {[0, 1].map((i) => (
            <Box key={i} className="h-14 rounded-lg border border-line bg-white" />
          ))}
        </div>
      </div>
      <div className="mt-5 flex flex-col gap-2">
        <Box className="h-4 w-28" />
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-3 border-t border-[#f0f3f1] py-2">
            <TextLine className="h-3 w-4" />
            <TextLine className="h-3 w-32" />
            <TextLine className="ml-auto h-3 w-10" />
          </div>
        ))}
      </div>
    </section>
  );
}

export function InfoSkeleton() {
  return (
    <section className="flex flex-col gap-3" aria-hidden="true">
      {[0, 1, 2, 3].map((c) => (
        <div key={c} className="rounded-[10px] border border-line bg-white shadow-card">
          <div className="border-b border-line px-4 py-3">
            <Box className="h-4 w-28" />
          </div>
          <div className="flex flex-col">
            {[0, 1, 2].map((r) => (
              <div key={r} className="grid grid-cols-[110px_1fr] gap-3 border-b border-[#f2f4f2] px-4 py-2.5 last:border-b-0">
                <TextLine className="w-20" />
                <TextLine className={r % 2 ? 'w-2/3' : 'w-4/5'} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

export function SummarySkeleton() {
  return (
    <div className="rounded-lg border border-line bg-white p-3 shadow-card" aria-hidden="true">
      <Box className="h-3.5 w-40" />
      <TextLine className="mt-2 w-full" />
      <TextLine className="mt-1.5 w-5/6" />
      <div className="mt-2 grid gap-1 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Box key={i} className="h-9 rounded-md bg-[#f7f9f8]" />
        ))}
      </div>
    </div>
  );
}

/** Full match-centre placeholder. `tab` picks the section that matches the open tab. */
export function MatchCentreSkeleton({ tab = 'live' }: { tab?: MatchTab }) {
  const section =
    tab === 'scorecard' ? (
      <ScorecardSkeleton />
    ) : tab === 'squads' ? (
      <SquadsSkeleton />
    ) : tab === 'overs' ? (
      <OversSkeleton />
    ) : tab === 'graphs' ? (
      <GraphsSkeleton />
    ) : tab === 'predictions' ? (
      <PredictionsSkeleton />
    ) : tab === 'info' ? (
      <InfoSkeleton />
    ) : tab === 'chat' ? (
      <ChatPanelSkeleton />
    ) : (
      <>
        <HeroBoardSkeleton />
        <OverFeedSkeleton />
      </>
    );

  return (
    <div role="status" aria-label="Loading the match centre">
      <TickerSkeleton />
      <div className="mx-auto w-full max-w-[1180px] flex-1 px-3 pb-7 pt-2.5">
        <MatchHeaderSkeleton />
        <div className="grid gap-3 rounded-b-lg border border-t-0 border-line bg-white p-3 shadow-card">
          <div className="flex min-w-0 flex-col gap-3">{section}</div>
        </div>
      </div>
      <span className="sr-only">Loading the match centre…</span>
    </div>
  );
}

export function LeaderboardSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-2" aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 border-t border-[#f0f3f1] py-2 first:border-t-0">
          <TextLine className="h-3 w-4" />
          <TextLine className="h-3 w-32" />
          <TextLine className="ml-auto h-3 w-10" />
        </div>
      ))}
    </div>
  );
}

/** Chat panel placeholder that keeps the pinned composer in place. */
export function ChatPanelSkeleton() {
  return (
    <section
      className="flex h-[clamp(380px,calc(100dvh-360px),620px)] flex-col overflow-hidden rounded-lg border border-line bg-white"
      aria-hidden="true"
    >
      <div className="flex items-center justify-between border-b border-line px-3 py-2.5">
        <Box className="h-4 w-28" />
        <Box className="h-3 w-14" />
      </div>
      <div className="flex-1 space-y-2 bg-[#f7f9f8] px-2.5 py-3">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className={`flex gap-2 ${i % 2 ? 'flex-row-reverse' : ''}`}>
            <Circle className="size-7" />
            <Box className={`h-9 rounded-2xl ${i % 2 ? 'w-1/2' : 'w-2/3'}`} />
          </div>
        ))}
      </div>
      <div className="border-t border-line px-2.5 pb-2.5 pt-2">
        <div className="flex gap-1.5">
          {[0, 1, 2, 3, 4].map((i) => (
            <Box key={i} className="size-11 rounded-xl bg-[#f4f7f5]" />
          ))}
        </div>
        <Box className="mt-2 h-11 w-full rounded-xl bg-[#f4f7f5]" />
      </div>
    </section>
  );
}
