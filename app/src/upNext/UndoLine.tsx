import { useEffect } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { dotAppears, dotLeaves } from '@/motion/pillPresence';
import { ActionText, NoteText } from '@/theme/Text';
import { UP_NEXT_COPY } from './upNextCopy';
import { WORD_HIT_SLOP } from '@/theme/wordHitSlop';
import { useUpNextStyles } from './upNextStyles';

/** DESIGN.md §8: *Let go. · Undo* stays this long. */
export const UNDO_FOR_MS = 5000;

interface UndoLineProps {
  readonly onUndo: () => void;
  /** Called once the line's time is up. */
  readonly onExpire: () => void;
  readonly testID?: string;
  readonly style?: StyleProp<ViewStyle>;
}

/** After a Let go: a quiet line that takes it back. Archiving isn't destructive, so no confirm and no vermilion. */
export function UndoLine({ onUndo, onExpire, testID = 'upnext-undo', style }: UndoLineProps) {
  const styles = useUpNextStyles();
  useEffect(() => {
    const timer = setTimeout(onExpire, UNDO_FOR_MS);
    return () => clearTimeout(timer);
  }, [onExpire]);
  return (
    <Animated.View entering={dotAppears} exiting={dotLeaves} style={[styles.undoLine, style]} accessibilityLiveRegion="polite">
      <NoteText color="ink2">{UP_NEXT_COPY.letGoneLine}</NoteText>
      <View importantForAccessibility="no">
        <NoteText>·</NoteText>
      </View>
      <Pressable testID={testID} accessibilityRole="button" hitSlop={WORD_HIT_SLOP} onPress={onUndo}>
        <ActionText token="actionS" color="ink">{UP_NEXT_COPY.undo}</ActionText>
      </Pressable>
    </Animated.View>
  );
}
