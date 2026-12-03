import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardHeight } from '@/collections/useSheetLift';
import { CollectionChips } from '@/collections/CollectionChips';
import { makeStyles } from '@/theme/theme';
import { SPACE } from '@/theme/tokens';
import type { FeedPage } from '../feedPage';
import { filingLift, type Filing } from './filing';
import { useFilingActions } from './filingActions';

/** The pills under the row: one touch target tall. */
const PILL_HEIGHT = SPACE.touch;
/** The row sits a rhythm above the pills. */
export const FILING_PILLS_GAP = SPACE.rhythm;

const useStyles = makeStyles(({ color }) => ({
  row: { marginBottom: FILING_PILLS_GAP },
  /** Lifted over the page's words while + New is named, so it needs a ground of its own. */
  lifted: { backgroundColor: color.wall },
  prompt: { marginTop: 0 },
}));

interface FilingRowProps {
  readonly page: FeedPage;
  readonly filing: Filing;
  /** The room kept under the pills, for the system bar. */
  readonly bottomInset: number;
  /** A page whose column already spaces its children (image pages) drops the row's own gap. */
  readonly style?: StyleProp<ViewStyle>;
}

/** *Where does it hang?* on an unsorted item's page (#91): one tap files it, and the feed moves on. */
export function FilingRow({ page, filing, bottomInset, style }: FilingRowProps) {
  const styles = useStyles();
  const actions = useFilingActions();
  const { bottom: navBar } = useSafeAreaInsets();
  const lift = filingLift({ keyboard: useKeyboardHeight(), belowRow: bottomInset + PILL_HEIGHT + FILING_PILLS_GAP, navBar });
  return (
    <View testID="feed-filing" style={[styles.row, style, lift > 0 && [styles.lifted, { transform: [{ translateY: -lift }] }]]}>
      <CollectionChips
        layout="row"
        choices={filing.choices}
        selected={filing.selected}
        onSelect={(id) => actions.file(page, id)}
        onCreate={(name) => actions.create(page, name)}
        promptStyle={styles.prompt}
      />
    </View>
  );
}
