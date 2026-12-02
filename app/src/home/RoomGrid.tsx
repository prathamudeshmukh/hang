import { useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Arrive } from '@/motion/arrival/HomeArrival';
import { calmLayout } from '@/motion/calm';
import { RollingText } from '@/motion/RollingText';
import { NameText, NoteText } from '@/theme/Text';
import { SPACE } from '@/theme/tokens';
import { EmptyRooms } from './EmptyRooms';
import { countInWords } from './homeCopy';
import type { HomeRooms } from './homeLists';
import { useHomeStyles } from './homeStyles';
import { RoomTile } from './RoomTile';
import { TILE_COLUMN_GAP, TILES_PER_ROW, useRoomTileStyles } from './roomTileStyles';

/** Two tiles and the gap between them fill Home's width inside its margins; floored so rounding never wraps a row. */
function useTileWidth(): number {
  const { width } = useWindowDimensions();
  return Math.floor((width - 2 * SPACE.margin - (TILES_PER_ROW - 1) * TILE_COLUMN_GAP) / TILES_PER_ROW);
}

const writeNote = (part: string) => <NoteText>{part}</NoteText>;

type RoomGridProps = {
  readonly rooms: HomeRooms;
  /** Whether ＋ New room's name field is focused, so Home moves for its keyboard and no other (#111). */
  readonly onNaming: (naming: boolean) => void;
};

/**
 * Home's rooms (#117): a tile for each room with something in it, two to a row, newest first; then one line for the
 * empty ones and ＋ New room. Keyed per room, so a room arriving from a sync never remounts the name being typed.
 */
export function RoomGrid({ rooms: { hanging, empty }, onNaming }: RoomGridProps) {
  const homeStyles = useHomeStyles();
  const styles = useRoomTileStyles();
  const width = useTileWidth();
  const total = hanging.length + empty.length;
  return (
    <>
      <Arrive part="room" style={homeStyles.sectionLabel}>
        <NameText token="titleS">Collections</NameText>
        {total > 0 ? <RollingText text={countInWords(total)}>{writeNote}</RollingText> : null}
      </Arrive>
      <View style={styles.grid}>
        {hanging.map((collection, place) => (
          <Animated.View key={collection.id} layout={calmLayout()}>
            <Arrive part="room" order={place + 1}>
              <RoomTile collection={collection} width={width} place={place} />
            </Arrive>
          </Animated.View>
        ))}
      </View>
      <Arrive part="room" order={hanging.length + 1}>
        <EmptyRooms rooms={empty} onNaming={onNaming} />
      </Arrive>
    </>
  );
}
