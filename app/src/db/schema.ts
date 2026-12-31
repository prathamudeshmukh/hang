import { index, integer, primaryKey, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import type { StoredRoomColours } from '../rooms/roomColours.ts';
import type { Slot, SlotKey } from '../upNext/planUpNext.ts';

/**
 * Local mirror of the server tables (supabase/migrations, SPEC §5), plus `outbox`, `sync_state` and
 * `device_owner`.
 *
 * Timestamps are kept as the server's ISO strings, untouched, so a pull cursor is compared exactly as
 * Postgres wrote it (microseconds included). `updated_at` is null on rows that haven't synced yet.
 * `user_id` isn't mirrored: everything on the device belongs to the user in `device_owner`.
 */

export interface Palette {
  readonly dominant: string;
  readonly muted: string;
  readonly onDominant: string;
  /** The picture's most saturated sizeable colour (#85). Null when it has none; missing on palettes made before it existed. */
  readonly vibrant?: string | null;
}

export type ItemKind = 'article' | 'video' | 'post' | 'image' | 'link';
export type ItemStatus = 'pending' | 'extracting' | 'ready' | 'failed';

export const collections = sqliteTable('collections', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  position: integer('position').notNull().default(0),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at'),
  deletedAt: text('deleted_at'),
});

export const items = sqliteTable(
  'items',
  {
    id: text('id').primaryKey(),
    collectionId: text('collection_id'),
    sourceUrl: text('source_url').notNull(),
    sharedTitle: text('shared_title'),
    canonicalUrl: text('canonical_url'),
    kind: text('kind').$type<ItemKind>(),
    adapter: text('adapter'),
    status: text('status').$type<ItemStatus>().notNull().default('pending'),
    extractError: text('extract_error'),

    title: text('title'),
    rawTitle: text('raw_title'),
    /** The person's own name for the item (#101); nothing the server runs ever writes it. */
    userTitle: text('user_title'),
    summary: text('summary'),
    /** The page's own description (#54): shown in the feed until AI writes `summary`. */
    description: text('description'),
    tags: text('tags', { mode: 'json' }).$type<readonly string[]>(),
    siteName: text('site_name'),
    author: text('author'),
    /** Who makes what a shop page sells (#149); only search reads it. */
    brand: text('brand'),
    publishedAt: text('published_at'),
    durationS: integer('duration_s'),
    readingMin: integer('reading_min'),
    /** The lead image the server will make a thumbnail from; cleared when it proves unusable (#34). */
    imageUrl: text('image_url'),
    thumbPath: text('thumb_path'),
    thumbW: integer('thumb_w'),
    thumbH: integer('thumb_h'),
    palette: text('palette', { mode: 'json' }).$type<Palette>(),
    post: text('post', { mode: 'json' }).$type<Record<string, unknown>>(),
    embed: text('embed', { mode: 'json' }).$type<Record<string, unknown>>(),

    aiCollectionId: text('ai_collection_id'),
    aiConfidence: real('ai_confidence'),

    readAt: text('read_at'),
    progress: real('progress'),
    lastOpenedAt: text('last_opened_at'),
    rediscoveredOn: text('rediscovered_on'),
    /** "Let go" (#131): off the wall, kept for the way back. */
    archivedAt: text('archived_at'),
    /** "Not now": Up next skips the item until this local day, `YYYY-MM-DD`. */
    notNowUntil: text('not_now_until'),
    /** "Not yet" after opening (#123): first in Fits now. */
    carryOn: integer('carry_on', { mode: 'boolean' }).notNull().default(false),

    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at'),
    deletedAt: text('deleted_at'),
  },
  (table) => [
    index('items_collection_created').on(table.collectionId, table.createdAt),
    index('items_created').on(table.createdAt),
  ],
);

export const itemContent = sqliteTable('item_content', {
  itemId: text('item_id').primaryKey(),
  html: text('html'),
  text: text('text'),
  wordCount: integer('word_count'),
  updatedAt: text('updated_at'),
  deletedAt: text('deleted_at'),
});

/** A post's pictures after its lead, which stays on `items` (#64). Server-written; mirrored to draw the strip. */
export const itemPictures = sqliteTable(
  'item_pictures',
  {
    id: text('id').primaryKey(),
    itemId: text('item_id').notNull(),
    /** Place in the post; the lead is 0. */
    position: integer('position').notNull(),
    imageUrl: text('image_url'),
    thumbPath: text('thumb_path'),
    thumbW: integer('thumb_w'),
    thumbH: integer('thumb_h'),
    updatedAt: text('updated_at'),
    deletedAt: text('deleted_at'),
  },
  (table) => [index('item_pictures_item').on(table.itemId, table.position)],
);

export type OutboxOp = 'upsert' | 'patch';
export type OutboxStatus = 'pending' | 'failed';

/**
 * Local writes waiting to reach the server, replayed in `seq` order. `payload` is already in the
 * server's shape (snake_case columns), so a push sends it as-is. A `failed` entry hit a permanent
 * error (e.g. a check constraint) and is kept only for diagnosis.
 */
