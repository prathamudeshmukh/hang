import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { useChipStyles } from '@/collections/chipStyles';
import { useSheetLift } from '@/collections/useSheetLift';
import { FeedSheet } from '@/feed/FeedSheet';
import { makeStyles, useTheme } from '@/theme/theme';
import { NoteText } from '@/theme/Text';
import { RADIUS, SPACE } from '@/theme/tokens';
import { USER_TITLE_MAX } from './itemTitle';
import type { RenameStart } from './appRename';
import { RENAME_COPY } from './renameCopy';

const SHEET_PADDING_BOTTOM = 20;
const FIELD_PADDING_X = 14;
const FIELD_PADDING_Y = 10;

const useStyles = makeStyles(({ color }) => ({
  body: { gap: SPACE.tight, paddingTop: SPACE.inset },
  field: { minHeight: SPACE.touch, borderWidth: 1, borderColor: color.ink, borderRadius: RADIUS.print, paddingHorizontal: FIELD_PADDING_X, paddingVertical: FIELD_PADDING_Y },
}));

function NameField({ start, onSave }: { readonly start: RenameStart; readonly onSave: (entry: string) => void }) {
  const styles = useStyles();
  const chip = useChipStyles();
  const { color } = useTheme();
  const [text, setText] = useState(start.current);
  const was = start.original && start.original !== text.trim() ? RENAME_COPY.was(start.original) : null;
  return (
    <View style={styles.body}>
      <View style={styles.field}>
        <TextInput
          testID="rename-field"
          autoFocus
          selectTextOnFocus
          multiline
          value={text}
          placeholder={start.original ?? RENAME_COPY.placeholder}
          placeholderTextColor={color.ink3}
          maxLength={USER_TITLE_MAX}
          returnKeyType="done"
          submitBehavior="submit"
          accessibilityLabel={RENAME_COPY.fieldLabel}
          accessibilityHint={RENAME_COPY.clearHint}
          onChangeText={setText}
          onSubmitEditing={() => onSave(text)}
          style={chip.input}
        />
      </View>
      {was ? <NoteText numberOfLines={2}>{was}</NoteText> : null}
    </View>
  );
}

interface RenameSheetProps {
  /** The item being renamed and its names; null keeps the sheet closed. */
  readonly target: { readonly id: string; readonly start: RenameStart } | null;
  readonly onSave: (id: string, entry: string) => void;
  readonly onClose: () => void;
}

/** Rename (#101), from the feed's ⋯: the name in a field, the original under it; Enter saves, back keeps it. */
export function RenameSheet({ target, onSave, onClose }: RenameSheetProps) {
  const lift = useSheetLift(SHEET_PADDING_BOTTOM);
  return (
    <FeedSheet visible={target !== null} onClose={onClose} closeLabel={RENAME_COPY.close} testID="rename-sheet" lift={lift}>
      {target ? <NameField key={target.id} start={target.start} onSave={(entry) => onSave(target.id, entry)} /> : null}
    </FeedSheet>
  );
}
