import { createContext, forwardRef, useCallback, useContext, type ComponentRef, type ForwardedRef, type ReactNode } from 'react';
import type { ScrollView, ScrollViewProps } from 'react-native';
import Animated, { useAnimatedRef, useScrollOffset, type AnimatedRef, type SharedValue } from 'react-native-reanimated';

type PageHandle = ComponentRef<typeof ScrollView>;

/**
 * A page's scroll offset on the UI thread (#115), for what follows the finger frame by frame (a receding title,
 * Home's drifting tile pictures). The JS `onScroll` listeners (hero offsets, bar shades, rehangs) are untouched.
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

/** Hands a view to a ref of either kind. */
function handTo<T>(ref: ForwardedRef<T>, view: T | null): void {
  if (typeof ref === 'function') ref(view);
  else if (ref) ref.current = view;
}

/** The animated ref a list's scroller reports to: set by `ListDepth`. */
const ListTarget = createContext<AnimatedRef<PageHandle> | null>(null);

/**
 * A list's scroller (FlashList's `renderScrollComponent`): a Reanimated ScrollView that reports to the page's
 * animated ref, while the list keeps its own ref to it. One component for every list, so a list never remounts it.
 */
export const DepthScroller = forwardRef<PageHandle, ScrollViewProps>(function DepthScroller(props, ref) {
  const target = useContext(ListTarget);
  const attach = useCallback(
    (view: PageHandle | null) => {
      target?.(view);
      handTo(ref, view);
    },
    [target, ref],
  );
  return <Animated.ScrollView {...props} ref={attach} />;
});

/** A list's page (the Inbox, a collection): wrap the list in it and give the list `DepthScroller`. */
export function ListDepth({ children }: { readonly children: ReactNode }) {
  const page = useAnimatedRef<PageHandle>();
  const offset = useScrollOffset(page);
  return (
    <ListTarget.Provider value={page}>
      <PageDepth.Provider value={offset}>{children}</PageDepth.Provider>
    </ListTarget.Provider>
  );
}
