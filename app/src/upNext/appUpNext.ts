import { appItems, appUpNextStore } from '@/home/appListSources';
import { errorMessage } from '@/home/openItem';
import { addDays, upNextDay } from './upNextDay';
import type { SlotSnapshot } from './upNextStore';

/** SPEC §5: Not now keeps an item out of Up next this long. */
const NOT_NOW_DAYS = 14;

const warn = (message: string) => console.warn(message);

/** What Undo needs after a Let go (#132): the item, and its slot as it was. */
export interface LetGoUndo {
  readonly itemId: string;
  readonly snapshot: SlotSnapshot | null;
}

/** "Not now": out of Up next for two weeks; the slot refills on Home's next read. No Undo (#132). False if it failed. */
export function notNow(itemId: string): boolean {
  try {
    appItems.notNow(itemId, addDays(upNextDay(new Date()).day, NOT_NOW_DAYS));
    return true;
  } catch (error) {
    warn(`Could not put it off: ${errorMessage(error)}`);
    return false;
  }
}

/**
 * "Let go", from Home or the feed (#133): archived, never deleted; a pick's slot refills on Home's next read. Null when
 * it couldn't be let go.
 */
export function letGo(itemId: string): LetGoUndo | null {
  try {
    const snapshot = appUpNextStore.snapshot(new Date(), itemId);
    appItems.archive(itemId);
    return { itemId, snapshot };
  } catch (error) {
    warn(`Could not let it go: ${errorMessage(error)}`);
    return null;
  }
}

/** "Bring back" from the feed (#133): back where it hung, or the Inbox. False if it failed. */
export function bringBack(itemId: string): boolean {
  try {
    appItems.bringBack(itemId);
    return true;
  } catch (error) {
    warn(`Could not bring it back: ${errorMessage(error)}`);
    return false;
  }
}

/** Undo puts it back on the wall and in its slot, as it was (#132). False if it failed. */
export function undoLetGo({ itemId, snapshot }: LetGoUndo): boolean {
  try {
    appItems.bringBack(itemId);
    if (snapshot) appUpNextStore.restore(snapshot);
    return true;
  } catch (error) {
    warn(`Could not bring it back: ${errorMessage(error)}`);
    return false;
  }
}
