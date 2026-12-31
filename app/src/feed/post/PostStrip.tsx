import { Image } from 'expo-image';
import { memo, useCallback, useImperativeHandle, useMemo, useRef, type ComponentRef, type Ref, type RefObject } from 'react';
import { FlatList, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { measureView, type Measurable } from '@/hero/HeroFace';
import type { Rect } from '@/hero/geometry';
import { PrintPressable } from '@/motion/PrintPressable';
import { SPACE } from '@/theme/tokens';
import { useFilingActions } from '../filing/filingActions';
import { scrollToShow, stripOffsets, type PictureStrip } from './pictureStrip';
import type { Box } from './postLayout';
import type { PostPicture } from './postPictures';
import { usePostStyles } from './postStyles';
import type { StripHandle } from './viewer/pictureViewer';

const GAP = SPACE.gutter;
const SCREENS_KEPT_DRAWN = 3;
const EVERY_FRAME_MS = 16;

interface PictureProps extends Box {
  readonly picture: PostPicture;
  /** The viewer has it (#64): its place stays, empty. */
  readonly away: boolean;
  readonly onPick: (id: string) => void;
}

const Picture = memo(function Picture({ picture, width, height, away, onPick }: PictureProps) {
  const styles = usePostStyles();
  return (
    <PrintPressable accessible={false} testID="feed-post-picture" onPress={() => onPick(picture.id)} style={[styles.picture, !picture.uri && styles.waiting, away && styles.hidden, { width, height }]}>
      {picture.uri ? <Image source={{ uri: picture.uri }} recyclingKey={picture.id} style={styles.fill} contentFit="cover" accessible={false} /> : null}
    </PrintPressable>
  );
});

export interface StripSide {
  /** The viewer's way back to a picture's place (#64). */
  readonly ref: Ref<StripHandle>;
  readonly awayId: string | null;
  readonly onPick: (id: string) => void;
}

interface PostStripProps {
  readonly pictures: readonly PostPicture[];
  readonly strip: PictureStrip;
  readonly side: StripSide;
}

const Gap = () => <View style={{ width: GAP }} />;

interface StripScroll extends Omit<PostStripProps, 'side'> {
  readonly frame: RefObject<Measurable | null>;
  readonly list: RefObject<FlatList<PostPicture> | null>;
}

/** Where the strip is scrolled to, kept so a picture can be brought into view and found there. */
function useStripHandle(ref: Ref<StripHandle>, { pictures, strip, frame, list }: StripScroll) {
  const scroll = useRef(0);
  useImperativeHandle(ref, () => {
    const { widths, height } = strip;
    const placeOf = (id: string) => pictures.findIndex((picture) => picture.id === id);
    const scrolledFor = (at: number, viewport: number) => scrollToShow({ widths, gap: GAP, margin: SPACE.margin, viewport, scroll: scroll.current }, at);
    const locate = async (id: string): Promise<Rect | null> => {
      const box = await measureView(frame.current);
      const at = placeOf(id);
      if (!box || at < 0) return null;
      return { x: box.x + SPACE.margin + stripOffsets(widths, GAP)[at] - scroll.current, y: box.y, width: widths[at], height };
    };
    const reveal = (id: string) => {
      void measureView(frame.current).then((box) => {
        const at = placeOf(id);
        if (!box || at < 0) return;
        scroll.current = scrolledFor(at, box.width);
        list.current?.scrollToOffset({ offset: scroll.current, animated: false });
      });
    };
    return { locate, reveal };
  }, [pictures, strip, frame, list]);
  return useCallback(({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    scroll.current = nativeEvent.contentOffset.x;
  }, []);
}

/** Runs off both edges of the page, so a cut-off picture says there's more. */
function ScrollingStrip({ pictures, strip, side }: PostStripProps) {
  const styles = usePostStyles();
  const { stay } = useFilingActions();
  const { height, widths } = strip;
  const { awayId, onPick } = side;
  const frame = useRef<ComponentRef<typeof View>>(null);
  const list = useRef<FlatList<PostPicture>>(null);
  const onScroll = useStripHandle(side.ref, { pictures, strip, frame, list });
  const offsets = useMemo(() => stripOffsets(widths, GAP), [widths]);
  const drawn = useMemo(() => ({ strip, awayId }), [strip, awayId]);
  const renderItem = useCallback(
    ({ item, index }: { readonly item: PostPicture; readonly index: number }) => <Picture picture={item} width={widths[index] ?? 0} height={height} away={item.id === awayId} onPick={onPick} />,
    [widths, height, awayId, onPick],
  );
  return (
    <View ref={frame} collapsable={false} style={[styles.strip, { height }]}>
      <FlatList
        ref={list}
        testID="feed-post-strip"
        horizontal
        data={pictures}
        extraData={drawn}
        keyExtractor={({ id }) => id}
        renderItem={renderItem}
        ItemSeparatorComponent={Gap}
        getItemLayout={(_, index) => ({ length: widths[index] ?? 0, offset: SPACE.margin + (offsets[index] ?? 0), index })}
        contentContainerStyle={styles.stripContent}
        onScroll={onScroll}
        scrollEventThrottle={EVERY_FRAME_MS}
        onScrollBeginDrag={stay}
        showsHorizontalScrollIndicator={false}
        windowSize={SCREENS_KEPT_DRAWN}
      />
    </View>
  );
}

function OnlyPicture({ pictures: [picture], strip, side }: PostStripProps) {
  const frame = useRef<ComponentRef<typeof View>>(null);
  const { awayId, onPick } = side;
  useImperativeHandle(side.ref, () => ({ locate: () => measureView(frame.current), reveal: () => undefined }), []);
  return (
    <View ref={frame} collapsable={false} style={{ width: strip.widths[0], height: strip.height }}>
      <Picture picture={picture} width={strip.widths[0] ?? 0} height={strip.height} away={picture.id === awayId} onPick={onPick} />
    </View>
  );
}

/** The pictures that answer the words, left-aligned at one height; several scroll sideways (DESIGN.md §8, #64). */
export function PostStrip(props: PostStripProps) {
  if (props.pictures.length === 0) return null;
  return props.pictures.length > 1 ? <ScrollingStrip {...props} /> : <OnlyPicture {...props} />;
}
