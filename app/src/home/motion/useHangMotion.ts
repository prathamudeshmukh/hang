import { useEffect, useRef } from 'react';
import { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { CALM } from '@/motion/calm';
import { MOTION } from '@/theme/tokens';
import { hangDelayMs, hangStart, type PrintEntry } from './stripHang';

const REDUCED_MS = 120;
const STILL = { x: 0, y: 0, opacity: 1 } as const;

interface HangMotion {
  readonly entry: PrintEntry | null;
  /** Home is on screen: a print waits where it started until someone can see it settle. */
  readonly play: boolean;
  /** One place along the strip: a print's width and the gap after it. */
  readonly step: number;
}

/**
 * A strip print settling after something new was hung (#114). Each entry plays once: going away and coming back
 * doesn't play it again. Reduce motion: a new print fades in over 120ms and the others are simply in their places.
 */
export function useHangMotion({ entry, play, step }: HangMotion) {
  const reduceMotion = useReducedMotion();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const opacity = useSharedValue(1);
  const played = useRef<PrintEntry | null>(null);
  const waiting = useRef(false);

  useEffect(() => {
    const place = ({ x: atX, y: atY, opacity: seen }: { x: number; y: number; opacity: number }) => {
      x.set(atX);
      y.set(atY);
      opacity.set(seen);
    };
    if (!entry || played.current === entry) {
      // A plan that went away before anyone saw it (the new print was taken down again): back to its place.
      if (!entry && waiting.current) place(STILL);
      waiting.current = false;
      return;
    }
    place(reduceMotion ? { ...STILL, opacity: entry.kind === 'drop' ? 0 : 1 } : hangStart(entry, step));
    waiting.current = !play;
    if (!play) return;
    played.current = entry;
    const timing = { duration: reduceMotion ? REDUCED_MS : MOTION.baseMs, easing: CALM };
    const delay = reduceMotion ? 0 : hangDelayMs(entry);
    x.set(withDelay(delay, withTiming(STILL.x, timing)));
    y.set(withDelay(delay, withTiming(STILL.y, timing)));
    opacity.set(withDelay(delay, withTiming(STILL.opacity, timing)));
  }, [entry, play, step, reduceMotion, x, y, opacity]);

  return useAnimatedStyle(() => ({ opacity: opacity.get(), transform: [{ translateX: x.get() }, { translateY: y.get() }] }));
}
