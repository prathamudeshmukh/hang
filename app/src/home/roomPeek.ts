import type { RoomColours } from '../rooms/roomColours.ts';

/** How many thumbnails a room's tile on Home shows along its foot (#117). */
export const PEEK_PICTURES = 3;

/** What the foot of a room's tile shows: up to three thumbnails (maybe none yet), or its newest title. */
export type RoomPeek =
  | { readonly kind: 'pictures'; readonly uris: readonly string[] }
  | { readonly kind: 'words'; readonly text: string };

export interface PeekSource {
  /** Downloaded thumbnails, already ranked: photos first, newest first, one per picture. */
  readonly pictures: readonly string[];
  readonly colours: RoomColours | null;
  /** What the newest item is called, for a room with nothing to picture. */
  readonly newestWords: string | null;
}

/** Pure: a coloured room keeps its slots for pictures on their way; only a room with no colour falls back to words (#96). */
export function roomPeek({ pictures, colours, newestWords }: PeekSource): RoomPeek {
  if (pictures.length === 0 && !colours && newestWords) return { kind: 'words', text: newestWords };
  return { kind: 'pictures', uris: pictures.slice(0, PEEK_PICTURES) };
}
