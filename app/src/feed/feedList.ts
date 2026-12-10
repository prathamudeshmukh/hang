import type { CollectionsRepository } from '../db/collectionsRepository.ts';
import type { ContentRepository } from '../db/contentRepository.ts';
import type { ItemsRepository } from '../db/itemsRepository.ts';
import type { Item } from '../db/schema.ts';
import { listCard } from '../grid/listCard.ts';
import type { RoomColourStore } from '../rooms/roomColourStore.ts';
import type { ThumbStore } from '../thumbs/thumbStore.ts';
import { toFeedPage, type FeedPage } from './feedPage.ts';
import { asksFinished } from './carryOn/carryOn.ts';
import { filingOf } from './filing/filing.ts';
import { placeName } from './moveChoices.ts';
import { savedNote } from './savedNote.ts';

export interface FeedSources {
  readonly items: Pick<ItemsRepository, 'listByIds'>;
  readonly collections: Pick<CollectionsRepository, 'list'>;
  readonly thumbs: Pick<ThumbStore, 'fileUris'>;
  readonly content: Pick<ContentRepository, 'openings'>;
  readonly rooms: Pick<RoomColourStore, 'all'>;
}

/** Where each item hung when the feed opened, so a move shows as *moved to X*. */
export type Origins = ReadonlyMap<string, string | null>;

/** What the feed was opened on: the ids in order, and where each item lived then. */
export interface FeedSnapshot {
  readonly ids: readonly string[];
  readonly origins: Origins;
}

/** One read for the whole list, put back in the snapshot's order. */
function liveItems(sources: FeedSources, ids: readonly string[]): readonly Item[] {
  const byId = new Map(sources.items.listByIds(ids).map((item) => [item.id, item]));
  return ids.map((id) => byId.get(id)).filter((item) => item !== undefined);
}

export function originsOf(sources: FeedSources, ids: readonly string[]): Origins {
  return new Map(liveItems(sources, ids).map((item) => [item.id, item.collectionId]));
}

/** The snapshot's order with each item's latest contents; items deleted since are dropped (#31). */
export function readFeed(sources: FeedSources, { ids, origins }: FeedSnapshot, now: Date): readonly FeedPage[] {
  const context = { thumbs: sources.thumbs.fileUris(), rooms: sources.rooms.all(), now };
  const collections = sources.collections.list();
  const openings = sources.content.openings(ids);
  return liveItems(sources, ids).map((item) => {
    const moved = origins.has(item.id) && origins.get(item.id) !== item.collectionId;
    return toFeedPage(listCard(item, context), {
      summary: item.summary ?? item.description,
      opening: openings.get(item.id) ?? null,
      saved: savedNote(item.createdAt, now),
      ...(moved ? { movedTo: placeName(collections, item.collectionId) } : {}),
      placeId: item.collectionId,
      filing: filingOf({ origin: origins.get(item.id), placeId: item.collectionId, collections }),
      asksFinished: asksFinished(item),
    });
  });
}
