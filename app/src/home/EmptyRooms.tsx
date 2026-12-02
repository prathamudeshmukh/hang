import { Link } from 'expo-router';
import { Pressable, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { calmLayout } from '@/motion/calm';
import { NameText, NoteText } from '@/theme/Text';
import { useTheme } from '@/theme/theme';
import { ROOM_COPY, roomLabel } from './homeCopy';
import type { EmptyRoom } from './homeLists';
import { NewRoom } from './NewRoom';
import { useRoomTileStyles } from './roomTileStyles';

type EmptyRoomsProps = {
  readonly rooms: readonly EmptyRoom[];
  /** Whether ＋ New room's name field is focused, so Home moves for its keyboard and no other (#111). */
  readonly onNaming: (naming: boolean) => void;
};

/**
 * Under the tiles (#117): the rooms with nothing in them yet, as names you can still open, then ＋ New room. With no
 * empty room, only the pill. Each name keeps its key, so a room made here rolls in before the pill.
 */
export function EmptyRooms({ rooms, onNaming }: EmptyRoomsProps) {
  const styles = useRoomTileStyles();
  const { color } = useTheme();
  return (
    <View style={styles.empties}>
      {rooms.length > 0 ? <NoteText>{ROOM_COPY.nothingYet}</NoteText> : null}
      {rooms.length > 0 ? (
        <View style={styles.names}>
          {rooms.map(({ id, name }, at) => (
            // The dot goes with the name before it: a wrapped line ends "Gardening ·", the next starts on a name.
            <Animated.View key={id} layout={calmLayout()} style={styles.emptyRoom}>
              <Link href={{ pathname: '/collection/[id]', params: { id } }} asChild>
                <Pressable accessibilityRole="link" accessibilityLabel={roomLabel(name, 0)} android_ripple={{ color: color.ripple }} style={styles.emptyName}>
                  <NameText token="titleS" color="ink2">{name}</NameText>
                </Pressable>
              </Link>
              {at < rooms.length - 1 ? <NoteText accessible={false}>·</NoteText> : null}
            </Animated.View>
          ))}
        </View>
      ) : null}
      <NewRoom onNaming={onNaming} />
    </View>
  );
}
