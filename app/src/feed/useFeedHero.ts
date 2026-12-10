import { usePreventRemove } from 'expo-router';
import { useCallback, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { useAnimatedStyle } from 'react-native-reanimated';
import type { CardModel } from '@/grid/cardModel';
import { feedFrame, hero, rememberFeedLayout } from '@/hero/appHero';
import { feedOpacity, feedTextOpacity, feedTrailOpacity } from '@/hero/heroValues';
import { hidesFeedMedia } from '@/hero/trip';
import type { ImageViewer } from './image/imageChrome';

export const reportMediaDrawn = (id: string) => hero.feedDrawn(id);

/**
 * The feed's side of the hero (#32): every way out (back button, gesture, a pop from code) goes through
 * the hero, which flies the page on screen back to its print and then removes the feed itself.
 * A zoomed image takes the first back to zoom out (#60). `leaveRef` runs as the way out starts: the pause before the
 * next page must not page on under the flight home (#133).
 */
export function useFeedHero(viewer: ImageViewer, leaveRef: RefObject<() => void>) {
  const shown = useRef<CardModel | null>(null);
  const [guarded, setGuarded] = useState(true);

  usePreventRemove(guarded, ({ repeat }) => {
    if (viewer.backZoomsOut()) return;
    leaveRef.current();
    const pop = () => {
      setGuarded(false);
      repeat();
    };
    hero.back({ card: shown.current, feed: feedFrame(), pop });
  });

  const onShown = useCallback((card: CardModel | null) => {
    shown.current = card;
  }, []);
  const opacity = useAnimatedStyle(() => ({ opacity: feedOpacity.value }));
  return { onShown, onLayout: rememberFeedLayout, opacity };
}

/** The feed's words leave sooner than the feed on the way back (#33). */
export function useFeedTextFade() {
  return useAnimatedStyle(() => ({ opacity: feedTextOpacity.value }));
}

/** A post page's imprint and pills: in behind the words after a flight, out with the text going back (#59). */
export function useFeedTrailFade() {
  return useAnimatedStyle(() => ({ opacity: feedTextOpacity.value * feedTrailOpacity.value }));
}

/** True while the flyer stands in for this page's media on the way back, so it isn't left behind. */
export function useHiddenUnderFlyer(id: string): boolean {
  return useSyncExternalStore(hero.subscribe, () => hidesFeedMedia(hero.trip(), id));
}
