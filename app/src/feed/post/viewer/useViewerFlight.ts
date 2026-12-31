import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Gesture } from 'react-native-gesture-handler';
import { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import type { Rect, Size } from '@/hero/geometry';
import { CALM } from '@/motion/calm';
import { MOTION, RADIUS } from '@/theme/tokens';
import type { PostPicture } from '../postPictures';
import type { OpenViewer, PictureViewer } from './pictureViewer';
import { closesOnRelease, heldRect, pullScale, roomLeft } from './viewerMotion';

const [X1, Y1, X2, Y2] = MOTION.flight.out;
const FLIGHT = { duration: MOTION.flight.durationMs, easing: Easing.bezier(X1, Y1, X2, Y2) };
const SETTLE = { duration: MOTION.quickMs, easing: CALM };
/** Stands in for the flight under Reduce motion, which would otherwise skip this fade too. */
const CROSS_FADE = { duration: MOTION.quickMs, easing: CALM, reduceMotion: ReduceMotion.Never };
/** A finger that goes this far down is pulling; this far sideways, it's turning to the next picture. */
const PULL_STARTS_DP = 12;

interface FlightInputs {
  readonly viewer: PictureViewer;
  readonly open: OpenViewer;
  readonly page: Size;
  readonly picture: PostPicture;
  readonly zoomed: boolean;
}

/** Everything the viewer moves: the flyer between two boxes, the dark room behind, and a pull. */
function useViewerValues(from: Rect, to: Rect, fades: boolean) {
  const start = useSharedValue(from);
  const end = useSharedValue(to);
  const corners = useSharedValue<readonly [number, number]>([RADIUS.print, 0]);
  const progress = useSharedValue(0);
  const room = useSharedValue(fades ? 1 : 0);
  const pull = useSharedValue(0);
  const whole = useSharedValue(fades ? 0 : 1);
  /** The flyer stands in for the pages: one of the two shows. */
  const flying = useSharedValue(!fades);
  return useMemo(() => ({ start, end, corners, progress, room, pull, whole, flying }), [start, end, corners, progress, room, pull, whole, flying]);
}

type ViewerValues = ReturnType<typeof useViewerValues>;

function useViewerStyles({ start, end, corners, progress, room, pull, whole, flying }: ViewerValues, pageHeight: number) {
  const flyer = useAnimatedStyle(() => {
    const t = progress.value;
    const lerp = (a: number, b: number) => a + (b - a) * t;
    return {
      left: lerp(start.value.x, end.value.x),
      top: lerp(start.value.y, end.value.y),
      width: lerp(start.value.width, end.value.width),
      height: lerp(start.value.height, end.value.height),
      borderRadius: lerp(corners.value[0], corners.value[1]),
      opacity: flying.value ? 1 : 0,
    };
  });
  const backdrop = useAnimatedStyle(() => ({ opacity: room.value }));
  const held = useAnimatedStyle(() => ({ opacity: flying.value ? 0 : 1, transform: [{ translateY: pull.value }, { scale: pullScale(pull.value, pageHeight) }] }));
  const layer = useAnimatedStyle(() => ({ opacity: whole.value }));
  return { flyer, backdrop, held, layer };
}

/** Pulling the picture down closes the viewer; let go early, it settles back. */
function usePullToClose(values: ViewerValues, { viewer, page, enabled }: { readonly viewer: PictureViewer; readonly page: Size; readonly enabled: boolean }) {
  const { pull, room } = values;
  return useMemo(
    () =>
      Gesture.Pan()
        .enabled(enabled)
        .maxPointers(1)
        .activeOffsetY(PULL_STARTS_DP)
        .failOffsetX([-PULL_STARTS_DP, PULL_STARTS_DP])
        .onUpdate(({ translationY }) => {
          pull.set(Math.max(0, translationY));
          room.set(roomLeft(translationY, page.height));
        })
        .onEnd(({ translationY, velocityY }, finished) => {
          if (finished && closesOnRelease(translationY, velocityY)) scheduleOnRN(viewer.close);
          else {
            pull.set(withTiming(0, SETTLE));
            room.set(withTiming(1, SETTLE));
          }
        }),
    [enabled, page.height, pull, room, viewer],
  );
}

/**
 * The way home, all on the UI thread: the flyer takes the page's place in the same frame as it moves there. Shown
 * from React instead, it flashes for a frame where it last was.
 */
function flyHome(values: ViewerValues, { from, to }: { readonly from: Rect; readonly to: Rect }, arrived: () => void) {
  const { start, end, corners, progress, room, flying } = values;
  scheduleOnUI(() => {
    'worklet';
    start.set(from);
    end.set(to);
    corners.set([0, RADIUS.print]);
    progress.set(0);
    flying.set(true);
    room.set(withTiming(0, FLIGHT));
    progress.set(withTiming(1, FLIGHT, () => scheduleOnRN(arrived)));
  });
}

/** Under Reduce motion, or with nowhere to fly from, the viewer fades in once and out once. */
function useCrossFade({ viewer, values, fades }: { readonly viewer: PictureViewer; readonly values: ViewerValues; readonly fades: boolean }) {
  useEffect(() => {
    if (!fades) return;
    viewer.launched();
    values.whole.set(withTiming(1, CROSS_FADE, () => scheduleOnRN(viewer.landed)));
  }, [fades, viewer, values]);
  return useCallback(() => values.whole.set(withTiming(0, CROSS_FADE, () => scheduleOnRN(viewer.closed))), [viewer, values]);
}

/**
 * The picture grows out of its strip and shrinks back to it (#64), carried by a flyer as the hero's prints are (#32):
 * it only leaves once drawn. The pages are heavy, so they mount when it lands; it then waits unseen with the
 * current picture drawn, so the way home starts at once. With Reduce motion, or nowhere to fly from, it cross-fades.
 */
export function useViewerFlight({ viewer, open, page, picture, zoomed }: FlightInputs) {
  const flies = open.from !== null;
  const [pageDrawn, setPageDrawn] = useState(false);
  const drawnId = useRef<string | null>(null);
  /** Set while the way home waits for the flyer to draw the picture. */
  const leave = useRef<(() => void) | null>(null);
  const atRest = heldRect({ page, ratio: picture.ratio, pull: 0 });
  const values = useViewerValues(open.from ?? atRest, atRest, !flies);
  const styles = useViewerStyles(values, page.height);
  const gesture = usePullToClose(values, { viewer, page, enabled: open.phase === 'open' && !zoomed });
  const fadeAway = useCrossFade({ viewer, values, fades: !flies });

  const { phase, strip } = open;
  const { ratio, id } = picture;
  const closing = phase === 'closing';
  const latestId = useRef(id);
  useEffect(() => {
    latestId.current = id;
  }, [id]);
  useEffect(() => {
    if (!closing) return undefined;
    let current = true;
    const setHome = async () => {
      const home = flies ? ((await strip()?.locate(id)) ?? null) : null;
      if (!current) return;
      if (!home) return fadeAway();
      const go = () => flyHome(values, { from: heldRect({ page, ratio, pull: values.pull.get() }), to: home }, viewer.closed);
      if (drawnId.current === latestId.current) go();
      else leave.current = go;
    };
    void setHome();
    return () => {
      current = false;
    };
    // The picture and page are read once, as it starts to close: a sync landing mid-flight must not restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closing]);

  const onFlyerDrawn = useCallback((shownId: string) => {
    drawnId.current = shownId;
    leave.current?.();
    leave.current = null;
    if (phase !== 'boarding') return;
    viewer.launched();
    values.room.set(withTiming(1, FLIGHT));
    values.progress.set(withTiming(1, FLIGHT, () => scheduleOnRN(viewer.landed)));
  }, [phase, viewer, values]);
  const onPageDrawn = useCallback(() => setPageDrawn(true), []);

  // A landed flyer shows until the page over it is drawn, so they swap without a flash.
  const landed = phase === 'open' || closing;
  const settled = phase === 'open' && pageDrawn;
  useEffect(() => {
    if (settled) values.flying.set(false);
  }, [settled, values]);

  return { flies, pagesMounted: !flies || landed, styles, gesture, onFlyerDrawn, onPageDrawn };
}
