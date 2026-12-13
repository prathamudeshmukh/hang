import { pickRediscover } from '../home/rediscover.ts';
import type { Item } from '../db/schema.ts';
import type { Slot } from '../upNext/planUpNext.ts';
import { pickFitsNow, pickStillWarm, type Candidate } from '../upNext/slots.ts';
import { addDays } from '../upNext/upNextDay.ts';
import type { Night } from './eveningNights.ts';

/** An Up next candidate, with the day Not now keeps it away until. */
export type EveningCandidate = Candidate & Pick<Item, 'notNowUntil'>;

/** A night whose note has fired: what it named. */
export interface NamedNight {
  readonly night: string;
  readonly itemId: string;
}

export interface EveningInput {
  /** Today's Up next day. */
  readonly today: string;
  readonly nights: readonly Night[];
  readonly candidates: readonly EveningCandidate[];
  /** What Home shows today, in its order: tonight names one of these when it can. */
  readonly todaysPicks: readonly TodaysPick[];
  readonly named: readonly NamedNight[];
}

export interface PlannedNight extends Night {
  readonly itemId: string;
  /** The Up next slot it fills, so Home hangs the same item that day. */
  readonly slot: Slot;
}

/** An item named on one night isn't named again for a week (SPEC §5). */
const QUIET_FOR_DAYS = 7;

export type TodaysPick = { readonly slot: Slot; readonly itemId: string; readonly carryOn: boolean; readonly opened: boolean };

type Choice = { readonly slot: Slot; readonly itemId: string } | null;

const recentlyNamed = (named: readonly NamedNight[], day: string) => {
  const since = addDays(day, -QUIET_FOR_DAYS);
  return new Set(named.filter(({ night }) => night > since && night < day).map(({ itemId }) => itemId));
};

type Chooser = { readonly slot: Slot; readonly pick: (pool: readonly EveningCandidate[], fireAt: Date) => EveningCandidate | null };

/** Carry on → Still warm → Fits now (the evening's length) → From the back, as Up next orders its picks. */
const CHOOSERS: readonly Chooser[] = [
  { slot: 'fits', pick: (pool) => pickFitsNow(pool.filter(({ carryOn }) => carryOn), 'evening') },
  { slot: 'warm', pick: pickStillWarm },
  { slot: 'fits', pick: (pool) => pickFitsNow(pool, 'evening') },
  { slot: 'back', pick: pickRediscover },
];

/** The first chooser with a pick, among the slots Home can still hang it in. */
function chooseFrom(pool: readonly EveningCandidate[], { fireAt, held }: { readonly fireAt: Date; readonly held: ReadonlySet<Slot> }): Choice {
  for (const { slot, pick } of CHOOSERS) {
    const picked = held.has(slot) ? null : pick(pool, fireAt);
    if (picked) return { slot, itemId: picked.id };
  }
  return null;
}

/** A daytime Fits now pick gives way to an evening length at 18:00 (unless opened); a carry-on one holds all day. */
const staysTonight = ({ slot, carryOn, opened }: TodaysPick) => slot !== 'fits' || carryOn || opened;

function chooseFor(input: EveningInput, night: Night, named: readonly NamedNight[]): Choice {
  const quiet = recentlyNamed(named, night.day);
  const pool = input.candidates.filter(({ id, notNowUntil }) => !quiet.has(id) && (notNowUntil === null || notNowUntil <= night.day));
  if (night.day !== input.today) return chooseFrom(pool, { fireAt: night.fireAt, held: new Set() });
  const staying = input.todaysPicks.filter(staysTonight);
  const shown = staying.find((pick) => !pick.opened && pool.some(({ id }) => id === pick.itemId));
  // Home keeps a slot it has filled, so anything else tonight must go where Home can still hang it.
  return shown ? { slot: shown.slot, itemId: shown.itemId } : chooseFrom(pool, { fireAt: night.fireAt, held: new Set(staying.map(({ slot }) => slot)) });
}

/** SPEC §5 Evening notification: one item a night, planned ahead (#124). Pure. */
export function planEvenings(input: EveningInput): readonly PlannedNight[] {
  return input.nights.reduce<readonly PlannedNight[]>((planned, night) => {
    const choice = chooseFor(input, night, [...input.named, ...planned.map(({ day, itemId }) => ({ night: day, itemId }))]);
    return choice ? [...planned, { ...night, ...choice }] : planned;
  }, []);
}
