// Dates are stored as local 'YYYY-MM-DD' strings and times as 'HH:mm'.
// That keeps an event on the same calendar day no matter the timezone.

export const pad = (n) => String(n).padStart(2, '0');

export const toDateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const toTimeStr = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

export function parseDate(str) {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export const todayStr = () => toDateStr(new Date());

export function addDays(str, n) {
  const d = parseDate(str);
  d.setDate(d.getDate() + n);
  return toDateStr(d);
}

export function addMonths(str, n) {
  const d = parseDate(str);
  return toDateStr(new Date(d.getFullYear(), d.getMonth() + n, 1));
}

// Whole days since 1970-01-01, immune to daylight saving changes.
export function dayNumber(str) {
  const [y, m, d] = str.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}

export function fromDayNumber(n) {
  const d = new Date(n * 86400000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export const weekday = (str) => parseDate(str).getDay(); // 0 = Sunday

export const startOfMonth = (str) => `${str.slice(0, 7)}-01`;
export function endOfMonth(str) {
  const d = parseDate(startOfMonth(str));
  return toDateStr(new Date(d.getFullYear(), d.getMonth() + 1, 0));
}

export function timeToDate(dateStr, hhmm) {
  const d = parseDate(dateStr);
  const [h, mi] = (hhmm || '00:00').split(':').map(Number);
  d.setHours(h, mi, 0, 0);
  return d;
}

export function addMinutesToTime(hhmm, minutes) {
  const [h, m] = hhmm.split(':').map(Number);
  const total = Math.min(23 * 60 + 59, Math.max(0, h * 60 + m + minutes));
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

export function formatTime(hhmm) {
  return timeToDate('2000-01-01', hhmm).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

export function formatDate(str, opts = { weekday: 'short', month: 'short', day: 'numeric' }) {
  return parseDate(str).toLocaleDateString(undefined, opts);
}

export const formatDateLong = (str) =>
  formatDate(str, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

export function relativeDayLabel(str) {
  const today = todayStr();
  if (str === today) return 'Today';
  if (str === addDays(today, 1)) return 'Tomorrow';
  if (str === addDays(today, -1)) return 'Yesterday';
  return formatDate(str, { weekday: 'long', month: 'short', day: 'numeric' });
}
