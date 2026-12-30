// Which things belong to a day, and what counts for the streak. Pure, so all of it can be tested.
import {
  addMonths,
  clock,
  Day,
  daysIn,
  full,
  fullYear,
  mins,
  monday,
  monthOf,
  monthName,
  plural,
  range,
  utc,
  WEEK,
  weekday,
} from './dates';
import type { End, Item, Many, Mark, Past, Plan, Product, Repeat, State } from './model';
export const mark = (s: State, d: Day, id: string): Mark | undefined => s.log[d]?.[id];
export const doneOn = (s: State, d: Day, id: string) => mark(s, d, id)?.s === 'done';
// ---------- When something was done. The log is small, so a walk over it is cheap; it is kept per log to be cheaper still.
const DONE = new WeakMap<State['log'], Map<string, Day[]>>();
export function doneDays(s: State, id: string): Day[] {
  let m = DONE.get(s.log);
  if (!m) {
    m = new Map();
    for (const d of Object.keys(s.log)
      .map(Number)
      .sort((a, b) => a - b))
      for (const [k, x] of Object.entries(s.log[d])) if (x.s === 'done') m.set(k, [...(m.get(k) ?? []), d]);
    DONE.set(s.log, m);
  }
  return m.get(id) ?? [];
}
const lastBefore = (l: Day[], d: Day) => {
  for (let i = l.length - 1; i >= 0; i--) if (l[i] < d) return l[i];
  return undefined;
};
// ---------- Plans and phases
export const paused = (p: Plan, d: Day) => p.pauses.some(x => d >= x.from && (x.to === undefined || d < x.to));
export const planOn = (p: Plan, d: Day) =>
  !p.draft && d >= p.start && (p.end === undefined || d <= p.end) && (p.ended === undefined || d < p.ended) && !paused(p, d);
export const planState = (p: Plan, d: Day): 'draft' | 'ended' | 'paused' | 'soon' | 'on' =>
  p.draft
    ? 'draft'
    : (p.ended !== undefined && d >= p.ended) || (p.end !== undefined && d > p.end)
      ? 'ended'
      : paused(p, d)
        ? 'paused'
        : d < p.start
          ? 'soon'
          : 'on';
export const phaseAt = (p: Plan, d: Day) => Math.max(0, p.began.filter(x => x <= d).length - 1);
export const phaseName = (p: Plan, i: number) => p.phases[i]?.name.trim() || `Phase ${i + 1}`;
function planAllows(s: State, i: Item, d: Day) {
  if (!i.plan) return true;
  const p = s.plans.find(x => x.id === i.plan);
  if (!p) return true;
  if (!planOn(p, d)) return false;
  return !p.phases.length || !i.phase || (p.began[Math.min(i.phase, p.phases.length - 1)] ?? Infinity) <= d;
}
// ---------- Repeats
const step = (from: Day, r: Extract<Repeat, { type: 'every' }>, k: number) =>
  r.unit === 'day' ? from + r.n * k : r.unit === 'week' ? from + 7 * r.n * k : addMonths(from, r.n * k);
export const nextAfter = (from: Day, r: Repeat): Day =>
  r.type === 'every'
    ? step(from, r, 1)
    : r.type === 'monthly'
      ? monthDate(monthOf(from) + 1, r.date)
      : r.type === 'times'
        ? from + 7
        : r.type === 'yearly'
          ? addMonths(from, 12)
          : from + 1;
const monthDate = (m: number, date: number): Day => {
  const y = Math.floor(m / 12);
  return Math.floor(Date.UTC(y, m % 12, Math.min(date, daysIn(y, m % 12))) / 864e5);
};
// Whether the calendar alone puts it on this day.
export function falls(i: Pick<Item, 'rep' | 'start'>, d: Day): boolean {
  const r = i.rep;
  if (d < i.start) return false;
  switch (r.type) {
    case 'once':
      return d === i.start;
    case 'daily':
    case 'times':
      return true;
    case 'days':
      return r.days.includes(weekday(d));
    case 'every':
      if (r.unit === 'day') return (d - i.start) % r.n === 0;
      if (r.unit === 'week') return (d - i.start) % (7 * r.n) === 0;
      return (monthOf(d) - monthOf(i.start)) % r.n === 0 && d === addMonths(i.start, monthOf(d) - monthOf(i.start));
    case 'yearly':
      return (monthOf(d) - monthOf(i.start)) % 12 === 0 && d === addMonths(i.start, monthOf(d) - monthOf(i.start));
    case 'monthly':
      return utc(d).getUTCDate() === Math.min(r.date, daysIn(utc(d).getUTCFullYear(), utc(d).getUTCMonth()));
  }
}
const over = (s: State, i: Item, d: Day) =>
  i.end.type === 'date' ? d > i.end.day : i.end.type === 'count' ? doneDays(s, i.id).filter(x => x < d).length >= i.end.n : false;
