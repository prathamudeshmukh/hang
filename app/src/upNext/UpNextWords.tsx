import { Pressable, View } from 'react-native';
import { ActionText, NoteText } from '@/theme/Text';
import { UP_NEXT_COPY } from './upNextCopy';
import { WORD_HIT_SLOP } from '@/theme/wordHitSlop';
import { useUpNextStyles } from './upNextStyles';

interface UpNextWordsProps {
  readonly reason: string;
  readonly url: string;
  readonly onNotNow: () => void;
  readonly onLetGo: () => void;
}

/**
 * The card's note line (DESIGN.md §8): why it's here, in ink-2 so it reads first, and *Not now · Let go* at its right.
 * Seeing them says a no is allowed. Each is its own button, so TalkBack reaches them after the card.
 */
export function UpNextWords({ reason, url, onNotNow, onLetGo }: UpNextWordsProps) {
  const styles = useUpNextStyles();
  return (
    <View style={styles.noteLine}>
      <NoteText color="ink2" numberOfLines={1}>{reason}</NoteText>
      <View style={styles.words}>
        <Pressable testID={`upnext-notnow:${url}`} accessibilityRole="button" hitSlop={WORD_HIT_SLOP} onPress={onNotNow}>
          <ActionText token="actionS" color="ink3">{UP_NEXT_COPY.notNow}</ActionText>
        </Pressable>
        <NoteText importantForAccessibility="no">·</NoteText>
        <Pressable testID={`upnext-letgo:${url}`} accessibilityRole="button" hitSlop={WORD_HIT_SLOP} onPress={onLetGo}>
          <ActionText token="actionS" color="ink3">{UP_NEXT_COPY.letGo}</ActionText>
        </Pressable>
      </View>
    </View>
  );
}
