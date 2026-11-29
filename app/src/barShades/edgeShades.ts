import type { ShadeTone } from '../theme/shadeStops.ts';
import { SPACE } from '../theme/tokens.ts';

export interface Viewport {
  readonly height: number;
  /** The status bar's height. */
  readonly top: number;
  /** The navigation bar's height. */
  readonly bottom: number;
}

/** Where a scrolling screen's walls are, in content coordinates (#99). */
export interface EdgeLayout {
  /** The scroll offset from which something other than the screen's title passes under the status bar. */
  readonly clearUntil: number;
  /** Where the feature wall (wallDeep) ends; 0 with none. */
  readonly deepEnd: number;
  readonly viewport: Viewport;
}

export interface EdgeShades {
  readonly top: { readonly shown: boolean; readonly tone: ShadeTone };
  readonly bottom: { readonly tone: ShadeTone };
}

/** Full strength across the bar, then this much fade beyond it (DESIGN.md "Shades at the system bars"). */
export const BAR_SHADE = { fade: SPACE.screenTop, opacity: 0.85 } as const;

const toneAt = (contentY: number, deepEnd: number): ShadeTone => (contentY < deepEnd ? 'wallDeep' : 'wall');

/**
 * The shades at the status and navigation bars for a scroll offset: the bottom one is always there; the top one only
 * once something scrolls under the status bar. Each takes the colour of the wall it sits on.
 */
export function edgeShades(scrollY: number, { clearUntil, deepEnd, viewport }: EdgeLayout): EdgeShades {
  return {
    top: { shown: scrollY >= clearUntil, tone: toneAt(scrollY + viewport.top, deepEnd) },
    bottom: { tone: toneAt(scrollY + viewport.height - viewport.bottom, deepEnd) },
  };
}

export function sameShades(a: EdgeShades, b: EdgeShades): boolean {
  return a.top.shown === b.top.shown && a.top.tone === b.top.tone && a.bottom.tone === b.bottom.tone;
}

/** A bar shade's height and the share of it held at full strength; null with no bar on that edge. */
export function barShadeSize(bar: number): { readonly height: number; readonly hold: number } | null {
  if (bar <= 0) return null;
  const height = bar + BAR_SHADE.fade;
  return { height, hold: bar / height };
}
