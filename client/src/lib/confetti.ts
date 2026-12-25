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
  if (prefersReducedMotion()) return;
  const duration = durationMs;
  const count = particleCount;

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
  runDualCannon(1500, ['#ffcc00', '#ff6b00', '#009270', '#000000'], 10);
}

/** Short gold burst for a team milestone such as 50 or 100 runs. */
export function fireMilestone(): void {
  if (prefersReducedMotion()) return;
  void confetti({
    particleCount: 40,
    spread: 70,
    origin: { x: 0.5, y: 0.4 },
    colors: ['#ffcc00', '#009270', '#ffffff'],
    shapes: getShapes(),
    scalar: 0.95,
    zIndex: 1000,
  });
}

export function fireWicketBurst(): void {
  if (prefersReducedMotion()) return;
  void confetti({
    particleCount: 56,
    spread: 65,
    origin: { x: 0.5, y: 0.35 },
    colors: ['#d93025', '#000000', '#ffcc00'],
    shapes: getShapes(),
    scalar: 0.95,
    zIndex: 1000,
  });
}

/** 2-minute continuous dual-side victory celebration (tricolor if India wins, emerald/gold otherwise). */
export function fireWinCannon(winnerName?: string | null): void {
  stopConfetti();
  if (prefersReducedMotion()) return;
  const isIndia = !!winnerName && /\bindia\b|\bind\b/i.test(winnerName);
  const colors = isIndia
    ? ['#ff9933', '#ffffff', '#138808', '#ffcc00']
    : ['#000000', '#ffcc00', '#009270', '#7fe0c0'];
  const shapes = getShapes();
  const end = Date.now() + 120_000;

  const burst = () => {
    void confetti({
      particleCount: 16,
      angle: 60,
      spread: 75,
      origin: { x: 0, y: 0.72 },
      colors,
      shapes,
      scalar: 1.05,
      zIndex: 1100,
    });
    void confetti({
      particleCount: 16,
      angle: 120,
      spread: 75,
      origin: { x: 1, y: 0.72 },
      colors,
      shapes,
      scalar: 1.05,
      zIndex: 1100,
    });
    if (Date.now() >= end) {
      stopConfetti();
    }
  };

  burst();
  const timer = window.setInterval(burst, 750);
  cancelActive = () => {
    window.clearInterval(timer);
  };
}
