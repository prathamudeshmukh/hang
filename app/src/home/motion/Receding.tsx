import { useContext, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion } from 'react-native-reanimated';
import { PageDepth } from './pageDepth';
import { dateRecede, greetingRecede } from './recede';

interface RecedingProps {
  readonly children: ReactNode;
}

/** Home's scroll offset, or null when nothing should follow it (off Home, or Reduce motion: the page scrolls flat). */
function useDepth() {
  const offset = useContext(PageDepth);
  const reduceMotion = useReducedMotion();
  return reduceMotion ? null : offset;
}

/** The greeting falls back behind the page as Home scrolls (#115), shrinking toward the margin it's set from. */
export function RecedingGreeting({ children }: RecedingProps) {
  const offset = useDepth();
  const look = useAnimatedStyle(() => {
    const { translateY, opacity, scale } = greetingRecede(offset ? offset.get() : 0);
    return { opacity, transform: [{ translateY }, { scale }] };
  });
  return <Animated.View style={[styles.fromMargin, look]}>{children}</Animated.View>;
}

/** The date line fades as Home scrolls, ahead of the greeting (#115). */
export function RecedingDate({ children }: RecedingProps) {
  const offset = useDepth();
  const look = useAnimatedStyle(() => ({ opacity: dateRecede(offset ? offset.get() : 0) }));
  return <Animated.View style={look}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  fromMargin: { transformOrigin: 'left center' },
});
