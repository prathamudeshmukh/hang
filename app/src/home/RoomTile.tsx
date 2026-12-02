import { Link } from 'expo-router';
import { View } from 'react-native';
import { RollingText } from '@/motion/RollingText';
import { NameText, NoteText } from '@/theme/Text';
import { PrintPressable } from '@/motion/PrintPressable';
import { useTheme } from '@/theme/theme';
import { countInWords } from './homeCopy';
import type { CollectionRow } from './homeLists';
import { roomMosaic } from './roomMosaic';
import { RehangingMosaic } from './motion/RehangingMosaic';
import { useTileMove } from './motion/useTileMove';
import { RoomMosaicView } from './RoomMosaicView';
import { useRoomTileStyles } from './roomTileStyles';

interface RoomTileProps {
  readonly collection: CollectionRow;
  readonly width: number;
  /** Where it hangs on the wall: a room that moved up slides there before it rehangs (#114). */
  readonly place: number;
}

const writeNote = (part: string) => <NoteText>{part}</NoteText>;

/** "Fun, two things": a screen reader hears what the count counts. */
const labelOf = ({ name, count }: CollectionRow) => `${name}, ${countInWords(count)} ${count === 1 ? 'thing' : 'things'}`;

/** A room on Home (#106): its mosaic, labelled under it like a work on a gallery wall. */
export function RoomTile({ collection, width, place }: RoomTileProps) {
  const styles = useRoomTileStyles();
  const { color } = useTheme();
  const { frame, onLayout, shows, move } = useTileMove(roomMosaic(collection), place);
  return (
    <Link href={{ pathname: '/collection/[id]', params: { id: collection.id } }} asChild>
      <PrintPressable accessibilityRole="link" accessibilityLabel={labelOf(collection)} android_ripple={{ color: color.ripple, foreground: true }} style={{ width }}>
        <View ref={frame} onLayout={onLayout} collapsable={false}>
          {move ? <RehangingMosaic key={move.id} move={move} colours={collection.colours} size={width} /> : <RoomMosaicView mosaic={shows} colours={collection.colours} size={width} />}
        </View>
        <View style={styles.label}>
          <NameText token="titleS" numberOfLines={1} style={styles.name}>{collection.name}</NameText>
          <RollingText text={String(collection.count)}>{writeNote}</RollingText>
        </View>
      </PrintPressable>
    </Link>
  );
}
