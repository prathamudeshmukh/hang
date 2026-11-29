import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Shade } from '@/theme/Shade';
import type { ShadeTone } from '@/theme/shadeStops';
import { useQuickFade } from '@/theme/useQuickFade';
import { BAR_SHADE, barShadeSize, type EdgeShades } from './edgeShades';

const styles = StyleSheet.create({
  top: { position: 'absolute', top: 0, left: 0, right: 0 },
  bottom: { position: 'absolute', bottom: 0, left: 0, right: 0 },
});

function TopBarShade({ shown, tone }: EdgeShades['top']) {
  const size = barShadeSize(useSafeAreaInsets().top);
  const fade = useQuickFade(!shown);
  if (size === null) return null;
  return (
    <Animated.View pointerEvents="none" style={[styles.top, { height: size.height }, fade]}>
      <Shade edge="top" tone={tone} shape={{ hold: size.hold, opacity: BAR_SHADE.opacity }} />
    </Animated.View>
  );
}

function BottomBarShade({ tone }: { readonly tone: ShadeTone }) {
  const size = barShadeSize(useSafeAreaInsets().bottom);
  if (size === null) return null;
  return (
    <View pointerEvents="none" style={[styles.bottom, { height: size.height }]}>
      <Shade edge="bottom" tone={tone} shape={{ hold: size.hold, opacity: BAR_SHADE.opacity }} />
    </View>
  );
}

/**
 * Wall-coloured shades under the status and navigation bars, so the system's icons and buttons read over pictures
 * scrolling beneath them (#99). Laid over a scrolling screen; they take no touches.
 */
export function BarShades({ shades }: { readonly shades: EdgeShades }) {
  return (
    <>
      <TopBarShade {...shades.top} />
      <BottomBarShade tone={shades.bottom.tone} />
    </>
  );
}
