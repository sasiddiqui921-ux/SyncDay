// Creates a demo account with sample events (dates relative to today).
// Usage: npm run seed            -> demo@calendar.app / demo123
// Running it again resets the demo account's events.
require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../src/models/User');
const Event = require('../src/models/Event');

const EMAIL = process.env.SEED_EMAIL || 'demo@calendar.app';
const PASSWORD = process.env.SEED_PASSWORD || 'demo123';

const pad = (n) => String(n).padStart(2, '0');
const day = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const thisYear = new Date().getFullYear();

const C = { work: '#4F7CFF', personal: '#8B5CF6', birthday: '#EC4899', health: '#10B981', other: '#F59E0B' };

const samples = [
  { title: 'Team stand-up', category: 'work', date: day(-14), startTime: '09:30', endTime: '09:45', reminders: [5],
    recurrence: { freq: 'weekly', interval: 1, byWeekday: [1, 2, 3, 4, 5], until: null }, tags: ['team'] },
  { title: 'Gym — strength', category: 'health', date: day(-10), startTime: '07:00', endTime: '08:00', reminders: [30],
    recurrence: { freq: 'weekly', interval: 1, byWeekday: [1, 4], until: null }, tags: ['gym'], description: 'Squats, bench, rows' },
  { title: 'Sprint review', category: 'work', date: day(1), startTime: '15:00', endTime: '16:00', reminders: [1440, 30], priority: 'high',
    recurrence: { freq: 'weekly', interval: 2, byWeekday: [], until: null }, tags: ['team', 'project-x'] },
  { title: 'Submit project report', type: 'task', category: 'work', date: day(2), startTime: '17:00', endTime: '17:30', priority: 'high',
    reminders: [1440, 60], tags: ['project-x'], description: 'Send PDF to the manager' },
  { title: 'Dentist appointment', category: 'health', date: day(4), startTime: '11:00', endTime: '11:45', reminders: [1440, 60],
    description: 'Dr. Mehta, bring insurance card' },
  { title: "Mom's birthday", category: 'birthday', date: `${thisYear}-12-20`, allDay: true, reminders: [10080, 1440],
    recurrence: { freq: 'yearly', interval: 1, byWeekday: [], until: null }, tags: ['family'], color: C.birthday },
  { title: 'Dinner with friends', category: 'personal', date: day(3), startTime: '19:30', endTime: '22:00', reminders: [120], tags: ['friends'] },
  { title: 'Buy groceries', type: 'task', category: 'personal', date: day(0), startTime: '18:00', endTime: '18:30', priority: 'low',
    reminders: [0], description: 'Milk, eggs, bread, vegetables' },
  { title: 'Pay rent', type: 'task', category: 'other', date: `${thisYear}-12-01`, allDay: true, priority: 'high', reminders: [1440],
    recurrence: { freq: 'monthly', interval: 1, byWeekday: [], until: null }, completedDates: [`${thisYear}-12-01`] },
  { title: 'Read 30 minutes', type: 'task', category: 'personal', date: day(-5), startTime: '21:30', endTime: '22:00', priority: 'low',
    reminders: [0], recurrence: { freq: 'daily', interval: 1, byWeekday: [], until: null }, completedDates: [day(-2), day(-1)], tags: ['habit'] },
  { title: 'Yoga class', category: 'health', date: day(-6), startTime: '18:30', endTime: '19:30', reminders: [60],
    recurrence: { freq: 'weekly', interval: 1, byWeekday: [6], until: day(60) } },
  { title: 'Christmas', category: 'other', date: `${thisYear}-12-25`, allDay: true, reminders: [1440],
    recurrence: { freq: 'yearly', interval: 1, byWeekday: [], until: null }, tags: ['holiday'] },
  { title: 'Client call — Acme', category: 'work', date: day(7), startTime: '10:00', endTime: '11:00', priority: 'high', reminders: [1440, 15],
    tags: ['client'], description: 'Discuss Q1 contract renewal' },
  { title: 'Annual health check-up', category: 'health', date: day(18), startTime: '08:30', endTime: '10:00', reminders: [2880, 60],
    description: 'Fasting required' },
  { title: "Rahul's birthday", category: 'birthday', date: day(9), allDay: true, reminders: [1440],
    recurrence: { freq: 'yearly', interval: 1, byWeekday: [], until: null }, tags: ['friends'] },
];

(async () => {
  await mongoose.connect(process.env.MONGODB_URI, { dbName: process.env.MONGODB_DB || 'calendar_app' });
  let user = await User.findOne({ email: EMAIL });
  if (!user) user = await User.create({ name: 'Demo User', email: EMAIL, passwordHash: await bcrypt.hash(PASSWORD, 10) });
  await Event.deleteMany({ user: user._id });

  const now = Date.now();
  await Event.insertMany(
    samples.map((s, i) => ({
      type: 'event', allDay: false, startTime: '09:00', endTime: '10:00', priority: 'medium', tags: [],
      exdates: [], completedDates: [], recurrence: null, description: '',
      color: C[s.category], ...s,
      user: user._id, id: `seed${i.toString(36)}${now.toString(36)}`, deleted: false, updatedAt: now, serverUpdatedAt: now,
    }))
  );
  console.log(`Seeded ${samples.length} events for ${EMAIL} (password: ${PASSWORD})`);
  await mongoose.disconnect();
})().catch((e) => {
  console.error('Seed failed:', e.message);
  process.exit(1);
});
