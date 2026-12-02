import { MOTION } from '../../theme/tokens.ts';

const { titleSpeed, clearDp, shrinkTo, dateFadeDp } = MOTION.recede;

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

/**
 * How far the page scrolls while a title falls back (#115): until what follows it (a collection's band edge, Home's
 * next row) has slid over the whole title, given its laid-out `height`. A title that wraps is taller, so takes longer.
 */
export function recedeSpan(height: number): number {
  'worklet';
  return (height + clearDp) / (1 - titleSpeed);
}

/** The date line scrolls with the page and fades first, so Today's header leaves as one (#115). */
export function dateRecede(offset: number): number {
  'worklet';
  return 1 - progress(offset, dateFadeDp);
}
