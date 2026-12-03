import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import { CALM } from '@/motion/calm';
import { MOTION } from '@/theme/tokens';
import { PeekRow, slotX, Thumb, type PeekSize } from '../PeekRow';
import type { RoomPeek } from '../roomPeek';
import type { SlotMove } from './peekMove';

const { dropDp, dropScale, dropAfterMs, leaveDp } = MOTION.peek;

function useRun(target: 0 | 1, { durationMs, delayMs }: { readonly durationMs: number; readonly delayMs: number }) {
  const progress = useSharedValue(1 - target);
  useEffect(() => {
    progress.set(withDelay(delayMs, withTiming(target, { duration: durationMs, easing: CALM })));
  }, [progress, target, durationMs, delayMs]);
  return progress;
}

const lerp = (from: number, to: number, at: number) => {
  'worklet';
  return from + (to - from) * at;
};

interface Placed {
  readonly uri: string;
  readonly side: number;
  readonly progress: SharedValue<number>;
}

// slotX is plain JS: the slots' x are worked out here, so the worklets only interpolate numbers on the UI thread.
function Sliding({ uri, side, progress, from, to }: Placed & { readonly from: number; readonly to: number }) {
  const fromX = slotX(from, side);
  const toX = slotX(to, side);
  const look = useAnimatedStyle(() => ({ transform: [{ translateX: lerp(fromX, toX, progress.get()) }] }));
  return <Animated.View style={[styles.slot, look]}><Thumb uri={uri} side={side} /></Animated.View>;
}

function Dropping({ uri, side, progress, at }: Placed & { readonly at: number }) {
  const x = slotX(at, side);
  const look = useAnimatedStyle(() => {
    const t = progress.get();
    return { opacity: t, transform: [{ translateX: x }, { translateY: lerp(dropDp, 0, t) }, { scale: lerp(dropScale, 1, t) }] };
  });
  return <Animated.View style={[styles.slot, look]}><Thumb uri={uri} side={side} /></Animated.View>;
}

function Leaving({ uri, side, progress, from }: Placed & { readonly from: number }) {
  const x = slotX(from, side);
  const look = useAnimatedStyle(() => ({ opacity: progress.get(), transform: [{ translateX: x + lerp(leaveDp, 0, progress.get()) }] }));
  return <Animated.View style={[styles.slot, look]}><Thumb uri={uri} side={side} /></Animated.View>;
}

interface MovingPeekProps {
  readonly move: SlotMove;
  readonly side: number;
  readonly afterMs: number;
}

/** The thumbnail row changing while someone looks at it (#117): each picture goes from where it was to where it ranks now. */
export function MovingPeek({ move, side, afterMs }: MovingPeekProps) {
  const travel = useRun(1, { durationMs: MOTION.slowMs, delayMs: afterMs });
  const arriving = useRun(1, { durationMs: MOTION.slowMs - dropAfterMs, delayMs: afterMs + dropAfterMs });
  const leaving = useRun(0, { durationMs: MOTION.baseMs, delayMs: afterMs });
  return (
    <View style={{ height: side }}>
      {move.leaves.map(({ uri, from }) => <Leaving key={`leaving:${uri}`} uri={uri} side={side} progress={leaving} from={from} />)}
      {move.stays.map(({ uri, from, to }) => <Sliding key={uri} uri={uri} side={side} progress={travel} from={from} to={to} />)}
      {move.arrives.map(({ uri, at }) => <Dropping key={uri} uri={uri} side={side} progress={arriving} at={at} />)}
    </View>
  );
}

interface FadingPeekProps {
  readonly from: RoomPeek;
  readonly to: RoomPeek;
  readonly size: PeekSize;
  readonly afterMs: number;
}

/** Between a room's newest title and its pictures: the new row under the old, which fades away. */
export function FadingPeek({ from, to, size, afterMs }: FadingPeekProps) {
  const shown = useRun(0, { durationMs: MOTION.baseMs, delayMs: afterMs });
  const look = useAnimatedStyle(() => ({ opacity: shown.get() }));
  return (
    <View>
      <PeekRow peek={to} size={size} />
      <Animated.View style={[StyleSheet.absoluteFill, look]}><PeekRow peek={from} size={size} /></Animated.View>
    </View>
  );
}

interface FadingFillProps {
  readonly afterMs: number;
  readonly children: ReactNode;
}

/** The room's old colour over its new one, fading away (#117). */
export function FadingFill({ afterMs, children }: FadingFillProps) {
  const shown = useRun(0, { durationMs: MOTION.slowMs, delayMs: afterMs });
  const look = useAnimatedStyle(() => ({ opacity: shown.get() }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, look]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({ slot: { position: 'absolute', left: 0, top: 0 } });
