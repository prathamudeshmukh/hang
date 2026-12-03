import { useCallback, useContext, useEffect, useRef, useState, type ComponentRef, type RefObject } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { measureView } from '@/hero/HeroFace';
import type { RoomColours } from '@/rooms/roomColours';
import { MOTION } from '@/theme/tokens';
import type { RoomPeek } from '../roomPeek';
import { HomeScroll } from './homeScroll';
import { mostlyOnScreen, peekMove, type PeekMove, type TileLook } from './peekMove';
import { useHomeOnScreen } from './useHomeOnScreen';

/** What a tile draws: its peek and its colour. */
export interface TileState {
  readonly peek: RoomPeek;
  readonly colours: RoomColours | null;
}

export interface TileMove {
  /** Each move draws afresh, so a second one never picks up where the first left off. */
  readonly id: number;
  readonly from: TileState;
  readonly change: PeekMove;
  /** A room that moved up on the wall slides there first. */
  readonly afterMs: number;
}

interface TileMoveState {
  /** Put on the tile, so it can tell when it's on screen. */
  readonly frame: RefObject<ComponentRef<typeof View> | null>;
  /** Put on the tile's `onLayout`: a tile on screen from the start is seen without a scroll. */
  readonly onLayout: () => void;
  /** What to draw: the tile as last seen until it's seen again, then (with `move`) the tile as it is. */
  readonly shows: TileState;
  readonly move: TileMove | null;
}

/** Both schemes' colours: a change in either one fades, whichever the phone shows. */
const lookOf = ({ peek, colours }: TileState): TileLook => ({ peek, fill: colours ? `${colours.light.colour}/${colours.dark.colour}` : null });

/** How long a move takes from its start, so the tile can go back to drawing itself plainly. */
const moveDurationMs = ({ afterMs }: TileMove) => afterMs + MOTION.slowMs;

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

/** How much of a slide to a new place on the wall is still to come, so a move waits for it and no longer. */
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
 * A room's tile plays what changed the first time it's on screen after the change (#114, #117), after any slide to a
 * new place on the wall still under way. Remembered for this Home only, so a cold start shows the arrival instead.
 * Reduce motion: the tile changes in place.
 */
export function useTileMove(tile: TileState, place: number): TileMoveState {
  const frame = useRef<ComponentRef<typeof View>>(null);
  const reduceMotion = useReducedMotion();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [seen, setSeen] = useState<TileState | null>(null);
  const [move, setMove] = useState<TileMove | null>(null);
  const slideLeft = useSlideLeft(place);
  const change = seen ? peekMove(lookOf(seen), lookOf(tile)) : null;
  // A measure resolves after later renders: it acts on the tile as it is then, not as it was when it was asked.
  const now = useRef({ seen, tile });
  useEffect(() => {
    now.current = { seen, tile };
  });

  const onLayout = useLooking(move === null && (seen === null || change !== null), () => {
    void measureView(frame.current).then((rect) => {
      if (!rect || !mostlyOnScreen(rect, { top: insets.top, bottom: height - insets.bottom })) return;
      const { seen: before, tile: after } = now.current;
      const changed = before ? peekMove(lookOf(before), lookOf(after)) : null;
      if (before && changed && !reduceMotion) {
        setMove((current) => current ?? { id: Date.now(), from: before, change: changed, afterMs: slideLeft() });
      }
      setSeen(after);
    });
  });

  useEffect(() => {
    if (!move) return undefined;
    const settled = setTimeout(() => setMove(null), moveDurationMs(move));
    return () => clearTimeout(settled);
  }, [move]);

  return { frame, onLayout, shows: change && seen ? seen : tile, move };
}
