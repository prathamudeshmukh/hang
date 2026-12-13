import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useHomeStyles } from '@/home/homeStyles';
import { useLiveQuery } from '@/home/useLiveQuery';
import { ActionText, NoteText } from '@/theme/Text';
import { evening } from './appEvening';
import { EVENING_COPY, eveningLine } from './eveningCopy';

const pickerValue = ({ hour, minute }: { readonly hour: number; readonly minute: number }) => {
  const today = new Date();
  return new Date(today.getFullYear(), today.getMonth(), today.getDate(), hour, minute);
};

/** Under the account line (#124): when the evening note fires, and the switch. The time opens Android's clock. */
export function EveningLine() {
  const styles = useHomeStyles();
  const prefs = useLiveQuery(() => evening.prefs(), 'evening-prefs');
  const [picking, setPicking] = useState(false);
  const { lead, time, action } = eveningLine(prefs);
  return (
    <View style={styles.footerLine}>
      <NoteText testID="evening-line">{`${lead}${time ? ' ' : ''}`}</NoteText>
      {time ? (
        <Pressable accessibilityRole="button" accessibilityHint={EVENING_COPY.timeHint} testID="evening-time" onPress={() => setPicking(true)} style={styles.footerAction}>
          <ActionText token="actionS" color="ink2">{time}</ActionText>
        </Pressable>
      ) : null}
      <NoteText>{'  ·  '}</NoteText>
      <Pressable accessibilityRole="button" testID="evening-switch" onPress={() => void (prefs.on ? evening.turnOff() : evening.turnOn())} style={styles.footerAction}>
        <ActionText token="actionS" color="ink2">{action}</ActionText>
      </Pressable>
      {picking ? (
        <DateTimePicker
          mode="time"
          value={pickerValue(prefs.time)}
          onValueChange={(_event, date) => {
            setPicking(false);
            void evening.setTime({ hour: date.getHours(), minute: date.getMinutes() });
          }}
          onDismiss={() => setPicking(false)}
        />
      ) : null}
    </View>
  );
}
