import type { CollectionsRepository } from '../db/collectionsRepository.ts';
import type { FirstPullRepository } from '../db/firstPullRepository.ts';
import type { ItemsRepository, NewestItem } from '../db/itemsRepository.ts';
import type { Item } from '../db/schema.ts';
import type { RoomColours } from '../rooms/roomColours.ts';
import type { RoomColourStore } from '../rooms/roomColourStore.ts';
import { roomOf } from '../rooms/roomOf.ts';
import type { ThumbStore } from '../thumbs/thumbStore.ts';
import type { CardModel } from '../grid/cardModel.ts';
import { hostOf } from '../grid/host.ts';
import { listCard, type CardContext } from '../grid/listCard.ts';
import { wallState, type WallState } from './homeWall.ts';
import { PEEK_PICTURES, type PeekSource } from './roomPeek.ts';
import { roomOrder } from './roomOrder.ts';
import type { PlannedPick, Slot, SlotKey } from '../upNext/planUpNext.ts';
import { reasonNote } from '../upNext/upNextCopy.ts';
import type { UpNextStore } from '../upNext/upNextStore.ts';

/** SPEC §5 "Recently saved": the latest 12 items by created_at. */
export const RECENT_LIMIT = 12;
export const INBOX_TITLE = 'Inbox';

export interface RecentPrint {
  readonly card: CardModel;
  readonly inInbox: boolean;
}

/** One of Up next's cards (#132): the print, and why it's there. */
export interface UpNextCard {
  readonly card: CardModel;
  readonly slot: Slot;
  readonly key: SlotKey;
  /** *still warm · saved Sunday*: the note it reads first. */
  readonly reason: string;
  readonly opened: boolean;
  /** The day's first From the back pick, chosen on this read: it develops (DESIGN.md §7). */
  readonly develops: boolean;
}

/** A room with something in it, as its tile on Home shows it (#117): what `roomPeek` sees, and what orders it. */
export interface CollectionRow extends PeekSource {
  readonly id: string;
  readonly name: string;
  readonly count: number;
  /** The room's colour (#85), its tile's fill; null when nothing it holds gives one (#96). */
  readonly colours: RoomColours | null;
  readonly newestAt: string | null;
}

/** A room with nothing in it yet: only its name, in the line under the tiles (#117). */
export interface EmptyRoom {
  readonly id: string;
  readonly name: string;
}

/** Home's rooms (#117): tiles for the ones with something in them, newest first; the rest in the order they were made. */
export interface HomeRooms {
  readonly hanging: readonly CollectionRow[];
  readonly empty: readonly EmptyRoom[];
}

/** Home's shape (SPEC #16): the feature wall's state, Up next, Recently saved (holding the Inbox), collections. */
export interface HomeLists {
  readonly wall: WallState;
  readonly upNext: readonly UpNextCard[];
  readonly recent: readonly RecentPrint[];
  readonly inboxCount: number;
  readonly rooms: HomeRooms;
}

export type Place = { readonly kind: 'inbox' } | { readonly kind: 'collection'; readonly id: string };

export interface PlaceList {
  readonly title: string;
  readonly cards: readonly CardModel[];
  /** A collection's colour for its painted header (#85); null for the Inbox. */
  readonly room: RoomColours | null;
}

export interface ListSources {
  readonly items: Pick<ItemsRepository, 'listRecent' | 'listInbox' | 'listInCollection' | 'listByIds' | 'countByCollection' | 'newestByCollection'>;
  readonly collections: Pick<CollectionsRepository, 'list'>;
  readonly thumbs: Pick<ThumbStore, 'fileUris' | 'picturesByCollection'>;
  readonly firstPulls: Pick<FirstPullRepository, 'hasPulled'>;
  readonly rooms: Pick<RoomColourStore, 'all'>;
  /** Up next's day: reading it also stores any new picks (#132). */
  readonly upNext: Pick<UpNextStore, 'settle'>;
}

function cardContext(sources: ListSources, now: Date): CardContext {
  return { thumbs: sources.thumbs.fileUris(), rooms: sources.rooms.all(), now };
}

/** When Home is read, and whether this session's last sync failed (it lives in memory, not the database). */
export interface HomeMoment {
  readonly now: Date;
  readonly syncFailed: boolean;
}

function upNextCard(pick: PlannedPick, item: Item, context: CardContext): UpNextCard {
  return {
    card: listCard(item, context),
    slot: pick.slot,
    key: pick.key,
    reason: reasonNote(item, { slot: pick.slot, now: context.now }),
    opened: pick.opened,
    develops: pick.slot === 'back' && pick.fresh && !pick.refill,
  };
}

function readUpNext(sources: ListSources, context: CardContext): readonly UpNextCard[] {
  const picks = sources.upNext.settle(context.now);
  const byId = new Map(sources.items.listByIds(picks.map(({ itemId }) => itemId)).map((item) => [item.id, item]));
  return picks.flatMap((pick) => {
    const item = byId.get(pick.itemId);
    return item ? [upNextCard(pick, item, context)] : [];
  });
}

/** What a room of words is called on its tile: its newest item's name, as its card would say it. */
const wordsOf = (item: NewestItem) => item.title ?? item.sharedTitle ?? item.siteName ?? hostOf(item.sourceUrl);

function readRooms(sources: ListSources, counts: ReadonlyMap<string | null, number>, rooms: ReadonlyMap<string, RoomColours>): HomeRooms {
  const pictures = sources.thumbs.picturesByCollection(PEEK_PICTURES);
  const newest = sources.items.newestByCollection();
  const rows = sources.collections.list().map(({ id, name }): CollectionRow => {
    const item = newest.get(id);
    return {
      id,
      name,
      count: counts.get(id) ?? 0,
      pictures: pictures.get(id) ?? [],
      colours: roomOf(rooms, id),
      newestAt: item?.createdAt ?? null,
      newestWords: item ? wordsOf(item) : null,
    };
  });
  const isHanging = (row: CollectionRow) => row.count > 0;
  return {
    hanging: roomOrder(rows.filter(isHanging)),
    empty: rows.filter((row) => !isHanging(row)).map(({ id, name }) => ({ id, name })),
  };
}

export function readHome(sources: ListSources, { now, syncFailed }: HomeMoment): HomeLists {
  const counts = sources.items.countByCollection();
  const context = cardContext(sources, now);
  const toPrint = (item: Item): RecentPrint => ({ card: listCard(item, context), inInbox: item.collectionId === null });
  const recent = sources.items.listRecent(RECENT_LIMIT).map(toPrint);
  return {
    wall: wallState({ hasItems: recent.length > 0, hasPulled: sources.firstPulls.hasPulled(), syncFailed }),
    upNext: readUpNext(sources, context),
    recent,
    inboxCount: counts.get(null) ?? 0,
    rooms: readRooms(sources, counts, context.rooms),
  };
}

function toCards(sources: ListSources, items: readonly Item[], now: Date): readonly CardModel[] {
  const context = cardContext(sources, now);
  return items.map((item) => listCard(item, context));
}

/** Null when the collection isn't on the device (deleted elsewhere, or a stale link). */
export function readPlace(sources: ListSources, place: Place, now: Date): PlaceList | null {
  if (place.kind === 'inbox') return { title: INBOX_TITLE, cards: toCards(sources, sources.items.listInbox(), now), room: null };
  const collection = sources.collections.list().find(({ id }) => id === place.id);
  if (!collection) return null;
  const cards = toCards(sources, sources.items.listInCollection(collection.id), now);
  return { title: collection.name, cards, room: roomOf(sources.rooms.all(), collection.id) };
}