export type Due = { item: Item; at: number | null; mark?: Mark; since?: Day; flex?: number; n?: number; last?: number }; // n: how often so far today, last: the minute of the last time
// The times of something that is done many times a day
export const slots = (m: Many): number[] => {
  const a = mins(m.from)!,
    z = mins(m.to)!,
    every = Math.max(5, m.every);
  return z < a ? [] : Array.from({ length: Math.min(200, Math.floor((z - a) / every) + 1) }, (_, k) => a + k * every);
};
export const everyWords = (n: number) => (n % 60 ? `${n} minutes` : n === 60 ? 'hour' : `${n / 60} hours`);
// Everything that belongs to a day. "now" is the real day: a task that was not done moves along with it.
export function due(s: State, i: Item, d: Day, now: Day): Due | null {
  const m = mark(s, d, i.id),
    at = i.many ? null : mins(i.time),
    base: Due = {
      item: i,
      at,
      mark: m,
      ...(i.many ? { n: m?.s === 'done' ? i.many.goal : (s.counts[d]?.[i.id]?.n ?? 0), last: s.counts[d]?.[i.id]?.at ?? -1 } : {}),
    };
  if (m) return base;
  if (!i.on || !planAllows(s, i, d) || over(s, i, d)) return null;
  const r = i.rep,
    moved = (s.moved[d - 1] ?? []).includes(i.id),
    away = (s.moved[d] ?? []).includes(i.id);
  if (away) return null;
  if (r.type === 'once') {
    if (d < i.start || doneDays(s, i.id).some(x => x < d)) return null;
    if (d === i.start) return d < now ? { ...base, since: d } : base;
    // Late ones show on the real day only, and a skipped one is finished with.
    if (d !== now || range(i.start, d - 1).some(x => mark(s, x, i.id)?.s === 'skip')) return null;
    return { ...base, since: i.start };
  }
  if (i.fromDone && r.type !== 'daily') {
    if (d < i.start) return null;
    const l = lastBefore(doneDays(s, i.id), d),
      n = l === undefined ? i.start : nextAfter(l, r);
    if (d < n) return null;
    return d === n || d === now ? { ...base, since: n < d ? n : undefined } : null;
  }
  if (r.type === 'times') {
    if (d < i.start) return null;
    const did = doneDays(s, i.id).filter(x => x >= monday(d) && x < d).length;
    return did >= r.n ? null : { ...base, flex: r.n - did };
  }
  return falls(i, d) || moved ? base : null;
}
// A must-do that may be done on any day only becomes a must when the week has just enough days left.
export const isMust = (x: Due, d: Day) => x.item.must && (x.flex === undefined || x.mark?.s === 'done' || x.flex >= 7 - weekday(d));
export const byTime = (a: Due, b: Due) => (a.at ?? 1441) - (b.at ?? 1441) || a.item.made - b.item.made || (a.item.id < b.item.id ? -1 : 1);
export const dayList = (s: State, d: Day, now: Day): Due[] =>
  s.items
    .map(i => due(s, i, d, now))
    .filter((x): x is Due => !!x)
    .sort(byTime);
export const lateBy = (s: State, d: Day) => (s.late.day === d ? s.late.min : 0);
export const shownAt = (s: State, x: Due, d: Day) =>
  x.item.many ? `${x.n ?? 0} of ${x.item.many.goal}` : x.at === null ? '' : clock(x.mark ? x.at : x.at + lateBy(s, d));
