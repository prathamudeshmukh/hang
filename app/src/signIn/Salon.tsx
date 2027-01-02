import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { MarkTarget, useLandingActive } from '@/motion/arrival/SplashLanding';
import { whenSplashHidden } from '@/motion/arrival/splash';
import { MARK_TILES } from '@/theme/hangMark';
import { useTheme } from '@/theme/theme';
import { grainTiles } from '@/theme/roomEdge';
import { ROOM_EDGE, SALON_WALL } from '@/theme/tokens';

// The artwork uses a 390 × 480 canvas. First four prints follow the mark's tile order.
const prints = [
  [32, 100, 123, 111, require('../../assets/images/salon/mountain.png')],
  [32, 224, 123, 69, require('../../assets/images/salon/waves.png')],
  [168, 74, 79, 67, require('../../assets/images/salon/birds.png')],
  [168, 154, 79, 106, require('../../assets/images/salon/flower.png')],
  [260, 103, 100, 128, require('../../assets/images/salon/essay.png')],
  [260, 244, 68, 65, require('../../assets/images/salon/circles.png')],
  [-55, 152, 73, 102, require('../../assets/images/salon/arches.png')],
  [374, 133, 89, 137, require('../../assets/images/salon/birds.png')],
] as const;

const duration = 2400;

function phase(ms: number, start: number, length: number) {
  'worklet';
  const t = Math.max(0, Math.min(1, (ms - start) / length));
  return t * t * (3 - 2 * t);
}

export function useSalonEntrance() {
  const reduced = useReducedMotion();
  const landing = useLandingActive();
  // Metro and cold image decodes can finish after the splash. Keep the mark intact
  // until all eight prints and the three parts of the visitor have finished loading.
  const loaded = useRef(new Set<number>());
  const [ready, setReady] = useState(false);
  function onLayerEnd(id: number) {
    loaded.current.add(id);
    if (loaded.current.size === prints.length + 3) setReady(true);
  }
  const elapsed = useSharedValue(0);
  useEffect(() => {
    if (!ready || landing) return;
    if (reduced) {
      elapsed.value = duration;
      return;
    }
    const unsubscribe = whenSplashHidden(() => {
      elapsed.value = withTiming(duration, { duration, easing: Easing.linear });
    });
    return () => {
      unsubscribe();
      cancelAnimation(elapsed);
    };
  }, [elapsed, reduced, ready, landing]);
  const markStyle = useAnimatedStyle(() => ({ opacity: phase(elapsed.value, 850, 620) }));
  return { elapsed, markStyle, ready, onLayerEnd, landing };
}

type Scene = { onLayerEnd: (id: number) => void; elapsed: SharedValue<number>; width: number; height: number };

function Print({ index, onLayerEnd, elapsed, width, height }: Scene & { index: number }) {
  const [x, y, w, h, image] = prints[index];
  const tile = MARK_TILES[index];
  const sx = width / 390;
  const sy = height / 480;
  const motion = useAnimatedStyle(() => {
    const ms = elapsed.value;
    if (!tile) {
      const remaining = 1 - phase(ms, 810 + 115 * (index - 4), 790);
      return { opacity: 1 - remaining, transform: [{ translateY: -18 * sy * remaining }] };
    }
    // Interpolate centres so scaling the print never pulls the four starting tiles apart.
    const remaining = 1 - phase(ms, 235 + 40 * Math.floor(index / 2), 1010);
    const cx = 195 + (tile.x + tile.width / 2 - 512) / 5;
    const cy = 161 + (tile.y + tile.height / 2 - 512) / 5;
    return {
      transform: [
        { translateX: (cx - x - w / 2) * sx * remaining },
        { translateY: (cy - y - h / 2) * sy * remaining },
        { scaleX: 1 + (tile.width / (5 * w) - 1) * remaining },
        { scaleY: 1 + (tile.height / (5 * h) - 1) * remaining },
      ],
    };
  });
  const reveal = useAnimatedStyle(() => ({ opacity: 1 - phase(elapsed.value, 410 + index * 45, 550) }));
  return (
    <Animated.View style={[styles.frame, { left: x * sx, top: y * sy, width: w * sx, height: h * sy }, motion]}>
      <Image onLoadEnd={() => onLayerEnd(index)} source={image} fadeDuration={0} resizeMode="stretch" style={styles.print} />
      {tile && <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: tile.fill }, reveal]} />}
    </Animated.View>
  );
}

