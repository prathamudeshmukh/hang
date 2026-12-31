import { router } from 'expo-router';
import { Keyboard, Pressable, View } from 'react-native';
import { CardMediaBox } from '@/grid/CardMediaBox';
import type { CardModel } from '@/grid/cardModel';
import { PrintPaper, useSwatch } from '@/grid/PrintPaper';
import { HeroFace } from '@/hero/HeroFace';
import { Paper } from '@/theme/Paper';
import { NameText, NoteText } from '@/theme/Text';
import { useTheme } from '@/theme/theme';
import { MarkedText } from './MarkedText';
import type { SearchEntry } from './results';
import { useSearchStyles } from './searchStyles';

const LINES = { title: 2, note: 1 } as const;
const SQUARE = 1;

type RoomEntry = Extract<SearchEntry, { kind: 'room' }>;
type ItemEntry = Extract<SearchEntry, { kind: 'item' }>;

/** A room whose name matched: a result's shape, with the room's colour where a thumbnail would be. */
export function RoomRow({ room }: { readonly room: RoomEntry }) {
  const styles = useSearchStyles();
  const { color, scheme } = useTheme();
  const open = () => {
    Keyboard.dismiss();
    router.push({ pathname: '/collection/[id]', params: { id: room.id } });
  };
  return (
    <Pressable testID={`result-room:${room.name}`} accessibilityRole="link" accessibilityLabel={`${room.name}, ${room.count}`} android_ripple={{ color: color.ripple }} onPress={open} style={[styles.row, styles.roomRow]}>
      {room.colours ? <Paper fill={room.colours[scheme].fill} style={styles.thumb} /> : <View style={styles.thumb} />}
      <View style={styles.words}>
        <MarkedText parts={room.title}>
          {(words, key) => <NameText key={key} token="titleS" numberOfLines={LINES.title}>{words}</NameText>}
        </MarkedText>
        <NoteText numberOfLines={LINES.note}>{room.count}</NoteText>
      </View>
    </Pressable>
  );
}

/** What flies into the feed: the thumbnail, or a square of paper without one. */
function Thumb({ card }: { readonly card: CardModel }) {
  const styles = useSearchStyles();
  const swatch = useSwatch(card);
  return (
    <HeroFace id={card.id} drawnOnLayout={!card.media?.uri} style={card.media ? undefined : styles.thumb}>
      {card.media ? (
        <View style={styles.thumb}>
          <CardMediaBox id={card.id} media={{ ...card.media, ratio: SQUARE }} swatch={swatch} />
        </View>
      ) : (
        <PrintPaper swatch={swatch} style={styles.thumb} />
      )}
    </HeroFace>
  );
}

interface ItemRowProps {
  readonly item: ItemEntry;
  readonly onOpen: (card: CardModel) => void;
}

export function ItemRow({ item, onOpen }: ItemRowProps) {
  const styles = useSearchStyles();
  const { color } = useTheme();
  const { card, title, note, letGo, accessibilityLabel } = item;
  const open = () => {
    Keyboard.dismiss();
    onOpen(card);
  };
  return (
    <Pressable testID={`result:${card.url}`} accessibilityRole="link" accessibilityLabel={accessibilityLabel} android_ripple={{ color: color.ripple }} onPress={open} style={styles.row}>
      <Thumb card={card} />
      <View style={styles.words}>
        <MarkedText parts={title}>
          {(words, key) => <NameText key={key} token="titleS" numberOfLines={LINES.title} color={letGo ? 'ink2' : 'ink'}>{words}</NameText>}
        </MarkedText>
        <MarkedText parts={note}>{(words, key) => <NoteText key={key} numberOfLines={LINES.note}>{words}</NoteText>}</MarkedText>
      </View>
    </Pressable>
  );
}
