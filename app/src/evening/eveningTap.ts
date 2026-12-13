/** A tapped evening note: which item, and when (ms). */
export interface Tap {
  readonly itemId: string;
  readonly at: number;
}

/**
 * Long enough for a cold start to bring Home up; a tap that lands while something else covers Home (a room, the feed)
 * is let go after this, so a later visit to Home never flies off on its own.
 */
export const TAP_FRESH_MS = 10_000;

/** A tapped evening note waits here until Up next can open it (#124). */
export function createTapInbox(now: () => number) {
  let pending: Tap | null = null;
  const listeners = new Set<() => void>();
  const tell = () => listeners.forEach((listener) => listener());
  return {
    put(itemId: string): void {
      pending = { itemId, at: now() };
      tell();
    },
    peek: (): Tap | null => pending,
    take(): Tap | null {
      const taken = pending;
      pending = null;
      if (taken !== null) tell();
      return taken;
    },
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export type TapInbox = ReturnType<typeof createTapInbox>;

export interface TapScene {
  readonly shownIds: readonly string[];
  /** Something covers Home, or a hero is in the air. */
  readonly away: boolean;
  /** Home's arrival has settled. */
  readonly arrived: boolean;
  readonly now: number;
}

export type TapStep = 'idle' | 'wait' | 'open' | 'drop';

/** The hero flies from the named Up next card; an item that has left Up next, or a stale tap, just leaves you be. */
export function tapStep(tap: Tap | null, { shownIds, away, arrived, now }: TapScene): TapStep {
  if (tap === null) return 'idle';
  if (now - tap.at > TAP_FRESH_MS) return 'drop';
  if (away || !arrived) return 'wait';
  return shownIds.includes(tap.itemId) ? 'open' : 'drop';
}