// ---------- The queue on Now: what is still open, the present one first
export function queue(s: State, d: Day, now: Day, minute: number): Due[] {
  const open = dayList(s, d, now).filter(x => !x.mark && (!x.item.many || slots(x.item.many).some(m => m <= minute && m > (x.last ?? -1)))),
    miss = missed(s, d),
    lt = lateBy(s, d),
    timed = open.filter(x => x.at !== null).sort((a, b) => a.at! - b.at!),
    free = open.filter(x => x.at === null).sort((a, b) => Number(b.item.must) - Number(a.item.must) || a.item.made - b.item.made),
    first = timed.filter(x => x.at! + lt <= minute),
    rest = timed.filter(x => x.at! + lt > minute),
    soon = rest[0] && rest[0].at! + lt - minute <= 20 ? rest.splice(0, 1) : [];
  // Missed yesterday goes first today, once its time has come.
  const up = (l: Due[]) => [...l.filter(x => miss.includes(x.item.id)), ...l.filter(x => !miss.includes(x.item.id))];
  return [...up(first), ...soon, ...up(free), ...rest];
}
// What comes back later today, when nothing is open right now
export function nextToday(s: State, now: Day, minute: number): { x: Due; at: string } | null {
  let best: { x: Due; at: number } | null = null;
  for (const x of dayList(s, now, now)) {
    if (x.mark || !x.item.many) continue;
    const at = slots(x.item.many).find(m => m > minute);
    if (at !== undefined && (!best || at < best.at)) best = { x, at };
  }
  return best && { x: best.x, at: clock(best.at) };
}
// ---------- The past
export function snapshot(s: State, d: Day, now: Day): Past {
  const l = dayList(s, d, now),
    must = l.filter(x => isMust(x, d));
  return {
    must: must.map(x => x.item.id),
    ok: must.filter(x => x.mark?.s === 'done').map(x => x.item.id),
    all: l.length,
    done: l.filter(x => x.mark?.s === 'done').length,
    pts: l.filter(x => x.mark?.s === 'done').reduce((a, x) => a + x.item.points, 0),
  };
}
export const firstDay = (s: State, now: Day) => Math.min(now, ...s.items.map(i => i.made), ...Object.keys(s.log).map(Number));
export const stat = (s: State, d: Day, now: Day): Past => (d < now ? (s.past[d] ?? snapshot(s, d, now)) : snapshot(s, d, now));
// What the progress picture shows: the must-dos, or everything on a day without any. Never more than five parts for the latter.
export const parts = (p: Past): { n: number; of: number } =>
  p.must.length
    ? { n: p.ok.length, of: p.must.length }
    : p.all && p.all <= 5
      ? { n: p.done, of: p.all }
      : { n: p.done && Math.max(1, Math.floor((5 * p.done) / p.all)), of: 5 };
// Is this one still more than 20 minutes away?
export const later = (s: State, x: Due, d: Day, minute: number) => x.at !== null && !x.item.many && x.at + lateBy(s, d) - minute > 20;
// Writes down the days that ended since the app was last open.
export function closeDays(s: State, now: Day): State {
  if (!s.items.length) return s;
  let past = s.past;
  for (const d of range(Math.max(firstDay(s, now), now - 400), now - 1)) if (!past[d]) past = { ...past, [d]: snapshot(s, d, now) };
  return past === s.past ? s : { ...s, past };
}
export const kept = (p: Past) => (p.must.length ? p.ok.length === p.must.length : null);
// Must-dos missed yesterday. One miss is forgiven; two days in a row end the streak.
export const missed = (s: State, d: Day) => {
  const p = s.past[d - 1];
  return p ? p.must.filter(x => !p.ok.includes(x)) : [];
};
export function streaks(s: State, now: Day) {
  let run = 0,
    best = 0,
    gap = 0;
  for (const d of range(firstDay(s, now), now)) {
    const k = kept(stat(s, d, now));
    if (k === null || (d === now && !k)) continue;
    if (k) {
      run++;
      gap = 0;
      best = Math.max(best, run);
    } else if (++gap > 1) run = 0;
  }
  return { now: run, best };
}
// ---------- Limits and clashes
// The most must-dos on one day in the coming weeks if this item were saved.
export function mustPeak(s: State, extra: Item, now: Day, days = 35) {
  const t = { ...s, items: [...s.items.filter(i => i.id !== extra.id), extra] };
  let top = { n: 0, day: now };
  for (const d of range(Math.max(now, extra.start), Math.max(now, extra.start) + days)) {
    const l = t.items.filter(i => i.must && i.on && planAllows(t, i, d) && !over(t, i, d) && i.rep.type !== 'times' && falls(i, d));
    if (l.some(i => i.id === extra.id) && l.length > top.n) top = { n: l.length, day: d };
  }
  return top;
}
export function clash(list: { name: string; time?: string; days: number[] }[]) {
  for (let d = 0; d < 7; d++) {
    const seen: Record<string, string> = {};
    for (const i of list)
      if (i.time && i.days.includes(d)) {
        if (seen[i.time]) return { a: seen[i.time], b: i.name, time: i.time, day: d };
        seen[i.time] = i.name;
      }
  }
  return null;
}
export const weekdaysOf = (i: Pick<Item, 'rep' | 'start'>): number[] =>
  i.rep.type === 'days'
    ? i.rep.days
    : i.rep.type === 'daily' || i.rep.type === 'times'
      ? [0, 1, 2, 3, 4, 5, 6]
      : i.rep.type === 'every' && i.rep.unit === 'week'
        ? [weekday(i.start)]
        : [];
