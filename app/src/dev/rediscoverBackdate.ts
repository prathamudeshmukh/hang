import { and, desc, eq, lt } from 'drizzle-orm';
import { onWall } from '../db/onWall.ts';
import { items } from '../db/schema.ts';
import type { HangDb } from '../db/types.ts';

/** Past Rediscover's 30-day thresholds (SPEC §5) with room to spare. */
const BACKDATE_DAYS = 40;
const DAY_MS = 24 * 60 * 60 * 1000;
/** An item saved this recently is still being synced: a pull would put its real date back (#128). */
const SETTLING_MS = 10 * 60 * 1000;

/**
 * Dev tools only (#34): makes the newest ready item old and unopened on this device, so Rediscover has a pick
 * before the library is a month old. Local only, never queued: the next server change to the row undoes it, so
 * an item saved in the last few minutes is passed over while an older one is ready (#128).
 * Returns the item's id, or null when nothing is ready yet.
 */
export function backdateForRediscover(db: HangDb, now: Date): string | null {
  const settledBefore = new Date(now.getTime() - SETTLING_MS).toISOString();
  const newest = newestReady(db, settledBefore) ?? newestReady(db, null);
  if (!newest) return null;
  const longAgo = new Date(now.getTime() - BACKDATE_DAYS * DAY_MS).toISOString();
  db.update(items).set({ createdAt: longAgo, lastOpenedAt: null, rediscoveredOn: null }).where(eq(items.id, newest.id)).run();
  return newest.id;
}

/** The newest ready item on the wall, saved before `savedBefore` when given. */
function newestReady(db: HangDb, savedBefore: string | null) {
  const ready = and(onWall, eq(items.status, 'ready'));
  return db
    .select({ id: items.id })
    .from(items)
    .where(savedBefore === null ? ready : and(ready, lt(items.createdAt, savedBefore)))
    .orderBy(desc(items.createdAt), desc(items.id))
    .get();
}
