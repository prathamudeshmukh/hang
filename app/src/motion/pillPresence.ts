import { Keyframe } from 'react-native-reanimated';
import { MOTION } from '@/theme/tokens';
import { CALM } from './calm';

/** Starts a little narrow and grows from its right edge, where it sits in the row. */
const NARROW = 0.92;

/** A pill that comes and goes with what it counts (the Inbox, #114): in over 340ms, out quicker, over 180ms. */
export const pillAppears = new Keyframe({
  0: { opacity: 0, transform: [{ scaleX: NARROW }] },
  100: { opacity: 1, transform: [{ scaleX: 1 }], easing: CALM },
}).duration(MOTION.baseMs);

export const pillLeaves = new Keyframe({ 0: { opacity: 1 }, 100: { opacity: 0, easing: CALM } }).duration(MOTION.quickMs);

/** The unsorted dot beside "Recently saved" comes and goes with the pill, as a plain fade. */
export const dotAppears = new Keyframe({ 0: { opacity: 0 }, 100: { opacity: 1, easing: CALM } }).duration(MOTION.baseMs);

export const dotLeaves = pillLeaves;
