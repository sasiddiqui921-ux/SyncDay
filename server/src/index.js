require('dotenv').config({ quiet: true });
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const { MONGODB_URI, JWT_SECRET, PORT = 4000 } = process.env;
if (!MONGODB_URI || !JWT_SECRET) {
  console.error('Missing MONGODB_URI or JWT_SECRET. Copy .env.example to .env and fill it in.');
  process.exit(1);
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

app.get('/api/health', (req, res) => res.json({ ok: true, time: Date.now() }));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/events', require('./routes/events'));

app.use((req, res) => res.status(404).json({ error: 'Not found' }));
// Express 5 forwards errors thrown in async handlers here.
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.status ? err.message : 'Server error' });
});

mongoose
  // dbName overrides any database name in the URI, so data never lands in Atlas's default "test" db.
  .connect(MONGODB_URI, { dbName: process.env.MONGODB_DB || 'calendar_app' })
  .then(() => {
    // 0.0.0.0 so a phone on the same Wi-Fi can reach this computer.
    app.listen(PORT, '0.0.0.0', () => console.log(`API listening on http://0.0.0.0:${PORT}`));
  })
  .catch((err) => {
    console.error('Could not connect to MongoDB:', err.message);
    process.exit(1);
  });
