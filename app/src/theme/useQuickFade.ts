import { useAnimatedStyle, useReducedMotion, withTiming } from 'react-native-reanimated';
import { MOTION } from './tokens';

/** Fades out and in at the quick pace; with reduce motion it just goes (DESIGN.md §7). */
export function useQuickFade(hidden: boolean) {
  const reduceMotion = useReducedMotion();
  return useAnimatedStyle(() => {
    const opacity = hidden ? 0 : 1;
    return { opacity: reduceMotion ? opacity : withTiming(opacity, { duration: MOTION.quickMs }) };
  });
}
