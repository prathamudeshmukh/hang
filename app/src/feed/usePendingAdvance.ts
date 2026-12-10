import { useEffect, useMemo } from 'react';
import { MOTION } from '@/theme/tokens';
import { createPendingAdvance } from './filing/pendingAdvance';

function waitFor(ms: number, run: () => void) {
  const timer = setTimeout(run, ms);
  return () => clearTimeout(timer);
}

export type PendingAdvance = ReturnType<typeof createPendingAdvance>;

/**
 * The feed's one pause before the next page (#91, #133): filing and the ⋯ sheet share it, so a second action restarts
 * it rather than stepping twice. A swipe, a back or an Undo cancels it.
 */
export function usePendingAdvance(advance: () => void): PendingAdvance {
  const pending = useMemo(() => createPendingAdvance({ wait: waitFor, advance, pauseMs: MOTION.filedPauseMs }), [advance]);
  useEffect(() => pending.cancel, [pending]);
  return pending;
}
