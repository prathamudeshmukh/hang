import type { ItemsRepository } from '../db/itemsRepository.ts';
import type { Item } from '../db/schema.ts';
import { toCardModel } from '../grid/cardModel.ts';
import type { UpNextStore } from '../upNext/upNextStore.ts';
import { addDays, dayStart, upNextDay } from '../upNext/upNextDay.ts';
import { noteContent } from './eveningCopy.ts';
import { eveningTime, upcomingNights, type EveningTime, type Night } from './eveningNights.ts';
import type { EveningStore } from './eveningStore.ts';
import { planEvenings, type PlannedNight } from './planEvenings.ts';

/** One evening note, ready for Android. */
export interface ScheduledNote {
  readonly id: string;
  readonly at: Date;
  readonly title: string;
  readonly body: string;
  readonly itemId: string;
}

/** The phone's notifications: the only part that touches native code (`appEvening.ts`). */
export interface Notifier {
  allowed(): Promise<boolean>;
  /** Android's own prompt; true once notifications are allowed. */
  ask(): Promise<boolean>;
  /** Cancels every scheduled note and schedules these. */
  replaceAll(notes: readonly ScheduledNote[]): Promise<void>;
  show(note: ScheduledNote): Promise<void>;
}

export interface EveningDeps {
  readonly store: EveningStore;
  readonly upNext: Pick<UpNextStore, 'settle'>;
  readonly items: Pick<ItemsRepository, 'listEveningCandidates' | 'listByIds'>;
  readonly notifier: Notifier;
  readonly now: () => Date;
  readonly warn: (message: string) => void;
}

/** The furthest night planned is a week on; candidates are read once for all of them. */
const FURTHEST_NIGHT_DAYS = 8;

function toNote(night: PlannedNight, item: Item): ScheduledNote {
  const card = toCardModel(item, null, night.fireAt);
  const { title, body } = noteContent({ card, item, slot: night.slot, fireAt: night.fireAt });
  return { id: `evening-${night.day}`, at: night.fireAt, title, body, itemId: item.id };
}

/** SPEC §5 Evening notification (#124): plans the nights, keeps them, and hands them to the phone. */
export function createEvening(deps: EveningDeps) {
  const { store, notifier } = deps;

  function plan(now: Date, nights: readonly Night[]): readonly PlannedNight[] {
    const today = upNextDay(now).day;
    const picks = deps.upNext.settle(now);
    return planEvenings({
      today,
      nights,
      candidates: deps.items.listEveningCandidates({ until: addDays(today, FURTHEST_NIGHT_DAYS), openedBefore: dayStart(today).toISOString() }),
      todaysPicks: picks.map(({ slot, itemId, carryOn, opened }) => ({ slot, itemId, carryOn, opened })),
      named: store.named(now),
    });
  }

  function notesFor(planned: readonly PlannedNight[]): readonly ScheduledNote[] {
    const byId = new Map(deps.items.listByIds(planned.map(({ itemId }) => itemId)).map((item) => [item.id, item]));
    return planned.flatMap((night) => {
      const item = byId.get(night.itemId);
      return item ? [toNote(night, item)] : [];
    });
  }

  async function quiet(now: Date): Promise<void> {
    store.replacePlan(now, []);
    await notifier.replaceAll([]);
  }

  async function schedule(): Promise<void> {
    const now = deps.now();
    if (!store.prefs().on) return quiet(now);
    if (!(await notifier.allowed())) {
      store.updatePrefs({ on: false });
      return quiet(now);
    }
    // A sign-out can wipe the account while Android answers: plan nothing into an empty database.
    if (!store.prefs().on) return quiet(now);
    const planned = plan(now, upcomingNights(now, store.prefs().time));
    store.replacePlan(now, planned);
    await notifier.replaceAll(notesFor(planned));
  }

  // One reschedule at a time, in the order asked: an open and a sync can land together.
  let running: Promise<void> = Promise.resolve();
  function reschedule(): Promise<void> {
    running = running.then(schedule).catch((error: unknown) => deps.warn(`[evening] ${String(error)}`));
    return running;
  }

  async function turnOn(): Promise<boolean> {
    const allowed = (await notifier.allowed()) || (await notifier.ask());
    store.updatePrefs({ asked: true, on: allowed });
    await reschedule();
    return allowed;
  }

  return {
    prefs: store.prefs,
    reschedule,
    turnOn,

    /** The one-time ask under Up next: only a yes brings up Android's prompt. */
    async answerAsk(yes: boolean): Promise<boolean> {
      if (yes) return turnOn();
      store.updatePrefs({ asked: true });
      return false;
    },

    async turnOff(): Promise<void> {
      store.updatePrefs({ on: false });
      await reschedule();
    },

    async setTime(time: EveningTime): Promise<void> {
      store.updatePrefs({ time: eveningTime(time) });
      await reschedule();
    },

    /**
     * Test builds' `hang://dev/evening`: tonight's note now, planned as if it fired now, and not kept. `pinned` (the
     * E2E run's own Still warm pick) is named instead of whatever the plan would choose.
     */
    async showNow(pinned?: string): Promise<void> {
      const now = deps.now();
      const tonight = { day: upNextDay(now).day, fireAt: now };
      const [night] = pinned ? [{ ...tonight, itemId: pinned, slot: 'warm' as const }] : plan(now, [tonight]);
      const [note] = night ? notesFor([night]) : [];
      if (note) await notifier.show(note);
    },
  };
}

export type Evening = ReturnType<typeof createEvening>;
