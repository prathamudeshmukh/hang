import { Image } from 'expo-image';
import { useContext } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion } from 'react-native-reanimated';
import { MOTION } from '@/theme/tokens';
import { pictureShift } from './recede';
import { TileDrift } from './TileDepth';

interface DriftingPictureProps {
  readonly uri: string;
  /** The cell's height, known from the tile's size, so a remounted cell starts where the last one was. */
  readonly height: number;
  readonly style: StyleProp<ViewStyle>;
}

/**
 * A room tile's picture, cut taller than its cell and shifted inside it by where the tile hangs on screen (#115).
 * Plain outside a tile on Home, and under Reduce motion.
 */
export function DriftingPicture({ uri, height, style }: DriftingPictureProps) {
  const drift = useContext(TileDrift);
  const reduceMotion = useReducedMotion();
  const look = useAnimatedStyle(() => ({ transform: [{ translateY: drift ? pictureShift(drift.get(), height) : 0 }] }));
  const picture = <Image source={{ uri }} style={styles.fill} contentFit="cover" accessible={false} />;
  if (!drift || reduceMotion) return <View style={style}>{picture}</View>;
  return (
    <View style={[style, styles.clip]}>
      <Animated.View style={[styles.bleed, look]}>{picture}</Animated.View>
    </View>
  );
}

const BLEED = MOTION.recede.drift * 100;

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  bleed: { position: 'absolute', left: 0, right: 0, top: `${-BLEED}%`, height: `${100 + 2 * BLEED}%` },
  fill: { flex: 1 },
});
