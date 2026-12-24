import { randomUUID } from 'node:crypto';
import { createClient } from 'redis';
import { Bus, type BusEvents } from './bus.js';

const CHANNEL = 'krikbuzz:events:v1';
type EventName = keyof BusEvents;
interface Envelope { origin: string; event: EventName; args: unknown[] }

/** Redis-backed event bus; each event is emitted locally once and relayed to other instances. */
export class RedisBus extends Bus {
  private readonly origin = randomUUID();
  private readonly localListeners = new Map<EventName, Set<(...args: any[]) => void>>();
  private readonly publisher: ReturnType<typeof createClient>;
  private readonly subscriber: ReturnType<typeof createClient>;

  private constructor(private readonly redisUrl: string) {
    super();
    this.publisher = createClient({ url: redisUrl });
    this.subscriber = this.publisher.duplicate();
  }

  static async connect(redisUrl: string): Promise<RedisBus> {
    const bus = new RedisBus(redisUrl);
    bus.publisher.on('error', (error) => console.error('[redis] publisher error:', error.message));
    bus.subscriber.on('error', (error) => console.error('[redis] subscriber error:', error.message));
    await Promise.all([bus.publisher.connect(), bus.subscriber.connect()]);
    await bus.subscriber.subscribe(CHANNEL, (message) => bus.receive(message));
    return bus;
  }

  override emit(eventName: string | symbol, ...args: any[]): boolean {
    const local = super.emit(eventName as any, ...args);
    if (typeof eventName !== 'string' || !['ball', 'cycle', 'status', 'delay', 'overIntro', 'batterIntro', 'chat', 'commentary', 'leaderboard', 'inningsSummary'].includes(eventName)) return local;
    const event = eventName as EventName;
    for (const listener of this.localListeners.get(event) ?? []) listener(...args);
    const envelope: Envelope = { origin: this.origin, event, args };
    void this.publisher.publish(CHANNEL, JSON.stringify(envelope)).catch((error: unknown) => {
      console.error('[redis] event publish failed:', error instanceof Error ? error.message : 'unknown error');
    });
    return local;
  }

  override onLocal<E extends EventName>(event: E, listener: (...args: BusEvents[E]) => void): this {
    const listeners = this.localListeners.get(event) ?? new Set();
    listeners.add(listener as (...args: any[]) => void);
    this.localListeners.set(event, listeners);
    return this;
  }

  async close(): Promise<void> {
    await Promise.all([
      this.subscriber.isOpen ? this.subscriber.quit() : Promise.resolve(),
      this.publisher.isOpen ? this.publisher.quit() : Promise.resolve(),
    ]);
  }

  private receive(raw: string): void {
    try {
      const envelope = JSON.parse(raw) as Envelope;
      if (!envelope || envelope.origin === this.origin || !Array.isArray(envelope.args)) return;
      if (!['ball', 'cycle', 'status', 'delay', 'overIntro', 'batterIntro', 'chat', 'commentary', 'leaderboard', 'inningsSummary'].includes(envelope.event)) return;
      super.emit(envelope.event as any, ...(envelope.args as any[]));
    } catch (error) {
      console.error('[redis] invalid event envelope:', error instanceof Error ? error.message : 'unknown error');
    }
  }
}

export async function createBus(redisUrl?: string): Promise<Bus> {
  return redisUrl ? RedisBus.connect(redisUrl) : new Bus();
}
