import { useEffect, useRef } from 'react';
import { RefreshCw } from 'lucide-react';

const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

export function generateCaptchaCode(length = 6): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => CHARS[b % CHARS.length]).join('');
}

interface Props {
  code: string;
  onRefresh: () => void;
  disabled?: boolean;
}

/** Renders a distorted, noisy alphanumeric CAPTCHA on canvas to block automated bots. */
export function CaptchaCanvas({ code, onRefresh, disabled }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;

    // Background gradient
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#eef5f2');
    bg.addColorStop(1, '#e1ece7');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Background noise dots
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = `rgba(${30 + Math.floor(Math.random() * 120)}, ${80 + Math.floor(Math.random() * 90)}, ${70 + Math.floor(Math.random() * 90)}, 0.32)`;
      ctx.beginPath();
      ctx.arc(Math.random() * w, Math.random() * h, 1 + Math.random() * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Scrambled interference curves
    for (let i = 0; i < 5; i++) {
      ctx.strokeStyle = `rgba(0, ${100 + Math.floor(Math.random() * 60)}, ${80 + Math.floor(Math.random() * 50)}, 0.35)`;
      ctx.lineWidth = 1.2 + Math.random() * 1.2;
      ctx.beginPath();
      ctx.moveTo(0, Math.random() * h);
      ctx.bezierCurveTo(w * 0.33, Math.random() * h, w * 0.66, Math.random() * h, w, Math.random() * h);
      ctx.stroke();
    }

    // Distorted characters
    const step = (w - 20) / code.length;
    const palette = ['#0b2a22', '#007358', '#1e3a8a', '#7c2d12', '#1f2937'];
    ctx.textBaseline = 'middle';

    [...code].forEach((char, idx) => {
      const x = 14 + idx * step + (Math.random() * 4 - 2);
      const y = h / 2 + (Math.random() * 8 - 4);
      const angle = (Math.random() - 0.5) * 0.55;
      const size = 20 + Math.floor(Math.random() * 5);

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.font = `800 ${size}px "Courier New", monospace`;
      ctx.fillStyle = palette[idx % palette.length];
      ctx.fillText(char, 0, 0);
      ctx.restore();
    });
  }, [code]);

  return (
    <div className="flex w-full items-center gap-1.5">
      <canvas
        ref={canvasRef}
        width={260}
        height={36}
        aria-label="CAPTCHA verification image"
        className="h-9 min-w-0 flex-1 select-none rounded-md border border-line-strong"
      />
      <button
        type="button"
        onClick={onRefresh}
        disabled={disabled}
        aria-label="Refresh CAPTCHA"
        title="New CAPTCHA"
        className="inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-line-strong bg-white text-muted transition-colors hover:border-brand hover:text-brand-dark disabled:opacity-50"
      >
        <RefreshCw size={15} aria-hidden="true" />
      </button>
    </div>
  );
}
