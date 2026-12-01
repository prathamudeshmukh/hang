import { MOTION } from '../../theme/tokens.ts';

const { greetingSpeed, fadeDp, shrinkTo, dateFadeDp } = MOTION.recede;

export interface GreetingLook {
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
 * The greeting falling back as Home scrolls (#115): it moves at `greetingSpeed` of the page (so it trails it by the
 * rest), fading and shrinking until it's gone, where it stays.
 */
export function greetingRecede(offset: number): GreetingLook {
  'worklet';
  const at = progress(offset, fadeDp);
  return { translateY: at * fadeDp * (1 - greetingSpeed), opacity: 1 - at, scale: 1 - at * (1 - shrinkTo) };
}

/** The date line scrolls with the page and fades first, so Today's header leaves as one (#115). */
export function dateRecede(offset: number): number {
  'worklet';
  return 1 - progress(offset, dateFadeDp);
}
