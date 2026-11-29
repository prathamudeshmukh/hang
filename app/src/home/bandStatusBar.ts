import type { StatusBarStyle } from 'expo-status-bar';
import { PAPER_INK } from '../theme/tokens.ts';

interface BandUnderStatusBar {
  /** The painted band's ink; null with no band (the Inbox). */
  readonly ink: string | null;
  readonly underBand: boolean;
}

/** The status bar's icons over a painted header (#85): the band's ink while it is under them, the theme's after. */
export function bandStatusBar({ ink, underBand }: BandUnderStatusBar): StatusBarStyle {
  if (ink === null || !underBand) return 'auto';
  return ink === PAPER_INK.light ? 'light' : 'dark';
}
