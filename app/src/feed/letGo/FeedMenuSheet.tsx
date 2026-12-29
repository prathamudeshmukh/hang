import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { makeStyles, useTheme } from '@/theme/theme';
import { ActionText, NameText, NoteText } from '@/theme/Text';
import { SPACE } from '@/theme/tokens';
import type { FeedPage } from '../feedPage';
import { FeedSheet } from '../FeedSheet';
import { RENAME_COPY } from '@/rename/renameCopy';
import { LET_GO_COPY } from './letGoCopy';
import { menuChoices, type MenuChoice } from './standing';

const SHEET_PADDING_BOTTOM = 20;
const ROW_MIN_HEIGHT = 56;

const WORDS: Readonly<Record<MenuChoice, { readonly label: string; readonly hint: string; readonly testID: string }>> = {
  rename: { label: RENAME_COPY.choice, hint: RENAME_COPY.choiceHint, testID: 'feed-menu-rename' },
  notNow: { label: LET_GO_COPY.notNow, hint: LET_GO_COPY.notNowHint, testID: 'feed-menu-not-now' },
  letGo: { label: LET_GO_COPY.letGo, hint: LET_GO_COPY.letGoHint, testID: 'feed-menu-let-go' },
  bringBack: { label: LET_GO_COPY.bringBack, hint: LET_GO_COPY.bringBackHint, testID: 'feed-menu-bring-back' },
};

const useStyles = makeStyles(({ color }) => ({
  about: { gap: SPACE.hair, paddingTop: SPACE.inset, paddingBottom: SPACE.caption },
  row: {
    minHeight: ROW_MIN_HEIGHT,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: SPACE.inset,
    paddingVertical: SPACE.margin,
    borderTopWidth: 1,
    borderTopColor: color.rule,
  },
}));

function Row({ choice, onChoose }: { readonly choice: MenuChoice; readonly onChoose: (choice: MenuChoice) => void }) {
  const styles = useStyles();
  const { color } = useTheme();
  const { label, hint, testID } = WORDS[choice];
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityHint={hint} android_ripple={{ color: color.ripple }} style={styles.row} onPress={() => onChoose(choice)}>
      <ActionText token="action">{label}</ActionText>
      <NoteText importantForAccessibility="no">{hint}</NoteText>
    </Pressable>
  );
}

interface FeedMenuSheetProps {
  /** The page the ⋯ was tapped on; null keeps the sheet closed. */
  readonly page: FeedPage | null;
  readonly fromUpNext: boolean;
  readonly onChoose: (page: FeedPage, choice: MenuChoice) => void;
  readonly onClose: () => void;
}

/** The feed's ⋯ (DESIGN.md §8, #133, #101): the item, Rename, then Not now / Let go, or Bring back. Nothing else goes here. */
export function FeedMenuSheet({ page, fromUpNext, onChoose, onClose }: FeedMenuSheetProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const lift = { bottom: 0, paddingBottom: insets.bottom + SHEET_PADDING_BOTTOM };
  return (
    <FeedSheet visible={page !== null} onClose={onClose} closeLabel="Keep it" testID="feed-menu" lift={lift}>
      {page ? (
        <>
          <View style={styles.about}>
            <NameText token="titleS" numberOfLines={1}>{page.card.title ?? page.card.site}</NameText>
            <NoteText numberOfLines={1}>{page.note}</NoteText>
          </View>
          {menuChoices({ letGo: page.letGo, fromUpNext }).map((choice) => (
            <Row key={choice} choice={choice} onChoose={(chosen) => onChoose(page, chosen)} />
          ))}
        </>
      ) : null}
    </FeedSheet>
  );
}
