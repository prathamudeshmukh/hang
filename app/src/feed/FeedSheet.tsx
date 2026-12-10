import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { ScreeningRoom } from '@/theme/ScreeningRoom';
import { makeStyles } from '@/theme/theme';
import { RADIUS, SPACE } from '@/theme/tokens';

const SHEET_PADDING_TOP = 10;
const HANDLE = { width: 32, height: 4 } as const;

const useStyles = makeStyles(({ color }) => ({
  scrim: { backgroundColor: color.scrim },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: color.raised, borderTopLeftRadius: RADIUS.sheet, borderTopRightRadius: RADIUS.sheet, paddingHorizontal: SPACE.margin, paddingTop: SHEET_PADDING_TOP },
  handle: { alignSelf: 'center', ...HANDLE, borderRadius: RADIUS.print, backgroundColor: color.rule },
}));

interface FeedSheetProps {
  readonly visible: boolean;
  readonly onClose: () => void;
  /** What TalkBack hears on the scrim, which closes the sheet. */
  readonly closeLabel: string;
  readonly testID: string;
  /** Lifts the sheet: over the keyboard, or past the navigation bar. */
  readonly lift: ViewStyle;
  readonly children: ReactNode;
}

function Frame({ onClose, closeLabel, testID, lift, children }: Omit<FeedSheetProps, 'visible'>) {
  const styles = useStyles();
  return (
    <View style={StyleSheet.absoluteFill}>
      <Pressable style={[StyleSheet.absoluteFill, styles.scrim]} onPress={onClose} accessibilityLabel={closeLabel} />
      <View testID={testID} style={[styles.sheet, lift]}>
        <View style={styles.handle} />
        {children}
      </View>
    </View>
  );
}

/** A sheet over the feed (DESIGN.md §8): raised paper on a scrim, always dark, fading in. Move and ⋯ share it. */
export function FeedSheet({ visible, ...frame }: FeedSheetProps) {
  // A fade, not a slide: Modal slides the scrim along with the sheet.
  return (
    <Modal visible={visible} transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={frame.onClose}>
      <ScreeningRoom>{visible ? <Frame {...frame} /> : null}</ScreeningRoom>
    </Modal>
  );
}
