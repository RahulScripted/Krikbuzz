import confetti, { type Shape } from 'canvas-confetti';

let triangleShape: Shape | null = null;
let cancelActive: (() => void) | null = null;

function getShapes(): Shape[] {
  if (!triangleShape && typeof confetti.shapeFromPath === 'function') {
    triangleShape = confetti.shapeFromPath({ path: 'M0 10 L5 0 L10 10 Z' });
  }
  return triangleShape ? [triangleShape, 'square', 'circle'] : ['square', 'circle'];
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function stopConfetti(): void {
  cancelActive?.();
  cancelActive = null;
}

/** Dual-side triangle confetti cannon matching the user's celebration spec. */
function runDualCannon(durationMs: number, colors: string[], particleCount: number): void {
  stopConfetti();
  const reduced = prefersReducedMotion();
  const duration = reduced ? Math.min(450, durationMs) : durationMs;
  const count = reduced ? Math.max(4, Math.ceil(particleCount / 2)) : particleCount;

  const end = Date.now() + duration;
  const shapes = getShapes();
  let rafId = 0;
  let stopped = false;

  const frame = () => {
    if (stopped) return;
    void confetti({
      particleCount: count,
      angle: 60,
      spread: 75,
      origin: { x: 0, y: 0.72 },
      colors,
      shapes,
      scalar: 1.05,
      zIndex: 1000,
    });
    void confetti({
      particleCount: count,
      angle: 120,
      spread: 75,
      origin: { x: 1, y: 0.72 },
      colors,
      shapes,
      scalar: 1.05,
      zIndex: 1000,
    });
    if (Date.now() < end) {
      rafId = requestAnimationFrame(frame);
    } else {
      cancelActive = null;
    }
  };

  cancelActive = () => {
    stopped = true;
    cancelAnimationFrame(rafId);
  };
  frame();
}

export function fireFourCannon(): void {
  runDualCannon(1200, ['#009270', '#ffcc00', '#000000', '#ffffff'], 8);
}

export function fireSixCannon(): void {
  runDualCannon(1800, ['#ffcc00', '#ff6b00', '#009270', '#000000'], 10);
}

export function fireWicketBurst(): void {
  const reduced = prefersReducedMotion();
  void confetti({
    particleCount: reduced ? 20 : 56,
    spread: 65,
    origin: { x: 0.5, y: 0.35 },
    colors: ['#d93025', '#000000', '#ffcc00'],
    shapes: getShapes(),
    scalar: 0.95,
    zIndex: 1000,
  });
}

/** 15-second dual-side victory cannon (tricolor if India wins, black/gold otherwise). */
export function fireWinCannon(winnerName?: string | null): void {
  const isIndia = !!winnerName && /\bindia\b|\bind\b/i.test(winnerName);
  const colors = isIndia
    ? ['#ff9933', '#ffffff', '#138808', '#ffcc00']
    : ['#000000', '#ffcc00', '#009270'];
  runDualCannon(15_000, colors, 6);
}
