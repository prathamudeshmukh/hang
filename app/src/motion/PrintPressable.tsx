import { Pressable, type GestureResponderEvent, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { MOTION } from '@/theme/tokens';
import { CALM } from './calm';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const REST = 1;

type PrintPressableProps = Omit<PressableProps, 'style'> & { readonly style?: StyleProp<ViewStyle> };

/**
 * A square thing that opens something (a print, Rediscover, a room tile) sinks a little under the finger, on top of
 * the ripple (#114). Round controls keep the ripple only. Reduce motion: the ripple only.
 */
export function PrintPressable({ style, onPressIn, onPressOut, ...rest }: PrintPressableProps) {
  const scale = useSharedValue(REST);
  const reduceMotion = useReducedMotion();
  const look = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const sink = (event: GestureResponderEvent) => {
    if (!reduceMotion) scale.set(withTiming(MOTION.press.scale, { duration: MOTION.press.inMs, easing: CALM }));
    onPressIn?.(event);
  };
  const rise = (event: GestureResponderEvent) => {
    scale.set(withTiming(REST, { duration: MOTION.quickMs, easing: CALM }));
    onPressOut?.(event);
  };
  return <AnimatedPressable {...rest} onPressIn={sink} onPressOut={rise} style={[style, look]} />;
}
