import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import { CALM } from '@/motion/calm';
import type { RoomColours } from '@/rooms/roomColours';
import { useTheme } from '@/theme/theme';
import { MOTION, RADIUS, SPACE } from '@/theme/tokens';
import type { RoomMosaic } from '../roomMosaic';
import { Cell, RoomMosaicView } from '../RoomMosaicView';
import { mosaicFrames, type Frame, type TileChange } from './rehang';

/** The newest picture comes in just behind the others starting to move, and settles a touch larger than it lands. */
const NEWEST_AFTER_MS = 200;
const NEWEST_FROM_SCALE = 1.03;
const REDUCED_MS = 120;

export interface TileMove {
  /** Each move draws afresh, so a second one never picks up where the first left off. */
  readonly id: number;
  readonly from: RoomMosaic;
  readonly to: RoomMosaic;
  readonly change: TileChange;
  /** A room that moved up on the wall slides there first. */
  readonly afterMs: number;
}

/** How long a move takes from its start, so the tile can go back to drawing itself plainly. */
export function moveDurationMs({ change, afterMs }: TileMove, reduceMotion: boolean): number {
  if (reduceMotion) return REDUCED_MS;
  if (change === 'rehang') return afterMs + NEWEST_AFTER_MS + MOTION.slowMs;
  return afterMs + (change === 'fillIn' ? MOTION.fillInMs : MOTION.baseMs);
}

const lerp = (from: number, to: number, at: number) => {
  'worklet';
  return from + (to - from) * at;
};

/** One cell travelling from one place in the tile to another as `progress` runs 0 → 1. */
function Travelling({ from, to, progress, children }: { readonly from: Frame; readonly to: Frame; readonly progress: SharedValue<number>; readonly children: ReactNode }) {
  const look = useAnimatedStyle(() => {
    const at = progress.get();
    return { left: lerp(from.x, to.x, at), top: lerp(from.y, to.y, at), width: lerp(from.width, to.width, at), height: lerp(from.height, to.height, at) };
  });
  return <Animated.View style={[styles.cell, look]}>{children}</Animated.View>;
}

function useRun(target: number, { durationMs, delayMs }: { readonly durationMs: number; readonly delayMs: number }) {
  const progress = useSharedValue(1 - target);
  useEffect(() => {
    progress.set(withDelay(delayMs, withTiming(target, { duration: durationMs, easing: CALM })));
  }, [progress, target, durationMs, delayMs]);
  return progress;
}

interface RehangProps {
  readonly move: TileMove;
  readonly colours: RoomColours | null;
  readonly size: number;
}

/** A new picture became the newest (#114): the big one steps into the corner, the corner steps down, the newest takes the wall. */
function Rehang({ move: { from, to, afterMs }, colours, size }: RehangProps) {
  const { color } = useTheme();
  const { big, top, bottom } = mosaicFrames(size, SPACE.hair);
  const travel = useRun(1, { durationMs: MOTION.slowMs, delayMs: afterMs });
  const leaving = useRun(0, { durationMs: MOTION.baseMs, delayMs: afterMs });
  const arriving = useRun(1, { durationMs: MOTION.slowMs, delayMs: afterMs + NEWEST_AFTER_MS });
  const leavingLook = useAnimatedStyle(() => ({ opacity: leaving.get() }));
  const arrivedLook = useAnimatedStyle(() => ({ opacity: travel.get() }));
  const arrivingLook = useAnimatedStyle(() => ({ opacity: arriving.get(), transform: [{ scale: lerp(NEWEST_FROM_SCALE, 1, arriving.get()) }] }));
  return (
    <View style={[styles.tile, { width: size, height: size, backgroundColor: color.wall }]}>
      <Animated.View style={[styles.cell, frameStyle(bottom), leavingLook]}><Cell cell={from[2]} colours={colours} height={bottom.height} /></Animated.View>
      <Travelling from={top} to={bottom} progress={travel}><Cell cell={from[1]} colours={colours} height={bottom.height} /></Travelling>
      {/* What the bottom cell hangs next (a shade keeps to its cell, so it can differ) shows as the corner arrives. */}
      <Animated.View style={[styles.cell, frameStyle(bottom), arrivedLook]}><Cell cell={to[2]} colours={colours} height={bottom.height} /></Animated.View>
      <Travelling from={big} to={top} progress={travel}><Cell cell={from[0]} colours={colours} height={top.height} /></Travelling>
      <Animated.View style={[styles.cell, frameStyle(big), arrivingLook]}><Cell cell={to[0]} colours={colours} height={big.height} /></Animated.View>
    </View>
  );
}

/** Anything else that changed on the tile: the new tile under the old, which fades away. */
function CrossFade({ move, colours, size, durationMs }: RehangProps & { readonly durationMs: number }) {
  const shown = useRun(0, { durationMs, delayMs: move.afterMs });
  const look = useAnimatedStyle(() => ({ opacity: shown.get() }));
  return (
    <View>
      <RoomMosaicView mosaic={move.to} colours={colours} size={size} />
      <Animated.View style={[StyleSheet.absoluteFill, look]}><RoomMosaicView mosaic={move.from} colours={colours} size={size} /></Animated.View>
    </View>
  );
}

/** A room's tile changing while someone looks at it (#114). Reduce motion: every change is a 120ms cross-fade. */
export function RehangingMosaic({ move, colours, size }: RehangProps) {
  const reduceMotion = useReducedMotion();
  if (reduceMotion) return <CrossFade move={{ ...move, afterMs: 0 }} colours={colours} size={size} durationMs={REDUCED_MS} />;
  if (move.change === 'rehang') return <Rehang move={move} colours={colours} size={size} />;
  return <CrossFade move={move} colours={colours} size={size} durationMs={move.change === 'fillIn' ? MOTION.fillInMs : MOTION.baseMs} />;
}

const frameStyle = ({ x, y, width, height }: Frame) => ({ left: x, top: y, width, height });

const styles = StyleSheet.create({
  tile: { overflow: 'hidden', borderRadius: RADIUS.print },
  cell: { position: 'absolute', overflow: 'hidden' },
});
