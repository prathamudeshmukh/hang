import { createContext, useCallback, useContext, type ReactNode } from 'react';
import { useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import Animated, { useDerivedValue, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { calmLayout } from '@/motion/calm';
import { PageDepth } from './pageDepth';
import { tileDrift } from './recede';

/** Where the tile a picture hangs in sits on screen, -1 (top) to 1 (bottom): its pictures drift by it (#115). */
export const TileDrift = createContext<SharedValue<number> | null>(null);

/** The room grid's top on Home's page, from its `onLayout`: it moves when anything above it changes height. */
export function useGridTop() {
  const gridTop = useSharedValue(0);
  const onLayout = useCallback((event: LayoutChangeEvent) => gridTop.set(event.nativeEvent.layout.y), [gridTop]);
  return { gridTop, onLayout };
}

interface HungTileProps {
  readonly gridTop: SharedValue<number>;
  /** The tile's side: its mosaic is square and starts at the top of its place. */
  readonly size: number;
  readonly children: ReactNode;
}

/** A place on the room grid (#106): slides when the room moves, and tells its pictures where it hangs on screen. */
export function HungTile({ gridTop, size, children }: HungTileProps) {
  const offset = useContext(PageDepth);
  const { height } = useWindowDimensions();
  const top = useSharedValue(0);
  const drift = useDerivedValue(() =>
    offset ? tileDrift({ top: gridTop.get() + top.get(), size, offset: offset.get(), viewport: height }) : 0,
  );
  const onLayout = useCallback((event: LayoutChangeEvent) => top.set(event.nativeEvent.layout.y), [top]);
  return (
    <Animated.View layout={calmLayout()} onLayout={onLayout}>
      <TileDrift.Provider value={drift}>{children}</TileDrift.Provider>
    </Animated.View>
  );
}
