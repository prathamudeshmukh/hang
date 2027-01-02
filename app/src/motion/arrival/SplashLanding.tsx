import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { HangMark } from '@/theme/HangMark.tsx';
import { useTheme } from '@/theme/theme';
import { SALON_WALL } from '@/theme/tokens';
import { landingFrame, SPLASH_CANVAS, SPLASH_SIZE, type Landing } from './landing';
import { markSplashHidden } from './splash';

const Destination = createContext<((target: Landing) => void) | null>(null);

export function useLandingActive() {
  return useContext(Destination) !== null;
}

/** Measure the live endpoint, including safe areas, date wrapping and font scaling. */
export function MarkTarget({ size, children }: { size: number; children?: ReactNode }) {
  const report = useContext(Destination);
  const ref = useRef<ComponentRef<typeof View>>(null);
  useLayoutEffect(() => {
    if (!report) return;
    ref.current?.measureInWindow((x, y, w, h) => {
      if (w && h) report({ x: x + w / 2, y: y + h / 2, size });
    });
  }, [report, size]);
  return (
    <View ref={ref} collapsable={false} style={{ width: size, height: size }}>
      {!report && children}
    </View>
  );
}

interface SplashLandingProps {
  children: ReactNode;
  settled: boolean;
  skip: boolean;
}

/** A single copy of the system splash sits above the router during the first route's layout. */
export function SplashLanding({ children, settled, skip }: SplashLandingProps) {
  const [target, setTarget] = useState<Landing | null>(null);
  // A remount during startup can report the same endpoint twice. Keep the flight uninterrupted.
  const report = useCallback((next: Landing) => setTarget((first) => first ?? next), []);
  const [finished, setFinished] = useState(false);
  const reduced = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const { scheme } = useTheme();
  const progress = useSharedValue(0);

  useEffect(() => {
    if (!settled || finished) return;
    if (skip || reduced) {
      markSplashHidden();
      const id = requestAnimationFrame(() => setFinished(true));
      return () => cancelAnimationFrame(id);
    }
    if (!target) {
      // The router can still be mounting Home after session restoration. Only bail
      // out if the expected destination never reports its layout.
      const timeout = setTimeout(() => {
        markSplashHidden();
        setFinished(true);
      }, 1500);
      return () => clearTimeout(timeout);
    }
    markSplashHidden();
    progress.set(withTiming(1, { duration: 560, easing: Easing.linear }, (done) => {
      if (done) scheduleOnRN(setFinished, true);
    }));
  }, [settled, skip, finished, progress, reduced, target]);

  const background = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - progress.get() * 1.7) }));
  const frame = useDerivedValue(() => target ? landingFrame(progress.get(), width, height, target) : null);
  const move = useAnimatedStyle(() => {
    const current = frame.get();
    if (!current) return { transform: [] };
    const { translateX, translateY, scale } = current;
    return { transform: [{ translateX }, { translateY }, { scale }] };
  });
  const art = useAnimatedStyle(() => ({
    opacity: frame.get()?.artOpacity ?? 1,
  }));

  return (
    <Destination.Provider value={finished || reduced ? null : report}>
      {children}
      {!finished && !reduced && (
        <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={styles.overlay}>
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: SALON_WALL[scheme] }, background]} />
          <Animated.View style={[styles.canvas, move]}>
            <HangMark size={SPLASH_SIZE} />
            <Animated.Image source={require('../../../assets/images/splash-icon.png')} fadeDuration={0} style={[styles.image, art]} />
          </Animated.View>
        </View>
      )}
    </Destination.Provider>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  canvas: { width: SPLASH_CANVAS, height: SPLASH_CANVAS, alignItems: 'center', justifyContent: 'center' },
  image: { position: 'absolute', width: SPLASH_CANVAS, height: SPLASH_CANVAS },
});
