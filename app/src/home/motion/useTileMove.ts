import { useCallback, useContext, useEffect, useRef, useState, type ComponentRef, type RefObject } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { measureView } from '@/hero/HeroFace';
import { MOTION } from '@/theme/tokens';
import type { RoomMosaic } from '../roomMosaic';
import { HomeScroll } from './homeScroll';
import { mostlyOnScreen, tileChange } from './rehang';
import { moveDurationMs, type TileMove } from './RehangingMosaic';
import { useHomeOnScreen } from './useHomeOnScreen';

interface TileMoveState {
  /** Put on the tile, so it can tell when it's on screen. */
  readonly frame: RefObject<ComponentRef<typeof View> | null>;
  /** Put on the tile's `onLayout`: a tile on screen from the start is seen without a scroll. */
  readonly onLayout: () => void;
  /** What to draw: the tile as last seen until it's seen again, then the move, then the tile as it is. */
  readonly shows: RoomMosaic;
  readonly move: TileMove | null;
}

/** Calls `look` when Home is on screen and again on every scroll, while `watching`; the result looks right away. */
function useLooking(watching: boolean, look: () => void): () => void {
  const onScreen = useHomeOnScreen();
  const scroll = useContext(HomeScroll);
  const latest = useRef(look);
  useEffect(() => {
    latest.current = look;
  });
  useEffect(() => {
    if (!watching || !onScreen) return undefined;
    latest.current();
    return scroll?.subscribe(() => latest.current());
  }, [watching, onScreen, scroll]);
  return useCallback(() => {
    if (watching && onScreen) latest.current();
  }, [watching, onScreen]);
}

/** How much of a slide to a new place on the wall is still to come, so a rehang waits for it and no longer. */
function useSlideLeft(place: number): () => number {
  const movedAt = useRef<number | null>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    movedAt.current = Date.now();
  }, [place]);
  return useCallback(() => (movedAt.current === null ? 0 : Math.max(0, MOTION.baseMs - (Date.now() - movedAt.current))), []);
}

/**
 * A room's tile plays what changed the first time it's on screen after the change (#114), after any slide to a new
 * place on the wall still under way. Remembered for this Home only, so a cold start shows the arrival instead.
 */
export function useTileMove(mosaic: RoomMosaic, place: number): TileMoveState {
  const frame = useRef<ComponentRef<typeof View>>(null);
  const reduceMotion = useReducedMotion();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [seen, setSeen] = useState<RoomMosaic | null>(null);
  const [move, setMove] = useState<TileMove | null>(null);
  const slideLeft = useSlideLeft(place);
  const change = tileChange(seen, mosaic);
  // A measure resolves after later renders: it acts on the tile as it is then, not as it was when it was asked.
  const now = useRef({ seen, mosaic });
  useEffect(() => {
    now.current = { seen, mosaic };
  });

  const onLayout = useLooking(move === null && (seen === null || change !== null), () => {
    void measureView(frame.current).then((rect) => {
      if (!rect || !mostlyOnScreen(rect, { top: insets.top, bottom: height - insets.bottom })) return;
      const { seen: before, mosaic: after } = now.current;
      const changed = tileChange(before, after);
      if (before && changed) setMove((current) => current ?? { id: Date.now(), from: before, to: after, change: changed, afterMs: slideLeft() });
      setSeen(after);
    });
  });

  useEffect(() => {
    if (!move) return undefined;
    const settled = setTimeout(() => setMove(null), moveDurationMs(move, reduceMotion));
    return () => clearTimeout(settled);
  }, [move, reduceMotion]);

  return { frame, onLayout, shows: change && seen ? seen : mosaic, move };
}
