import type { CardModel } from '../grid/cardModel.ts';
import type { Item } from '../db/schema.ts';
import type { Slot } from '../upNext/planUpNext.ts';
import { reasonNote } from '../upNext/upNextCopy.ts';
import type { EveningTime } from './eveningNights.ts';

/** The evening note's words (#124, DESIGN.md §8 "Evening note"). */
export const EVENING_COPY = {
  ask: 'One of these each evening?',
  yes: 'Yes',
  no: 'No',
  channel: 'Evening note',
  timeHint: 'Changes when it comes',
} as const;

export interface NoteSource {
  readonly card: Pick<CardModel, 'variant' | 'title' | 'site' | 'byline'>;
  readonly item: Pick<Item, 'createdAt' | 'durationS' | 'readingMin' | 'carryOn'>;
  readonly slot: Slot;
  readonly fireAt: Date;
}

const nameOf = ({ variant, title, site, byline }: NoteSource['card']) => (variant === 'post' ? byline : title) ?? site;

/** One item, never a count: its name over the reason Up next gives for it that night. */
export function noteContent({ card, item, slot, fireAt }: NoteSource): { readonly title: string; readonly body: string } {
  return { title: nameOf(card), body: reasonNote(item, { slot, now: fireAt }) };
}

const HALF_DAY = 12;

export function clockWords({ hour, minute }: EveningTime): string {
  const half = hour < HALF_DAY ? 'am' : 'pm';
  return `${hour % HALF_DAY || HALF_DAY}:${String(minute).padStart(2, '0')} ${half}`;
}

export interface EveningLineWords {
  readonly lead: string;
  /** Tapping it changes the time; null while the note is off. */
  readonly time: string | null;
  readonly action: string;
}

/** Home's foot line (#124): the note's time, or that it's off. */
export function eveningLine({ on, time }: { readonly on: boolean; readonly time: EveningTime }): EveningLineWords {
  return on ? { lead: 'evening note at', time: clockWords(time), action: 'turn off' } : { lead: 'evening note off', time: null, action: 'turn on' };
}
