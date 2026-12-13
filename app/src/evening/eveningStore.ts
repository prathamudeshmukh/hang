import { eq } from 'drizzle-orm';
import { eveningNotes, eveningPrefs } from '../db/schema.ts';
import type { HangDb } from '../db/types.ts';
import type { EveningNote } from '../upNext/planUpNext.ts';
import { addDays, upNextDay } from '../upNext/upNextDay.ts';
import { DEFAULT_EVENING_TIME, type EveningTime } from './eveningNights.ts';
import type { NamedNight, PlannedNight } from './planEvenings.ts';

export interface EveningPrefs {
  readonly on: boolean;
  /** The one-time ask under Up next was answered. */
  readonly asked: boolean;
  readonly time: EveningTime;
}

const PREFS_ROW = 1;
const DEFAULT_PREFS: EveningPrefs = { on: false, asked: false, time: DEFAULT_EVENING_TIME };

/** A note this old no longer keeps its item quiet (planEvenings' week), so it can go. */
const KEEP_NAMED_DAYS = 8;

const hasFired = (fireAt: string, now: Date) => Date.parse(fireAt) <= now.getTime();

/** The night's item (#124), for Up next to hang that day. */
export function eveningNoteOn(db: HangDb, day: string): EveningNote | null {
  const row = db.select().from(eveningNotes).where(eq(eveningNotes.night, day)).get();
  return row ? { slot: row.slot, itemId: row.itemId } : null;
}

/** The evening note's settings and nights, kept on this device only (#124). */
export function createEveningStore(db: HangDb) {
  function prefs(): EveningPrefs {
    const row = db.select().from(eveningPrefs).where(eq(eveningPrefs.id, PREFS_ROW)).get();
    return row ? { on: row.on, asked: row.asked, time: { hour: row.hour, minute: row.minute } } : DEFAULT_PREFS;
  }

  return {
    prefs,

    updatePrefs(changes: Partial<EveningPrefs>): void {
      const { on, asked, time } = { ...prefs(), ...changes };
      const row = { on, asked, hour: time.hour, minute: time.minute };
      db.insert(eveningPrefs).values({ id: PREFS_ROW, ...row }).onConflictDoUpdate({ target: eveningPrefs.id, set: row }).run();
    },

    /** The notes that have fired, newest last. */
    named(now: Date): readonly NamedNight[] {
      return db.select().from(eveningNotes).all()
        .filter(({ fireAt }) => hasFired(fireAt, now))
        .map(({ night, itemId }) => ({ night, itemId }));
    },

    noteFor: (day: string): EveningNote | null => eveningNoteOn(db, day),

    /** Nights still to come are replaced by `plan`; fired ones stay a week, so their items stay quiet. */
    replacePlan(now: Date, plan: readonly PlannedNight[]): void {
      const forgetBefore = addDays(upNextDay(now).day, -KEEP_NAMED_DAYS);
      db.transaction((tx) => {
        tx.select().from(eveningNotes).all()
          .filter(({ night, fireAt }) => !hasFired(fireAt, now) || night < forgetBefore)
          .forEach(({ night }) => tx.delete(eveningNotes).where(eq(eveningNotes.night, night)).run());
        plan.forEach(({ day, itemId, slot, fireAt }) => {
          const row = { itemId, slot, fireAt: fireAt.toISOString() };
          tx.insert(eveningNotes).values({ night: day, ...row }).onConflictDoUpdate({ target: eveningNotes.night, set: row }).run();
        });
      });
    },
  };
}

export type EveningStore = ReturnType<typeof createEveningStore>;
