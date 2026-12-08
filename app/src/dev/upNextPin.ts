import { desc, eq } from 'drizzle-orm';
import { onWall } from '../db/onWall.ts';
import { items, upNextPicks } from '../db/schema.ts';
import type { HangDb } from '../db/types.ts';
import { upNextDay } from '../upNext/upNextDay.ts';

/**
 * Dev tools only (#132): makes the newest item on the wall today's Still warm pick, unopened and not put off, so the E2E
 * run acts on its own link and never on the account's real picks. Local only, never queued.
 * Returns the item's id, or null when the wall is empty.
 */
export function pinStillWarm(db: HangDb, now: Date): string | null {
  const newest = db.select({ id: items.id }).from(items).where(onWall).orderBy(desc(items.createdAt), desc(items.id)).get();
  if (!newest) return null;
  db.update(items).set({ lastOpenedAt: null, notNowUntil: null }).where(eq(items.id, newest.id)).run();
  const row = { itemId: newest.id, pickedAt: now.toISOString(), refill: false, stampBefore: null };
  db.insert(upNextPicks)
    .values({ day: upNextDay(now).day, slot: 'warm', ...row })
    .onConflictDoUpdate({ target: [upNextPicks.day, upNextPicks.slot], set: row })
    .run();
  return newest.id;
}
