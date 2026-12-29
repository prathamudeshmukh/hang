import type { Item } from '../../db/schema.ts';
import { INBOX_TITLE } from '../../home/homeLists.ts';
import { placeName } from '../moveChoices.ts';
import { sinceWords } from '../savedNote.ts';
import { LET_GO_COPY } from './letGoCopy.ts';

/** Where an item stands on the wall: let go, put off, and where it hangs. */
export type Standing = Pick<Item, 'archivedAt' | 'notNowUntil' | 'collectionId'>;

/** An item as it stood when the feed opened, and as it stands now. */
export interface StandingChange {
  readonly before: Standing;
  readonly now: Standing;
}

interface NoteContext {
  readonly collections: readonly { readonly id: string; readonly name: string }[];
  readonly now: Date;
}

function letGoNote(archivedAt: string, now: Date): string {
  const at = new Date(archivedAt);
  return Number.isNaN(at.getTime()) ? LET_GO_COPY.letGoNote : `${LET_GO_COPY.letGoNote} · ${sinceWords(at, now)}`;
}

function backNote(collectionId: string | null, collections: NoteContext['collections']): string {
  const name = placeName(collections, collectionId);
  if (name === null) return LET_GO_COPY.back;
  return `${LET_GO_COPY.back} in ${name === INBOX_TITLE ? LET_GO_COPY.inbox : name}`;
}

/**
 * What a page's note says about a no (#133): *let go · today*, *back in AI*, or *not now · back in two weeks* when it was
 * put off in this feed. Null: it says its usual note.
 */
export function standingNote({ before, now }: StandingChange, { collections, now: clock }: NoteContext): string | null {
  if (now.archivedAt !== null) return letGoNote(now.archivedAt, clock);
  if (before.archivedAt !== null) return backNote(now.collectionId, collections);
  if (now.notNowUntil !== null && now.notNowUntil !== before.notNowUntil) return LET_GO_COPY.notNowNote;
  return null;
}

export type NoChoice = 'notNow' | 'letGo' | 'bringBack';
export type MenuChoice = 'rename' | NoChoice;

/** The ⋯ sheet's no's (DESIGN.md §8): Bring back on what was let go; Not now only for Up next's picks. */
function noChoices({ letGo, fromUpNext }: { readonly letGo: boolean; readonly fromUpNext: boolean }): readonly NoChoice[] {
  if (letGo) return ['bringBack'];
  return fromUpNext ? ['notNow', 'letGo'] : ['letGo'];
}

/** The ⋯ sheet's words: Rename (#101) about the item first, then the no's. */
export function menuChoices(page: { readonly letGo: boolean; readonly fromUpNext: boolean }): readonly MenuChoice[] {
  return ['rename', ...noChoices(page)];
}