export function Salon({ elapsed, width, height, ready, onLayerEnd, landing }: Scene & { ready: boolean; landing: boolean }) {
  const { scheme } = useTheme();
  const dark = scheme === 'dark';
  const paper = SALON_WALL[scheme];
  const tile = ROOM_EDGE.grain.tileDp;
  // Keep the sitter and frames in proportion when large text leaves less room for the wall.
  const sy = height / 480;
  const sx = Math.min(width / 390, sy * 1.06);
  const inset = (width - 390 * sx) / 2;
  const light = useAnimatedStyle(() => {
    const ray = phase(elapsed.value, 800, 1600);
    return { opacity: 0.15 + 0.85 * ray, transform: [{ translateX: -102 * sx * (1 - ray) }] };
  });
  const head = useAnimatedStyle(() => ({
    transform: [{ rotate: `${-7 * (1 - phase(elapsed.value, 580, 1170))}deg` }],
  }));
  const scarf = useAnimatedStyle(() => {
    const gust = phase(elapsed.value, 790, 1520);
    return { transform: [{ rotate: `${10 * Math.sin(gust * 8) * Math.sin(gust * Math.PI)}deg` }] };
  });
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{ width, height, overflow: 'hidden' }}>
      <Svg width={width} height={height} viewBox="0 0 390 480" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="sage" x2="1" y2="0">
            <Stop offset={0} stopColor="#8a9d88" /><Stop offset={1} stopColor="#bec9ae" />
          </LinearGradient>
          <LinearGradient id="floor" x2="0" y2="1">
            <Stop offset={0} stopColor="#ab9574" /><Stop offset={1} stopColor="#f4f1e7" />
          </LinearGradient>
        </Defs>
        <Rect width="390" height="352" fill="url(#sage)" />
        <Rect y="352" width="390" height="128" fill="url(#floor)" />
        <Rect y="344" width="390" height="8" fill="#596050" />
        {Array.from({ length: 11 }, (_, j) => (
          <Path key={j} fill="#49392229" d={`M${j * 39} 352l${(j - 5) * 39} 115h1Z`} />
        ))}
      </Svg>
      <View style={{ position: 'absolute', top: 0, left: inset, width: sx * 390, height, opacity: landing ? 0 : 1 }}>
        {prints.map((_, index) => (
          <Print key={index} index={index} onLayerEnd={onLayerEnd} elapsed={elapsed} width={sx * 390} height={height} />
        ))}
      </View>
      <View style={{ position: 'absolute', left: width / 2 - 32 * sx, top: 161 * sy - 32 * sx }}>
        <MarkTarget size={64 * sx} />
      </View>
      <Animated.View style={[StyleSheet.absoluteFill, light]}>
        <Svg width={width} height={height} viewBox="0 0 390 480" preserveAspectRatio="none">
          <Path fill="#fff4be41" d="M0 0H176L0 294ZM0 343L206 0H302L90 352L0 383ZM127 352L342 0H366L150 352L0 408L0 399Z" />
        </Svg>
      </Animated.View>
      <View style={[StyleSheet.absoluteFill, { opacity: ready ? 1 : 0 }]}>
        <Image onLoadEnd={() => onLayerEnd(prints.length + 0)} source={require('../../assets/images/salon/bench.png')} fadeDuration={0} resizeMode="stretch"
          style={{ position: 'absolute', left: inset + 75 * sx, top: 289 * sy, width: 240 * sx, height: 143 * sy }} />
        <Animated.Image onLoadEnd={() => onLayerEnd(prints.length + 1)} source={require('../../assets/images/salon/scarf.png')} fadeDuration={0} resizeMode="stretch"
          style={[{ position: 'absolute', left: inset + 166 * sx, top: 291 * sy, width: 46 * sx, height: 44 * sy, transformOrigin: '59% 16%' }, scarf]} />
        <Animated.Image onLoadEnd={() => onLayerEnd(prints.length + 2)} source={require('../../assets/images/salon/head.png')} fadeDuration={0} resizeMode="stretch"
          style={[{ position: 'absolute', left: inset + 172 * sx, top: 255 * sy, width: 48 * sx, height: 48 * sy, transformOrigin: '50% 81%' }, head]} />
      </View>
      {grainTiles(Math.max(width, height), tile).map(({ x, y }) => (
        <Image key={`${x},${y}`} source={require('../../assets/images/grain.png')} fadeDuration={0}
          style={{ position: 'absolute', left: x, top: y, width: tile, height: tile, opacity: 0.16, mixBlendMode: 'overlay' }} />
      ))}
      <View style={StyleSheet.absoluteFill}>
        <Svg width={width} height={height}>
          <Defs>
            <LinearGradient id="fade" x2="0" y2="1">
              <Stop offset={0} stopColor={paper} stopOpacity={dark ? 0.6 : 0} />
              <Stop offset={0.17} stopColor={paper} stopOpacity={dark ? 0.2 : 0} />
              <Stop offset={0.91} stopColor={paper} stopOpacity={dark ? 0.2 : 0} />
              <Stop offset={1} stopColor={paper} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#fade)" />
        </Svg>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { position: 'absolute', backgroundColor: '#493931', boxShadow: '-2px 4px 1px #14221230', padding: 1.5 },
  print: { width: '100%', height: '100%' },
});
