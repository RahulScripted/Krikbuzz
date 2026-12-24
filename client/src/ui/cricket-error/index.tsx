import type { ReactNode } from 'react';

export function CricketBall({ size = 'sm' }: { size?: 'sm' | 'lg' }) {
  const sizeClass = size === 'lg' ? 'size-[92px]' : 'size-9';
  const svgClass = size === 'lg' ? 'inset-[9px] size-[74px]' : 'inset-[4px] size-[28px]';
  return (
    <span
      className={`relative inline-flex shrink-0 rotate-[-12deg] items-center justify-center rounded-full border border-[#7e1c23] bg-[radial-gradient(circle_at_32%_25%,#ef7773_0%,#c83239_43%,#8e1e27_78%,#64161e_100%)] shadow-[inset_-7px_-8px_14px_rgba(48,0,4,0.25),inset_4px_5px_10px_rgba(255,255,255,0.24),0_4px_8px_rgba(16,24,40,0.12)] ${sizeClass}`}
      aria-hidden="true"
    >
      <svg className={`absolute ${svgClass}`} viewBox="0 0 74 74" fill="none">
        <path d="M7 49C23 41 39 24 53 7L66 19C51 38 34 54 15 65L7 49Z" fill="#71212a" fillOpacity=".86" />
        <path d="M5 45C23 37 39 21 50 5M12 61C31 51 48 35 67 17" stroke="#f1d6b3" strokeWidth="3" strokeLinecap="round" />
        <path d="M10 43l3 5M15 40l3 5M20 37l3 5M25 33l3 5M30 29l3 5M35 25l3 5M40 21l3 5M45 16l3 5M50 12l3 5M17 58l-2-5M22 55l-2-5M27 51l-2-5M32 47l-2-5M37 43l-2-5M42 38l-2-5M47 33l-2-5M52 28l-2-5M57 23l-2-5M62 19l-2-5" stroke="#f1d6b3" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </span>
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
