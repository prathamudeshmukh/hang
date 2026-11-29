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

interface Seen {
  readonly mosaic: RoomMosaic | null;
  /** Where on the wall the room hung when last seen. */
  readonly place: number;
}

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

/**
 * A room's tile plays what changed the first time it's on screen after the change (#114): a room that moved up
 * slides there first, then rehangs. Remembered for this Home only, so a cold start shows the arrival instead.
 */
export function useTileMove(mosaic: RoomMosaic, place: number): TileMoveState {
  const frame = useRef<ComponentRef<typeof View>>(null);
  const reduceMotion = useReducedMotion();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [seen, setSeen] = useState<Seen>({ mosaic: null, place });
  const [move, setMove] = useState<TileMove | null>(null);
  const change = tileChange(seen.mosaic, mosaic);

  const onLayout = useLooking(seen.mosaic === null || change !== null, () => {
    void measureView(frame.current).then((rect) => {
      if (!rect || !mostlyOnScreen(rect, { top: insets.top, bottom: height - insets.bottom })) return;
      if (change && seen.mosaic) setMove({ from: seen.mosaic, to: mosaic, change, afterMs: seen.place === place ? 0 : MOTION.baseMs });
      setSeen({ mosaic, place });
    });
  });

  useEffect(() => {
    if (!move) return undefined;
    const settled = setTimeout(() => setMove(null), moveDurationMs(move, reduceMotion));
    return () => clearTimeout(settled);
  }, [move, reduceMotion]);

  return { frame, onLayout, shows: change && seen.mosaic ? seen.mosaic : mosaic, move };
}
