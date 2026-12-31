import type { Logger } from '../_shared/edge/logger.ts';
import type { Palette } from './palette.ts';

/** An image to fetch: a live, ready item's lead, or a further picture of a post (#64). */
export interface MediaSource {
  readonly id: string;
  readonly userId: string;
  readonly imageUrl: string;
  /** The thumbnail made from an earlier image, if any; removed once a new one is saved (#107). */
  readonly thumbPath: string | null;
}

/** The media columns of `items` and `item_pictures` (SPEC §5). Written only by this function. */
export interface MediaPatch {
  readonly thumb_path: string;
  readonly thumb_w: number;
  readonly thumb_h: number;
  /** Items only: rooms and cards take their colours from the lead. */
  readonly palette?: Palette | null;
}

export interface MediaStore {
  /** The image source, or null when it's deleted, not ready, or has no `image_url`. */
  readonly load: (id: string) => Promise<MediaSource | null>;
  /** Writes the patch only while `image_url` still matches, so a newer image is never overwritten; false if it didn't. */
  readonly save: (source: MediaSource, patch: MediaPatch) => Promise<boolean>;
  /** Clears an unusable `image_url` and any earlier thumbnail (same guard as save), so the app stops waiting (#34). */
  readonly dropImage: (source: MediaSource) => Promise<void>;
}

export interface ThumbStorage {
  /** Stores (or replaces) a WebP at a path inside the private `media` bucket. */
  readonly upload: (path: string, webp: Uint8Array) => Promise<void>;
  readonly remove: (path: string) => Promise<void>;
}

export type FetchImage = (url: string) => Promise<Uint8Array>;

export interface MediaDeps {
  readonly secret: string;
  readonly store: MediaStore;
  /** The same, over `item_pictures`. */
  readonly pictures: MediaStore;
  readonly storage: ThumbStorage;
  readonly fetchImage: FetchImage;
  readonly log: Logger;
}

export type { Logger };
