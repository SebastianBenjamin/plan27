// Days are whole numbers: days since 1 January 1970, in the phone's own time zone.
export type Day = number;
const MS = 864e5;
export const today = (now = new Date()): Day => Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / MS);
export const minutesNow = (now = new Date()) => now.getHours() * 60 + now.getMinutes();
export const utc = (d: Day) => new Date(d * MS);
export const dayOf = (y: number, m: number, date: number): Day => Math.floor(Date.UTC(y, m, date) / MS);
export const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
export const MON = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
export const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const WEEKDAY = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const weekday = (d: Day) => (((d + 3) % 7) + 7) % 7; // 0 = Monday
export const monday = (d: Day) => d - weekday(d);
export const short = (d: Day) => `${utc(d).getUTCDate()} ${MON[utc(d).getUTCMonth()].slice(0, 3)}`;
export const full = (d: Day) => `${utc(d).getUTCDate()} ${MON[utc(d).getUTCMonth()]}`;
export const fullYear = (d: Day) => `${full(d)} ${utc(d).getUTCFullYear()}`;
export const monthOf = (d: Day) => utc(d).getUTCFullYear() * 12 + utc(d).getUTCMonth();
export const monthStart = (m: number): Day => dayOf(Math.floor(m / 12), m % 12, 1);
export const monthName = (m: number, year = false) => MON[m % 12] + (year ? ` ${Math.floor(m / 12)}` : '');
export const addMonths = (d: Day, k: number): Day => {
  const t = utc(d),
    first = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + k, 1)),
    y = first.getUTCFullYear(),
    m = first.getUTCMonth();
  return dayOf(y, m, Math.min(t.getUTCDate(), daysIn(y, m)));
};
export const range = (a: Day, z: Day) => Array.from({ length: Math.max(0, z - a + 1) }, (_, i) => a + i);
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
export const inDays = (n: number) =>
  n < -1 ? `${-n} days ago` : n === -1 ? 'yesterday' : n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`;
// Times are kept as "HH:MM" and counted in minutes after midnight.
export const mins = (t?: string) => (t ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3)) : null);
export const clock = (m: number) => {
  const v = ((m % 1440) + 1440) % 1440;
  return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`;
};
