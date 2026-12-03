import { Image } from 'expo-image';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { textStyle } from '@/theme/typeScale';
import { NoteText } from '@/theme/Text';
import type { RoomPeek } from './roomPeek';
import { PEEK_GAP, useRoomTileStyles } from './roomTileStyles';
import { wordsLines } from './tileWords';

interface ThumbProps {
  readonly uri: string;
  readonly side: number;
}

/** One cover-cropped thumbnail: a hint at what hangs inside, never the room itself (#117). */
export function Thumb({ uri, side }: ThumbProps) {
  const styles = useRoomTileStyles();
  return (
    <View style={[styles.thumb, { width: side, height: side }]}>
      <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />
    </View>
  );
}

/** Where slot `at` starts along the row. */
export const slotX = (at: number, side: number) => at * (side + PEEK_GAP);

export interface PeekSize {
  /** A thumbnail's side, and the row's height. */
  readonly side: number;
  /** Height a room of words' title may take, rising above the row into what the name and count leave free. */
  readonly wordsBand: number;
}

interface PeekRowProps {
  readonly peek: RoomPeek;
  readonly size: PeekSize;
}

/** The foot of a room's tile: up to three thumbnails with the missing slots left bare, or its newest title. */
export function PeekRow({ peek, size: { side, wordsBand } }: PeekRowProps) {
  const styles = useRoomTileStyles();
  const { fontScale } = useWindowDimensions();
  if (peek.kind === 'words') {
    const lines = wordsLines({ band: wordsBand, noteLine: textStyle('note').lineHeight * fontScale });
    return (
      <View style={{ height: side, justifyContent: 'flex-end' }}>
        <NoteText color="ink2" numberOfLines={lines} accessible={false}>{peek.text}</NoteText>
      </View>
    );
  }
  return (
    <View style={[styles.peek, { height: side }]}>
      {peek.uris.map((uri) => <Thumb key={uri} uri={uri} side={side} />)}
    </View>
  );
}
