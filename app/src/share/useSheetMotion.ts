import { useCallback, useEffect, useState } from 'react';
import { BackHandler } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { once } from './once';
import { MOTION, SHEET } from './tokens';

const OFFSCREEN = 2000;

export interface SheetExit {
  /** The share is left as it stands. Runs once, however the sheet goes. */
  readonly onLeave: () => void;
  /** Takes the sheet's window away once it has slid out. */
  readonly closeWindow: () => void;
}

/**
 * Sheet slides up on mount; every exit (Save, swipe down, scrim tap, back) slides it out first and then closes its
 * window. The first exit wins: later ones (and drags) during the slide-out are ignored.
 * ShareActivity also closes by itself when another app or Hang covers it (#143); the unmount is then the exit.
 */
export function useSheetMotion({ onLeave, closeWindow }: SheetExit) {
  const [leave] = useState(() => once(onLeave));
  const offset = useSharedValue(OFFSCREEN);
  const scrim = useSharedValue(0);
  const closing = useSharedValue(false);

  useEffect(() => {
    offset.set(withTiming(0, { duration: MOTION.sheetInMs, easing: MOTION.easing }));
    scrim.set(withTiming(1, { duration: MOTION.scrimMs }));
  }, [offset, scrim]);

  useEffect(() => leave, [leave]);

  const close = useCallback(() => {
    if (closing.get()) return;
    closing.set(true);
    const finish = () => {
      leave();
      closeWindow();
    };
    scrim.set(withTiming(0, { duration: MOTION.sheetOutMs }));
    offset.set(
      withTiming(OFFSCREEN, { duration: MOTION.sheetOutMs }, (done) => {
        if (done) scheduleOnRN(finish);
      }),
    );
  }, [offset, scrim, closing, leave, closeWindow]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => sub.remove();
  }, [close]);

  const pan = Gesture.Pan()
    .onChange((event) => {
      if (closing.get()) return;
      offset.set(Math.max(0, offset.get() + event.changeY));
    })
    .onEnd((event) => {
      if (closing.get()) return;
      if (offset.get() > SHEET.dismissDistance || event.velocityY > SHEET.dismissVelocity) {
        scheduleOnRN(close);
      } else {
        offset.set(withTiming(0, { duration: MOTION.sheetOutMs, easing: MOTION.easing }));
      }
    });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }));
  const scrimStyle = useAnimatedStyle(() => ({ opacity: scrim.value }));

  const isClosing = useCallback(() => closing.get(), [closing]);

  return { close, isClosing, pan, sheetStyle, scrimStyle };
}
