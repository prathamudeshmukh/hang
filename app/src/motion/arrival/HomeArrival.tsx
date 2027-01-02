import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { CALM } from '../calm';
import { arrivalCue, arrivalFor, type Arrival, type ArrivalPart } from './arrival';
import { useLandingActive } from './SplashLanding';
import { whenSplashHidden } from './splash';

/** Under reduce motion the page cross-fades in at once (DESIGN.md §7). */
const FADE_MS = 120;

interface ArrivalState {
  readonly arrival: Arrival;
  /** False while the splash still covers Home: everything waits at its start. */
  readonly started: boolean;
}

const HomeArrivalContext = createContext<ArrivalState>({ arrival: 'still', started: true });

/** The account Home last arrived for in this app process: a font-size change remounts Home and must not replay it. */
let playedFor: string | null = null;

/**
 * Wraps Home (#114): decides once, when Home mounts, whether it arrives, and starts it as the splash lifts.
 * `account` is null while signing out, which forgets the arrival, so signing back in plays it again.
 */
export function HomeArrival({ account, children }: { readonly account: string | null; readonly children: ReactNode }) {
  const reduceMotion = useReducedMotion();
  const [arrival] = useState(() => (account === null ? 'still' : arrivalFor({ playedFor, account, reduceMotion })));
  useEffect(() => {
    if (account === null) playedFor = null;
  }, [account]);
  const [started, setStarted] = useState(arrival === 'still');
  useEffect(() => {
    if (arrival === 'still' || account === null) return undefined;
    return whenSplashHidden(() => {
      playedFor = account;
      setStarted(true);
    });
  }, [arrival, account]);
  return <HomeArrivalContext.Provider value={{ arrival, started }}>{children}</HomeArrivalContext.Provider>;
}

/** When a part of Home starts showing itself, for motion of its own: null while waiting for the splash. */
export function useArrivalDelay(part: ArrivalPart, order = 0): number | null {
  const { arrival, started } = useContext(HomeArrivalContext);
  const [joins] = useState(arrival === 'play' && !started);
  if (!started) return null;
  return joins ? arrivalCue(part, order).delayMs : 0;
}

interface ArriveProps {
  readonly part: ArrivalPart;
  readonly order?: number;
  readonly style?: StyleProp<ViewStyle>;
  readonly children: ReactNode;
}

/**
 * One part of Home taking its place in the arrival: fades in and settles from a few dp away, after its cue. Only
 * what was on Home before the arrival began takes part; anything that turns up later (a new print, a new room) has
 * its own motion.
 */
export function Arrive({ part, order = 0, style, children }: ArriveProps) {
  const { arrival, started } = useContext(HomeArrivalContext);
  const [joins] = useState(arrival !== 'still' && !started);
  const cue = arrivalCue(part, order);
  // Let the mark clear the headline before bringing up the date and greeting.
  const landing = useLandingActive();
  const [delay] = useState(landing && (part === 'date' || part === 'greeting') ? 310 + cue.delayMs : cue.delayMs);
  const moving = joins && arrival === 'play';
  const shown = useSharedValue(joins ? 0 : 1);
  useEffect(() => {
    if (!started || !joins) return;
    const timing = { duration: moving ? cue.durationMs : FADE_MS, easing: CALM };
    shown.set(withDelay(moving ? delay : 0, withTiming(1, timing)));
  }, [started, joins, moving, cue.durationMs, delay, shown]);
  const fromY = moving ? cue.fromY : 0;
  const look = useAnimatedStyle(() => ({ opacity: shown.get(), transform: [{ translateY: (1 - shown.get()) * fromY }] }));
  return <Animated.View style={[style, look]}>{children}</Animated.View>;
}
