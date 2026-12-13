import { pickRediscover } from '../home/rediscover.ts';
import { pickFitsNow, pickStillWarm, type Candidate } from './slots.ts';
import { upNextDay, type Period } from './upNextDay.ts';

export type Slot = 'warm' | 'fits' | 'back';
/** Fits now keeps a row per half of the day (#132); the other slots one per day. */
export type SlotKey = 'warm' | 'fits:day' | 'fits:evening' | 'back';

/** One of today's stored picks (`up_next_picks`, local only). */
export interface PickRow {
  readonly slot: SlotKey;
  readonly itemId: string;
  readonly pickedAt: string;
  /** It took the place of a pick that was turned down. */
  readonly refill: boolean;
  /** The item's `rediscovered_on` before a From the back pick stamped it, so an Undo can put it back. */
  readonly stampBefore: string | null;
}

export interface PlannedPick {
  readonly slot: Slot;
  readonly key: SlotKey;
  readonly itemId: string;
  /** Opened since it was picked: it leaves when Home is seen again, and nothing takes its place. */
  readonly opened: boolean;
  /** Picked on this read. */
  readonly fresh: boolean;
  readonly refill: boolean;
  readonly carryOn: boolean;
}

export interface UpNextInput {
  readonly now: Date;
  /** Today's stored rows. */
  readonly rows: readonly PickRow[];
  /** Items Up next may show: on the wall, not put off with Not now, not opened today. */
  readonly candidates: readonly Candidate[];
  /** Each stored pick's item as it is now; absent when the item is gone. */
  readonly pickedItems: ReadonlyMap<string, PickedItem>;
  /** What tonight's evening note names (#124): a slot that needs a pick takes it, so Home shows what the note said. */
  readonly evening?: EveningNote | null;
}

export type EveningNote = { readonly slot: Slot; readonly itemId: string };

/** What a stored pick's item says now: whether it was opened since, and whether it's carried on. */
export type PickedItem = { readonly lastOpenedAt: string | null; readonly carryOn: boolean };

export interface UpNextPlan {
  /** Carry on first, then Still warm → Fits now → From the back. */
  readonly picks: readonly PlannedPick[];
  /** New rows to store; a From the back row also means stamping its item. */
  readonly writes: readonly PickRow[];
}

const SLOTS: readonly Slot[] = ['warm', 'fits', 'back'];

const keyOf = (slot: Slot, period: Period): SlotKey => (slot === 'fits' ? `fits:${period}` : slot);

function chooser(slot: Slot, now: Date, period: Period): (pool: readonly Candidate[]) => Candidate | null {
  if (slot === 'warm') return (pool) => pickStillWarm(pool, now);
  if (slot === 'fits') return (pool) => pickFitsNow(pool, period);
  return (pool) => pickRediscover(pool, now);
}

interface Planning {
  readonly input: UpNextInput;
  readonly period: Period;
  readonly byId: ReadonlyMap<string, Candidate>;
}

function openedSince(planning: Planning, row: PickRow): boolean {
  const openedAt = planning.input.pickedItems.get(row.itemId)?.lastOpenedAt;
  return openedAt !== null && openedAt !== undefined && Date.parse(openedAt) >= Date.parse(row.pickedAt);
}

type SlotOutcome = { readonly pick: PlannedPick; readonly write: PickRow | null } | null;

/** A stored pick that holds its slot; a carry-on one keeps first place even once opened, so the hero lands back on it. */
function kept(planning: Planning, row: PickRow, { slot, opened }: { readonly slot: Slot; readonly opened: boolean }): SlotOutcome {
  const carryOn = planning.input.pickedItems.get(row.itemId)?.carryOn ?? false;
  return { pick: { slot, key: row.slot, itemId: row.itemId, opened, fresh: false, refill: row.refill, carryOn }, write: null };
}

/** The row this slot answers to now; in the evening, a Fits now opened by day closes the slot for the day. */
function rowFor(planning: Planning, slot: Slot): PickRow | undefined {
  const rows = planning.input.rows;
  const current = rows.find((row) => row.slot === keyOf(slot, planning.period));
  if (current || slot !== 'fits' || planning.period === 'day') return current;
  const dayPick = rows.find((row) => row.slot === 'fits:day');
  return dayPick && openedSince(planning, dayPick) ? dayPick : undefined;
}

/** The note's item, if it belongs in this slot now; a Fits now note is an evening length, so it waits for the evening. */
function eveningPick(planning: Planning, slot: Slot, used: ReadonlySet<string>): Candidate | null {
  const note = planning.input.evening;
  if (!note || note.slot !== slot || used.has(note.itemId)) return null;
  if (slot === 'fits' && planning.period === 'day') return null;
  return planning.byId.get(note.itemId) ?? null;
}

function freshPick(planning: Planning, slot: Slot, used: ReadonlySet<string>): Candidate | null {
  const { now } = planning.input;
  return eveningPick(planning, slot, used) ?? chooser(slot, now, planning.period)(planning.input.candidates.filter(({ id }) => !used.has(id)));
}

function planSlot(planning: Planning, slot: Slot, used: ReadonlySet<string>): SlotOutcome {
  const row = rowFor(planning, slot);
  if (row && openedSince(planning, row)) return kept(planning, row, { slot, opened: true });
  if (row && planning.byId.has(row.itemId) && !used.has(row.itemId)) return kept(planning, row, { slot, opened: false });
  const { now } = planning.input;
  const picked = freshPick(planning, slot, used);
  if (!picked) return null;
  const write: PickRow = {
    slot: keyOf(slot, planning.period),
    itemId: picked.id,
    pickedAt: now.toISOString(),
    refill: row !== undefined,
    stampBefore: slot === 'back' ? picked.rediscoveredOn : null,
  };
  return { pick: { slot, key: write.slot, itemId: picked.id, opened: false, fresh: true, refill: write.refill, carryOn: picked.carryOn }, write };
}

/** SPEC §5 Up next, decided once a day and kept (#132). Pure: the store reads the rows in and writes `writes` back. */
export function planUpNext(input: UpNextInput): UpNextPlan {
  const planning: Planning = { input, period: upNextDay(input.now).period, byId: new Map(input.candidates.map((item) => [item.id, item])) };
  const outcomes = SLOTS.reduce<readonly NonNullable<SlotOutcome>[]>((done, slot) => {
    const outcome = planSlot(planning, slot, new Set(done.map(({ pick }) => pick.itemId)));
    return outcome ? [...done, outcome] : done;
  }, []);
  const picks = outcomes.map(({ pick }) => pick);
  return {
    picks: [...picks.filter(({ carryOn }) => carryOn), ...picks.filter(({ carryOn }) => !carryOn)],
    writes: outcomes.flatMap(({ write }) => (write ? [write] : [])),
  };
}
