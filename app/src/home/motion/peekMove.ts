import type { RoomPeek } from '../roomPeek.ts';

/** What a room's tile looks like at a moment: its peek and which colour fills it (null: plain paper). */
export interface TileLook {
  readonly peek: RoomPeek;
  readonly fill: string | null;
}

export interface Stay {
  readonly uri: string;
  readonly from: number;
  readonly to: number;
}

/**
 * How the thumbnail row moves to what it shows now (#117): every picture keyed by its file, so one move covers a new
 * newest, a card ranked in after the photos, a picture that left and one that finished downloading.
 */
export interface SlotMove {
  readonly kind: 'slots';
  readonly stays: readonly Stay[];
  readonly arrives: readonly { readonly uri: string; readonly at: number }[];
  readonly leaves: readonly { readonly uri: string; readonly from: number }[];
}

export interface PeekMove {
  /** The room's colour changed: the old fill fades from over the new. */
  readonly fill: boolean;
  /** Null when the row is as it was; `fade` between a room's newest title and its pictures. */
  readonly peek: SlotMove | { readonly kind: 'fade' } | null;
}

const samePeek = (a: RoomPeek, b: RoomPeek) => JSON.stringify(a) === JSON.stringify(b);

function slotMove(before: readonly string[], after: readonly string[]): SlotMove {
  return {
    kind: 'slots',
    stays: after.flatMap((uri, to) => (before.includes(uri) ? [{ uri, from: before.indexOf(uri), to }] : [])),
    arrives: after.flatMap((uri, at) => (before.includes(uri) ? [] : [{ uri, at }])),
    leaves: before.flatMap((uri, from) => (after.includes(uri) ? [] : [{ uri, from }])),
  };
}

function rowMove(before: RoomPeek, after: RoomPeek): PeekMove['peek'] {
  if (samePeek(before, after)) return null;
  if (before.kind === 'pictures' && after.kind === 'pictures') return slotMove(before.uris, after.uris);
  return { kind: 'fade' };
}

/** `seen` is null until the tile has been on screen: its first sight belongs to the arrival (#114). */
export function peekMove(seen: TileLook | null, now: TileLook): PeekMove | null {
  if (!seen) return null;
  const fill = seen.fill !== now.fill;
  const peek = rowMove(seen.peek, now.peek);
  return fill || peek ? { fill, peek } : null;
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
