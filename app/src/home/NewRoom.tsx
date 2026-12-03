import { useState } from 'react';
import { TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { createAppCollection } from '@/collections/appCreateCollection';
import { COLLECTION_NAME_MAX } from '@/db/validation';
import { calmLayout } from '@/motion/calm';
import { syncTriggers } from '@/sync/syncWiring';
import { Pill } from '@/theme/Pill';
import { NoteText } from '@/theme/Text';
import { useTheme } from '@/theme/theme';
import { ROOM_COPY } from './homeCopy';
import { useRoomTileStyles } from './roomTileStyles';

type Draft = { readonly kind: 'idle' } | { readonly kind: 'editing'; readonly error: string | null };

const IDLE: Draft = { kind: 'idle' };

type NewRoomProps = { readonly onNaming: (naming: boolean) => void };

/**
 * The end of Home's rooms (#117): a ＋ New room pill that grows into a name field on its own row. Enter creates; an
 * empty name or tapping away cancels (#76). The new room is empty, so its name joins the line above.
 */
export function NewRoom({ onNaming }: NewRoomProps) {
  const [draft, setDraft] = useState<Draft>(IDLE);
  const styles = useRoomTileStyles();
  const { color } = useTheme();

  // The field unmounts on its way back to idle, and an unmounted field may never report its blur.
  function stopNaming() {
    onNaming(false);
    setDraft(IDLE);
  }

  function create(name: string) {
    if (name.trim().length === 0) return stopNaming();
    const outcome = createAppCollection(name);
    if (outcome.kind === 'invalid') return setDraft({ kind: 'editing', error: outcome.message });
    stopNaming();
    void syncTriggers.syncNow();
  }

  if (draft.kind === 'idle') {
    return (
      <Animated.View layout={calmLayout()} style={styles.newRoom}>
        <Pill testID="new-collection" label={ROOM_COPY.newRoom} kind="outline" onPress={() => setDraft({ kind: 'editing', error: null })} />
      </Animated.View>
    );
  }

  return (
    <Animated.View layout={calmLayout()} style={[styles.newRoom, styles.field]}>
      <View style={styles.fieldColumn}>
        <TextInput
          testID="new-collection-name"
          autoFocus
          placeholder={ROOM_COPY.nameTheRoom}
          placeholderTextColor={color.ink3}
          maxLength={COLLECTION_NAME_MAX}
          returnKeyType="done"
          submitBehavior="submit"
          onSubmitEditing={(event) => create(event.nativeEvent.text)}
          onFocus={() => onNaming(true)}
          onBlur={stopNaming}
          style={styles.input}
        />
        {draft.error ? <NoteText color="ink2">{draft.error}</NoteText> : null}
      </View>
    </Animated.View>
  );
}
