# SyncDay

Your calendar, synced everywhere — even offline.

- `mobile/` — React Native app (Expo SDK 58, Expo Router, react-native-calendars, expo-notifications)
- `server/` — Node.js API (Express 5, Mongoose, JWT login) backed by MongoDB

## 1. Database

Pick one and put its connection string in `server/.env` as `MONGODB_URI`:

- **MongoDB Atlas (easiest, free):** create a free cluster at mongodb.com/atlas, add a database user,
  allow your IP under *Network Access*, and copy the `mongodb+srv://...` string. Add `/syncday` before the `?`.
- **Local:** install MongoDB Community Server; the default `mongodb://127.0.0.1:27017/syncday` then works.

`server/.env` was created for you with a random `JWT_SECRET`. Don't commit it.

## 2. Run the server

```bash
cd server
npm run dev        # restarts on changes (or: npm start)
```

You should see `API listening on http://0.0.0.0:4000`.
Windows may ask whether Node.js can use the network: allow it on **private networks**, or your phone can't reach it.

## 3. Run the app in Expo Go

1. Install **Expo Go** from the Play Store / App Store (it must support SDK 58, so update it if it's old).
2. Put your phone and computer on the **same Wi-Fi**.
3. Start the app:

   ```bash
   cd mobile
   npx expo start
   ```

4. Scan the QR code (Android: in Expo Go; iPhone: with the Camera app).

The app finds the server automatically at `http://<your computer's IP>:4000/api` (the same IP Expo uses).
The address is shown at the bottom of the login screen and in Settings. If it's wrong — for example
when you use `npx expo start --tunnel` or a deployed server — create `mobile/.env` with:

```
EXPO_PUBLIC_API_URL=http://192.168.1.20:4000/api
```

and restart `npx expo start`.

You can also tap **Continue without account** to use the app offline only. Events you create that way
are uploaded automatically the first time you log in.

## Features

| Feature | Where |
| --- | --- |
| Month view with colored dots per day | `mobile/src/app/(tabs)/index.js` |
| Agenda view (next 7/30/90 days, pull to sync) | `mobile/src/app/(tabs)/agenda.js` |
| Events and tasks: title, notes, date, times, all-day, category, color, priority, tags | `mobile/src/app/event/[id].js` |
| Repeats: daily / weekly on chosen days / monthly / yearly, every N, end date, delete one occurrence | `mobile/src/lib/recurrence.js` |
| Several reminders per event, fire when the app is closed | `mobile/src/lib/notifications.js` |
| Snooze 10 min / Mark as done buttons on the notification | `mobile/src/components/NotificationResponder.js` |
| Category filters, search by keyword, category and date range | `mobile/src/app/(tabs)/search.js` |
| Light / dark / system theme + accent colors | `mobile/src/context/ThemeContext.js` |
| Offline first, sync when the connection returns | `mobile/src/context/EventsContext.js`, `server/src/routes/events.js` |
| Login and cloud sync across phones | `mobile/src/context/AuthContext.js`, `server/src/routes/auth.js` |

### How sync works

Every event gets an id on the phone, so it can be created offline. Every change is saved on the phone
right away and marked *dirty*. `POST /api/events/sync` sends the dirty events and gets back everything
that changed on the server since the last sync. If two phones edit the same event, the newest edit wins
(`updatedAt`). Deleted events are kept on the server as `deleted: true` so other phones learn about the delete.
Sync runs at startup, 1.5 s after an edit, when the internet comes back, when the app reopens, and every minute.

### How recurring events work

Only the first date and a rule are stored, e.g.
`{ freq: 'weekly', interval: 1, byWeekday: [1, 4], until: null }` = every Monday and Thursday.
Occurrences are calculated for whatever range a screen shows. "Delete only this one" adds the date to
`exdates`; ticking off one occurrence of a repeating task adds it to `completedDates`.

### Reminder notes

- Local notifications work in Expo Go. (Remote *push* notifications don't, but this app doesn't need them.)
- iOS allows only 64 pending notifications, so the app schedules the next 50 reminders within 60 days and
  refreshes them whenever events change or the app opens. Open the app now and then.
- All-day events' reminders count from 9:00 AM.
- In Expo Go, the Snooze/Done buttons briefly open the app to run.

## Home screen widget (next step, needs a development build)

Widgets are native code, which Expo Go can't load. When you want one:

1. Create a development build: `npx expo install expo-dev-client`, then `npx eas-cli@latest build --profile development`
   (or `npx expo run:android` with Android Studio installed).
2. Add a widget library with a config plugin (for example `react-native-android-widget` for Android,
   or an iOS WidgetKit target via `@bacons/apple-targets`), and have it read today's events from storage.

## API

| Method | Path | Body |
| --- | --- | --- |
| POST | `/api/auth/register` | `{ name, email, password }` → `{ token, user }` |
| POST | `/api/auth/login` | `{ email, password }` → `{ token, user }` |
| GET | `/api/auth/me` | — (Bearer token) |
| GET | `/api/events` | — all non-deleted events |
| POST | `/api/events/sync` | `{ since, changes: [event] }` → `{ events, serverTime }` |
| GET | `/api/health` | — |
