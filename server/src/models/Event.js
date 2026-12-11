const { Schema, model } = require('mongoose');

// `id` is generated on the phone so events can be created offline.
// `updatedAt` is the phone's clock (ms) and decides conflicts (newest wins).
// `serverUpdatedAt` is the server's clock and lets a phone ask "what changed since X?".
// Deleted events are kept as tombstones (deleted: true) so the delete reaches other phones.
const EventSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    id: { type: String, required: true },
    type: { type: String, enum: ['event', 'task'], default: 'event' },
    title: { type: String, default: '' },
    description: { type: String, default: '' },
    date: { type: String, required: true }, // YYYY-MM-DD (first occurrence)
    allDay: { type: Boolean, default: false },
    startTime: { type: String, default: '09:00' }, // HH:mm
    endTime: { type: String, default: '10:00' },
    category: { type: String, default: 'personal' },
    color: { type: String, default: '#4F7CFF' },
    priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    tags: { type: [String], default: [] },
    reminders: { type: [Number], default: [] }, // minutes before start
    // { freq: 'daily'|'weekly'|'monthly'|'yearly', interval, byWeekday: [0-6], until: 'YYYY-MM-DD'|null }
    recurrence: { type: Schema.Types.Mixed, default: null },
    exdates: { type: [String], default: [] }, // skipped occurrences
    completedDates: { type: [String], default: [] }, // done occurrences (tasks)
    deleted: { type: Boolean, default: false },
    updatedAt: { type: Number, required: true },
    serverUpdatedAt: { type: Number, required: true },
  },
  { id: false, versionKey: false, minimize: false }
);

EventSchema.index({ user: 1, id: 1 }, { unique: true });
EventSchema.index({ user: 1, serverUpdatedAt: 1 });

EventSchema.statics.EDITABLE_FIELDS = [
  'type', 'title', 'description', 'date', 'allDay', 'startTime', 'endTime', 'category', 'color',
  'priority', 'tags', 'reminders', 'recurrence', 'exdates', 'completedDates', 'deleted', 'updatedAt',
];

module.exports = model('Event', EventSchema);
