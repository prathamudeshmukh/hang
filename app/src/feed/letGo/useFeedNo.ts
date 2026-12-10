import { useCallback, useMemo, useState } from 'react';
import { AccessibilityInfo, Alert } from 'react-native';
import { appCollections } from '@/home/appListSources';
import { INBOX_TITLE } from '@/home/homeLists';
import { bringBack, letGo, notNow, undoLetGo, type LetGoUndo } from '@/upNext/appUpNext';
import type { FeedPage } from '../feedPage';
import { placeName } from '../moveChoices';
import { useScreenReader } from '../useScreenReader';
import type { PendingAdvance } from '../usePendingAdvance';
import { createFeedNo } from './feedNo';
import { LET_GO_COPY } from './letGoCopy';
import type { MenuChoice } from './standing';

const FAILED: Readonly<Record<MenuChoice | 'undo', string>> = {
  letGo: 'Couldn’t let this go',
  bringBack: 'Couldn’t bring this back',
  notNow: 'Couldn’t put this off',
  undo: 'Couldn’t undo that',
};

const tellUser = (failed: MenuChoice | 'undo') =>
  Alert.alert(FAILED[failed], failed === 'undo' ? 'It’s still under let go. Bring it back from there.' : 'It’s still where it was. Try again.');

/** Where Bring back puts it, as TalkBack names it: its room, or the Inbox when it had none or the room is gone. */
const backTo = (page: FeedPage) => {
  const name = placeName(appCollections.list(), page.placeId);
  return name === null || name === INBOX_TITLE ? LET_GO_COPY.inbox : name;
};

/** The Undo line after a Let go in the feed: what it takes back, while it shows. Undo stays on the page. */
function useUndo(pending: PendingAdvance) {
  const [undo, setUndo] = useState<LetGoUndo | null>(null);
  const onUndo = useCallback(() => {
    pending.cancel();
    if (undo && !undoLetGo(undo)) tellUser('undo');
    setUndo(null);
  }, [undo, pending]);
  const onExpire = useCallback(() => setUndo(null), []);
  return { undo, setUndo, onUndo, onExpire };
}

/** The feed's ⋯ (#133): which page's sheet is open, what its words do, and the Undo line. */
export function useFeedNo(pending: PendingAdvance) {
  const screenReader = useScreenReader();
  const no = useMemo(
    () => createFeedNo({ letGo, bringBack, notNow, announce: AccessibilityInfo.announceForAccessibility, tellUser, screenReader: () => screenReader.current, pending }),
    [pending, screenReader],
  );
  // Only the id: the sheet reads the page live.
  const [menuId, setMenuId] = useState<string | null>(null);
  const { undo, setUndo, onUndo, onExpire } = useUndo(pending);
  const openMenu = useCallback((page: FeedPage) => setMenuId(page.card.id), []);
  const closeMenu = useCallback(() => setMenuId(null), []);
  const choose = useCallback((page: FeedPage, choice: MenuChoice) => {
    setMenuId(null);
    const taken = no.choose({ id: page.card.id, backTo: backTo(page) }, choice);
    if (choice === 'letGo' && taken) setUndo(taken);
  }, [no, setUndo]);
  return { menuId, openMenu, closeMenu, choose, undo, onUndo, onExpire };
}
