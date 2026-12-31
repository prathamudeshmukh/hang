import { Image } from 'expo-image';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, useWindowDimensions, View, type ListViewToken } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated from 'react-native-reanimated';
import type { Size } from '@/hero/geometry';
import { shownId } from '../../currentPage';
import { FeedCounter } from '../../FeedCounter';
import { counterText, pictureLabel } from '../../feedCopy';
import type { FeedPage } from '../../feedPage';
import { ImageViewerProvider, useViewerState } from '../../image/imageViewerContext';
import type { PageStep } from '../../pageA11y';
import { TopShade } from '../../TopShade';
import type { PostPicture } from '../postPictures';
import type { OpenViewer, PictureViewer } from './pictureViewer';
import { useOpenViewer } from './pictureViewerContext';
import { useViewerFlight } from './useViewerFlight';
import { ViewerPage } from './ViewerPage';
import { useViewerStyles } from './viewerStyles';

const MOSTLY_SEEN = { itemVisiblePercentThreshold: 60 } as const;
const PAGES_KEPT_DRAWN = 3;
/** A lost picture dropping out before the one on screen must not turn the page. */
const KEEP_VISIBLE_PICTURE = { minIndexForVisible: 0 } as const;
const NO_PICTURES: readonly PostPicture[] = [];

interface ViewerProps {
  readonly viewer: PictureViewer;
  readonly open: OpenViewer;
  readonly pictures: readonly PostPicture[];
  readonly index: number;
  readonly page: Size;
}

interface ViewerPagesProps extends ViewerProps {
  readonly zoomed: boolean;
  readonly onDrawn: (id: string) => void;
}

/** The pictures side by side, a screen each. */
function ViewerPages({ viewer, open, pictures, index, page, zoomed, onDrawn }: ViewerPagesProps) {
  const list = useRef<FlatList<PostPicture>>(null);
  const [initialIndex] = useState(index);
  const total = pictures.length;
  const onViewableItemsChanged = useCallback(({ viewableItems }: { readonly viewableItems: readonly ListViewToken[] }) => {
    const shown = viewableItems[0]?.item as PostPicture | undefined;
    if (shown) viewer.turnTo(shown.id);
  }, [viewer]);
  const onStep = useCallback((step: PageStep) => {
    const target = index + (step === 'next' ? 1 : -1);
    if (target >= 0 && target < total) list.current?.scrollToIndex({ index: target });
  }, [index, total]);
  const renderItem = useCallback(
    ({ item, index: at }: { readonly item: PostPicture; readonly index: number }) => <ViewerPage picture={item} page={page} label={pictureLabel(at, total)} onDrawn={onDrawn} onStep={onStep} />,
    [page, total, onDrawn, onStep],
  );
  return (
    <FlatList
      ref={list}
      testID="picture-viewer-pages"
      horizontal
      pagingEnabled
      data={pictures}
      keyExtractor={({ id }) => id}
      renderItem={renderItem}
      scrollEnabled={!zoomed && open.phase === 'open'}
      showsHorizontalScrollIndicator={false}
      initialScrollIndex={initialIndex}
      getItemLayout={(_, at) => ({ length: page.width, offset: page.width * at, index: at })}
      maintainVisibleContentPosition={KEEP_VISIBLE_PICTURE}
      windowSize={PAGES_KEPT_DRAWN}
      initialNumToRender={1}
      onViewableItemsChanged={onViewableItemsChanged}
      viewabilityConfig={MOSTLY_SEEN}
    />
  );
}

/** The flyer's face, new for each picture so it says when it's drawn. Full size, as it grows and shrinks. */
function FlyerFace({ picture, onDrawn }: { readonly picture: PostPicture; readonly onDrawn: (id: string) => void }) {
  const styles = useViewerStyles();
  const drawn = () => onDrawn(picture.id);
  if (!picture.uri) return <View style={[styles.fill, styles.waiting]} onLayout={drawn} />;
  return <Image source={{ uri: picture.uri }} style={styles.fill} contentFit="cover" transition={0} allowDownscaling={false} onDisplay={drawn} onError={drawn} accessible={false} />;
}

function Viewer(props: ViewerProps) {
  const { viewer, open, pictures, index, page } = props;
  const styles = useViewerStyles();
  const { chromeHidden, zoomed } = useViewerState(open.chrome);
  const picture = pictures[index];
  const { styles: moving, onPageDrawn, ...flight } = useViewerFlight({ viewer, open, page, picture, zoomed });
  const onDrawn = useCallback((id: string) => {
    if (id === open.pictureId) onPageDrawn();
  }, [open.pictureId, onPageDrawn]);
  const hidden = chromeHidden || open.phase !== 'open';
  return (
    <Animated.View testID="picture-viewer" style={[styles.layer, moving.layer]}>
      <Animated.View style={[styles.room, moving.backdrop]} />
      {flight.flies ? (
        <Animated.View pointerEvents="none" style={[styles.flyer, moving.flyer]}>
          <FlyerFace key={picture.id} picture={picture} onDrawn={flight.onFlyerDrawn} />
        </Animated.View>
      ) : null}
      <GestureDetector gesture={flight.gesture}>
        <Animated.View style={[styles.pages, moving.held]}>
          {flight.pagesMounted ? <ViewerPages {...props} zoomed={zoomed} onDrawn={onDrawn} /> : null}
        </Animated.View>
      </GestureDetector>
      <Animated.View pointerEvents="none" style={[styles.layer, moving.backdrop]}>
        <TopShade hidden={hidden} />
        <FeedCounter testID="picture-counter" text={counterText(index, pictures.length)} hidden={hidden} />
      </Animated.View>
    </Animated.View>
  );
}

const picturesOn = (pages: readonly FeedPage[], pageId: string | undefined): readonly PostPicture[] => {
  const media = pages.find(({ card }) => card.id === pageId)?.media;
  return media?.kind === 'post' ? media.pictures : NO_PICTURES;
};

interface LayerProps {
  readonly viewer: PictureViewer;
  readonly pages: readonly FeedPage[];
  readonly height: number;
}

function OpenLayer({ viewer, open, pages, height }: LayerProps & { readonly open: OpenViewer }) {
  const { width } = useWindowDimensions();
  const page = useMemo(() => ({ width, height }), [width, height]);
  const pictures = picturesOn(pages, open.pageId);
  const ids = pictures.map(({ id }) => id);
  const [openedIds] = useState(ids);
  const index = ids.indexOf(shownId(openedIds, ids, open.pictureId) ?? '');
  const gone = index < 0;
  useEffect(() => {
    if (gone) viewer.closed();
  }, [gone, viewer]);
  if (gone) return null;
  return <Viewer viewer={viewer} open={open} pictures={pictures} index={index} page={page} />;
}

/** A post's pictures full screen (DESIGN.md §8, #64), over the whole feed; draws nothing until one is tapped. */
export function PictureViewerLayer(props: LayerProps) {
  const { viewer } = props;
  const open = useOpenViewer(viewer);
  // The feed emptying takes this layer with it, but not the viewer's state: left open, it would keep every back.
  useEffect(() => viewer.closed, [viewer]);
  if (!open) return null;
  return (
    <ImageViewerProvider value={open.chrome}>
      <OpenLayer {...props} open={open} />
    </ImageViewerProvider>
  );
}
