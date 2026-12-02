import { useCallback, useContext, type ReactNode } from 'react';
import { StyleSheet, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue } from 'react-native-reanimated';
import { PageDepth } from './pageDepth';
import { dateRecede, recedeSpan, titleRecede } from './recede';

interface RecedingProps {
  readonly children: ReactNode;
}

/** The page's scroll offset, or null when nothing should follow it (no page, or Reduce motion: it scrolls flat). */
function useDepth() {
  const offset = useContext(PageDepth);
  const reduceMotion = useReducedMotion();
  return reduceMotion ? null : offset;
}

/**
 * A page's title (Home's greeting, a collection's or the Inbox's, set in `displayL`) falls back as the page scrolls
 * (#115): it nearly holds still while the page slides over it, fading and shrinking toward its margin until what
 * follows it has covered it. A title that wraps is taller, so takes longer to go.
 */
export function RecedingTitle({ children }: RecedingProps) {
  const offset = useDepth();
  const height = useSharedValue(0);
  const onLayout = useCallback((event: LayoutChangeEvent) => height.set(event.nativeEvent.layout.height), [height]);
  const look = useAnimatedStyle(() => {
    const { translateY, opacity, scale } = titleRecede(offset ? offset.get() : 0, recedeSpan(height.get()));
    return { opacity, transform: [{ translateY }, { scale }] };
  });
  return <Animated.View onLayout={onLayout} style={[styles.fromMargin, look]}>{children}</Animated.View>;
}

/** Home's date line fades as the page scrolls, ahead of the greeting (#115). */
export function RecedingDate({ children }: RecedingProps) {
  const offset = useDepth();
  const look = useAnimatedStyle(() => ({ opacity: dateRecede(offset ? offset.get() : 0) }));
  return <Animated.View style={look}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  fromMargin: { transformOrigin: 'left center' },
});
