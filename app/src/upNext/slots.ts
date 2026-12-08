import type { Item } from '../db/schema.ts';
import type { Period } from './upNextDay.ts';

/** SPEC §5 Up next: what each slot reads of an item. Light, so every unopened item can be read on each Home read. */
export type Candidate = Pick<Item, 'id' | 'createdAt' | 'lastOpenedAt' | 'rediscoveredOn' | 'readAt' | 'durationS' | 'readingMin' | 'carryOn'>;

const WARM_FOR_DAYS = 7;
const SECONDS_PER_MINUTE = 60;

/** Fits now's two halves: what counts as fitting, and the length it likes best. */
const FITS: Record<Period, { readonly fits: (minutes: number) => boolean; readonly ideal: number }> = {
  day: { fits: (minutes) => minutes <= 15, ideal: 8 },
  evening: { fits: (minutes) => minutes > 15, ideal: 30 },
};

const time = (iso: string) => Date.parse(iso);
const newestFirst = (a: Candidate, b: Candidate) => time(b.createdAt) - time(a.createdAt) || b.id.localeCompare(a.id);

/** Calendar days, not 24-hour blocks, so a daylight-saving change never moves the line. */
function daysBefore(now: Date, days: number): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - days, now.getHours(), now.getMinutes());
}

/** Still warm: saved in the last 7 days, never opened; the one closest to going cold (#132). */
export function pickStillWarm<T extends Candidate>(candidates: readonly T[], now: Date): T | null {
  const warmSince = daysBefore(now, WARM_FOR_DAYS).getTime();
  const warm = candidates.filter((item) => item.lastOpenedAt === null && time(item.createdAt) >= warmSince);
  const oldestFirst = [...warm].sort((a, b) => time(a.createdAt) - time(b.createdAt) || b.id.localeCompare(a.id));
  return oldestFirst[0] ?? null;
}

/** How long it takes, in whole minutes: a video's running time rounded up, else an article's reading time. */
export function lengthMinutes(item: Pick<Candidate, 'durationS' | 'readingMin'>): number | null {
  if (item.durationS !== null && item.durationS > 0) return Math.ceil(item.durationS / SECONDS_PER_MINUTE);
  return item.readingMin !== null && item.readingMin > 0 ? item.readingMin : null;
}

/** Fits now: a carry-on item first; else the length that suits this half of the day. Unknown length never fits. */
export function pickFitsNow<T extends Candidate>(candidates: readonly T[], period: Period): T | null {
  const carryOn = candidates.filter((item) => item.carryOn).sort(newestFirst);
  if (carryOn.length > 0) return carryOn[0];
  const { fits, ideal } = FITS[period];
  const fitting = candidates.flatMap((item) => {
    const minutes = lengthMinutes(item);
    return minutes !== null && fits(minutes) ? [{ item, distance: Math.abs(minutes - ideal) }] : [];
  });
  const closest = [...fitting].sort((a, b) => a.distance - b.distance || newestFirst(a.item, b.item));
  return closest[0]?.item ?? null;
}
