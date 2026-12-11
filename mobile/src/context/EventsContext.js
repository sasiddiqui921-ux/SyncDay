import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { useAuth } from './AuthContext';
import { request } from '../lib/api';
import { rescheduleReminders } from '../lib/notifications';

// Offline-first store:
// - every change is saved on the phone immediately and its id is added to `dirty`
// - sync() pushes dirty events and pulls changes made on other phones
// - it runs on start, after edits, when the internet comes back, and when the app is reopened

const EMPTY = { events: {}, dirty: {}, lastSync: 0 };
const storageKey = (account) => `events:v1:${account}`;
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

export const EVENT_DEFAULTS = {
  type: 'event',
  title: '',
  description: '',
  allDay: false,
  startTime: '09:00',
  endTime: '10:00',
  category: 'personal',
  color: '#8B5CF6',
  priority: 'medium',
  tags: [],
  reminders: [30],
  recurrence: null,
  exdates: [],
  completedDates: [],
};

const EventsContext = createContext(null);

export function EventsProvider({ children }) {
  const { status, token, accountKey, signOut } = useAuth();
  const [store, setStore] = useState(EMPTY);
  const [ready, setReady] = useState(false);
  const [online, setOnline] = useState(true);
  const [syncState, setSyncState] = useState({ syncing: false, error: null, lastSyncedAt: null });
  const [categoryFilter, setCategoryFilter] = useState([]); // empty = show all

  const storeRef = useRef(EMPTY);
  const accountRef = useRef(accountKey);
  const readyRef = useRef(false);
  const syncingRef = useRef(false);
  const syncTimer = useRef(null);
  const syncRef = useRef(() => {});

  const commit = useCallback((updater) => {
    if (!readyRef.current) return;
    const next = updater(storeRef.current);
    storeRef.current = next;
    setStore(next);
    AsyncStorage.setItem(storageKey(accountRef.current), JSON.stringify(next)).catch((e) =>
      console.warn('Saving events failed:', e.message)
    );
  }, []);

  // Load this account's local data whenever the account changes.
  useEffect(() => {
    if (status === 'loading') return;
    let cancelled = false;
    accountRef.current = accountKey;
    readyRef.current = false;
    setReady(false);
    const load = async () => {
      const raw = await AsyncStorage.getItem(storageKey(accountKey));
      let loaded = raw ? JSON.parse(raw) : EMPTY;
      // Events made before logging in move into the account and get uploaded.
      if (status === 'signedIn') {
        const guestRaw = await AsyncStorage.getItem(storageKey('guest'));
        const guest = guestRaw ? JSON.parse(guestRaw) : null;
        const ids = guest ? Object.keys(guest.events) : [];
        if (ids.length) {
          loaded = {
            ...loaded,
            events: { ...loaded.events, ...guest.events },
            dirty: { ...loaded.dirty, ...Object.fromEntries(ids.map((i) => [i, true])) },
          };
          await AsyncStorage.setItem(storageKey(accountKey), JSON.stringify(loaded));
          await AsyncStorage.removeItem(storageKey('guest'));
        }
      }
      return loaded;
    };
    load()
      .catch(() => EMPTY)
      .then((loaded) => {
        if (cancelled) return;
        storeRef.current = loaded;
        setStore(loaded);
        readyRef.current = true;
        setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [status, accountKey]);

  const sync = useCallback(async () => {
    if (status !== 'signedIn' || !token || !readyRef.current || syncingRef.current) return;
    const net = await NetInfo.fetch();
    if (net.isConnected === false) return;

    syncingRef.current = true;
    setSyncState((s) => ({ ...s, syncing: true }));
    const account = accountRef.current;
    try {
      const snapshot = storeRef.current;
      const changes = Object.keys(snapshot.dirty).map((id) => snapshot.events[id]).filter(Boolean);
      const res = await request('/events/sync', {
        method: 'POST',
        token,
        body: { since: snapshot.lastSync, changes },
      });
      if (accountRef.current !== account) return; // switched account mid-sync

      commit((s) => {
        const events = { ...s.events };
        const dirty = { ...s.dirty };
        // Pushed and not edited again meanwhile -> no longer dirty.
        for (const c of changes) if (events[c.id]?.updatedAt === c.updatedAt) delete dirty[c.id];
        // Newest version wins.
        for (const remote of res.events) {
          const local = events[remote.id];
          if (!local || remote.updatedAt >= local.updatedAt) {
            events[remote.id] = { ...EVENT_DEFAULTS, ...remote };
            delete dirty[remote.id];
          }
        }
        // Deletes that the server knows about can be forgotten locally.
        for (const id of Object.keys(events)) if (events[id].deleted && !dirty[id]) delete events[id];
        return { events, dirty, lastSync: res.serverTime };
      });
      setSyncState({ syncing: false, error: null, lastSyncedAt: Date.now() });
    } catch (e) {
      setSyncState((s) => ({ ...s, syncing: false, error: e.message }));
      if (e.status === 401) signOut();
    } finally {
      syncingRef.current = false;
      setSyncState((s) => (s.syncing ? { ...s, syncing: false } : s));
    }
  }, [status, token, commit, signOut]);

  syncRef.current = sync;

  const scheduleSync = useCallback(() => {
    clearTimeout(syncTimer.current);
    syncTimer.current = setTimeout(() => syncRef.current(), 1500);
  }, []);

  // Sync triggers: start, reconnect, app foreground, and every minute.
  useEffect(() => {
    if (!ready || status !== 'signedIn') return;
    syncRef.current();
    const netSub = NetInfo.addEventListener((s) => {
      setOnline(s.isConnected !== false);
      if (s.isConnected) syncRef.current();
    });
    const appSub = AppState.addEventListener('change', (st) => st === 'active' && syncRef.current());
    const interval = setInterval(() => syncRef.current(), 60000);
    return () => {
      netSub();
      appSub.remove();
      clearInterval(interval);
      clearTimeout(syncTimer.current);
    };
  }, [ready, status]);

  // Guests still need the online indicator.
  useEffect(() => {
    if (status === 'signedIn') return;
    return NetInfo.addEventListener((s) => setOnline(s.isConnected !== false));
  }, [status]);

  const list = useMemo(() => Object.values(store.events).filter((e) => !e.deleted), [store.events]);

  // Keep scheduled reminders in step with the events.
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => rescheduleReminders(list), 800);
    return () => clearTimeout(t);
  }, [list, ready]);

  const update = useCallback(
    (id, change) => {
      const current = storeRef.current.events[id];
      if (!current) return null;
      const next = { ...current, ...change(current), updatedAt: Math.max(Date.now(), current.updatedAt + 1) };
      commit((s) => ({ ...s, events: { ...s.events, [id]: next }, dirty: { ...s.dirty, [id]: true } }));
      scheduleSync();
      return next;
    },
    [commit, scheduleSync]
  );

  const saveEvent = useCallback(
    (data) => {
      const id = data.id || newId();
      const previous = storeRef.current.events[id];
      const event = {
        ...EVENT_DEFAULTS,
        ...previous,
        ...data,
        id,
        deleted: false,
        updatedAt: Math.max(Date.now(), (previous?.updatedAt || 0) + 1),
      };
      commit((s) => ({ ...s, events: { ...s.events, [id]: event }, dirty: { ...s.dirty, [id]: true } }));
      scheduleSync();
      return event;
    },
    [commit, scheduleSync]
  );

  const deleteEvent = useCallback((id) => update(id, () => ({ deleted: true })), [update]);

  const skipOccurrence = useCallback(
    (id, date) => update(id, (ev) => ({ exdates: [...new Set([...(ev.exdates || []), date])] })),
    [update]
  );

  const setDone = useCallback(
    (id, date, done) =>
      update(id, (ev) => {
        const set = new Set(ev.completedDates || []);
        if (done) set.add(date);
        else set.delete(date);
        return { completedDates: [...set] };
      }),
    [update]
  );

  const getEvent = useCallback((id) => {
    const ev = storeRef.current.events[id];
    return ev && !ev.deleted ? ev : null;
  }, []);

  const value = useMemo(
    () => ({
      ready,
      events: list,
      getEvent,
      saveEvent,
      deleteEvent,
      skipOccurrence,
      setDone,
      sync,
      online,
      syncState,
      pendingCount: Object.keys(store.dirty).length,
      canSync: status === 'signedIn',
      categoryFilter,
      setCategoryFilter,
      filterEvents: (evs) => (categoryFilter.length ? evs.filter((e) => categoryFilter.includes(e.category)) : evs),
    }),
    [ready, list, getEvent, saveEvent, deleteEvent, skipOccurrence, setDone, sync, online, syncState, store.dirty, status, categoryFilter]
  );

  return <EventsContext.Provider value={value}>{children}</EventsContext.Provider>;
}

export const useEvents = () => useContext(EventsContext);
