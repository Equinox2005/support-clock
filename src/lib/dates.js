const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const parts = (date) => date.split('-').map(Number);

// "2029-06" or "2029-06-30" -> "Jun 2029"
export function monthLabel(date) {
  const [y, m] = parts(date);
  return `${MONTHS[m - 1]} ${y}`;
}

// "2025-10-14" -> "Oct 14, 2025"
export function dayLabel(date) {
  const [y, m, d] = parts(date);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

// The last moment a date still counts. Google's Chromebook dates name a
// month, so "2029-06" lasts until the end of June.
export function endOf(date) {
  const [y, m, d] = parts(date);
  return d ? Date.UTC(y, m - 1, d, 23, 59, 59) : Date.UTC(y, m, 0, 23, 59, 59);
}

export function monthsUntil(date, now) {
  const end = new Date(endOf(date));
  const start = new Date(now);
  let months = (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + (end.getUTCMonth() - start.getUTCMonth());
  if (end.getUTCDate() < start.getUTCDate()) months -= 1;
  return months;
}

export const hasPassed = (date, now) => endOf(date) < new Date(now).getTime();

// 31 -> "2 years 7 months", 11 -> "11 months", 0 -> "less than a month"
export function span(months) {
  if (months < 1) return 'less than a month';
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const y = years ? `${years} year${years === 1 ? '' : 's'}` : '';
  const m = rest ? `${rest} month${rest === 1 ? '' : 's'}` : '';
  return [y, m].filter(Boolean).join(' ');
}

// ok: more than a year left. soon: under a year. ended: already passed.
export function statusFor(date, now) {
  if (hasPassed(date, now)) return 'ended';
  return monthsUntil(date, now) < 12 ? 'soon' : 'ok';
}
