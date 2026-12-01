import { useCallback, useContext, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue } from 'react-native-reanimated';
import { textStyle } from '@/theme/typeScale';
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

/** One line of a `displayL` title at the font scale in use: how a wrapped title is told from a one-line one. */
function useTitleLine(): number {
  const { fontScale } = useWindowDimensions();
  return (textStyle('displayL').lineHeight ?? 0) * fontScale;
}

/**
 * A page's title (Home's greeting, a collection's or the Inbox's, set in `displayL`) falls back as the page scrolls
 * (#115), shrinking toward the margin it's set from. A title that wraps takes a line longer to go per line.
 */
export function RecedingTitle({ children }: RecedingProps) {
  const offset = useDepth();
  const lineHeight = useTitleLine();
  const height = useSharedValue(0);
  const onLayout = useCallback((event: LayoutChangeEvent) => height.set(event.nativeEvent.layout.height), [height]);
  const look = useAnimatedStyle(() => {
    const { translateY, opacity, scale } = titleRecede(offset ? offset.get() : 0, recedeSpan({ height: height.get(), lineHeight }));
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
