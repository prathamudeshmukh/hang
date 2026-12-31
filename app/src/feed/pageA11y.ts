import type { AccessibilityActionEvent } from 'react-native';

/** TalkBack's way to swipe (#31): every feed page offers the next and previous item. */
export const PAGE_ACTIONS = [
  { name: 'next', label: 'Next' },
  { name: 'previous', label: 'Previous' },
] as const;

/** A post's pictures sit inside its one focus stop, so TalkBack opens them from the page (#64). */
const VIEW_PICTURES = { name: 'viewPictures', label: 'View pictures' } as const;
export const POST_ACTIONS = [...PAGE_ACTIONS, VIEW_PICTURES] as const;

export const viewsPictures = (event: AccessibilityActionEvent) => event.nativeEvent.actionName === VIEW_PICTURES.name;

export type PageStep = 'next' | 'previous';

export function stepOf(event: AccessibilityActionEvent): PageStep | null {
  const { actionName } = event.nativeEvent;
  return actionName === 'next' || actionName === 'previous' ? actionName : null;
}
