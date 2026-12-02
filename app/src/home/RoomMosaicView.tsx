import { View } from 'react-native';
import { PrintPaper } from '@/grid/PrintPaper';
import type { RoomColours } from '@/rooms/roomColours';
import { NameText } from '@/theme/Text';
import { useTheme } from '@/theme/theme';
import { SPACE } from '@/theme/tokens';
import { DriftingPicture } from './motion/DriftingPicture';
import { mosaicFrames } from './motion/rehang';
import type { MosaicCell, RoomMosaic } from './roomMosaic';
import { useRoomTileStyles, WORDS_LINES } from './roomTileStyles';

interface CellProps {
  readonly cell: MosaicCell;
  readonly colours: RoomColours | null;
  /** Where it hangs: a picture drifts by a share of it (#115). */
  readonly height: number;
}

/** A picture is never tinted; a shade draws through Paper, the room colour's gentle gradient (#85). */
export function Cell({ cell, colours, height }: CellProps) {
  const styles = useRoomTileStyles();
  const { scheme } = useTheme();
  if (cell.kind === 'picture') return <DriftingPicture uri={cell.uri} height={height} style={styles.cell} />;
  if (cell.kind === 'shade' && colours) return <PrintPaper swatch={colours[scheme].prints[cell.at]} style={styles.cell} />;
  if (cell.kind === 'words') {
    return (
      <View style={styles.words}>
        <NameText token="titleS" numberOfLines={WORDS_LINES} accessible={false}>{cell.text}</NameText>
      </View>
    );
  }
  return <View style={styles.cell} />;
}

interface RoomMosaicViewProps {
  readonly mosaic: RoomMosaic;
  readonly colours: RoomColours | null;
  readonly size: number;
}

/** The newest large on the left, the next two stacked on the right (#106). */
export function RoomMosaicView({ mosaic: [big, first, second], colours, size }: RoomMosaicViewProps) {
  const styles = useRoomTileStyles();
  const frames = mosaicFrames(size, SPACE.hair);
  return (
    <View style={styles.mosaic}>
      <View style={styles.big}><Cell cell={big} colours={colours} height={frames.big.height} /></View>
      <View style={styles.smallColumn}>
        <View style={styles.small}><Cell cell={first} colours={colours} height={frames.top.height} /></View>
        <View style={styles.small}><Cell cell={second} colours={colours} height={frames.bottom.height} /></View>
      </View>
    </View>
  );
}
