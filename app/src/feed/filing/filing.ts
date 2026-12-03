import { SPACE } from '../../theme/tokens.ts';
import { moveChoices, type MoveChoice } from '../moveChoices.ts';

/** *Where does it hang?* on the page (#91): the chips, and the one filled while it hangs there. */
export interface Filing {
  readonly choices: readonly MoveChoice[];
  /** Undefined while unsorted: nothing is pre-selected. */
  readonly selected: string | undefined;
}

interface NamedCollection {
  readonly id: string;
  readonly name: string;
}

export interface FilingSource {
  /** Where it hung when the feed opened; undefined when the feed has no record of it. */
  readonly origin: string | null | undefined;
  /** Where it hangs now; null is the Inbox. */
  readonly placeId: string | null;
  readonly collections: readonly NamedCollection[];
}

/**
 * An unsorted page carries the row; so does one filed this visit, so a wrong tap can be put right. The Inbox is a
 * chip only once it hangs somewhere: leaving it unsorted is swiping on.
 */
export function filingOf({ origin, placeId, collections }: FilingSource): Filing | null {
  if (placeId === null) return { choices: moveChoices(collections).filter(({ id }) => id !== null), selected: undefined };
  if (origin !== null) return null;
  return { choices: moveChoices(collections), selected: placeId };
}

const choiceKey = ({ choices, selected }: Filing) => `${selected}|${choices.map(({ id, name }) => `${id}:${name}`).join(',')}`;

export function sameFiling(a: Filing | null, b: Filing | null): boolean {
  if (a === null || b === null) return a === b;
  return choiceKey(a) === choiceKey(b);
}

export type FilingStep = 'none' | 'stay' | 'advance';

/** Filing moves on to the next page; un-filing stays to look again, and so does TalkBack, whose focus would jump. */
export function filingAdvance({ from, to, screenReader }: { readonly from: string | null; readonly to: string | null; readonly screenReader: boolean }): FilingStep {
  if (from === to) return 'none';
  return to === null || screenReader ? 'stay' : 'advance';
}

/** What TalkBack hears once the item is filed; null is the Inbox. */
export function hungAnnouncement(placeName: string | null): string {
  return placeName === null ? 'Back in the Inbox' : `Hung in ${placeName}`;
}

export interface LiftRoom {
  readonly keyboard: number;
  /** The room under the row, from the screen's bottom edge. */
  readonly belowRow: number;
  /** The reported keyboard height can leave out the nav bar on API 30+ (see `useSheetLift`): count it in. */
  readonly navBar: number;
}

/** How far the row rises while + New is named, so it sits a rhythm above the keyboard. */
export function filingLift({ keyboard, belowRow, navBar }: LiftRoom): number {
  return keyboard > 0 ? Math.max(0, keyboard + navBar - belowRow + SPACE.rhythm) : 0;
}