export const outbox = sqliteTable(
  'outbox',
  {
    seq: integer('seq').primaryKey({ autoIncrement: true }),
    tableName: text('table_name').$type<SyncTableName>().notNull(),
    rowId: text('row_id').notNull(),
    op: text('op').$type<OutboxOp>().notNull(),
    payload: text('payload', { mode: 'json' }).$type<Record<string, unknown>>().notNull(),
    status: text('status').$type<OutboxStatus>().notNull().default('pending'),
    attempts: integer('attempts').notNull().default(0),
    nextAttemptAt: integer('next_attempt_at').notNull().default(0),
    lastError: text('last_error'),
    createdAt: text('created_at').notNull(),
  },
  (table) => [index('outbox_row').on(table.tableName, table.rowId)],
);

/** One pull cursor per table: the (updated_at, id) of the last row applied. */
export const syncState = sqliteTable('sync_state', {
  tableName: text('table_name').$type<SyncTableName>().primaryKey(),
  cursorUpdatedAt: text('cursor_updated_at').notNull(),
  cursorId: text('cursor_id').notNull(),
});

/**
 * Local only: at most one row, written when a pull first finishes without an error, even one that found
 * nothing (#75). `sync_state` can't say this: a cursor is written only when rows arrive, so a new, empty
 * account would never get one. Home waits for this row before it says the wall is empty.
 */
export const firstPull = sqliteTable('first_pull', {
  id: integer('id').primaryKey(),
  pulledAt: text('pulled_at').notNull(),
});

/**
 * Whose data is on the device: at most one row. No row means nobody has signed in yet, and whatever
 * was shared meanwhile is unclaimed; the first sign-in claims it.
 */
export const deviceOwner = sqliteTable('device_owner', {
  userId: text('user_id').primaryKey(),
});

/**
 * Local only, never synced: the thumbnail files this device has downloaded (SPEC §4, #27). A row means the file
 * at `file_uri` holds that item's thumbnail, made from `thumb_path`; it's fetched again only when the item's path changes.
 * `item_id` is an item's id, or an `item_pictures` id for a post's further picture (#64): both are uuids.
 */
export const thumbFiles = sqliteTable('thumb_files', {
  itemId: text('item_id').primaryKey(),
  fileUri: text('file_uri').notNull(),
  /** The server path the file was made from; a different one on the item means a new thumbnail (#107). Null: unknown. */
  thumbPath: text('thumb_path'),
});

/**
 * Local only (#85): each collection's colour, worked out after every sync from its pictures. `family` is kept for
 * hysteresis (null for a grey room); a room without colour has no row (#96); `colours` holds both schemes, ready to draw.
 */
export const roomColours = sqliteTable('room_colours', {
  collectionId: text('collection_id').primaryKey(),
  family: integer('family'),
  colours: text('colours', { mode: 'json' }).$type<StoredRoomColours>().notNull(),
});

/**
 * Local only, never synced (#122, #132): Up next's picks for its current day, one row per slot (Fits now one per half
 * of the day). Kept so the day's set holds; rows of other days are dropped when Up next is next read.
 */
export const upNextPicks = sqliteTable(
  'up_next_picks',
  {
    day: text('day').notNull(),
    slot: text('slot').$type<SlotKey>().notNull(),
    itemId: text('item_id').notNull(),
    pickedAt: text('picked_at').notNull(),
    refill: integer('refill', { mode: 'boolean' }).notNull().default(false),
    stampBefore: text('stamp_before'),
  },
  (table) => [primaryKey({ columns: [table.day, table.slot] })],
);

/**
 * Local only, never synced (#124): at most one row, this device's evening note settings. No row: never asked, off,
 * the default time.
 */
export const eveningPrefs = sqliteTable('evening_prefs', {
  id: integer('id').primaryKey(),
  on: integer('on', { mode: 'boolean' }).notNull().default(false),
  /** The one-time ask under Up next was answered, either way. */
  asked: integer('asked', { mode: 'boolean' }).notNull().default(false),
  hour: integer('hour').notNull(),
  minute: integer('minute').notNull(),
});

/**
 * Local only, never synced (#124): one row per night an evening note is planned for. A row whose `fire_at` has
 * passed is a note that fired (it keeps an item from being named again for a week); later rows are replaced at
 * every reschedule, and Home hangs a night's item in its Up next slot that day.
 */
export const eveningNotes = sqliteTable('evening_notes', {
  night: text('night').primaryKey(),
  itemId: text('item_id').notNull(),
  slot: text('slot').$type<Slot>().notNull(),
  fireAt: text('fire_at').notNull(),
});

export const SYNC_TABLES = { collections, items, item_content: itemContent, item_pictures: itemPictures } as const;
export type SyncTableName = keyof typeof SYNC_TABLES;

/** Pull order matters: an item's collection should land before the item. */
export const SYNC_TABLE_ORDER: readonly SyncTableName[] = ['collections', 'items', 'item_content', 'item_pictures'];

export type Collection = typeof collections.$inferSelect;
export type Item = typeof items.$inferSelect;
export type ItemContent = typeof itemContent.$inferSelect;
export type OutboxEntry = typeof outbox.$inferSelect;
export type ThumbFile = typeof thumbFiles.$inferSelect;
export type RoomColourRow = typeof roomColours.$inferSelect;
export type UpNextPickRow = typeof upNextPicks.$inferSelect;
