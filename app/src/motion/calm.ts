import { Easing, LinearTransition } from 'react-native-reanimated';
import { MOTION } from '@/theme/tokens';

const [X1, Y1, X2, Y2] = MOTION.easing;

/** DESIGN.md §7's calm ease-out, for Reanimated timings and keyframes. */
export const CALM = Easing.bezier(X1, Y1, X2, Y2);

/** A view sliding to its new place or size (a strip print moving along, a room moving up, a pill widening). */
export const calmLayout = () => LinearTransition.duration(MOTION.baseMs).easing(CALM);
