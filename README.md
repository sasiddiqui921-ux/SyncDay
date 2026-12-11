# SyncDay

Your calendar, synced everywhere — even offline.

- `mobile/` — React Native app (Expo SDK 58, Expo Router, react-native-calendars, expo-notifications)
- `server/` — Node.js API (Express 5, Mongoose, JWT login) backed by MongoDB

A full write-up of the tech stack, features and screens is in [docs/SyncDay-Report.pdf](docs/SyncDay-Report.pdf).

## Screenshots

| Calendar | Agenda | New event |
| :---: | :---: | :---: |
| <img src="docs/screenshots/calendar.jpeg" width="230" alt="Month view with colored event dots and the selected day's events"> | <img src="docs/screenshots/agenda.jpeg" width="230" alt="Agenda grouped by Today, Tomorrow and later days"> | <img src="docs/screenshots/new-event.jpeg" width="230" alt="Event form with date, time, repeat, reminders, category and color"> |
| Month view with a colored dot per event | Upcoming events grouped by day | Repeats, several reminders, category, color |

| Search | Settings | Login |
| :---: | :---: | :---: |
| <img src="docs/screenshots/search.jpeg" width="230" alt="Search with keyword, category and date-range filters"> | <img src="docs/screenshots/settings.jpeg" width="230" alt="Settings with account, sync status, theme and reminders"> | <img src="docs/screenshots/login.jpeg" width="230" alt="Login screen with sign up and continue without account"> |
| Keyword, #tag, category and date filters | Sync status, dark mode, accent colors | Log in, sign up, or use it offline |

## Tech stack

| Layer | Technology |
| --- | --- |
| Mobile app | React Native 0.88, React 19, Expo SDK 58, Expo Router (file-based navigation) |
| Calendar UI | react-native-calendars (multi-dot month view) |
| Reminders | expo-notifications (local, scheduled, with Snooze / Done action buttons) |
| On-device storage | AsyncStorage (events, offline queue), expo-secure-store (login token) |
| Connectivity | @react-native-community/netinfo (sync when the internet returns) |
| Backend | Node.js 24, Express 5, JWT auth (jsonwebtoken), bcryptjs password hashing |
| Database | MongoDB (Atlas) via Mongoose 9 |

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

### Sample data and tests

With the server running, in a second terminal:

```bash
cd server
npm run seed       # demo account demo@syncday.app / demo123 with 15 sample events (re-run to reset)
npm run test:e2e   # 24 checks: sign up, login, two-phone sync, offline queue, conflicts, deletes, privacy
```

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
