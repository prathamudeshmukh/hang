import { db } from '@/db/client';
import { createCollectionsRepository } from '@/db/collectionsRepository';
import { createFirstPullRepository } from '@/db/firstPullRepository';
import { createItemsRepository } from '@/db/itemsRepository';
import { systemClock } from '@/db/types';
import { createRoomColourStore } from '@/rooms/roomColourStore';
import { createThumbStore } from '@/thumbs/thumbStore';
import { createUpNextStore } from '@/upNext/upNextStore';
import type { ListSources } from './homeLists';

const repositoryDeps = { db, clock: systemClock };

export const appCollections = createCollectionsRepository(repositoryDeps);

export const appItems = createItemsRepository(repositoryDeps);
export const appUpNextStore = createUpNextStore(db, appItems);

/** The main app's lists read the same connection the share sheet and sync write to. */
export const appListSources: ListSources = {
  items: appItems,
  collections: appCollections,
  thumbs: createThumbStore(db),
  firstPulls: createFirstPullRepository(repositoryDeps),
  rooms: createRoomColourStore(db),
  upNext: appUpNextStore,
};
