import { and, eq, ne } from 'drizzle-orm';
import type { ItemsRepository } from '../db/itemsRepository.ts';
import { upNextPicks } from '../db/schema.ts';
import { eveningNoteOn } from '../evening/eveningStore.ts';
import type { HangDb } from '../db/types.ts';
import { planUpNext, type PickRow, type PlannedPick, type SlotKey } from './planUpNext.ts';
import { dayStart, upNextDay } from './upNextDay.ts';

type StoreItems = Pick<ItemsRepository, 'listUpNextCandidates' | 'listByIds' | 'markRediscovered' | 'restoreRediscovered'>;

const toPickRow = ({ slot, itemId, pickedAt, refill, stampBefore }: typeof upNextPicks.$inferSelect): PickRow => ({ slot, itemId, pickedAt, refill, stampBefore });

/** What an Undo needs to put a slot back as it was (#132). */
export interface SlotSnapshot {
  readonly day: string;
  readonly row: PickRow;
}

/**
 * Up next's day, kept on this device (#122, #132). `settle` reads the day's picks and stores any new ones, stamping a
 * From the back pick; it writes nothing when nothing changed, so Home's live read settles after one more pass.
 */
export function createUpNextStore(db: HangDb, items: StoreItems) {
  function rowsOf(day: string): readonly PickRow[] {
    return db.select().from(upNextPicks).where(eq(upNextPicks.day, day)).all().map(toPickRow);
  }

  function put(day: string, row: PickRow): void {
    db.insert(upNextPicks)
      .values({ day, ...row })
      .onConflictDoUpdate({ target: [upNextPicks.day, upNextPicks.slot], set: { itemId: row.itemId, pickedAt: row.pickedAt, refill: row.refill, stampBefore: row.stampBefore } })
      .run();
  }

  function forgetOtherDays(day: string): void {
    const stale = db.select({ day: upNextPicks.day }).from(upNextPicks).where(ne(upNextPicks.day, day)).get();
    if (stale) db.delete(upNextPicks).where(ne(upNextPicks.day, day)).run();
  }

  function rowHolding(day: string, itemId: string): PickRow | undefined {
    const found = db.select().from(upNextPicks).where(and(eq(upNextPicks.day, day), eq(upNextPicks.itemId, itemId))).get();
    return found ? toPickRow(found) : undefined;
  }

  function rowFor(day: string, slot: SlotKey): PickRow | undefined {
    const found = db.select().from(upNextPicks).where(and(eq(upNextPicks.day, day), eq(upNextPicks.slot, slot))).get();
    return found ? toPickRow(found) : undefined;
  }

  return {
    settle(now: Date): readonly PlannedPick[] {
      const { day } = upNextDay(now);
      forgetOtherDays(day);
      const rows = rowsOf(day);
      const picked = items.listByIds(rows.map(({ itemId }) => itemId));
      const { picks, writes } = planUpNext({
        now,
        rows,
        candidates: items.listUpNextCandidates({ day, openedBefore: dayStart(day).toISOString() }),
        pickedItems: new Map(picked.map(({ id, lastOpenedAt, carryOn }) => [id, { lastOpenedAt, carryOn }])),
        evening: eveningNoteOn(db, day),
      });
      writes.forEach((row) => {
        put(day, row);
        if (row.slot === 'back') items.markRediscovered(row.itemId, day);
      });
      return picks;
    },

    /** The slot holding the item, as it is now, taken before a Let go so Undo can put it back; null if it isn't a pick. */
    snapshot(now: Date, itemId: string): SlotSnapshot | null {
      const { day } = upNextDay(now);
      const row = rowHolding(day, itemId);
      return row ? { day, row } : null;
    },

    /** Undo (#132): the original pick back in its slot; a From the back refill gets its old stamp back. */
    restore({ day, row }: SlotSnapshot): void {
      const refill = rowFor(day, row.slot);
      if (refill && refill.itemId !== row.itemId && refill.slot === 'back') items.restoreRediscovered(refill.itemId, refill.stampBefore);
      put(day, row);
    },
  };
}

export type UpNextStore = ReturnType<typeof createUpNextStore>;
