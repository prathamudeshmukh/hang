import { useLayoutEffect, useRef } from 'react';
import { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { CALM } from '@/motion/calm';
import { MOTION } from '@/theme/tokens';
import { hangDelayMs, hangStart, hangStep, type HangStart, type PrintEntry } from './stripHang';

const REDUCED_MS = 120;
const STILL: HangStart = { x: 0, y: 0, opacity: 1 };

interface HangMotion {
  readonly entry: PrintEntry | null;
  /** Home is on screen: a print waits where it started until someone can see it settle. */
  readonly play: boolean;
  /** One place along the strip: a print's width and the gap after it. */
  readonly step: number;
}

/** Reduce motion: a new print starts unseen and the others are already in their places. */
function startOf(entry: PrintEntry | null, step: number, reduceMotion: boolean): HangStart {
  if (!entry) return STILL;
  return reduceMotion ? { ...STILL, opacity: entry.kind === 'drop' ? 0 : 1 } : hangStart(entry, step);
}

/**
 * A strip print settling after something new was hung (#114). It mounts at its start, and a layout effect moves an
 * already-drawn print to its start before the frame is painted, so nothing shows at rest first. Each entry plays
 * once (`hangStep`). Reduce motion: a new print fades in over 120ms and the others are simply in their places.
 */
export function useHangMotion({ entry, play, step }: HangMotion) {
  const reduceMotion = useReducedMotion();
  const start = startOf(entry, step, reduceMotion);
  const x = useSharedValue(start.x);
  const y = useSharedValue(start.y);
  const opacity = useSharedValue(start.opacity);
  const played = useRef<PrintEntry | null>(null);
  const waiting = useRef(false);

  useLayoutEffect(() => {
    const place = (at: HangStart) => {
      x.set(at.x);
      y.set(at.y);
      opacity.set(at.opacity);
    };
    const next = hangStep({ entry, played: played.current, play, waiting: waiting.current });
    waiting.current = next === 'wait';
    if (next === 'reset') place(STILL);
    if (!entry || (next !== 'wait' && next !== 'play')) return;
    place(startOf(entry, step, reduceMotion));
    if (next === 'wait') return;
    played.current = entry;
    const timing = { duration: reduceMotion ? REDUCED_MS : MOTION.baseMs, easing: CALM };
    const delay = reduceMotion ? 0 : hangDelayMs(entry);
    x.set(withDelay(delay, withTiming(STILL.x, timing)));
    y.set(withDelay(delay, withTiming(STILL.y, timing)));
    opacity.set(withDelay(delay, withTiming(STILL.opacity, timing)));
  }, [entry, play, step, reduceMotion, x, y, opacity]);

  return useAnimatedStyle(() => ({ opacity: opacity.get(), transform: [{ translateX: x.get() }, { translateY: y.get() }] }));
}
