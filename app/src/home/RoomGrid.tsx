import { useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Arrive } from '@/motion/arrival/HomeArrival';
import { calmLayout } from '@/motion/calm';
import { RollingText } from '@/motion/RollingText';
import { NameText, NoteText } from '@/theme/Text';
import { SPACE } from '@/theme/tokens';
import { countInWords } from './homeCopy';
import type { CollectionRow } from './homeLists';
import { useHomeStyles } from './homeStyles';
import { HungTile, useGridTop } from './motion/TileDepth';
import { NewRoomTile } from './NewRoomTile';
import { RoomTile } from './RoomTile';
import { TILE_COLUMN_GAP, TILES_PER_ROW, useRoomTileStyles } from './roomTileStyles';

/** Two tiles and the gap between them fill Home's width inside its margins; floored so rounding never wraps a row. */
function useTileWidth(): number {
  const { width } = useWindowDimensions();
  return Math.floor((width - 2 * SPACE.margin - (TILES_PER_ROW - 1) * TILE_COLUMN_GAP) / TILES_PER_ROW);
}

const writeNote = (part: string) => <NoteText>{part}</NoteText>;

type RoomGridProps = {
  readonly collections: readonly CollectionRow[];
  /** Whether ＋ New room's name field is focused, so Home moves for its keyboard and no other (#111). */
  readonly onNaming: (naming: boolean) => void;
};

/**
 * Home's rooms as a wall of mosaic tiles, two to a row, ending in a place for a new one (#106). One wrapping list with
 * a key per tile, so a room arriving from a sync never remounts ＋ New room while its name is being typed.
 */
export function RoomGrid({ collections, onNaming }: RoomGridProps) {
  const homeStyles = useHomeStyles();
  const styles = useRoomTileStyles();
  const width = useTileWidth();
  const { gridTop, onLayout: onGridLayout } = useGridTop();
  return (
    <>
      <Arrive part="room" style={homeStyles.sectionLabel}>
        <NameText token="titleS">Collections</NameText>
        {collections.length > 0 ? <RollingText text={countInWords(collections.length)}>{writeNote}</RollingText> : null}
      </Arrive>
      <View style={styles.grid} onLayout={onGridLayout}>
        {collections.map((collection, place) => (
          <HungTile key={collection.id} gridTop={gridTop} size={width}>
            <Arrive part="room" order={place + 1}>
              <RoomTile collection={collection} width={width} place={place} />
            </Arrive>
          </HungTile>
        ))}
        <Animated.View key="new" layout={calmLayout()}>
          <Arrive part="room" order={collections.length + 1}>
            <NewRoomTile width={width} onNaming={onNaming} />
          </Arrive>
        </Animated.View>
      </View>
    </>
  );
}
