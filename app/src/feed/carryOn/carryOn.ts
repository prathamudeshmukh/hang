import type { Item } from '../../db/schema.ts';
import { CARRY_ON_COPY } from './carryOnCopy.ts';

export type CarryOnAnswer = 'finished' | 'notYet';

/**
 * One feed session's question (#123): an opening is sent out (`opening`), the app goes behind the browser (`away`),
 * comes back on the same page (`asking`), and is answered. Kept in memory only: anything else is silence.
 */
export type CarryOnState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'opening'; readonly id: string }
  | { readonly kind: 'away'; readonly id: string }
  | { readonly kind: 'asking'; readonly id: string }
  | { readonly kind: 'answered'; readonly id: string; readonly answer: CarryOnAnswer };

export type CarryOnEvent =
  /** Read/Watch was tapped; `asks` is `asksFinished` for its item. */
  | { readonly kind: 'opened'; readonly id: string; readonly asks: boolean }
  /** The browser couldn't be opened: nothing went out. */
  | { readonly kind: 'notOpened' }
  /** The app went to the background. */
  | { readonly kind: 'left' }
  /** The app is in front again, on the page `shownId`. */
  | { readonly kind: 'returned'; readonly shownId: string | null }
  /** The page on screen, after a swipe. */
  | { readonly kind: 'shown'; readonly shownId: string | null }
  | { readonly kind: 'answered'; readonly answer: CarryOnAnswer };

export const IDLE: CarryOnState = { kind: 'idle' };

type LengthFields = Pick<Item, 'readingMin' | 'durationS' | 'readAt'>;

/** Only something with a length is gone through and finished; a quote or a list is kept, never finished (#123). */
export function asksFinished({ readingMin, durationS, readAt }: LengthFields): boolean {
  return (readingMin !== null || durationS !== null) && readAt === null;
}

function returned(state: CarryOnState, shownId: string | null): CarryOnState {
  if (state.kind === 'away' && state.id === shownId) return { kind: 'asking', id: state.id };
  // `opening` never went away: the browser didn't open.
  return state.kind === 'away' || state.kind === 'opening' ? IDLE : state;
}

function left(state: CarryOnState): CarryOnState {
  return state.kind === 'opening' || state.kind === 'asking' ? { kind: 'away', id: state.id } : state;
}

function shown(state: CarryOnState, shownId: string | null): CarryOnState {
  return state.kind !== 'idle' && state.id !== shownId ? IDLE : state;
}

export function carryOnStep(state: CarryOnState, event: CarryOnEvent): CarryOnState {
  switch (event.kind) {
    case 'opened':
      return event.asks ? { kind: 'opening', id: event.id } : IDLE;
    case 'notOpened':
      return state.kind === 'opening' ? IDLE : state;
    case 'left':
      return left(state);
    case 'returned':
      return returned(state, event.shownId);
    case 'shown':
      return shown(state, event.shownId);
    case 'answered':
      return state.kind === 'asking' ? { kind: 'answered', id: state.id, answer: event.answer } : state;
  }
}

export type NoteLine =
  | { readonly kind: 'note'; readonly text: string }
  | { readonly kind: 'ask' }
  | { readonly kind: 'answered'; readonly text: string };

const ANSWERED_NOTES: Readonly<Record<CarryOnAnswer, string>> = {
  finished: CARRY_ON_COPY.finishedNote,
  notYet: CARRY_ON_COPY.carriedOn,
};

/** What a page's note line says: its note, the question, or what the answer did. */
export function noteLine(state: CarryOnState, page: { readonly id: string; readonly note: string }): NoteLine {
  if (state.kind === 'asking' && state.id === page.id) return { kind: 'ask' };
  if (state.kind === 'answered' && state.id === page.id) return { kind: 'answered', text: ANSWERED_NOTES[state.answer] };
  return { kind: 'note', text: page.note };
}
