import { router } from 'expo-router';
import { Pressable, TextInput, View } from 'react-native';
import { Icon } from '@/theme/icons/Icon';
import { ActionText } from '@/theme/Text';
import { useTheme } from '@/theme/theme';
import { WORD_HIT_SLOP } from '@/theme/wordHitSlop';
import { SEARCH_COPY } from './searchCopy';
import { useSearchStyles } from './searchStyles';

const QUERY_MAX = 200;

interface SearchFieldProps {
  readonly text: string;
  readonly onChange: (text: string) => void;
}

/** Back, then the field: focused on open, results follow the typing, so Enter only drops the keyboard. */
export function SearchField({ text, onChange }: SearchFieldProps) {
  const styles = useSearchStyles();
  const { color } = useTheme();
  const typed = text !== '';
  return (
    <View style={styles.bar}>
      <Pressable accessibilityRole="button" accessibilityLabel={SEARCH_COPY.back} android_ripple={{ color: color.ripple }} onPress={() => router.back()} style={styles.icon}>
        <Icon name="back" />
      </Pressable>
      <View style={styles.field}>
        <TextInput
          testID="search-field"
          autoFocus
          value={text}
          maxLength={QUERY_MAX}
          placeholder={SEARCH_COPY.field}
          placeholderTextColor={color.ink3}
          cursorColor={color.accent}
          accessibilityLabel={SEARCH_COPY.field}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          onChangeText={onChange}
          style={[styles.input, typed ? styles.typed : styles.hint]}
        />
        {typed ? (
          <Pressable testID="search-clear" accessibilityRole="button" hitSlop={WORD_HIT_SLOP} onPress={() => onChange('')}>
            <ActionText token="actionS" color="ink2">{SEARCH_COPY.clear}</ActionText>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
