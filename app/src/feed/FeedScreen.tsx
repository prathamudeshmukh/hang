import { NavigationBar } from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { FlatList, View, type LayoutChangeEvent, type ListViewToken } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLiveQuery } from '@/home/useLiveQuery';
import { ScreeningRoom } from '@/theme/ScreeningRoom';
import { NoteText } from '@/theme/Text';
import { SPACE } from '@/theme/tokens';
import { feedSources, moveItem } from './appFeed';
import { shownId } from './currentPage';
import { counterText } from './feedCopy';
import { originsOf, readFeed } from './feedList';
import type { FeedPage } from './feedPage';
import { FeedPageView } from './FeedPageView';
import type { PageStep } from './pageA11y';
import type { FeedSession } from './feedSession';
import { feedBottomInset } from './feedLayout';
import { useFeedStyles } from './feedStyles';
import { createImageViewer } from './image/imageChrome';
import { ImageViewerProvider, useImageViewer, useViewerState } from './image/imageViewerContext';
import { MoveSheet } from './MoveSheet';
import { TopShade } from './TopShade';
import { FilingActionsProvider } from './filing/filingActions';
import { useFiling } from './filing/useFiling';
import { CarryOnProvider } from './carryOn/carryOnContext';
import { useCarryOn } from './carryOn/useCarryOn';
import type { CardModel } from '@/grid/cardModel';
import { reportMediaDrawn, useFeedHero } from './useFeedHero';
import { createPictureViewer } from './post/viewer/pictureViewer';
import { PictureViewerProvider, useOpenViewer, usePictureViewer } from './post/viewer/pictureViewerContext';
import { PictureViewerLayer } from './post/viewer/PictureViewerLayer';
import { FeedCounter } from './FeedCounter';
import { FeedMenuSheet } from './letGo/FeedMenuSheet';
import { MoreButton } from './letGo/MoreButton';
import type { MenuChoice } from './letGo/standing';
import { useFeedNo } from './letGo/useFeedNo';
import { RenameSheet } from '@/rename/RenameSheet';
import { useRename } from '@/rename/useRename';
import { usePendingAdvance } from './usePendingAdvance';
import { UndoLine } from '@/upNext/UndoLine';

const NOTHING_LEFT = 'Nothing here any more.';
const VISIBLE_TO_COUNT = { itemVisiblePercentThreshold: 60 } as const;
const PAGES_KEPT_DRAWN = 3;

/** The snapshot's ids in order, with contents that follow local writes and sync (#31 decision 6). */
function useFeedPages(session: FeedSession, key: string): readonly FeedPage[] {
  const [origins] = useState(() => originsOf(feedSources, session.ids));
  return useLiveQuery(() => readFeed(feedSources, { ids: session.ids, origins }, new Date()), key);
}

/** The page on screen by id, so the counter and TalkBack steps follow it when items before it drop out. */
function useCurrentPage(session: FeedSession, pages: readonly FeedPage[]) {
  const [seenId, setSeenId] = useState(session.start);
  // FlatList refuses a new onViewableItemsChanged after mount, so this one never changes.
  const onViewableItemsChanged = useCallback(({ viewableItems }: { readonly viewableItems: readonly ListViewToken[] }) => {
    const shown = viewableItems[0]?.item as FeedPage | undefined;
    if (shown) setSeenId(shown.card.id);
  }, []);
  const currentId = shownId(session.ids, pages.map(({ card }) => card.id), seenId);
  return { index: pages.findIndex(({ card }) => card.id === currentId), onViewableItemsChanged };
}

/** TalkBack's next/previous, stable across swipes so drawn pages don't redraw. */
function useStep(list: RefObject<FlatList<FeedPage> | null>, index: number, total: number) {
  const latest = useRef({ index, total });
  useEffect(() => {
    latest.current = { index, total };
  });
  return useCallback((direction: PageStep) => {
    const target = latest.current.index + (direction === 'next' ? 1 : -1);
    if (target < 0 || target >= latest.current.total) return;
    latest.current = { ...latest.current, index: target };
    list.current?.scrollToIndex({ index: target });
  }, [list]);
}

interface PagerProps {
  readonly session: FeedSession;
  readonly pages: readonly FeedPage[];
  readonly height: number;
  /** The card on screen, for the flight back (#32). */
  readonly onShown: (card: CardModel | null) => void;
  /** Set to what a back must stop: the pause before the next page (#133). */
  readonly leaveRef: RefObject<() => void>;
}

/** Items deleted above the page on screen must not scroll a different item into view. */
const KEEP_VISIBLE_PAGE = { minIndexForVisible: 0 } as const;

