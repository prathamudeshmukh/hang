import type { MosaicCell, RoomMosaic } from '../roomMosaic.ts';

/**
 * How a room's tile moves to what it shows now (#114). `rehang`: a new picture became the newest, so the big one
 * steps into the corner, the corner steps down and the newest takes the wall. `fillIn`: a shade became a picture that
 * finished downloading. `crossfade`: anything else (a picture left, a new title, a new colour).
 */
export type TileChange = 'rehang' | 'fillIn' | 'crossfade';

const sameCell = (a: MosaicCell, b: MosaicCell) => JSON.stringify(a) === JSON.stringify(b);
const isPicture = (cell: MosaicCell): cell is Extract<MosaicCell, { kind: 'picture' }> => cell.kind === 'picture';

const pictureUris = (mosaic: RoomMosaic) => new Set(mosaic.filter(isPicture).map(({ uri }) => uri));

/** The new big picture wasn't on the tile before, and the old big and first small each moved one place along. */
function movedAlong(before: RoomMosaic, after: RoomMosaic): boolean {
  const [newest, first, second] = after;
  return isPicture(newest) && !pictureUris(before).has(newest.uri) && sameCell(first, before[0]) && (!isPicture(second) || sameCell(second, before[1]));
}

/** Only shades turned into pictures; every picture that was there stayed in its cell. */
function filledIn(before: RoomMosaic, after: RoomMosaic): boolean {
  return before.every((cell, at) => sameCell(cell, after[at]) || (cell.kind === 'shade' && isPicture(after[at])));
}

/** `seen` is null until the tile has been on screen: its first sight belongs to the arrival (idea 1). */
export function tileChange(seen: RoomMosaic | null, now: RoomMosaic): TileChange | null {
  if (!seen || seen.every((cell, at) => sameCell(cell, now[at]))) return null;
  if (movedAlong(seen, now)) return 'rehang';
  if (filledIn(seen, now)) return 'fillIn';
  return 'crossfade';
}

/** A tile counts as seen once at least half of it is inside the visible part of Home. */
const SEEN_SHARE = 0.5;

export interface Span {
  readonly y: number;
  readonly height: number;
}

export function mostlyOnScreen(tile: Span, viewport: { readonly top: number; readonly bottom: number }): boolean {
  const inside = Math.min(tile.y + tile.height, viewport.bottom) - Math.max(tile.y, viewport.top);
  return inside >= tile.height * SEEN_SHARE;
}

export interface Frame {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** A tile's three cells in a square of `size` (#106): the big one two thirds wide, the small ones stacked beside it. */
export function mosaicFrames(size: number, gap: number): { readonly big: Frame; readonly top: Frame; readonly bottom: Frame } {
  const inner = size - gap;
  const bigWidth = (inner * 2) / 3;
  const smallHeight = (size - gap) / 2;
  const right = bigWidth + gap;
  return {
    big: { x: 0, y: 0, width: bigWidth, height: size },
    top: { x: right, y: 0, width: inner / 3, height: smallHeight },
    bottom: { x: right, y: smallHeight + gap, width: inner / 3, height: smallHeight },
  };
}
