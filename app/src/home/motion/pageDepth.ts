import { createContext, useCallback, type ComponentRef } from 'react';
import type { ScrollView } from 'react-native';
import { useAnimatedRef, useScrollOffset, type SharedValue } from 'react-native-reanimated';

type PageHandle = ComponentRef<typeof ScrollView>;

/**
 * Home's scroll offset on the UI thread (#115), for what follows the finger frame by frame (the receding greeting,
 * the drifting tile pictures). The JS `onScroll` listeners (hero offsets, bar shades, rehangs) are untouched.
 */
export const PageDepth = createContext<SharedValue<number> | null>(null);

/** Put the returned `ref` on Home's `Animated.ScrollView`; it still hands the page to `attach`. */
export function usePageDepth(attach: (view: PageHandle | null) => void) {
  const page = useAnimatedRef<PageHandle>();
  const offset = useScrollOffset(page);
  const ref = useCallback(
    (view: PageHandle | null) => {
      page(view);
      attach(view);
    },
    [page, attach],
  );
  return { ref, offset };
}