function Pager({ session, pages, height, onShown, leaveRef }: PagerProps) {
  const styles = useFeedStyles();
  const insets = useSafeAreaInsets();
  const list = useRef<FlatList<FeedPage>>(null);
  const { index, onViewableItemsChanged } = useCurrentPage(session, pages);
  const step = useStep(list, index, pages.length);
  const advance = useCallback(() => step('next'), [step]);
  const pending = usePendingAdvance(advance);
  const filing = useFiling(pending);
  const no = useFeedNo(pending);
  const rename = useRename();
  const chooseFromMenu = useCallback((page: FeedPage, choice: MenuChoice) => {
    if (choice !== 'rename') return no.choose(page, choice);
    no.closeMenu();
    rename.open(page.card.id);
  }, [no, rename]);
  useEffect(() => {
    leaveRef.current = pending.cancel;
  }, [leaveRef, pending]);
  const shownCard = pages[index]?.card ?? null;
  useEffect(() => onShown(shownCard), [onShown, shownCard]);
  const viewer = useImageViewer();
  const { chromeHidden, zoomed } = useViewerState(viewer);
  const pictures = usePictureViewer();
  const behindPictures = useOpenViewer(pictures) !== null;
  const shownId = shownCard?.id;
  const carryOn = useCarryOn(shownId ?? null);
  const openPage = carryOn.open;
  useEffect(() => {
    if (shownId) viewer.show(shownId);
  }, [viewer, shownId]);
  // Only the id: the sheet reads the page live, so a re-file by sync shows the right place.
  const [movingId, setMovingId] = useState<string | null>(null);
  const [initialIndex] = useState(() => Math.max(0, pages.findIndex(({ card }) => card.id === session.start)));
  const bottomInset = feedBottomInset(insets.bottom);
  const startMove = useCallback((page: FeedPage) => setMovingId(page.card.id), []);
  const renderItem = useCallback(
    ({ item }: { readonly item: FeedPage }) => <FeedPageView page={item} height={height} bottomInset={bottomInset} onOpen={openPage} onMove={startMove} onStep={step} onMediaDrawn={reportMediaDrawn} />,
    [height, bottomInset, openPage, startMove, step],
  );

  return (
    <FilingActionsProvider value={filing}>
      <View style={styles.pager} importantForAccessibility={behindPictures ? 'no-hide-descendants' : 'auto'}>
        <CarryOnProvider value={carryOn}>
          <FlatList
            ref={list}
            data={pages}
            keyExtractor={(page) => page.card.id}
            renderItem={renderItem}
            pagingEnabled
            scrollEnabled={!zoomed}
            showsVerticalScrollIndicator={false}
            initialScrollIndex={initialIndex}
            getItemLayout={(_, at) => ({ length: height, offset: height * at, index: at })}
            maintainVisibleContentPosition={KEEP_VISIBLE_PAGE}
            windowSize={PAGES_KEPT_DRAWN}
            initialNumToRender={1}
            onViewableItemsChanged={onViewableItemsChanged}
            viewabilityConfig={VISIBLE_TO_COUNT}
            onScrollBeginDrag={pending.cancel}
            keyboardShouldPersistTaps="handled"
          />
        </CarryOnProvider>
        <StatusBar style="light" hidden={chromeHidden} />
        <TopShade hidden={chromeHidden} />
        <FeedCounter testID="feed-counter" text={counterText(index, pages.length)} hidden={chromeHidden} />
        <MoreButton hidden={chromeHidden} onPress={() => (pages[index] ? no.openMenu(pages[index]) : undefined)} />
        <MoveSheetHost page={pages.find(({ card }) => card.id === movingId) ?? null} onClose={() => setMovingId(null)} />
        <FeedMenuSheet page={pages.find(({ card }) => card.id === no.menuId) ?? null} fromUpNext={session.fromUpNext} onChoose={chooseFromMenu} onClose={no.closeMenu} />
        <RenameSheet target={rename.target} onSave={rename.save} onClose={rename.close} />
        {no.undo ? <FeedUndo key={no.undo.itemId} onUndo={no.onUndo} onExpire={no.onExpire} /> : null}
      </View>
      <PictureViewerLayer viewer={pictures} pages={pages} height={height} />
    </FilingActionsProvider>
  );
}

function FeedUndo({ onUndo, onExpire }: { readonly onUndo: () => void; readonly onExpire: () => void }) {
  const styles = useFeedStyles();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.undo, { bottom: insets.bottom + SPACE.tight }]}>
      <UndoLine testID="feed-undo" style={styles.undoLine} onUndo={onUndo} onExpire={onExpire} />
    </View>
  );
}

function MoveSheetHost({ page, onClose }: { readonly page: FeedPage | null; readonly onClose: () => void }) {
  return (
    <MoveSheet
      page={page}
      onClose={onClose}
      onChoose={(moved, collectionId) => {
        moveItem({ id: moved.card.id, from: moved.placeId, to: collectionId });
        onClose();
      }}
    />
  );
}

/** The screening room (DESIGN.md §8): always dark, one item per page, swipe up for the next. */
export function FeedScreen({ session, sessionKey }: { readonly session: FeedSession; readonly sessionKey: string }) {
  const styles = useFeedStyles();
  const pages = useFeedPages(session, sessionKey);
  const [height, setHeight] = useState(0);
  const [viewer] = useState(createImageViewer);
  const [pictures] = useState(createPictureViewer);
  const takesBack = useCallback(() => pictures.takesBack() || viewer.backZoomsOut(), [pictures, viewer]);
  const leaveRef = useRef<() => void>(() => undefined);
  const { onShown, onLayout: reportLayout, opacity } = useFeedHero(takesBack, leaveRef);
  const insets = useSafeAreaInsets();
  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height: laidOut } = event.nativeEvent.layout;
    setHeight(laidOut);
    reportLayout({ width, height: laidOut, topInset: insets.top, bottomInset: feedBottomInset(insets.bottom) });
  };
  useEffect(() => {
    if (pages.length === 0) onShown(null);
  }, [pages.length, onShown]);

  return (
    <ScreeningRoom>
      <StatusBar style="light" />
      <NavigationBar style="light" />
      <Animated.View testID="feed" style={[styles.screen, opacity]} onLayout={onLayout}>
        {pages.length === 0 ? (
          <View style={styles.empty}>
            <NoteText token="prompt">{NOTHING_LEFT}</NoteText>
          </View>
        ) : null}
        {pages.length > 0 && height > 0 ? (
          <ImageViewerProvider value={viewer}>
            <PictureViewerProvider value={pictures}>
              <Pager session={session} pages={pages} height={height} onShown={onShown} leaveRef={leaveRef} />
            </PictureViewerProvider>
          </ImageViewerProvider>
        ) : null}
      </Animated.View>
    </ScreeningRoom>
  );
}
