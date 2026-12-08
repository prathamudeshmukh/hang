import { appItems, appUpNextStore } from '@/home/appListSources';
import { errorMessage } from '@/home/openItem';
import type { SlotKey } from './planUpNext';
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

/** "Not now": out of Up next for two weeks; the slot refills on Home's next read. No Undo (#132). */
export function notNow(itemId: string): void {
  try {
    appItems.notNow(itemId, addDays(upNextDay(new Date()).day, NOT_NOW_DAYS));
  } catch (error) {
    warn(`Could not put it off: ${errorMessage(error)}`);
  }
}

/** "Let go": archived, never deleted; the slot refills on Home's next read. Null when it couldn't be let go. */
export function letGo(itemId: string, slot: SlotKey): LetGoUndo | null {
  try {
    const snapshot = appUpNextStore.snapshot(new Date(), slot);
    appItems.archive(itemId);
    return { itemId, snapshot };
  } catch (error) {
    warn(`Could not let it go: ${errorMessage(error)}`);
    return null;
  }
}

/** Undo puts it back on the wall and in its slot, as it was (#132). */
export function undoLetGo({ itemId, snapshot }: LetGoUndo): void {
  try {
    appItems.bringBack(itemId);
    if (snapshot) appUpNextStore.restore(snapshot);
  } catch (error) {
    warn(`Could not bring it back: ${errorMessage(error)}`);
  }
}
