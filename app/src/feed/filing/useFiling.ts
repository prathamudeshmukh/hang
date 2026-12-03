import { useEffect, useMemo, useRef } from 'react';
import { AccessibilityInfo } from 'react-native';
import { createAppCollection } from '@/collections/appCreateCollection';
import { appCollections } from '@/home/appListSources';
import { syncTriggers } from '@/sync/syncWiring';
import { MOTION } from '@/theme/tokens';
import { moveItem } from '../appFeed';
import type { FeedPage } from '../feedPage';
import { placeName } from '../moveChoices';
import { createFiler } from './filer';
import { hungAnnouncement } from './filing';
import type { FilingActions } from './filingActions';
import { createPendingAdvance } from './pendingAdvance';

const warn = (message: string) => console.warn(message);

/** Whether TalkBack is on, kept current; a ref, so the handlers built once read it live. */
function useScreenReader() {
  const on = useRef(false);
  useEffect(() => {
    AccessibilityInfo.isScreenReaderEnabled()
      .then((enabled) => {
        on.current = enabled;
      })
      .catch((error: unknown) => warn(`Could not read TalkBack: ${String(error)}`));
    const subscription = AccessibilityInfo.addEventListener('screenReaderChanged', (enabled) => {
      on.current = enabled;
    });
    return () => subscription.remove();
  }, []);
  return on;
}

function waitFor(ms: number, run: () => void) {
  const timer = setTimeout(run, ms);
  return () => clearTimeout(timer);
}

const announce = (to: string | null) =>
  AccessibilityInfo.announceForAccessibility(hungAnnouncement(to === null ? null : placeName(appCollections.list(), to)));

/** The page's chips wired to the app (#91). `cancel` is for a swipe or a back during the pause. */
export function useFiling(advance: () => void): FilingActions & { readonly cancel: () => void } {
  const screenReader = useScreenReader();
  const pending = useMemo(() => createPendingAdvance({ wait: waitFor, advance, pauseMs: MOTION.filedPauseMs }), [advance]);
  useEffect(() => pending.cancel, [pending]);

  return useMemo(() => {
    const filer = createFiler({
      move: moveItem,
      announce,
      screenReader: () => screenReader.current,
      pending,
      createCollection: createAppCollection,
      syncNow: () => void syncTriggers.syncNow(),
    });
    return {
      file: (page: FeedPage, to: string | null) => filer.file({ id: page.card.id, placeId: page.placeId }, to),
      create: (page: FeedPage, name: string) => filer.create({ id: page.card.id, placeId: page.placeId }, name),
      cancel: pending.cancel,
    };
  }, [pending, screenReader]);
}
