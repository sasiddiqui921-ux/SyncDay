import { dayNumber, fromDayNumber, parseDate, toDateStr, weekday, formatDate, addDays } from './dates';

// An event stores only its first date plus a rule; occurrences are computed on demand.
// recurrence = { freq: 'daily'|'weekly'|'monthly'|'yearly', interval: 1, byWeekday: [1, 4], until: 'YYYY-MM-DD' | null }
// exdates = occurrences the user deleted ("delete only this one").

export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const FREQ_UNIT = { daily: 'day', weekly: 'week', monthly: 'month', yearly: 'year' };

export const isRecurring = (ev) => !!ev?.recurrence?.freq && ev.recurrence.freq !== 'none';
export const isDone = (ev, date) => !!ev.completedDates?.includes(date);

// Sunday-based week index; day 0 (1970-01-01) was a Thursday.
const weekIndex = (n) => Math.floor((n + 4) / 7);

/** All dates (YYYY-MM-DD) between `from` and `to`, inclusive, on which `ev` happens. */
export function occurrencesInRange(ev, from, to) {
  if (!ev || ev.deleted) return [];
  const start = ev.date;
  if (!isRecurring(ev)) return start >= from && start <= to ? [start] : [];

  const r = ev.recurrence;
  const interval = Math.max(1, Number(r.interval) || 1);
  const last = r.until && r.until < to ? r.until : to;
  const first = start > from ? start : from;
  if (first > last) return [];

  const skip = new Set(ev.exdates || []);
  const out = [];
  const push = (d) => !skip.has(d) && out.push(d);
  const startN = dayNumber(start);
  const firstN = dayNumber(first);
  const lastN = dayNumber(last);

  if (r.freq === 'daily') {
    let n = firstN;
    const offset = (n - startN) % interval;
    if (offset) n += interval - offset;
    for (; n <= lastN; n += interval) push(fromDayNumber(n));
  } else if (r.freq === 'weekly') {
    const days = new Set(r.byWeekday?.length ? r.byWeekday : [weekday(start)]);
    const startWeek = weekIndex(startN);
    for (let n = firstN; n <= lastN; n++) {
      if (!days.has((n + 4) % 7)) continue;
      if ((weekIndex(n) - startWeek) % interval !== 0) continue;
      push(fromDayNumber(n));
    }
  } else if (r.freq === 'monthly' || r.freq === 'yearly') {
    const step = r.freq === 'yearly' ? interval * 12 : interval;
    const s = parseDate(start);
    const f = parseDate(first);
    const monthsToFirst = (f.getFullYear() - s.getFullYear()) * 12 + (f.getMonth() - s.getMonth());
    for (let m = Math.floor(monthsToFirst / step) * step; ; m += step) {
      const d = new Date(s.getFullYear(), s.getMonth() + m, s.getDate());
      // Months without that day (Feb 30, Apr 31, Feb 29 in non-leap years) are skipped.
      if (d.getDate() !== s.getDate()) {
        if (toDateStr(new Date(s.getFullYear(), s.getMonth() + m, 1)) > last) break;
        continue;
      }
      const ds = toDateStr(d);
      if (ds > last) break;
      if (ds >= first) push(ds);
    }
  }
  return out;
}

/** Next occurrence on or after `from` (looks up to 2 years ahead), or null. */
export function nextOccurrence(ev, from) {
  return occurrencesInRange(ev, from, addDays(from, 731))[0] ?? null;
}

const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };

export function compareOccurrences(a, b) {
  return (
    a.date.localeCompare(b.date) ||
    Number(b.event.allDay) - Number(a.event.allDay) ||
    (a.event.startTime || '').localeCompare(b.event.startTime || '') ||
    (PRIORITY_RANK[a.event.priority] ?? 1) - (PRIORITY_RANK[b.event.priority] ?? 1)
  );
}

/** Flat, sorted list of { event, date, key } for every occurrence in the range. */
export function occurrencesBetween(events, from, to) {
  const out = [];
  for (const event of events) {
    for (const date of occurrencesInRange(event, from, to)) out.push({ event, date, key: `${event.id}_${date}` });
  }
  return out.sort(compareOccurrences);
}

export function describeRecurrence(r) {
  if (!r?.freq || r.freq === 'none') return 'Does not repeat';
  const n = Math.max(1, Number(r.interval) || 1);
  let text = n === 1 ? `Every ${FREQ_UNIT[r.freq]}` : `Every ${n} ${FREQ_UNIT[r.freq]}s`;
  if (r.freq === 'weekly' && r.byWeekday?.length) {
    text += ' on ' + [...r.byWeekday].sort().map((d) => WEEKDAY_SHORT[d]).join(', ');
  }
  if (r.until) text += ` until ${formatDate(r.until, { month: 'short', day: 'numeric', year: 'numeric' })}`;
  return text;
}
