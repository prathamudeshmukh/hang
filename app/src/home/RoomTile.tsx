import { Link } from 'expo-router';
import type { ReactNode } from 'react';
import { Image, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { RollingText } from '@/motion/RollingText';
import { PrintPressable } from '@/motion/PrintPressable';
import type { RoomColours } from '@/rooms/roomColours';
import { Paper } from '@/theme/Paper';
import { grainTiles, roomEdge } from '@/theme/roomEdge';
import { NameText, NoteText } from '@/theme/Text';
import { useTheme } from '@/theme/theme';
import { ROOM_EDGE, SPACE } from '@/theme/tokens';
import { textStyle } from '@/theme/typeScale';
import { countInWords, roomLabel } from './homeCopy';
import type { CollectionRow } from './homeLists';
import { FadingFill, FadingPeek, MovingPeek } from './motion/MovingPeek';
import { useTileMove, type TileMove, type TileState } from './motion/useTileMove';
import { PeekRow, type PeekSize } from './PeekRow';
import { roomPeek } from './roomPeek';
import { peekSide, TILE_PADDING, useRoomTileStyles } from './roomTileStyles';
import { tileWords } from './tileWords';

interface RoomTileProps {
  readonly collection: CollectionRow;
  readonly width: number;
  /** Where it hangs on the wall: a room that moved up slides there before its row moves (#114). */
  readonly place: number;
}

const writeNote = (part: string) => <NoteText>{part}</NoteText>;

/** The tile's ground: the room's colour, or plain `raised` paper for a room whose contents give none (#96). */
function Field({ colours, style, children }: { readonly colours: RoomColours | null; readonly style: StyleProp<ViewStyle>; readonly children?: ReactNode }) {
  const { scheme } = useTheme();
  if (!colours) return <View style={style}>{children}</View>;
  return <Paper fill={colours[scheme].fill} style={style}>{children}</Paper>;
}

// Metro picks grain@3x.png by the screen's density; an import can't resolve a name with no plain file behind it.
const GRAIN = require('../../assets/images/grain.png');

/**
 * Paper grain over the fill and under the words and thumbnails, clipped by the tile (#117). Laid out tile by tile:
 * Android's `resizeMode="repeat"` drew the noise once in the corner.
 */
function Grain({ painted, size }: { readonly painted: boolean; readonly size: number }) {
  const { scheme } = useTheme();
  const { blend, opacity } = roomEdge({ scheme, painted }).grain;
  const { tileDp } = ROOM_EDGE.grain;
  const places = grainTiles(size, tileDp);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity }]}>
      {places.map(({ x, y }) => (
        <Image key={`${x},${y}`} source={GRAIN} accessible={false} style={{ position: 'absolute', left: x, top: y, width: tileDp, height: tileDp, mixBlendMode: blend }} />
      ))}
    </View>
  );
}

/** How the name and count fit above the thumbnails at the current text size. */
function useTileWords(size: number) {
  const { fontScale } = useWindowDimensions();
  const room = size - 2 * TILE_PADDING - peekSide(size) - SPACE.caption;
  return tileWords({ nameLine: textStyle('title').lineHeight * fontScale, countLine: textStyle('note').lineHeight * fontScale, room });
}

function Peek({ shows, move, size }: { readonly shows: TileState; readonly move: TileMove | null; readonly size: PeekSize }) {
  const peek = move?.change.peek;
  if (move && peek?.kind === 'slots') return <MovingPeek key={move.id} move={peek} side={size.side} afterMs={move.afterMs} />;
  if (move && peek?.kind === 'fade') return <FadingPeek key={move.id} from={move.from.peek} to={shows.peek} size={size} afterMs={move.afterMs} />;
  return <PeekRow peek={shows.peek} size={size} />;
}

/** A room on Home (#117): a field of its colour, its name and count, and three thumbnails along its foot. */
export function RoomTile({ collection, width, place }: RoomTileProps) {
  const styles = useRoomTileStyles();
  const { color, scheme } = useTheme();
  const { frame, onLayout, shows, move } = useTileMove({ peek: roomPeek(collection), colours: collection.colours }, place);
  const { nameLines, showCount, spare } = useTileWords(width);
  const side = peekSide(width);
  return (
    <Link href={{ pathname: '/collection/[id]', params: { id: collection.id } }} asChild>
      <PrintPressable accessibilityRole="link" accessibilityLabel={roomLabel(collection.name, collection.count)} android_ripple={{ color: color.ripple, foreground: true }} style={{ width }}>
        <View ref={frame} onLayout={onLayout} collapsable={false} style={[styles.frame, { boxShadow: roomEdge({ scheme, painted: true }).shadow }]}>
          <Field colours={shows.colours} style={[styles.tile, { width }]}>
            {move?.change.fill ? (
              <FadingFill key={move.id} afterMs={move.afterMs}>
                <Field colours={move.from.colours} style={[StyleSheet.absoluteFill, styles.ground]} />
              </FadingFill>
            ) : null}
            <Grain painted={shows.colours !== null} size={width} />
            <View style={styles.face}>
              <View>
                <NameText token="title" numberOfLines={nameLines}>{collection.name}</NameText>
                {showCount ? <RollingText text={countInWords(collection.count)}>{writeNote}</RollingText> : null}
              </View>
              <Peek shows={shows} move={move} size={{ side, wordsBand: side + spare }} />
            </View>
          </Field>
        </View>
      </PrintPressable>
    </Link>
  );
}
