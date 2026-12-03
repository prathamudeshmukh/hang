export interface PendingAdvancePorts {
  /** Runs `run` after `ms`; returns what cancels it. */
  readonly wait: (ms: number, run: () => void) => () => void;
  readonly advance: () => void;
  readonly pauseMs: number;
}

/** The pause between filing and the next page (#91): long enough to see it land, cancelled by a swipe. */
export function createPendingAdvance({ wait, advance, pauseMs }: PendingAdvancePorts) {
  let cancelWaiting: (() => void) | null = null;
  const cancel = () => {
    cancelWaiting?.();
    cancelWaiting = null;
  };
  const start = () => {
    cancel();
    cancelWaiting = wait(pauseMs, () => {
      cancelWaiting = null;
      advance();
    });
  };
  return { start, cancel };
}
