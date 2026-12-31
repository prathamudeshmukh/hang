import type { CollectionsRepository } from '../db/collectionsRepository.ts';
import type { ItemsRepository } from '../db/itemsRepository.ts';
import type { Collection, Item } from '../db/schema.ts';
import { savedNote } from '../feed/savedNote.ts';
import { durationNote, joinNote, minutesNote } from '../grid/catalogueNote.ts';
import type { CardModel } from '../grid/cardModel.ts';
import { listCard, type CardContext } from '../grid/listCard.ts';
import type { RoomColours } from '../rooms/roomColours.ts';
import type { RoomColourStore } from '../rooms/roomColourStore.ts';
import { roomOf } from '../rooms/roomOf.ts';
import type { ThumbStore } from '../thumbs/thumbStore.ts';
import { hasFilter } from './filters.ts';
import { countLine, roomCount, SEARCH_COPY } from './searchCopy.ts';
import type { SearchHit, SearchRequest } from './searchStore.ts';
import { whyMatched } from './whyMatched.ts';
import { markWords, matchesWords, queryWords, type MarkedPart } from './words.ts';

/** About two lines of a row's title: what runs on past it goes unseen. */
const TITLE_SHOWN = 90;
/** As much as a row sets: a post's words can run to pages. */
const TITLE_SET = 2 * TITLE_SHOWN;

export type SearchEntry =
  | { readonly kind: 'room'; readonly key: string; readonly id: string; readonly name: string; readonly title: readonly MarkedPart[]; readonly count: string; readonly colours: RoomColours | null }
  | { readonly kind: 'item'; readonly key: string; readonly card: CardModel; readonly title: readonly MarkedPart[]; readonly note: readonly MarkedPart[]; readonly letGo: boolean; readonly accessibilityLabel: string }
  | { readonly kind: 'divider'; readonly key: string };

export interface SearchResults {
  /** `idle`: nothing typed and no pill on. */
  readonly state: 'idle' | 'results' | 'none';
  readonly count: string;
  readonly entries: readonly SearchEntry[];
}

export interface SearchSources {
  readonly items: Pick<ItemsRepository, 'listByIds' | 'countByCollection'>;
  readonly collections: Pick<CollectionsRepository, 'list'>;
  readonly thumbs: Pick<ThumbStore, 'fileUris'>;
  readonly rooms: Pick<RoomColourStore, 'all'>;
}

/** What was asked and what was found then: the order holds until the words or pills change (#141). */
export interface Search {
  readonly request: SearchRequest;
  readonly hits: readonly SearchHit[];
}

interface RowContext {
  readonly words: readonly string[];
  readonly names: ReadonlyMap<string, string>;
  readonly cards: CardContext;
}

const NOTHING: SearchResults = { state: 'idle', count: '', entries: [] };
const DIVIDER: SearchEntry = { kind: 'divider', key: 'divider:let-go' };

/** A post goes by its words, as on the wall, unless it was given a name (#101). */
function titleOf(item: Item, card: CardModel): string {
  const words = item.userTitle === null ? card.postText : null;
  return (words ?? card.title ?? card.site).replace(/\s+/g, ' ').trim().slice(0, TITLE_SET);
}

function placeOf(item: Item, names: ReadonlyMap<string, string>): string {
  if (item.archivedAt !== null) return SEARCH_COPY.letGo;
  const room = item.collectionId === null ? undefined : names.get(item.collectionId);
  return room === undefined ? SEARCH_COPY.inbox : SEARCH_COPY.inRoom(room);
}

function lengthOf(item: Item): string | null {
  return item.kind === 'video' ? durationNote(item.durationS) : minutesNote(item.kind === 'article' ? item.readingMin : null);
}

function toRow(item: Item, hit: SearchHit, { words, names, cards }: RowContext): SearchEntry {
  const card = listCard(item, cards);
  const title = titleOf(item, card);
  const start = [placeOf(item, names), savedNote(item.createdAt, cards.now)];
  const full = joinNote([...start, lengthOf(item), card.site]);
  const why = whyMatched({ item, shown: `${title.slice(0, TITLE_SHOWN)} · ${full}`, inText: hit.inText }, words);
  // The reason takes the length's and the site's place, or it would be cut off at the end of the line.
  const note = why === null ? full : joinNote([...start, why]);
  return {
    kind: 'item',
    key: item.id,
    card,
    title: markWords(title, words),
    note: markWords(note, words),
    letGo: item.archivedAt !== null,
    accessibilityLabel: `${title}, ${note}`,
  };
}

function readRows(sources: SearchSources, hits: readonly SearchHit[], context: RowContext): readonly SearchEntry[] {
  const byId = new Map(sources.items.listByIds(hits.map(({ id }) => id)).map((item) => [item.id, item]));
  const rowsOf = (some: readonly SearchHit[]) =>
    some.flatMap((hit) => {
      const item = byId.get(hit.id);
      return item ? [toRow(item, hit, context)] : [];
    });
  const gone = rowsOf(hits.filter(({ letGo }) => letGo));
  return [...rowsOf(hits.filter(({ letGo }) => !letGo)), ...(gone.length > 0 ? [DIVIDER, ...gone] : [])];
}

/** Rooms by name, only for words: a pill narrows things, and a room isn't one. */
function readRooms(sources: SearchSources, matching: readonly Collection[], { words, cards }: RowContext): readonly SearchEntry[] {
  if (matching.length === 0) return [];
  const counts = sources.items.countByCollection();
  return matching.map(({ id, name }) => ({
    kind: 'room',
    key: `room:${id}`,
    id,
    name,
    title: markWords(name, words),
    count: roomCount(counts.get(id) ?? 0),
    colours: roomOf(cards.rooms, id),
  }));
}

/** The list as search shows it: matching rooms, then what was found, each row with its latest contents. */
export function readResults(sources: SearchSources, { request, hits }: Search, now: Date): SearchResults {
  const words = queryWords(request.text);
  const filtered = hasFilter(request.filters);
  if (words.length === 0 && !filtered) return NOTHING;
  const collections = sources.collections.list();
  const context: RowContext = {
    words,
    names: new Map(collections.map(({ id, name }) => [id, name])),
    cards: { thumbs: sources.thumbs.fileUris(), rooms: sources.rooms.all(), now },
  };
  const rooms = readRooms(sources, filtered ? [] : collections.filter(({ name }) => matchesWords(name, words)), context);
  const rows = readRows(sources, hits, context);
  const things = rows.filter(({ kind }) => kind === 'item').length;
  const entries = [...rooms, ...rows];
  const count = countLine({ rooms: rooms.length, things, when: words.length === 0 ? request.filters.when : null });
  return { state: entries.length === 0 ? 'none' : 'results', count, entries };
}