// ---------- Phases
export type Ready = { next: number; kept: number; of: number; need: number; time: boolean; ok: boolean };
export function phaseReady(s: State, p: Plan, now: Day): Ready | null {
  const cur = phaseAt(p, now);
  if (!p.phases.length || cur >= p.phases.length - 1 || planState(p, now) !== 'on') return null;
  const ids = s.items.filter(i => i.plan === p.id && i.must).map(i => i.id),
    days = range(Math.max(p.began[cur] ?? p.start, now - 14), now - 1)
      .map(d => stat(s, d, now))
      .map(x => ({ must: x.must.filter(k => ids.includes(k)), ok: x.ok }))
      .filter(x => x.must.length),
    good = days.filter(x => x.must.every(k => x.ok.includes(k))).length,
    time = now >= (p.began[cur] ?? p.start) + p.phases[cur].weeks * 7,
    need = Math.max(0, Math.ceil(0.8 * Math.max(days.length, Math.min(14, p.phases[cur].weeks * 7))) - good);
  return { next: cur + 1, kept: good, of: days.length, need: ids.length ? need : 0, time, ok: !ids.length || need === 0 };
}
// ---------- Words
export function repeatWords(r: Repeat, start?: Day): string {
  switch (r.type) {
    case 'once':
      return start === undefined ? 'Once' : `Once, ${full(start)}`;
    case 'daily':
      return 'Every day';
    case 'days': {
      const l = [...r.days].sort();
      const k = l.join('');
      return k === '0123456'
        ? 'Every day'
        : k === '01234'
          ? 'Monday to Friday'
          : k === '56'
            ? 'Weekends'
            : l.length
              ? 'Every ' + l.map(d => WEEK[d]).join(', ')
              : 'Pick a day';
    }
    case 'every':
      return r.n === 1 ? `Every ${r.unit}` : `Every ${r.n} ${r.unit}s`;
    case 'times':
      return r.n === 1 ? 'Once a week, any day' : `${r.n} times a week, any day`;
    case 'yearly':
      return start === undefined ? 'Every year' : `Every year on ${full(start)}`;
    case 'monthly':
      return `Day ${r.date} of each month`;
  }
}
export const endWords = (e: End) =>
  e.type === 'date' ? `until ${fullYear(e.day)}` : e.type === 'count' ? `${plural(e.n, 'time')} in all` : '';
export const itemWords = (i: Item) =>
  [repeatWords(i.rep, i.start), i.many ? `every ${everyWords(i.many.every)} from ${i.many.from} to ${i.many.to}` : i.time, endWords(i.end)]
    .filter(Boolean)
    .join(', ');
export const PRIVATE = 'Personal task';
export const shownName = (s: State, i: Item) => (i.hidden && s.set.hide ? PRIVATE : i.name);
// ---------- Products
export const lastsFor = (p: Product) => {
  const l = p.uses.slice(-3).filter(u => u.end > u.open);
  return l.length ? Math.round(l.reduce((a, u) => a + u.end - u.open, 0) / l.length) : p.days;
};
export const spanWords = (n: number) =>
  !n ? 'One-time buy' : n % 30 === 0 ? plural(n / 30, 'month') : n % 7 === 0 ? plural(n / 7, 'week') : plural(n, 'day');
export const toBuy = (s: State, m: number) =>
  s.products.filter(
    p => p.on && !p.spare && ((!p.have && (p.buy ?? m) <= m) || (p.have && p.days > 0 && p.finish !== undefined && monthOf(p.finish) <= m)),
  );
export function productWords(p: Product, now: Day) {
  if (p.spare && p.have)
    return `${p.spare > 1 ? `${p.spare} spares` : 'Spare'} ready${p.finish !== undefined ? `, opens ${full(p.finish)}` : ''}`;
  if (!p.have)
    return p.ask !== undefined && p.ask > now
      ? `Buy on ${full(p.ask)}`
      : p.buy !== undefined && p.buy > monthOf(now)
        ? `Buy in ${monthName(p.buy)}`
        : 'To buy';
  if (p.finish === undefined) return p.days ? 'No finish date yet' : 'You have it';
  return p.finish < now
    ? `Should have finished ${full(p.finish)}`
    : p.finish === now
      ? 'Should finish today'
      : `Should finish ${full(p.finish)}`;
}
export const ending = (s: State, now: Day) =>
  s.products.filter(
    p => p.on && p.have && p.days > 0 && p.finish !== undefined && p.finish <= now && (p.ask === undefined || p.ask <= now),
  );
export const goodLink = (l: string) => /^https?:\/\/[^\s.]+\.[^\s]+$/i.test(l.trim());
export const longWords = (m: number) =>
  [m >= 60 ? plural(Math.floor(m / 60), 'hour') : '', m % 60 ? `${m % 60} minutes` : ''].filter(Boolean).join(' ');
