import { Pressable, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { dotAppears } from '@/motion/pillPresence';
import { makeStyles } from '@/theme/theme';
import { ActionText, NoteText } from '@/theme/Text';
import { SPACE } from '@/theme/tokens';
import { WORD_HIT_SLOP } from '@/theme/wordHitSlop';
import type { FeedPage } from '../feedPage';
import { noteLine, type CarryOnAnswer } from './carryOn';
import { CARRY_ON_COPY } from './carryOnCopy';
import { useCarryOnContext } from './carryOnContext';

const useStyles = makeStyles(() => ({
  words: { flexDirection: 'row', alignItems: 'center', gap: SPACE.caption },
}));

function Word({ label, testID, onPress }: { readonly label: string; readonly testID: string; readonly onPress: () => void }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" hitSlop={WORD_HIT_SLOP} onPress={onPress}>
      <ActionText token="actionS" color="ink">{label}</ActionText>
    </Pressable>
  );
}

function Question({ onAnswer }: { readonly onAnswer: (answer: CarryOnAnswer) => void }) {
  const styles = useStyles();
  return (
    <View style={styles.words}>
      <Word label={CARRY_ON_COPY.finished} testID="feed-finished" onPress={() => onAnswer('finished')} />
      <NoteText importantForAccessibility="no">·</NoteText>
      <Word label={CARRY_ON_COPY.notYet} testID="feed-not-yet" onPress={() => onAnswer('notYet')} />
    </View>
  );
}

/** A page's note line (DESIGN.md §8); back from Read/Watch it asks *Finished? · Not yet* in its place (#123). */
export function PageNote({ page }: { readonly page: FeedPage }) {
  const { state, answer } = useCarryOnContext();
  const line = noteLine(state, { id: page.card.id, note: page.note });
  if (line.kind === 'note') return <NoteText testID="feed-note" numberOfLines={1}>{line.text}</NoteText>;
  return (
    <Animated.View key={line.kind} entering={dotAppears}>
      {line.kind === 'ask' ? <Question onAnswer={answer} /> : <NoteText testID="feed-note" numberOfLines={1}>{line.text}</NoteText>}
    </Animated.View>
  );
}
