import { cn } from '@/lib/cn';

interface Props {
  title: string;
  description: string;
  /** Less padding, for use inside a panel. */
  compact?: boolean;
  className?: string;
}

/** Stack of cards, drawn with the page colours. */
function StackedCards() {
  return (
    <div aria-hidden="true" className="relative h-16 w-40">
      <div className="absolute inset-x-5 top-0 h-4 rounded-t-md border border-line/60 bg-[#eef1ef]/60" />
      <div className="absolute inset-x-2.5 top-2 h-4 rounded-t-md border border-line/70 bg-[#eef1ef]" />
      <div className="absolute inset-x-0 top-4 flex h-11 items-center gap-2.5 rounded-md border border-line bg-white px-3 shadow-sm">
        <div className="size-6 shrink-0 rounded bg-[#eef1ef]" />
        <div className="flex flex-1 flex-col gap-1">
          <div className="h-2 w-3/4 rounded bg-[#eef1ef]" />
          <div className="h-1.5 w-1/2 rounded bg-[#eef1ef]/70" />
        </div>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-linear-to-b from-white/0 via-white/60 to-white" />
    </div>
  );
}

/** The "nothing here yet" block: cards, a title and one line of text. */
export function EmptyState({ title, description, compact = false, className }: Props) {
  return (
    <div
      className={cn(
        'flex min-w-0 flex-col items-center justify-center gap-3 px-4 text-center',
        compact ? 'py-7' : 'py-10',
        className,
      )}
    >
      <StackedCards />
      <div className="max-w-sm">
        <p className="text-[1rem] font-extrabold text-gray-900">{title}</p>
        <p className="mt-1 text-[0.84rem] text-muted">{description}</p>
      </div>
    </div>
  );
}
