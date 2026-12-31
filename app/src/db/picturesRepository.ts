import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import { chunksOf } from './chunks.ts';
import { itemPictures, thumbFiles } from './schema.ts';
import type { HangDb } from './types.ts';

const COLUMNS = {
  id: itemPictures.id,
  itemId: itemPictures.itemId,
  imageUrl: itemPictures.imageUrl,
  thumbW: itemPictures.thumbW,
  thumbH: itemPictures.thumbH,
  updatedAt: itemPictures.updatedAt,
  fileUri: thumbFiles.fileUri,
} as const;

/** A post's pictures after its lead (#64), which only ever arrive by sync, with the files this device has. */
export function createPicturesRepository(db: HangDb) {
  const picturesOf = (ids: readonly string[]) =>
    db
      .select(COLUMNS)
      .from(itemPictures)
      .leftJoin(thumbFiles, eq(thumbFiles.itemId, itemPictures.id))
      .where(and(isNull(itemPictures.deletedAt), inArray(itemPictures.itemId, [...ids])))
      .orderBy(asc(itemPictures.itemId), asc(itemPictures.position))
      .all();

  return {
    /** By item, in posting order; items without any are left out. */
    further(ids: readonly string[]): ReadonlyMap<string, readonly StoredPicture[]> {
      return chunksOf(ids)
        .flatMap(picturesOf)
        .reduce((byItem, picture) => byItem.set(picture.itemId, [...(byItem.get(picture.itemId) ?? []), picture]), new Map<string, readonly StoredPicture[]>());
    },
  };
}

export interface StoredPicture {
  readonly id: string;
  readonly itemId: string;
  /** Cleared by the server when the picture proves unusable. */
  readonly imageUrl: string | null;
  readonly thumbW: number | null;
  readonly thumbH: number | null;
  readonly updatedAt: string | null;
  /** Null until its thumbnail has downloaded. */
  readonly fileUri: string | null;
}

export type PicturesRepository = ReturnType<typeof createPicturesRepository>;
