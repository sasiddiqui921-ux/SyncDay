const router = require('express').Router();
const Event = require('../models/Event');
const requireAuth = require('../middleware/auth');

router.use(requireAuth);

const toClient = (doc) => {
  const { _id, user, serverUpdatedAt, ...rest } = doc;
  return rest;
};

// All events (without tombstones). Handy for debugging in a browser/Postman.
router.get('/', async (req, res) => {
  const events = await Event.find({ user: req.userId, deleted: false }).lean();
  res.json({ events: events.map(toClient) });
});

// One round trip sync:
//   body: { since: <serverTime from last sync, 0 the first time>, changes: [event, ...] }
//   1. push: each change is saved unless the server already has a newer version (last write wins)
//   2. pull: return everything that changed on the server since `since`
router.post('/sync', async (req, res) => {
  const { since = 0, changes = [] } = req.body || {};
  if (!Array.isArray(changes)) return res.status(400).json({ error: 'changes must be an array' });

  const now = Date.now();
  for (const change of changes) {
    if (!change || typeof change.id !== 'string' || typeof change.updatedAt !== 'number') continue;

    const data = {};
    for (const key of Event.EDITABLE_FIELDS) if (key in change) data[key] = change[key];

    const existing = await Event.findOne({ user: req.userId, id: change.id }, { updatedAt: 1 }).lean();
    if (existing && existing.updatedAt > change.updatedAt) continue; // server copy is newer

    await Event.updateOne(
      { user: req.userId, id: change.id },
      { $set: { ...data, serverUpdatedAt: now } },
      { upsert: true, runValidators: true }
    );
  }

  const changed = await Event.find({
    user: req.userId,
    serverUpdatedAt: { $gt: Number(since) || 0 },
  }).lean();

  // Hand back a cursor slightly in the past so a write from another phone that lands
  // during this request is not missed. Re-sent events are harmless: the phone merges
  // by updatedAt.
  res.json({ events: changed.map(toClient), serverTime: now - 5000 });
});

module.exports = router;
