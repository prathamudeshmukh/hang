import { Image } from 'expo-image';
import { memo, useCallback, useMemo } from 'react';
import { FlatList, View } from 'react-native';
import { SPACE } from '@/theme/tokens';
import { useFilingActions } from '../filing/filingActions';
import { stripOffsets, type PictureStrip } from './pictureStrip';
import type { Box } from './postLayout';
import type { PostPicture } from './postPictures';
import { usePostStyles } from './postStyles';

const GAP = SPACE.gutter;
const SCREENS_KEPT_DRAWN = 3;

interface PictureProps extends Box {
  readonly picture: PostPicture;
}

const Picture = memo(function Picture({ picture, width, height }: PictureProps) {
  const styles = usePostStyles();
  return (
    <View style={[styles.picture, !picture.uri && styles.waiting, { width, height }]}>
      {picture.uri ? <Image source={{ uri: picture.uri }} recyclingKey={picture.id} style={styles.fill} contentFit="cover" accessible={false} /> : null}
    </View>
  );
});

interface PostStripProps {
  readonly pictures: readonly PostPicture[];
  readonly strip: PictureStrip;
}

const Gap = () => <View style={{ width: GAP }} />;

/** Runs off both edges of the page, so a cut-off picture says there's more. */
function ScrollingStrip({ pictures, strip }: PostStripProps) {
  const styles = usePostStyles();
  const { stay } = useFilingActions();
  const { height, widths } = strip;
  const offsets = useMemo(() => stripOffsets(widths, GAP), [widths]);
  const renderItem = useCallback(
    ({ item, index }: { readonly item: PostPicture; readonly index: number }) => <Picture picture={item} width={widths[index] ?? 0} height={height} />,
    [widths, height],
  );
  return (
    <FlatList
      testID="feed-post-strip"
      horizontal
      data={pictures}
      extraData={strip}
      keyExtractor={({ id }) => id}
      renderItem={renderItem}
      ItemSeparatorComponent={Gap}
      getItemLayout={(_, index) => ({ length: widths[index] ?? 0, offset: SPACE.margin + (offsets[index] ?? 0), index })}
      style={[styles.strip, { height }]}
      contentContainerStyle={styles.stripContent}
      onScrollBeginDrag={stay}
      showsHorizontalScrollIndicator={false}
      windowSize={SCREENS_KEPT_DRAWN}
    />
  );
}

/** The pictures that answer the words, left-aligned at one height; several scroll sideways (DESIGN.md §8, #64). */
export function PostStrip({ pictures, strip }: PostStripProps) {
  const [first] = pictures;
  if (!first) return null;
  if (pictures.length > 1) return <ScrollingStrip pictures={pictures} strip={strip} />;
  return <Picture picture={first} width={strip.widths[0] ?? 0} height={strip.height} />;
}
