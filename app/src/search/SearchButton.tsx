import { router } from 'expo-router';
import { Pressable, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Arrive } from '@/motion/arrival/HomeArrival';
import { Icon, ICON_DP } from '@/theme/icons/Icon';
import { useTheme } from '@/theme/theme';
import { SPACE } from '@/theme/tokens';
import { textStyle } from '@/theme/typeScale';
import { SEARCH_COPY } from './searchCopy';
import { useSearchStyles } from './searchStyles';

const openSearch = () => router.push('/search');

/**
 * The way into search from Home (#141): the magnifier at the top right, level with the date, its glyph on the margin.
 * Beside the greeting's header, not in it: that is one element to a screen reader.
 */
export function SearchButton() {
  const styles = useSearchStyles();
  const { color } = useTheme();
  const { top } = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const dateMiddle = top + SPACE.screenTop + (textStyle('note').lineHeight * fontScale) / 2;
  return (
    <Arrive part="date" style={[styles.home, { top: dateMiddle - SPACE.touch / 2, right: SPACE.margin - (SPACE.touch - ICON_DP) / 2 }]}>
      <Pressable testID="search" accessibilityRole="button" accessibilityLabel={SEARCH_COPY.open} android_ripple={{ color: color.ripple }} onPress={openSearch} style={styles.icon}>
        <Icon name="search" />
      </Pressable>
    </Arrive>
  );
}
