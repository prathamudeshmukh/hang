import { useEffect, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { MOTION } from '@/theme/tokens';
import type { RediscoverEntry } from './rediscoverEntry';

const [X1, Y1, X2, Y2] = MOTION.easing;
const { develop } = MOTION;
const LATENT = 0;
const DEVELOPED = 1;
const SHARP = 0;
const TRUE_LIGHT = 1;

interface DevelopProps {
  readonly entry: RediscoverEntry;
  /** When to start: with Rediscover's place in Home's arrival (#114); null while the splash still covers it. */
  readonly startAfterMs?: number | null;
  readonly style?: StyleProp<ViewStyle>;
  readonly children: ReactNode;
}

/** A print coming up like a photograph: blur, grey and overexposure clear together (DESIGN.md §7). */
export function Develop({ entry, startAfterMs = 0, style, children }: DevelopProps) {
  const progress = useSharedValue(entry === 'develop' ? LATENT : DEVELOPED);
  useEffect(() => {
    if (entry !== 'develop' || startAfterMs === null) return;
    progress.set(withDelay(startAfterMs, withTiming(DEVELOPED, { duration: develop.durationMs, easing: Easing.bezier(X1, Y1, X2, Y2) })));
  }, [entry, startAfterMs, progress]);
  const look = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      filter: [
        { blur: interpolate(p, [LATENT, DEVELOPED], [develop.blur, SHARP]) },
        { saturate: p },
        { brightness: interpolate(p, [LATENT, DEVELOPED], [develop.brightness, TRUE_LIGHT]) },
      ],
    };
  });
  return <Animated.View style={[style, look]}>{children}</Animated.View>;
}
