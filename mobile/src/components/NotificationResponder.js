import { useCallback, useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEvents } from '../context/EventsContext';
import { setupNotifications, snooze } from '../lib/notifications';

/** Handles taps and the Snooze / Mark as done buttons on reminders. Renders nothing. */
export default function NotificationResponder() {
  const { ready, setDone, getEvent } = useEvents();
  const router = useRouter();
  const handled = useRef(new Set());

  useEffect(() => {
    setupNotifications().catch((e) => console.warn('Notification setup failed:', e.message));
  }, []);

  const handle = useCallback(
    async (response) => {
      const { notification, actionIdentifier } = response;
      const key = `${notification.request.identifier}:${actionIdentifier}:${notification.date}`;
      if (handled.current.has(key)) return;
      handled.current.add(key);

      const data = notification.request.content.data || {};
      if (actionIdentifier === 'snooze') {
        await snooze(notification);
      } else if (actionIdentifier === 'done') {
        if (data.eventId && getEvent(data.eventId)) setDone(data.eventId, data.date, true);
      } else if (data.eventId && getEvent(data.eventId)) {
        router.push({ pathname: '/event/[id]', params: { id: data.eventId, date: data.date } });
      }
      Notifications.dismissNotificationAsync(notification.request.identifier).catch(() => {});
      Notifications.clearLastNotificationResponseAsync().catch(() => {});
    },
    [getEvent, setDone, router]
  );

  useEffect(() => {
    if (!ready || Platform.OS === 'web') return;
    // The app may have been opened from a notification while it was closed.
    Notifications.getLastNotificationResponseAsync().then((r) => r && handle(r));
    const sub = Notifications.addNotificationResponseReceivedListener(handle);
    return () => sub.remove();
  }, [ready, handle]);

  return null;
}
