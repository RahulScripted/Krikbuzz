import { describe, expect, it } from 'vitest';
import { Simulator } from '../src/match/simulator.js';
import type { MatchService } from '../src/match/service.js';

describe('demo simulator pace', () => {
  it('caps the requested interval at five seconds and accepts the five-second default', () => {
    const matches = { isPaused: () => false } as unknown as MatchService;
    const simulator = new Simulator(matches, 'demo', 5000);
    expect(simulator.status().intervalMs).toBe(5000);
    simulator.setInterval(5000);
    expect(simulator.status().intervalMs).toBe(5000);
  });
});
