import { useMemo } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useScreenReader } from '../useScreenReader';
import type { PendingAdvance } from '../usePendingAdvance';
import { createAppCollection } from '@/collections/appCreateCollection';
import { appCollections } from '@/home/appListSources';
import { syncTriggers } from '@/sync/syncWiring';
import { moveItem } from '../appFeed';
import type { FeedPage } from '../feedPage';
import { placeName } from '../moveChoices';
import { createFiler } from './filer';
import { hungAnnouncement } from './filing';
import type { FilingActions } from './filingActions';

const announce = (to: string | null) =>
  AccessibilityInfo.announceForAccessibility(hungAnnouncement(to === null ? null : placeName(appCollections.list(), to)));

/** The page's chips wired to the app (#91), moving on through the feed's shared pause. */
export function useFiling(pending: PendingAdvance): FilingActions {
  const screenReader = useScreenReader();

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
      stay: pending.cancel,
    };
  }, [pending, screenReader]);
}
