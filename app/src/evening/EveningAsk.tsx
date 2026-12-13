import { Pressable, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useLiveQuery } from '@/home/useLiveQuery';
import { dotAppears, dotLeaves } from '@/motion/pillPresence';
import { ActionText, NoteText } from '@/theme/Text';
import { WORD_HIT_SLOP } from '@/theme/wordHitSlop';
import { useUpNextStyles } from '@/upNext/upNextStyles';
import { evening } from './appEvening';
import { EVENING_COPY } from './eveningCopy';

/**
 * Once, under Up next's cards (#124): *One of these each evening? · Yes · No*. Only Yes brings up Android's prompt, so
 * a no never spends one; either answer and the line is gone for good (the foot line turns it on later).
 */
export function EveningAsk() {
  const styles = useUpNextStyles();
  const { asked } = useLiveQuery(() => evening.prefs(), 'evening-prefs');
  if (asked) return null;
  return (
    <Animated.View entering={dotAppears} exiting={dotLeaves} style={styles.undoLine} accessibilityLiveRegion="polite">
      <NoteText color="ink2">{EVENING_COPY.ask}</NoteText>
      <View importantForAccessibility="no">
        <NoteText>·</NoteText>
      </View>
      <Pressable testID="evening-yes" accessibilityRole="button" hitSlop={WORD_HIT_SLOP} onPress={() => void evening.answerAsk(true)}>
        <ActionText token="actionS" color="ink">{EVENING_COPY.yes}</ActionText>
      </Pressable>
      <View importantForAccessibility="no">
        <NoteText>·</NoteText>
      </View>
      <Pressable testID="evening-no" accessibilityRole="button" hitSlop={WORD_HIT_SLOP} onPress={() => void evening.answerAsk(false)}>
        <ActionText token="actionS" color="ink">{EVENING_COPY.no}</ActionText>
      </Pressable>
    </Animated.View>
  );
}
