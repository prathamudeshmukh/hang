import { and, asc, desc, eq, inArray, isNotNull, isNull, lte, ne, or, sql } from 'drizzle-orm';
import { itemPictures, items, thumbFiles, type ItemKind, type ThumbFile } from '../db/schema.ts';
import { liveItem, onWall } from '../db/onWall.ts';
import type { HangDb } from '../db/types.ts';

export interface MissingThumb {
  /** The item's id, or a further picture's (#64). */
  readonly itemId: string;
  readonly thumbPath: string;
  /** The file an earlier thumbnail is in, kept on screen until the new one has downloaded (#107). */
  readonly fileUri: string | null;
}

/** Which items need a thumbnail file, and which files no longer have a live item (SPEC §4, #27). */
export interface ThumbStore {
  /**
   * Ready, live items (let go ones too, for the way back) with a server thumbnail and no file made from it, newest first;
   * then the same for posts' further pictures (#64), so a new save never waits behind them.
   */
  missing(): readonly MissingThumb[];
  record(file: RecordedThumb): void;
  /** Recorded files whose item (or further picture) is tombstoned or gone. */
  stale(): readonly Pick<ThumbFile, 'itemId' | 'fileUri'>[];
  forget(itemIds: readonly string[]): void;
  all(): readonly ThumbFile[];
  /** Live items' files, for the lists. */
  fileUris(): ReadonlyMap<string, string>;
  /**
   * Each collection's items on the wall that have a file, at most `limit`, for its tile on Home (#117): photos, videos and posts
   * first, newest first within each, one per picture (`image_url`), from whichever of its items ranks first.
   */
  picturesByCollection(limit: number): ReadonlyMap<string, readonly string[]>;
}

export interface RecordedThumb {
  readonly itemId: string;
  readonly fileUri: string;
  readonly thumbPath: string;
}

/** A room's tile shows these first (#117): a card of words cropped to a thumbnail says little. */
const PHOTO_KINDS: readonly ItemKind[] = ['image', 'video', 'post'];

/** No file yet, or one made from another path; a file recorded before paths were kept counts as another path. */
const noCurrentFile = (table: typeof items | typeof itemPictures) =>
  or(isNull(thumbFiles.itemId), isNull(thumbFiles.thumbPath), ne(thumbFiles.thumbPath, table.thumbPath));

interface ThumbRow {
  readonly itemId: string;
  readonly thumbPath: string | null;
  readonly fileUri: string | null;
}

const withPath = ({ itemId, thumbPath, fileUri }: ThumbRow): readonly MissingThumb[] => (thumbPath ? [{ itemId, thumbPath, fileUri }] : []);

interface CollectionFile {
  readonly collectionId: string | null;
  readonly fileUri: string;
}

/** Rows come newest first within each collection. */
function groupNewest(rows: readonly CollectionFile[]): ReadonlyMap<string, readonly string[]> {
  return rows.reduce((groups, { collectionId, fileUri }) =>
    collectionId ? groups.set(collectionId, [...(groups.get(collectionId) ?? []), fileUri]) : groups, new Map<string, readonly string[]>());
}

const readyItem = and(eq(items.status, 'ready'), liveItem);

function missingLeads(db: HangDb): readonly ThumbRow[] {
  return db.select({ itemId: items.id, thumbPath: items.thumbPath, fileUri: thumbFiles.fileUri })
    .from(items)
    .leftJoin(thumbFiles, eq(thumbFiles.itemId, items.id))
    .where(and(readyItem, isNotNull(items.thumbPath), noCurrentFile(items)))
    .orderBy(desc(items.createdAt))
    .all();
}

function missingFurther(db: HangDb): readonly ThumbRow[] {
  return db.select({ itemId: itemPictures.id, thumbPath: itemPictures.thumbPath, fileUri: thumbFiles.fileUri })
    .from(itemPictures)
    .innerJoin(items, eq(items.id, itemPictures.itemId))
    .leftJoin(thumbFiles, eq(thumbFiles.itemId, itemPictures.id))
    .where(and(readyItem, isNull(itemPictures.deletedAt), isNotNull(itemPictures.thumbPath), noCurrentFile(itemPictures)))
    .orderBy(desc(items.createdAt), asc(items.id), asc(itemPictures.position))
    .all();
}

export function createThumbStore(db: HangDb): ThumbStore {
  return {
    missing: () => [...missingLeads(db), ...missingFurther(db)].flatMap(withPath),
    record: ({ itemId, fileUri, thumbPath }) => {
      db.insert(thumbFiles).values({ itemId, fileUri, thumbPath })
        .onConflictDoUpdate({ target: thumbFiles.itemId, set: { fileUri, thumbPath } })
        .run();
    },
    stale: () =>
      db.select({ itemId: thumbFiles.itemId, fileUri: thumbFiles.fileUri })
        .from(thumbFiles)
        .leftJoin(items, eq(items.id, thumbFiles.itemId))
        .leftJoin(itemPictures, eq(itemPictures.id, thumbFiles.itemId))
        .where(and(or(isNull(items.id), isNotNull(items.deletedAt)), or(isNull(itemPictures.id), isNotNull(itemPictures.deletedAt))))
        .all(),
    forget: (itemIds) => {
      if (itemIds.length > 0) db.delete(thumbFiles).where(inArray(thumbFiles.itemId, [...itemIds])).run();
    },
    all: () => db.select().from(thumbFiles).all(),
    fileUris: () =>
      new Map(
        db.select({ itemId: thumbFiles.itemId, fileUri: thumbFiles.fileUri })
          .from(thumbFiles)
          .innerJoin(items, eq(items.id, thumbFiles.itemId))
          .where(liveItem)
          .all()
          .map(({ itemId, fileUri }) => [itemId, fileUri] as const),
      ),
    picturesByCollection: (limit) => {
      // Ranked in SQLite so Home, re-read on every sync write, gets back at most `limit` rows a room, not the library.
      const photoFirst = sql<number>`case when ${items.kind} in ${PHOTO_KINDS} then 0 else 1 end`;
      const unique = db
        .select({
          collectionId: items.collectionId,
          fileUri: thumbFiles.fileUri,
          createdAt: items.createdAt,
          itemId: items.id,
          photoFirst: photoFirst.as('photo_first'),
          // The copy kept is the one that ranks best: a picture saved once as a photo keeps a photo's place.
          copy: sql<number>`row_number() over (partition by ${items.collectionId}, coalesce(${items.imageUrl}, ${items.id}) order by ${photoFirst}, ${items.createdAt} desc, ${items.id} desc)`.as('copy'),
        })
        .from(thumbFiles)
        .innerJoin(items, eq(items.id, thumbFiles.itemId))
        .where(and(onWall, isNotNull(items.collectionId)))
        .as('unique_pictures');
      const ranked = db
        .select({
          collectionId: unique.collectionId,
          fileUri: unique.fileUri,
          rank: sql<number>`row_number() over (partition by ${unique.collectionId} order by ${unique.photoFirst}, ${unique.createdAt} desc, ${unique.itemId} desc)`.as('rank'),
        })
        .from(unique)
        .where(eq(unique.copy, 1))
        .as('ranked');
      const rows = db.select({ collectionId: ranked.collectionId, fileUri: ranked.fileUri })
        .from(ranked)
        .where(lte(ranked.rank, limit))
        .orderBy(asc(ranked.collectionId), asc(ranked.rank))
        .all();
      return groupNewest(rows);
    },
  };
}
