import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NoteText } from '@/theme/Text';
import { SPACE } from '@/theme/tokens';
import { useQuickFade } from '@/theme/useQuickFade';
import { useFeedStyles } from './feedStyles';
import { useFeedTextFade } from './useFeedHero';

interface FeedCounterProps {
  readonly text: string | null;
  readonly hidden: boolean;
  readonly testID: string;
}

/** *4 of 12*, top left: the feed's place among its items, and a post's pictures full screen (#64). */
export function FeedCounter({ text, hidden, testID }: FeedCounterProps) {
  const styles = useFeedStyles();
  const insets = useSafeAreaInsets();
  const textFade = useFeedTextFade();
  const chromeFade = useQuickFade(hidden);
  if (text === null) return null;
  return (
    <Animated.View style={[styles.counter, { top: insets.top + SPACE.tight }, textFade, chromeFade]} pointerEvents="none">
      <NoteText testID={testID} color="ink">{text}</NoteText>
    </Animated.View>
  );
}
