import { useCallback, useState } from 'react';
import { RefreshControl, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AccountLine } from '@/auth/AccountLine';
import { EveningLine } from '@/evening/EveningLine';
import { LetGoLine } from '@/home/LetGoLine';
import { BarShades } from '@/barShades/BarShades';
import { useEdgeShades } from '@/barShades/useEdgeShades';
import { PageScroller, useScroller } from '@/hero/useOrigins';
import { appListSources } from '@/home/appListSources';
import { SearchButton } from '@/search/SearchButton';
import { RoomGrid } from '@/home/RoomGrid';
import { dayKey, dayLine, greetingFor } from '@/home/homeCopy';
import { readHome } from '@/home/homeLists';
import { HowToWall } from '@/home/howto/HowToWall';
import { WaitingWall } from '@/home/howto/WaitingWall';
import { useHomeStyles } from '@/home/homeStyles';
import { RecentStrip } from '@/home/RecentStrip';
import { SyncProblem } from '@/home/SyncProblem';
import { useLiveQuery } from '@/home/useLiveQuery';
import { useRefresh } from '@/home/useRefresh';
import { useKeyboardRoom } from '@/home/useKeyboardRoom';
import { createScrollSignal, HomeScroll } from '@/home/motion/homeScroll';
import { PageDepth, usePageDepth } from '@/home/motion/pageDepth';
import { RecedingDate, RecedingTitle } from '@/home/motion/Receding';
import { useToday } from '@/home/useToday';
import { UpNextSection } from '@/upNext/UpNextSection';
import { upNextDay } from '@/upNext/upNextDay';
import { MarkTarget } from '@/motion/arrival/SplashLanding';
import { DATE_MARK } from '@/motion/arrival/landing';
import { HangMark } from '@/theme/HangMark.tsx';
import { Arrive, HomeArrival } from '@/motion/arrival/HomeArrival';
import { RollingText } from '@/motion/RollingText';
import { NameText, NoteText } from '@/theme/Text';
import { useAuth } from '@/auth/useAuth';
import { useTheme } from '@/theme/theme';
import { SPACE } from '@/theme/tokens';

const writeGreeting = (part: string) => <NameText token="displayL">{part}</NameText>;

/** Every frame: the greeting follows the finger (#115) and room tiles check whether they're seen; the JS listeners are cheap. */
const SCROLL_THROTTLE_MS = 16;

/** Home (SPEC #16, DESIGN.md sheet): Today on the feature wall (greeting → Up next → Recently saved, holding the Inbox; the how-to while it is empty, #75), then collections. */
export default function Home() {
  const insets = useSafeAreaInsets();
  const styles = useHomeStyles();
  const { color } = useTheme();
  const today = useToday();
  const day = dayKey(today);
  const { day: upNextDayKey, period } = upNextDay(today);
  const { status, lastSync } = useAuth();
  const syncFailed = lastSync.kind === 'error';
  // Home is only mounted for someone signed in, or signing out (null: forgets the arrival, #114).
  const account = status.kind === 'signedIn' ? status.user.id : null;
  // A fresh `now` on every read: cards waiting for an image stop after 2 minutes (#34); the day and Up next's half of it
  // still follow `today`.
  const home = useLiveQuery(() => readHome(appListSources, { now: new Date(), syncFailed }), `home:${day}:${upNextDayKey}:${period}:${syncFailed}`);
  const { refreshing, onRefresh } = useRefresh();
  const { attach: attachPage, onScroll: onPageScroll, step: pageStep } = useScroller('y');
  const [naming, setNaming] = useState(false);
  const { ref: keyboardRef, bottomPadding } = useKeyboardRoom(attachPage, naming);
  const { ref: pageRef, offset: pageOffset } = usePageDepth(keyboardRef);
  const [scrollSignal] = useState(createScrollSignal);
  const [featureWallEnd, setFeatureWallEnd] = useState(0);
  const { shades, onScroll: onEdgesScroll, onLayout: onScreenLayout } = useEdgeShades({ clearUntil: SPACE.screenTop, deepEnd: featureWallEnd });
  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      onPageScroll(event);
      onEdgesScroll(event);
      scrollSignal.emit();
    },
    [onPageScroll, onEdgesScroll, scrollSignal],
  );
  const onFeatureWallLayout = useCallback((event: LayoutChangeEvent) => setFeatureWallEnd(event.nativeEvent.layout.y + event.nativeEvent.layout.height), []);

  return (
    <HomeArrival account={account}>
    <PageScroller.Provider value={pageStep}>
    <HomeScroll.Provider value={scrollSignal}>
    <PageDepth.Provider value={pageOffset}>
    <View style={styles.wall} onLayout={onScreenLayout}>
    <Animated.ScrollView
      ref={pageRef}
      onScroll={onScroll}
      scrollEventThrottle={SCROLL_THROTTLE_MS}
      style={styles.wall}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + SPACE.screenBottom + bottomPadding }]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[color.ink]} progressBackgroundColor={color.raised} />}
    >
      <View onLayout={onFeatureWallLayout} style={[styles.featureWall, { paddingTop: insets.top + SPACE.screenTop }]}>
        <View testID="home-greeting" accessible accessibilityRole="header">
          <RecedingDate>
            <View style={styles.dateRow}>
              <MarkTarget size={DATE_MARK}><HangMark size={DATE_MARK} /></MarkTarget>
              <Arrive part="date" style={styles.dateText}>
                <NoteText>{dayLine(today)}</NoteText>
              </Arrive>
            </View>
          </RecedingDate>
          <RecedingTitle>
            <Arrive part="greeting" style={styles.greeting}>
              <RollingText text={greetingFor(today)}>{writeGreeting}</RollingText>
            </Arrive>
          </RecedingTitle>
        </View>
        <SearchButton />
        <SyncProblem />
        {home.wall === 'hanging' ? <UpNextSection picks={home.upNext} /> : null}
        {home.wall === 'hanging' ? <RecentStrip recent={home.recent} inboxCount={home.inboxCount} /> : null}
        {/* Polite: a screen reader hears the wall change from waiting to the how-to (#75). */}
        <Arrive part="print">
          <View accessibilityLiveRegion="polite">
            {home.wall === 'empty' ? <HowToWall /> : null}
            {home.wall === 'waiting' ? <WaitingWall /> : null}
          </View>
        </Arrive>
      </View>
      <RoomGrid rooms={home.rooms} onNaming={setNaming} />
      <Arrive part="room" order={home.rooms.hanging.length + 2}>
        <LetGoLine count={home.letGoCount} />
        <AccountLine />
        <EveningLine />
      </Arrive>
    </Animated.ScrollView>
    <BarShades shades={shades} />
    </View>
    </PageDepth.Provider>
    </HomeScroll.Provider>
    </PageScroller.Provider>
    </HomeArrival>
  );
}
