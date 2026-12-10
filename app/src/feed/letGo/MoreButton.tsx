import { Pressable, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { makeStyles } from '@/theme/theme';
import { RADIUS, SPACE } from '@/theme/tokens';
import { useQuickFade } from '@/theme/useQuickFade';
import { FEED_CHROME_DISC as DISC } from '../feedStyles';
import { useFeedTextFade } from '../useFeedHero';
import { LET_GO_COPY } from './letGoCopy';

const DOT = 4;
const DOT_GAP = 3;
const DOTS = [0, 1, 2] as const;

/** Drawn inside `ScreeningRoom`: the veil keeps the dots readable over a white picture, like the counter's pill. */
const useStyles = makeStyles(({ color }) => ({
  place: { position: 'absolute', right: SPACE.margin - (SPACE.touch - DISC) / 2 },
  target: { width: SPACE.touch, height: SPACE.touch, alignItems: 'center', justifyContent: 'center' },
  disc: { width: DISC, height: DISC, borderRadius: RADIUS.pill, backgroundColor: color.veil, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: DOT_GAP },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: color.ink },
}));

interface MoreButtonProps {
  /** Hidden with the rest of the chrome on an image page (#60). */
  readonly hidden: boolean;
  readonly onPress: () => void;
}

/** The feed's ⋯ at the top right (DESIGN.md §8, #133), opposite the counter. */
export function MoreButton({ hidden, onPress }: MoreButtonProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const textFade = useFeedTextFade();
  const chromeFade = useQuickFade(hidden);
  // Level with the counter: its pill, at least as tall as the disc, sits `tight` below the inset.
  const top = insets.top + SPACE.tight - (SPACE.touch - DISC) / 2;
  return (
    <Animated.View style={[styles.place, { top }, textFade, chromeFade]} pointerEvents={hidden ? 'none' : 'box-none'}>
      <Pressable testID="feed-more" accessibilityRole="button" accessibilityLabel={LET_GO_COPY.more} onPress={onPress} style={styles.target}>
        <View style={styles.disc}>
          {DOTS.map((at) => <View key={at} style={styles.dot} />)}
        </View>
      </Pressable>
    </Animated.View>
  );
}
