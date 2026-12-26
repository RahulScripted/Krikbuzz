import { Mic } from 'lucide-react';

interface Props {
  onClose: () => void;
  onAllow: () => void;
}

/** Pre-permission dialog shown before triggering the browser's native microphone prompt. */
export function MicPermissionModal({ onClose, onAllow }: Props) {
  return (
    <div
      className="absolute inset-0 z-20 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mic-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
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
            onClick={onClose}
            className="min-h-9 cursor-pointer rounded-lg border border-line-strong px-3.5 text-[0.8rem] font-bold text-ink transition-colors hover:bg-[#f4f6f5]"
          >
            Not now
          </button>
          <button
            type="button"
            onClick={onAllow}
            className="min-h-9 cursor-pointer rounded-lg bg-brand px-3.5 text-[0.8rem] font-bold text-white transition-colors hover:bg-brand-dark"
          >
            Allow mic
          </button>
        </div>
      </div>
    </div>
  );
}
