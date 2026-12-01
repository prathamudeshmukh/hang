import { MOTION } from '../../theme/tokens.ts';

const { titleSpeed, fadeDp, shrinkTo, dateFadeDp, drift } = MOTION.recede;

export interface TitleLook {
  readonly translateY: number;
  readonly opacity: number;
  readonly scale: number;
}

/** How far along a fade over `span` dp the page is: 0 at the top (or pulled past it), 1 from `span` on. */
function progress(offset: number, span: number): number {
  'worklet';
  return Math.min(1, Math.max(0, offset / span));
}

/**
 * A page's title falling back as it scrolls (#115): it moves at `titleSpeed` of the page (so it trails it by the
 * rest), fading and shrinking until the page has scrolled `span`, where it stays.
 */
export function titleRecede(offset: number, span: number): TitleLook {
  'worklet';
  const at = progress(offset, span);
  return { translateY: at * span * (1 - titleSpeed), opacity: 1 - at, scale: 1 - at * (1 - shrinkTo) };
}

export interface TitleSize {
  /** The title's laid-out height: its lines and anything under them shorter than a line (a margin, an underline). */
  readonly height: number;
  /** One line of it, at the font scale in use. */
  readonly lineHeight: number;
}

/** How far the page scrolls while a title falls back: a line further for each line it wraps to (#115). */
export function recedeSpan({ height, lineHeight }: TitleSize): number {
  'worklet';
  const lines = Math.max(1, Math.floor(height / lineHeight));
  return fadeDp + (lines - 1) * lineHeight;
}

/** The date line scrolls with the page and fades first, so Today's header leaves as one (#115). */
export function dateRecede(offset: number): number {
  'worklet';
  return 1 - progress(offset, dateFadeDp);
}

export interface TilePlace {
  /** Where the tile's mosaic starts on Home's page, and its side. */
  readonly top: number;
  readonly size: number;
  /** Home's scroll offset and the screen's height. */
  readonly offset: number;
  readonly viewport: number;
}

/** Where a room's tile hangs on screen (#115): -1 with its middle at the top edge, 0 in the middle, 1 at the bottom. */
export function tileDrift({ top, size, offset, viewport }: TilePlace): number {
  'worklet';
  const half = viewport / 2;
  const fromMiddle = top + size / 2 - offset - half;
  return Math.min(1, Math.max(-1, fromMiddle / half));
}

/**
 * How far a tile's picture sits from the middle of its cell: up low on the screen, down high up, so as the page
 * scrolls the picture trails its frame like a print behind glass (#115). The picture is cut taller to cover it.
 */
export function pictureShift(tileAt: number, cellHeight: number): number {
  'worklet';
  return -tileAt * drift * cellHeight;
}
