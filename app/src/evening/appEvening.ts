import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { AppState, Linking } from 'react-native';
import { z } from 'zod';
import { db } from '@/db/client';
import { appItems, appUpNextStore } from '@/home/appListSources';
import { createEvening, type Notifier, type ScheduledNote } from './evening';
import { EVENING_COPY } from './eveningCopy';
import { createEveningStore } from './eveningStore';
import { createTapInbox } from './eveningTap';

/** The only file that touches expo-notifications (#124); everything else is plain TS with this as its port. */
const CHANNEL_ID = 'evening';

const warn = (message: string) => console.warn(message);

const content = ({ title, body, itemId }: ScheduledNote): Notifications.NotificationContentInput => ({ title, body, data: { itemId } });

const notifier: Notifier = {
  allowed: async () => (await Notifications.getPermissionsAsync()).granted,
  async ask() {
    const { canAskAgain } = await Notifications.getPermissionsAsync();
    // Android said no for good: only its own settings can let Hang notify now.
    if (!canAskAgain) {
      await Linking.openSettings();
      return false;
    }
    return (await Notifications.requestPermissionsAsync()).granted;
  },
  async replaceAll(notes) {
    await Notifications.cancelAllScheduledNotificationsAsync();
    await Promise.all(notes.map((note) =>
      Notifications.scheduleNotificationAsync({
        identifier: note.id,
        content: content(note),
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: note.at, channelId: CHANNEL_ID },
      }),
    ));
  },
  async show(note) {
    await Notifications.scheduleNotificationAsync({ identifier: note.id, content: content(note), trigger: { channelId: CHANNEL_ID } });
  },
};

export const evening = createEvening({
  store: createEveningStore(db),
  upNext: appUpNextStore,
  items: appItems,
  notifier,
  now: () => new Date(),
  warn,
});

/** Tapped notes, for Up next to open. */
export const eveningTaps = createTapInbox(Date.now);

// A note's data comes back from Android: read it as untrusted.
const tappedNote = z.object({ itemId: z.string().min(1) });

function onTap(response: Notifications.NotificationResponse | null): void {
  if (!response) return;
  const parsed = tappedNote.safeParse(response.notification.request.content.data);
  if (parsed.success) eveningTaps.put(parsed.data.itemId);
  else warn('[evening] a tapped note named no item');
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

/**
 * While someone is signed in (the database is ready by then): the channel, taps (one that launched Hang included), and
 * a reschedule now and on every return to the foreground. Sync reschedules too (`appSession`).
 */
export function startEvening(): () => void {
  void Notifications.setNotificationChannelAsync(CHANNEL_ID, { name: EVENING_COPY.channel, importance: AndroidImportance.DEFAULT })
    .catch((error: unknown) => warn(`[evening] channel: ${String(error)}`));
  onTap(Notifications.getLastNotificationResponse());
  Notifications.clearLastNotificationResponse();
  const taps = Notifications.addNotificationResponseReceivedListener((response) => {
    onTap(response);
    Notifications.clearLastNotificationResponse();
  });
  const foreground = AppState.addEventListener('change', (state) => {
    if (state === 'active') void evening.reschedule();
  });
  void evening.reschedule();
  return () => {
    taps.remove();
    foreground.remove();
  };
}
