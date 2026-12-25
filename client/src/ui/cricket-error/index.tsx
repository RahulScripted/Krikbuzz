import type { ReactNode } from 'react';
import ballImage from '@/assets/cricket-ball.webp';

export function CricketBall({ size = 'sm' }: { size?: 'sm' | 'lg' }) {
  const sizeClass = size === 'lg' ? 'size-[92px]' : 'size-9';
  return (
    <img
      src={ballImage}
      alt=""
      aria-hidden="true"
      className={`${sizeClass} shrink-0 rounded-full object-cover shadow-[0_4px_8px_rgba(16,24,40,0.12)]`}
    />
  );
}

export function CricketError({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-[#f0d5d2] bg-[#fff8f7] p-3.5 text-left" role="alert">
      <CricketBall />
      <div className="min-w-0">
        <p className="text-[0.84rem] font-extrabold text-[#70252a]">{title}</p>
        <div className="mt-0.5 text-[0.82rem] leading-relaxed text-[#5f4547]">{children}</div>
      </div>
    </div>
  );
}
