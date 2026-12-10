import type { LetGoUndo } from '../../upNext/appUpNext.ts';
import { noAnnouncement } from './letGoCopy.ts';
import type { MenuChoice } from './standing.ts';

/** The page a no is said to: its item, and where Bring back puts it, as TalkBack names it. */
export interface Refusable {
  readonly id: string;
  readonly backTo: string;
}

export interface FeedNoPorts {
  /** Null when it couldn't be let go. */
  readonly letGo: (id: string) => LetGoUndo | null;
  /** False when it failed. */
  readonly bringBack: (id: string) => boolean;
  readonly notNow: (id: string) => boolean;
  readonly announce: (words: string) => void;
  readonly tellUser: (failed: MenuChoice) => void;
  readonly screenReader: () => boolean;
  readonly pending: { readonly start: () => void; readonly cancel: () => void };
}

/**
 * What the ⋯ sheet's words do (#133, DESIGN.md §8): the no, then the next page after the filing pause, or, with TalkBack
 * on, what happened and no move. Only Let go hands back an Undo.
 */
export function createFeedNo({ letGo, bringBack, notNow, announce, tellUser, screenReader, pending }: FeedNoPorts) {
  const said = (page: Refusable, choice: MenuChoice): LetGoUndo | null | false => {
    if (choice === 'letGo') return letGo(page.id) ?? false;
    const done = choice === 'bringBack' ? bringBack(page.id) : notNow(page.id);
    return done ? null : false;
  };
  return {
    choose(page: Refusable, choice: MenuChoice): LetGoUndo | null {
      const outcome = said(page, choice);
      if (outcome === false) {
        tellUser(choice);
        return null;
      }
      if (screenReader()) announce(noAnnouncement(choice, page.backTo));
      else pending.start();
      return outcome;
    },
  };
}
