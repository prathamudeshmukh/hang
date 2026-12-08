import { DAY_MS, localMidnight, MONTHS } from '../copy/calendar.ts';
import type { Item } from '../db/schema.ts';
import { durationNote, joinNote, minutesNote } from '../grid/catalogueNote.ts';
import type { Slot } from './planUpNext.ts';
import { upNextDay } from './upNextDay.ts';

/** Up next's words (DESIGN.md §8 "Up next on Home"). */
export const UP_NEXT_COPY = {
  section: 'Up next',
  notNow: 'Not now',
  letGo: 'Let go',
  letGoneLine: 'Let go.',
  undo: 'Undo',
} as const;

const WEEK_DAYS = 7;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

type NoteFields = Pick<Item, 'createdAt' | 'durationS' | 'readingMin' | 'carryOn'>;

function savedDay(createdAt: string, now: Date): string {
  const saved = new Date(createdAt);
  const daysAgo = Math.round((localMidnight(now) - localMidnight(saved)) / DAY_MS);
  if (daysAgo <= 0) return 'saved today';
  if (daysAgo === 1) return 'saved yesterday';
  // A weekday a week back would read as today's.
  if (daysAgo >= WEEK_DAYS) return 'saved a week ago';
  return `saved ${WEEKDAYS[saved.getDay()]}`;
}

function savedMonth(createdAt: string, now: Date): string {
  const saved = new Date(createdAt);
  const month = MONTHS[saved.getMonth()];
  return saved.getFullYear() === now.getFullYear() ? `saved in ${month}` : `saved in ${month} ${saved.getFullYear()}`;
}

const lengthNote = (item: NoteFields) => durationNote(item.durationS) ?? minutesNote(item.readingMin);

function fitsWord(item: NoteFields, now: Date): string {
  if (item.carryOn) return 'carry on';
  return upNextDay(now).period === 'evening' ? 'fits tonight' : 'fits now';
}

/** Why a card is in Up next: the note it reads first (*still warm · saved Sunday*). */
export function reasonNote(item: NoteFields, { slot, now }: { readonly slot: Slot; readonly now: Date }): string {
  if (slot === 'warm') return joinNote(['still warm', savedDay(item.createdAt, now)]);
  if (slot === 'fits') return joinNote([fitsWord(item, now), lengthNote(item)]);
  return joinNote(['from the back', savedMonth(item.createdAt, now)]);
}
