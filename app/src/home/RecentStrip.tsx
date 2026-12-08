import { router } from 'expo-router';
import { useFeedOpener } from '@/feed/useFeedOpener';
import { HeroScope } from '@/hero/HeroFace';
import { HOME_SCOPE } from '@/hero/origins';
import { useScroller, useScrollersOrigin } from '@/hero/useOrigins';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';
import { dotAppears, dotLeaves, pillAppears, pillLeaves } from '@/motion/pillPresence';
import { Arrive } from '@/motion/arrival/HomeArrival';
import { Pill } from '@/theme/Pill';
import { NameText } from '@/theme/Text';
import { inboxPill } from './homeCopy';
import type { RecentPrint } from './homeLists';
import { useHomeStyles } from './homeStyles';
import { printEntry, stripHang, type StripHang } from './motion/stripHang';
import { useHomeOnScreen } from './motion/useHomeOnScreen';
import { StripPrint } from './StripPrint';

const SCROLL_THROTTLE_MS = 32;

/** The section's name, with the unsorted dot while the Inbox holds something. A heading, not a control (#97). */
function Label({ unsorted }: { readonly unsorted: boolean }) {
  const styles = useHomeStyles();
  return (
    <View style={styles.sectionName} accessible accessibilityRole="header">
      <NameText token="titleS">Recently saved</NameText>
      <LayoutAnimationConfig skipEntering>
        {unsorted ? <Animated.View entering={dotAppears} exiting={dotLeaves} style={styles.inboxDot} /> : null}
      </LayoutAnimationConfig>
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
  return (
    <Animated.View entering={pillAppears} exiting={pillLeaves} style={{ transformOrigin: 'right' }}>
      <Pill testID="inbox" label={label} size="s" rolling accessibilityRole="link" accessibilityLabel={accessibilityLabel} onPress={openInbox} />
    </Animated.View>
  );
}

/**
 * What changed since Home was last on screen (#114): new prints drop in and the others move along. Kept for this
 * Home only, so a cold start shows the arrival instead (idea 1).
 */
function useStripHang(ids: readonly string[]): { readonly plan: StripHang | null; readonly play: boolean } {
  const play = useHomeOnScreen();
  const shown = ids.join(' ');
  const [seen, setSeen] = useState<{ readonly shown: string | null; readonly plan: StripHang | null }>({ shown: null, plan: null });
  const lastShown = seen.shown === null ? null : idsOf(seen.shown);
  // While nobody can see Home, prints wait at their starting places for this plan.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- follows the strip's order, not each new array of it
  const waiting = useMemo(() => stripHang(lastShown, ids), [seen.shown, shown]);
  if (!play) return { plan: waiting, play };
  // React's "state from the previous render": seeing the strip plays the plan and remembers what was seen.
  if (seen.shown !== shown) {
    const next = { shown, plan: stripHang(lastShown, ids) };
    setSeen(next);
    return { plan: next.plan, play };
  }
  return { plan: seen.plan, play };
}

const idsOf = (shown: string): readonly string[] => (shown.length > 0 ? shown.split(' ') : []);

export function RecentStrip({ recent, inboxCount }: { readonly recent: readonly RecentPrint[]; readonly inboxCount: number }) {
  const styles = useHomeStyles();
  const ids = recent.map(({ card }) => card.id);
  const openFeed = useFeedOpener(ids, HOME_SCOPE.strip);
  const { plan, play } = useStripHang(ids);
  const { attach: attachStrip, onScroll: onStripScroll, step: stripStep } = useScroller('x');
  useScrollersOrigin(HOME_SCOPE.strip, ids, stripStep);
  return (
    <>
      <Arrive part="section" order={1} style={styles.sectionLabel}>
        <Label unsorted={inboxCount > 0} />
        <LayoutAnimationConfig skipEntering>
          {inboxCount > 0 ? <InboxPill inboxCount={inboxCount} /> : null}
        </LayoutAnimationConfig>
      </Arrive>
      <HeroScope scope={HOME_SCOPE.strip}>
        <ScrollView ref={attachStrip} onScroll={onStripScroll} scrollEventThrottle={SCROLL_THROTTLE_MS} horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={styles.stripContent}>
          {recent.map((print, order) => (
            <Arrive key={print.card.id} part="print" order={order}>
              <StripPrint print={print} onOpen={openFeed} hang={printEntry(plan, print.card.id)} play={play} />
            </Arrive>
          ))}
        </ScrollView>
      </HeroScope>
    </>
  );
}
