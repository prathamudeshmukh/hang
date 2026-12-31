import { pictureBox } from './postLayout.ts';

/** The first picture leaves this much of the measure to the next, so a strip reads as one (#64). */
const LEAD_SHARE = 0.85;
/** A very wide first picture doesn't flatten the strip below this; its sides are cropped instead. */
export const STRIP_MIN_HEIGHT = 120;

/** A post's pictures side by side, all at one height (DESIGN.md §8). */
export interface PictureStrip {
  readonly height: number;
  readonly widths: readonly number[];
}

export interface StripRoom {
  /** The text's measure. */
  readonly width: number;
  /** Each picture's height over width, in posting order. */
  readonly ratios: readonly number[];
  readonly maxHeight: number;
}

/** The first picture sets the height; alone, it takes the whole measure. */
export function pictureStrip({ width, ratios, maxHeight }: StripRoom): PictureStrip | null {
  const [lead, ...others] = ratios;
  if (lead === undefined || maxHeight <= 0) return null;
  const leadWidth = others.length === 0 ? width : width * LEAD_SHARE;
  const box = pictureBox({ width: leadWidth, ratio: lead, maxHeight });
  if (!box) return null;
  if (others.length === 0) return { height: box.height, widths: [box.width] };
  const height = Math.max(box.height, Math.min(STRIP_MIN_HEIGHT, maxHeight));
  return { height, widths: [Math.min(leadWidth, height / lead), ...others.map((ratio) => Math.min(width, height / ratio))] };
}

/** Where each picture starts along the strip. */
export function stripOffsets(widths: readonly number[], gap: number): readonly number[] {
  return widths.map((_, at) => widths.slice(0, at).reduce((x, width) => x + width + gap, 0));
}

export interface StripView {
  readonly widths: readonly number[];
  readonly gap: number;
  /** Kept clear at both ends of the strip. */
  readonly margin: number;
  /** The strip's own width on screen. */
  readonly viewport: number;
  readonly scroll: number;
}

/** The nearest scroll that shows a picture whole: where it already is, if it does. */
export function scrollToShow({ widths, gap, margin, viewport, scroll }: StripView, at: number): number {
  const left = stripOffsets(widths, gap)[at];
  if (left === undefined) return scroll;
  const rightmost = left + widths[at] + 2 * margin - viewport;
  return Math.max(0, Math.min(left, Math.max(rightmost, scroll)));
}
