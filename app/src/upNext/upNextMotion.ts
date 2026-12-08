import { Keyframe } from 'react-native-reanimated';
import { CALM } from '@/motion/calm';
import { MOTION } from '@/theme/tokens';

/** How far below its place a new pick starts as it slides up (DESIGN.md §8 "After a no"). */
const RISE_DP = 16;

/** A card that's turned down or opened fades over 180ms. Reanimated drops it at once under Reduce motion. */
export const cardLeaves = new Keyframe({ 0: { opacity: 1 }, 100: { opacity: 0, easing: CALM } }).duration(MOTION.quickMs);

/** The next candidate slides up into the empty place over 340ms. */
export const cardArrives = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: RISE_DP }] },
  100: { opacity: 1, transform: [{ translateY: 0 }], easing: CALM },
}).duration(MOTION.baseMs);
