import { beforeEach, describe, expect, it, vi } from 'vitest';

const shared = vi.hoisted(() => ({ subscribers: new Set<(message: string) => void>() }));

vi.mock('redis', () => ({
  createClient: () => {
    const client: Record<string, any> = {
      isOpen: false,
      on: () => client,
      duplicate: () => makeClient(),
      connect: async () => { client.isOpen = true; },
      subscribe: async (_channel: string, listener: (message: string) => void) => { shared.subscribers.add(listener); },
      publish: async (_channel: string, message: string) => {
        for (const subscriber of shared.subscribers) subscriber(message);
        return shared.subscribers.size;
      },
      quit: async () => { client.isOpen = false; },
    };
    return client;
  },
}));

function makeClient() {
  const client: Record<string, any> = {
    isOpen: false,
    on: () => client,
    duplicate: () => makeClient(),
    connect: async () => { client.isOpen = true; },
    subscribe: async (_channel: string, listener: (message: string) => void) => { shared.subscribers.add(listener); },
    publish: async (_channel: string, message: string) => {
      for (const subscriber of shared.subscribers) subscriber(message);
      return shared.subscribers.size;
    },
    quit: async () => { client.isOpen = false; },
  };
  return client;
}

import { RedisBus } from '../src/lib/redis-bus.js';
import type { BallMessage } from '../src/match/messages.js';

beforeEach(() => shared.subscribers.clear());

describe('RedisBus', () => {
  it('relays fan events to other instances without rerunning local-only side effects', async () => {
    const first = await RedisBus.connect('redis://test');
    const second = await RedisBus.connect('redis://test');
    const message = { type: 'ball', matchId: 'demo', seq: 1 } as BallMessage;
    let firstBroadcast = 0;
    let secondBroadcast = 0;
    let firstSideEffect = 0;
    let secondSideEffect = 0;
    first.on('ball', () => { firstBroadcast += 1; });
    second.on('ball', () => { secondBroadcast += 1; });
    first.onLocal('ball', () => { firstSideEffect += 1; });
    second.onLocal('ball', () => { secondSideEffect += 1; });

    first.emit('ball', message);
    await Promise.resolve();
    expect([firstBroadcast, secondBroadcast]).toEqual([1, 1]);
    expect([firstSideEffect, secondSideEffect]).toEqual([1, 0]);
    await Promise.all([first.close(), second.close()]);
  });
});
