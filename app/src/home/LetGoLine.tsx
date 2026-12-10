import { Link } from 'expo-router';
import { Pressable, View } from 'react-native';
import { makeStyles, useTheme } from '@/theme/theme';
import { NoteText } from '@/theme/Text';
import { SPACE } from '@/theme/tokens';
import { LET_GO_PLACE, letGoLine } from './homeCopy';

const useStyles = makeStyles(() => ({
  line: { flexDirection: 'row', alignItems: 'center', gap: SPACE.caption, marginTop: SPACE.rhythm },
  tap: { minHeight: SPACE.touch, justifyContent: 'center' },
}));

/**
 * The way back (#133, DESIGN.md §8): *let go · four* under the rooms, only while something is let go. The words open
 * the let-go place; it's the only way back until search exists.
 */
export function LetGoLine({ count }: { readonly count: number }) {
  const styles = useStyles();
  const { color } = useTheme();
  if (count === 0) return null;
  const { count: words, accessibilityLabel } = letGoLine(count);
  return (
    <View style={styles.line}>
      <Link href="/let-go" asChild>
        <Pressable testID="let-go-line" accessibilityRole="link" accessibilityLabel={accessibilityLabel} android_ripple={{ color: color.ripple }} style={styles.tap}>
          <NoteText color="ink2">{LET_GO_PLACE.line}</NoteText>
        </Pressable>
      </Link>
      <NoteText importantForAccessibility="no">·</NoteText>
      <NoteText importantForAccessibility="no">{words}</NoteText>
    </View>
  );
}
