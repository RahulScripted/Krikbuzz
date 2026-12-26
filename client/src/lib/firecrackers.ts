import confetti from 'canvas-confetti';

let activeTimer: number | null = null;

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function stopFirecrackers(): void {
  if (activeTimer !== null) {
    window.clearInterval(activeTimer);
    activeTimer = null;
  }
}

/**
 * Continuous radial firecracker bursts across the full screen for tournament champions.
 * Automatically respects prefers-reduced-motion and cleans up after durationMs.
 */
export function fireFirecrackers(durationMs = 120_000): void {
  stopFirecrackers();
  if (prefersReducedMotion()) return;

  const palette = ['#ffcc00', '#ff5e3a', '#00e5a8', '#ff2d75', '#ffffff', '#60a5fa'];
  const end = Date.now() + durationMs;

  const explode = () => {
    if (Date.now() >= end) {
      stopFirecrackers();
      return;
    }
    const x = 0.15 + Math.random() * 0.7;
    const y = 0.14 + Math.random() * 0.42;
    const c1 = palette[Math.floor(Math.random() * palette.length)];
    const c2 = palette[Math.floor(Math.random() * palette.length)];

    void confetti({
      particleCount: 48,
      spread: 360,
      startVelocity: 26 + Math.random() * 14,
      decay: 0.92,
      gravity: 0.75,
      scalar: 1.05,
      origin: { x, y },
      colors: [c1, c2, '#ffffff'],
      ticks: 110,
      zIndex: 1200,
    });
  };

  explode();
  setTimeout(explode, 320);
  activeTimer = window.setInterval(explode, 950);
}
