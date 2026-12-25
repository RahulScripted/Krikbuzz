import { useCallback, useEffect, useRef } from 'react';
import { BLOSSOMS, LEAVES } from '../lib/blossoms';

const MAX_FLOWERS = 24;
const BURST = 12;
const TRICKLE = 2;
const TRICKLE_EVERY = 460;
const GRAVITY = 200;
const FALL_MAX = 74;

type Flower = {
  el: HTMLSpanElement;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  born: number;
  life: number;
  sway: number;
  flutter: number;
  phase: number;
  depth: number;
};

type Sky = { flowers: Flower[]; loop: number; last: number };

function fly(sky: Sky, now: number) {
  const dt = Math.min(0.05, (now - sky.last) / 1000);
  sky.last = now;
  const alive: Flower[] = [];
  for (const f of sky.flowers) {
    const age = (now - f.born) / 1000;
    if (age >= f.life) {
      f.el.remove();
      continue;
    }
    if (age < 0) {
      alive.push(f);
      continue;
    }
    f.vy += GRAVITY * dt;
    f.vx *= 1 - 1.3 * dt;
    f.vy *= 1 - 1.1 * dt;
    if (f.vy > FALL_MAX) f.vy += (FALL_MAX - f.vy) * Math.min(1, 5 * dt);
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.spin *= 1 - 0.4 * dt;
    f.rot += f.spin * dt;
    const drift = Math.sin(age * f.sway + f.phase) * 9 * Math.min(1, age * 1.2);
    const turn = 0.68 + 0.32 * Math.cos(age * f.flutter + f.phase);
    const open = 1 - Math.pow(1 - Math.min(1, age / 0.35), 3);
    const k = age / f.life;
    const fade = Math.min(1, age / 0.14) * (k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4);
    f.el.style.transform = `translate3d(${(f.x + drift).toFixed(1)}px, ${f.y.toFixed(1)}px, 0) rotate(${f.rot.toFixed(1)}deg) scale(${(0.55 + 0.45 * open).toFixed(3)}) scaleX(${turn.toFixed(3)})`;
    f.el.style.opacity = (fade * (0.72 + 0.28 * f.depth)).toFixed(3);
    alive.push(f);
  }
  sky.flowers = alive;
  sky.loop = alive.length ? requestAnimationFrame((t) => fly(sky, t)) : 0;
}

export function useFlowerBurst(reduced: boolean) {
  const field = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const sky = useRef<Sky>({ flowers: [], loop: 0, last: 0 });
  const trickle = useRef<number | undefined>(undefined);
  const lastArt = useRef(-1);

  const release = useCallback(
    (count: number) => {
      const layer = field.current;
      const stone = button.current;
      if (reduced || !layer || !stone) return;
      const w = stone.offsetWidth;
      const h = stone.offsetHeight;
      const now = performance.now();
      const n = Math.min(count, MAX_FLOWERS - sky.current.flowers.length);
      for (let i = 0; i < n; i++) {
        const leaf = Math.random() < 0.1;
        let art = leaf ? 0 : Math.floor(Math.random() * BLOSSOMS.length);
        if (!leaf && art === lastArt.current) art = (art + 1) % BLOSSOMS.length;
        if (!leaf) lastArt.current = art;
        const depth = Math.random();
        const size = (16 + 16 * Math.pow(depth, 0.85)) * (leaf ? 0.75 : 1);
        const el = document.createElement('span');
        el.className = 'flower-cta-petal';
        el.style.width = el.style.height = `${size.toFixed(1)}px`;
        el.style.marginLeft = el.style.marginTop = `${(-size / 2).toFixed(1)}px`;
        el.style.backgroundImage = leaf ? LEAVES[art] : BLOSSOMS[art];
        el.style.zIndex = String(Math.round(depth * 10));
        if (depth < 0.3) el.style.filter = `blur(${(((0.3 - depth) / 0.3) * 0.9).toFixed(2)}px)`;
        const theta = -Math.PI * (0.52 + Math.random() * 0.44);
        const x = w / 2 + Math.cos(theta) * w * 0.26;
        const y = h / 2 + Math.sin(theta) * h * 0.26;
        const angle = theta + (Math.random() - 0.5) * 0.6;
        const speed = (215 + Math.random() * 95) * (0.8 + 0.3 * depth);
        const rot = Math.random() * 360;
        el.style.opacity = '0';
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg) scale(0.55)`;
        layer.appendChild(el);
        sky.current.flowers.push({
          el,
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          rot,
          spin: (Math.random() - 0.5) * (leaf ? 260 : 170),
          born: now + (count > TRICKLE ? i * 26 : i * 120),
          life: 2.5 + Math.random() * 0.8,
          sway: 2.2 + Math.random() * 2,
          flutter: 3 + Math.random() * 3.5,
          phase: Math.random() * Math.PI * 2,
          depth,
        });
      }
      const state = sky.current;
      if (!state.loop && state.flowers.length) {
        state.last = now;
        state.loop = requestAnimationFrame((t) => fly(state, t));
      }
    },
    [reduced],
  );

  const stop = useCallback(() => {
    window.clearInterval(trickle.current);
    trickle.current = undefined;
  }, []);

  const bloom = useCallback(() => {
    release(BURST);
    stop();
    trickle.current = window.setInterval(() => release(TRICKLE), TRICKLE_EVERY);
  }, [release, stop]);

  const burst = useCallback(() => release(BURST), [release]);

  useEffect(() => {
    const state = sky.current;
    return () => {
      window.clearInterval(trickle.current);
      cancelAnimationFrame(state.loop);
      for (const f of state.flowers) f.el.remove();
      state.flowers = [];
    };
  }, []);

  return { field, button, bloom, burst, stop };
}
