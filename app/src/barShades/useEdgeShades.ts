import { useCallback, useEffect, useRef, useState } from 'react';
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { edgeShades, sameShades, type EdgeLayout, type EdgeShades } from './edgeShades';

type ScreenLayout = Omit<EdgeLayout, 'viewport'>;

interface EdgeShadesHandle {
  readonly shades: EdgeShades;
  readonly onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  /** For the view the scroll fills, so the bottom shade knows what sits at the navigation bar. */
  readonly onLayout: (event: LayoutChangeEvent) => void;
}

/**
 * The bar shades of a scrolling screen (#99). Each scroll works them out again, but the screen re-renders only when
 * one changes: the top shade arriving or leaving, or a shade's wall colour turning over.
 */
export function useEdgeShades({ clearUntil, deepEnd }: ScreenLayout): EdgeShadesHandle {
  const { top, bottom } = useSafeAreaInsets();
  const [height, setHeight] = useState(0);
  const scrollY = useRef(0);
  const shadesAt = useCallback(
    (y: number) => edgeShades(y, { clearUntil, deepEnd, viewport: { height, top, bottom } }),
    [clearUntil, deepEnd, height, top, bottom],
  );
  const [shades, setShades] = useState(() => shadesAt(0));
  const keep = useCallback((next: EdgeShades) => setShades((shown) => (sameShades(shown, next) ? shown : next)), []);

  useEffect(() => keep(shadesAt(scrollY.current)), [keep, shadesAt]);

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollY.current = event.nativeEvent.contentOffset.y;
      keep(shadesAt(scrollY.current));
    },
    [keep, shadesAt],
  );
  const onLayout = useCallback((event: LayoutChangeEvent) => setHeight(event.nativeEvent.layout.height), []);
  return { shades, onScroll, onLayout };
}
