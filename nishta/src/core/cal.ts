// The calendar: what is on a day and where it goes on the hours.
import { Day, monday, monthOf, monthStart, range } from './dates';
import type { State } from './model';
import { dayList, Due, isMust, lateBy } from './rules';
export type View = 'day' | 'week' | 'month';
export type Show = 'all' | 'must' | 'task';
export type Block = { x: Due; from: number; to: number; lane: number; lanes: number };
export const calList = (s: State, d: Day, now: Day, show: Show = 'all') =>
  dayList(s, d, now).filter(x => show === 'all' || (show === 'must' ? isMust(x, d) : x.item.kind === 'task'));
// Things at the same time stand side by side. Each is at least 15 minutes high, so it can be read.
export function blocks(s: State, list: Due[], d: Day): Block[] {
  const out: Block[] = [];
  let group: Block[] = [],
    ends: number[] = [];
  const close = () => {
    group.forEach(b => (b.lanes = ends.length));
    group = [];
    ends = [];
  };
  for (const x of list) {
    if (x.at === null) continue;
    const from = Math.min(1425, x.at + (x.mark ? 0 : lateBy(s, d))),
      to = Math.min(1440, from + Math.max(15, x.item.long));
    if (ends.length && ends.every(e => e <= from)) close();
    let lane = ends.findIndex(e => e <= from);
    if (lane < 0) lane = ends.length;
    ends[lane] = to;
    const b = { x, from, to, lane, lanes: 1 };
    group.push(b);
    out.push(b);
  }
  close();
  return out;
}
// Where there is little room, what is special about a day comes first and daily habits last.
const common = (x: Due) => ({ once: 0, monthly: 1, every: 2, days: 3, times: 5, daily: 4, yearly: 0 })[x.item.rep.type];
export const special = (l: Due[]) => [...l].sort((a, b) => common(a) - common(b));
// The m that are shown on a day with little room, in the order of the day
export const pick = (l: Due[], m: number) => {
  if (l.length <= m) return l;
  const keep = new Set(special(l).slice(0, m));
  return l.filter(x => keep.has(x));
};
export const weekOf = (d: Day) => range(monday(d), monday(d) + 6);
// The whole weeks that a month touches
export const monthDays = (m: number) => {
  const a = monday(monthStart(m)),
    z = monday(monthStart(m + 1) - 1) + 6;
  return range(a, z);
};
export function move(view: View, d: Day, by: number): Day {
  if (view === 'day') return d + by;
  if (view === 'week') return d + 7 * by;
  return monthStart(monthOf(d) + by);
}
