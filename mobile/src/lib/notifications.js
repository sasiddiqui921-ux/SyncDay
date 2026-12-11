import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { occurrencesInRange, isDone } from './recurrence';
import { todayStr, addDays, timeToDate, formatTime } from './dates';

export const CHANNEL_ID = 'reminders';
export const CATEGORY_ID = 'eventReminder'; // no ':' or '-' allowed
export const SNOOZE_MINUTES = 10;
export const ALL_DAY_REMINDER_TIME = '09:00';

// iOS keeps at most 64 pending local notifications, so we only schedule the
// nearest ones and refresh the list whenever events change or the app opens.
const MAX_SCHEDULED = 50;
const WINDOW_DAYS = 60;

export const REMINDER_PRESETS = [0, 5, 15, 30, 60, 120, 1440, 2880, 10080];

export function reminderLabel(min) {
  if (min === 0) return 'At start';
  if (min % 10080 === 0) return `${min / 10080} week${min > 10080 ? 's' : ''} before`;
  if (min % 1440 === 0) return `${min / 1440} day${min > 1440 ? 's' : ''} before`;
  if (min % 60 === 0) return `${min / 60} hour${min > 60 ? 's' : ''} before`;
  return `${min} min before`;
}

// Show banners even while the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** Creates the Android channel and the Snooze / Done buttons, then asks for permission. */
export async function setupNotifications() {
  if (Platform.OS === 'web') return false;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Event reminders',
      // eslint-disable-next-line import/namespace -- re-exported via `export *`; the linter can't follow it
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#4F7CFF',
    });
  }
  try {
    // opensAppToForeground: true makes the buttons work reliably in Expo Go, even when
    // the app was closed: the app opens briefly, handles the action, and you can go back.
    await Notifications.setNotificationCategoryAsync(CATEGORY_ID, [
      { identifier: 'snooze', buttonTitle: `Snooze ${SNOOZE_MINUTES} min`, options: { opensAppToForeground: true } },
      { identifier: 'done', buttonTitle: 'Mark as done', options: { opensAppToForeground: true } },
    ]);
  } catch (e) {
    console.warn('Notification actions unavailable:', e.message);
  }
  return ensurePermission();
}

export async function ensurePermission() {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

function buildContent(ev, date, minutesBefore) {
  const when = ev.allDay ? 'All day' : formatTime(ev.startTime);
  const lead = minutesBefore === 0 ? 'Now' : reminderLabel(minutesBefore).replace(' before', '');
  return {
    title: `${ev.type === 'task' ? 'Task: ' : ''}${ev.title || 'Untitled'}`,
    body: minutesBefore === 0 ? `Starting now · ${when}` : `In ${lead} · ${when}`,
    data: { kind: 'reminder', eventId: ev.id, date },
    categoryIdentifier: CATEGORY_ID,
    sound: true,
  };
}

async function doReschedule(events) {
  if (Platform.OS === 'web') return;
  const granted = (await Notifications.getPermissionsAsync()).granted;
  if (!granted) return;

  // Cancel our previously scheduled reminders, but keep pending snoozes.
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((n) => n.content?.data?.kind === 'reminder')
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier))
  );

  const now = Date.now();
  const horizon = now + WINDOW_DAYS * 86400000;
  const today = todayStr();
  const lastDay = addDays(today, WINDOW_DAYS + 8); // reminders can be up to a week+ early
  const items = [];

  for (const ev of events) {
    if (ev.deleted || !ev.reminders?.length) continue;
    for (const date of occurrencesInRange(ev, today, lastDay)) {
      if (ev.type === 'task' && isDone(ev, date)) continue;
      const start = timeToDate(date, ev.allDay ? ALL_DAY_REMINDER_TIME : ev.startTime).getTime();
      for (const min of ev.reminders) {
        const at = start - min * 60000;
        if (at > now + 5000 && at < horizon) items.push({ ev, date, min, at });
      }
    }
  }

  items.sort((a, b) => a.at - b.at);
  for (const { ev, date, min, at } of items.slice(0, MAX_SCHEDULED)) {
    await Notifications.scheduleNotificationAsync({
      content: buildContent(ev, date, min),
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(at), channelId: CHANNEL_ID },
    });
  }
}

// Calls are queued so two quick edits can't interleave and create duplicates.
let queue = Promise.resolve();
export function rescheduleReminders(events) {
  queue = queue.then(() => doReschedule(events)).catch((e) => console.warn('Reschedule failed:', e.message));
  return queue;
}

export async function snooze(notification) {
  const { title, body, data } = notification.request.content;
  await Notifications.scheduleNotificationAsync({
    content: { title, body: `Snoozed · ${body}`, data: { ...data, kind: 'snooze' }, categoryIdentifier: CATEGORY_ID, sound: true },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: SNOOZE_MINUTES * 60,
      channelId: CHANNEL_ID,
    },
  });
}

export async function sendTestNotification() {
  if (!(await ensurePermission())) return false;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Test reminder',
      body: 'Try the Snooze and Mark as done buttons.',
      data: { kind: 'test' },
      categoryIdentifier: CATEGORY_ID,
      sound: true,
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, channelId: CHANNEL_ID },
  });
  return true;
}

export async function countScheduled() {
  if (Platform.OS === 'web') return 0;
  return (await Notifications.getAllScheduledNotificationsAsync()).length;
}
