import { router } from 'expo-router';
import { useFeedOpener } from '@/feed/useFeedOpener';
import { HeroScope } from '@/hero/HeroFace';
import { HOME_SCOPE } from '@/hero/origins';
import { useScroller, useScrollersOrigin } from '@/hero/useOrigins';
import { ScrollView, View } from 'react-native';
import { Pill } from '@/theme/Pill';
import { NameText } from '@/theme/Text';
import { inboxPill } from './homeCopy';
import type { RecentPrint } from './homeLists';
import { useHomeStyles } from './homeStyles';
import { StripPrint } from './StripPrint';

const SCROLL_THROTTLE_MS = 32;

/** The section's name, with the unsorted dot while the Inbox holds something. A heading, not a control (#97). */
function Label({ unsorted }: { readonly unsorted: boolean }) {
  const styles = useHomeStyles();
  return (
    <View style={styles.sectionName} accessible accessibilityRole="header">
      <NameText token="titleS">Recently saved</NameText>
      {unsorted ? <View style={styles.inboxDot} /> : null}
    </View>
  );
}

const openInbox = () => router.push('/inbox');

/**
 * The only way into the Inbox, shaped like a control (DESIGN.md §1); there only while something is unsorted (#30, #97).
 * Not a `Link asChild`: its injected `style` would replace the pill's own and leave bare text.
 */
function InboxPill({ inboxCount }: { readonly inboxCount: number }) {
  const { label, accessibilityLabel } = inboxPill(inboxCount);
  return <Pill testID="inbox" label={label} size="s" accessibilityRole="link" accessibilityLabel={accessibilityLabel} onPress={openInbox} />;
}

export function RecentStrip({ recent, inboxCount }: { readonly recent: readonly RecentPrint[]; readonly inboxCount: number }) {
  const styles = useHomeStyles();
  const ids = recent.map(({ card }) => card.id);
  const openFeed = useFeedOpener(ids, HOME_SCOPE.strip);
  const { attach: attachStrip, onScroll: onStripScroll, step: stripStep } = useScroller('x');
  useScrollersOrigin(HOME_SCOPE.strip, ids, stripStep);
  return (
    <>
      <View style={styles.sectionLabel}>
        <Label unsorted={inboxCount > 0} />
        {inboxCount > 0 ? <InboxPill inboxCount={inboxCount} /> : null}
      </View>
      <HeroScope scope={HOME_SCOPE.strip}>
        <ScrollView ref={attachStrip} onScroll={onStripScroll} scrollEventThrottle={SCROLL_THROTTLE_MS} horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={styles.stripContent}>
          {recent.map((print) => <StripPrint key={print.card.id} print={print} onOpen={openFeed} />)}
        </ScrollView>
      </HeroScope>
    </>
  );
}
