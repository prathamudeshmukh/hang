import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Pressable, ScrollView, View, type StyleProp, type TextStyle } from 'react-native';
import { ActionText, NoteText } from '@/theme/Text';
import { makeStyles, useTheme } from '@/theme/theme';
import { SPACE } from '@/theme/tokens';
import { useChipStyles } from './chipStyles';
import type { CreateOutcome } from './createCollection';
import { NewChip } from './NewChip';
import { blurred, CLOSED, discarded, failed, type NewCollectionDraft, opened, submitted, typed } from './newCollectionDraft';

/** Hang's one question, at save time and when moving an item (DESIGN.md §8). */
export const HANG_PROMPT = 'Where does it hang?';

export interface ChipChoice<Id> {
  readonly id: Id;
  readonly name: string;
}

interface CollectionChipsProps<Id> {
  readonly choices: readonly ChipChoice<Id>[];
  readonly selected: Id | undefined;
  readonly onSelect: (id: Id) => void;
  /** + New's Enter (#76). On `created` the sheet does what a pick means there: select it, or move into it. */
  readonly onCreate: (name: string) => CreateOutcome;
  /** Where a refused name's message goes (the share sheet's footer hint); without it, it shows under the chips. */
  readonly onDraftError?: (message: string | null) => void;
  /** `row`: one line that scrolls sideways, a refused name in the prompt's place (a feed page, #91). */
  readonly layout?: 'wrap' | 'row';
  readonly promptStyle?: StyleProp<TextStyle>;
}

const PROMPT_GAP = 18;
const CHIPS_GAP = 10;

const useStyles = makeStyles(() => ({
  prompt: { marginTop: PROMPT_GAP },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.chip, marginTop: CHIPS_GAP },
  /** Runs to the screen's edges, so a chip cut off there says the row goes on. */
  row: { marginTop: CHIPS_GAP, marginHorizontal: -SPACE.margin },
  rowChips: { flexDirection: 'row', gap: SPACE.chip, paddingHorizontal: SPACE.margin },
  error: { marginTop: CHIPS_GAP },
}));

const errorOf = (draft: NewCollectionDraft) => (draft.kind === 'open' ? draft.error : null);

interface ChipListProps<Id> {
  readonly choices: readonly ChipChoice<Id>[];
  readonly selected: Id | undefined;
  readonly onPick: (id: Id) => void;
}

function ChipList<Id extends string | null>({ choices, selected, onPick }: ChipListProps<Id>) {
  const chipStyles = useChipStyles();
  const { color } = useTheme();
  return choices.map(({ id, name }) => (
    <Pressable
      key={id ?? name}
      testID={`chip:${name}`}
      accessibilityRole="button"
      accessibilityState={{ selected: id === selected }}
      android_ripple={{ color: color.ripple }}
      onPress={() => onPick(id)}
      style={[chipStyles.chip, id === selected && chipStyles.chipOn]}
    >
      <ActionText token="actionS" style={id === selected ? { color: color.wall } : null}>{name}</ActionText>
    </Pressable>
  ));
}

/** The prompt, one pill per place (the selected one filled with ink), then + New. Used by the share sheet, Move and feed pages. */
export function CollectionChips<Id extends string | null>({ choices, selected, onSelect, onCreate, onDraftError, layout = 'wrap', promptStyle }: CollectionChipsProps<Id>) {
  const styles = useStyles();
  const [draft, setDraft] = useState<NewCollectionDraft>(CLOSED);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const error = errorOf(draft);
  const naming = draft.kind === 'open';

  useEffect(() => onDraftError?.(error), [error, onDraftError]);
  useEffect(() => {
    if (naming) scroller.current?.scrollToEnd();
  }, [naming]);

  const pick = (id: Id) => {
    setDraft(discarded());
    onSelect(id);
  };

  const submit = (text: string) => {
    const intent = submitted(typed(text));
    if (intent.kind === 'cancel') return setDraft(CLOSED);
    const outcome = onCreate(intent.name);
    if (outcome.kind === 'invalid') return setDraft(failed(typed(text), outcome.message));
    setDraft(CLOSED);
    Keyboard.dismiss();
  };

  const chips = (
    <>
      <ChipList choices={choices} selected={selected} onPick={pick} />
      <NewChip
        draft={draft}
        onOpen={() => setDraft(opened())}
        field={{ onChangeText: (text) => setDraft(typed(text)), onSubmit: submit, onBlur: () => setDraft(blurred) }}
      />
    </>
  );
  const inRow = layout === 'row';
  const shownError = error && !onDraftError ? error : null;
  return (
    <>
      <NoteText token="prompt" color={inRow && shownError ? 'ink2' : 'ink'} style={[styles.prompt, promptStyle]} accessibilityLiveRegion={inRow ? 'polite' : 'none'}>{inRow ? shownError ?? HANG_PROMPT : HANG_PROMPT}</NoteText>
      {inRow ? (
        <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.row} contentContainerStyle={styles.rowChips}>
          {chips}
        </ScrollView>
      ) : (
        <View style={styles.chips}>{chips}</View>
      )}
      {shownError && !inRow ? <NoteText color="ink2" style={styles.error}>{shownError}</NoteText> : null}
    </>
  );
}
