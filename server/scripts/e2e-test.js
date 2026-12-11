// End-to-end test of the app <-> API flows against the running server.
// Start the server first (npm start), then: npm run test:e2e
// It simulates two phones using the same sync/merge rules as mobile/src/context/EventsContext.js,
// creates a throwaway account, and deletes it again at the end.
require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const User = require('../src/models/User');
const Event = require('../src/models/Event');

const API = process.env.E2E_API_URL || `http://127.0.0.1:${process.env.PORT || 4000}/api`;
let failures = 0;
const check = (name, cond, extra = '') => {
  if (!cond) failures++;
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${!cond && extra ? `  -> ${extra}` : ''}`);
};

async function call(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}

// A minimal "phone": local store + dirty set + sync, mirroring EventsContext.
class Phone {
  constructor(name) { this.name = name; this.events = {}; this.dirty = {}; this.lastSync = 0; this.online = true; this.token = null; }
  save(ev) {
    const prev = this.events[ev.id];
    this.events[ev.id] = { ...prev, ...ev, deleted: false, updatedAt: Math.max(Date.now(), (prev?.updatedAt || 0) + 1) };
    this.dirty[ev.id] = true;
  }
  update(id, patch) {
    const cur = this.events[id];
    this.events[id] = { ...cur, ...patch, updatedAt: Math.max(Date.now(), cur.updatedAt + 1) };
    this.dirty[id] = true;
  }
  visible() { return Object.values(this.events).filter((e) => !e.deleted); }
  async sync() {
    if (!this.online) return 'offline';
    const changes = Object.keys(this.dirty).map((id) => this.events[id]);
    const { status, data } = await call('/events/sync', { method: 'POST', token: this.token, body: { since: this.lastSync, changes } });
    if (status !== 200) throw new Error(`${this.name} sync failed: ${status} ${data.error}`);
    for (const c of changes) if (this.events[c.id]?.updatedAt === c.updatedAt) delete this.dirty[c.id];
    for (const r of data.events) {
      const l = this.events[r.id];
      if (!l || r.updatedAt >= l.updatedAt) { this.events[r.id] = r; delete this.dirty[r.id]; }
    }
    for (const id of Object.keys(this.events)) if (this.events[id].deleted && !this.dirty[id]) delete this.events[id];
    this.lastSync = data.serverTime;
    return 'ok';
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  console.log(`API: ${API}\n`);
  const health = await call('/health').catch(() => null);
  if (!health || health.status !== 200) {
    console.error('Server is not reachable. Start it with "npm start" first.');
    process.exit(1);
  }
  check('health endpoint', true);

  const email = `e2e-${Date.now()}@test.local`;
  const password = 'secret123';

  // --- Login screen ---
  let r = await call('/auth/register', { method: 'POST', body: { name: 'E2E', email, password: '123' } });
  check('sign up rejects short password', r.status === 400, r.data.error);
  r = await call('/auth/register', { method: 'POST', body: { name: 'E2E', email: 'not-an-email', password } });
  check('sign up rejects bad email', r.status === 400, r.data.error);
  r = await call('/auth/register', { method: 'POST', body: { name: 'E2E Tester', email, password } });
  check('sign up creates account', r.status === 201 && r.data.token, JSON.stringify(r.data));
  r = await call('/auth/register', { method: 'POST', body: { email: email.toUpperCase(), password } });
  check('same email (any case) cannot sign up twice', r.status === 409);
  r = await call('/auth/login', { method: 'POST', body: { email, password: 'wrong' } });
  check('wrong password is refused', r.status === 401);
  r = await call('/auth/login', { method: 'POST', body: { email: ` ${email.toUpperCase()} `, password } });
  check('log in (email case/spaces ignored)', r.status === 200 && r.data.user.email === email);
  const token = r.data.token;
  r = await call('/auth/me', { token });
  check('saved session is valid (/auth/me)', r.status === 200 && !r.data.user.passwordHash);
  r = await call('/auth/me', { token: 'garbage' });
  check('bad token -> 401 (app logs out)', r.status === 401);

  const phoneA = new Phone('Phone A');
  const phoneB = new Phone('Phone B');
  phoneA.token = phoneB.token = token;

  // --- Create events on phone A ---
  phoneA.save({ id: 'ev-gym', type: 'event', title: 'Gym', date: '2026-12-14', startTime: '07:00', endTime: '08:00', category: 'health',
    color: '#10B981', priority: 'medium', tags: ['gym'], reminders: [1440, 30],
    recurrence: { freq: 'weekly', interval: 1, byWeekday: [1, 4], until: null }, exdates: [], completedDates: [] });
  phoneA.save({ id: 'ev-report', type: 'task', title: 'Submit report', date: '2026-12-15', allDay: true, category: 'work',
    color: '#4F7CFF', priority: 'high', tags: ['project-x'], reminders: [60], recurrence: null, exdates: [], completedDates: [] });
  await phoneA.sync();
  check('phone A uploads new events', Object.keys(phoneA.dirty).length === 0);

  // --- Log in on phone B ---
  await phoneB.sync();
  const gymB = phoneB.events['ev-gym'];
  check('phone B receives both events', phoneB.visible().length === 2);
  check('all fields survive the round trip',
    gymB && gymB.recurrence.byWeekday.join() === '1,4' && gymB.reminders.join() === '1440,30' && gymB.tags[0] === 'gym' && gymB.color === '#10B981');

  // --- Edit on B, see it on A ---
  await sleep(5);
  phoneB.update('ev-gym', { title: 'Gym (legs)', startTime: '06:30' });
  phoneB.update('ev-report', { completedDates: ['2026-12-15'] });
  await phoneB.sync();
  await phoneA.sync();
  check('edit on B shows on A', phoneA.events['ev-gym'].title === 'Gym (legs)' && phoneA.events['ev-gym'].startTime === '06:30');
  check('task done on B shows done on A', phoneA.events['ev-report'].completedDates.includes('2026-12-15'));

  // --- Delete one occurrence of a repeating event ---
  phoneA.update('ev-gym', { exdates: ['2026-12-17'] });
  await phoneA.sync(); await phoneB.sync();
  check('"delete only this one" syncs (exdates)', phoneB.events['ev-gym'].exdates.includes('2026-12-17'));

  // --- Offline on A: changes queue, then upload when back online ---
  phoneA.online = false;
  phoneA.save({ id: 'ev-offline', type: 'event', title: 'Created offline', date: '2026-12-20', startTime: '10:00', endTime: '11:00',
    category: 'personal', color: '#8B5CF6', priority: 'low', tags: [], reminders: [], recurrence: null, exdates: [], completedDates: [] });
  check('offline: sync is skipped', (await phoneA.sync()) === 'offline');
  check('offline: change is queued', phoneA.dirty['ev-offline'] === true);
  await phoneB.sync();
  check('offline change not on B yet', !phoneB.events['ev-offline']);
  phoneA.online = true;
  await phoneA.sync(); await phoneB.sync();
  check('back online: queued change reaches B', phoneB.events['ev-offline']?.title === 'Created offline');

  // --- Conflict: both edit the same event, newest wins ---
  phoneA.update('ev-report', { title: 'Report (A edit)' });
  await sleep(20);
  phoneB.update('ev-report', { title: 'Report (B edit, newer)' });
  await phoneB.sync(); await phoneA.sync(); await phoneB.sync();
  check('conflict: newest edit wins on both phones',
    phoneA.events['ev-report'].title === 'Report (B edit, newer)' && phoneB.events['ev-report'].title === 'Report (B edit, newer)',
    `A="${phoneA.events['ev-report'].title}" B="${phoneB.events['ev-report'].title}"`);

  // --- Delete the whole event on B, gone from A ---
  phoneB.update('ev-offline', { deleted: true });
  await phoneB.sync(); await phoneA.sync();
  check('delete on B removes it from A', !phoneA.events['ev-offline'] && phoneA.visible().length === 2);
  r = await call('/events', { token });
  check('server list hides deleted events', r.data.events.length === 2);

  // --- Fresh install / third phone gets the current state only ---
  const phoneC = new Phone('Phone C'); phoneC.token = token;
  await phoneC.sync();
  check('new phone gets current events, no deleted ones', phoneC.visible().length === 2 && !phoneC.events['ev-offline']);

  // --- Privacy: another user can't see these ---
  const other = await call('/auth/register', { method: 'POST', body: { email: `other-${email}`, password } });
  const phoneX = new Phone('Other user'); phoneX.token = other.data.token;
  await phoneX.sync();
  check("another account can't see this user's events", phoneX.visible().length === 0);

  // --- Clean up the throwaway accounts ---
  await mongoose.connect(process.env.MONGODB_URI, { dbName: process.env.MONGODB_DB || 'calendar_app' });
  const users = await User.find({ email: { $in: [email, `other-${email}`] } });
  await Event.deleteMany({ user: { $in: users.map((u) => u._id) } });
  await User.deleteMany({ _id: { $in: users.map((u) => u._id) } });
  await mongoose.disconnect();
  console.log('\nTest accounts removed.');

  console.log(failures ? `\n${failures} check(s) FAILED` : '\nAll checks passed');
  process.exit(failures ? 1 : 0);
})().catch((e) => {
  console.error('E2E run crashed:', e.message);
  process.exit(1);
});
