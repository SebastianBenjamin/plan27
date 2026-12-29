// The reminders for the coming days, as plain data. The phone sets them itself, so they come without internet.
import { clock, Day, full, mins, minutesNow, range, weekday } from './dates';
import type { Push, Sound, State } from './model';
import { dayList, isMust, lateBy, missed, phaseReady, phaseName, shownName } from './rules';
export type Nudge = {
  key: string;
  day: Day;
  min: number;
  title: string;
  text: string;
  push: Push;
  full?: boolean;
  sound?: Sound;
  kind: 'item' | 'product' | 'sunday' | 'phase';
  id: string;
  times: number;
};
const inside = (m: number, from: string, to: string) => {
  const a = mins(from)!,
    b = mins(to)!;
  return a <= b ? m >= a && m < b : m >= a || m < b;
};
export function nudges(s: State, now: Day, days = 7, minute = minutesNow()): Nudge[] {
  const out: Nudge[] = [],
    q = s.set;
  const add = (n: Nudge, must: boolean) => {
    if (n.day === now && n.min <= minute) return;
    // A full screen one is asked for by name, so quiet hours let it through. Others wait for the morning, or are left out at work.
    if (!n.full && q.sleep.on && inside(n.min, q.sleep.from, q.sleep.to)) return;
    if (!must && q.work.on && weekday(n.day) < 5 && inside(n.min, q.work.from, q.work.to)) return;
    out.push(n);
  };
  for (const d of range(now, now + days)) {
    const miss = d === now ? missed(s, d) : [];
    for (const x of dayList(s, d, now)) {
      const i = x.item;
      if (!i.remind || x.mark || (x.at === null && d === now && minute >= 540)) continue;
      const at = (x.at ?? 540) + lateBy(s, d);
      if (at >= 1440) continue;
      const must = isMust(x, d),
        name = shownName(s, i),
        bad = miss.includes(i.id);
      add(
        {
          key: `i:${i.id}:${d}`,
          day: d,
          min: at,
          title: name,
          text: bad
            ? 'You missed this yesterday. Do it today and your streak stays.'
            : [must ? 'Must-do' : '', x.at === null ? '' : clock(at), i.hidden && s.set.hide ? '' : i.note].filter(Boolean).join(', ') ||
              'Today',
          push: bad ? 'repeat' : i.push,
          full: i.full,
          sound: i.sound,
          kind: 'item',
          id: i.id,
          times: 0,
        },
        must,
      );
    }
    if (q.products.on)
      for (const p of s.products) {
        if (!p.on || !p.remind || p.spare) continue;
        const day = p.have ? (p.days ? p.finish : undefined) : p.ask,
          base = { day: d, min: mins(q.products.time)!, push: 'once' as Push, kind: 'product' as const, id: p.id, times: 0 };
        if (day === d)
          add(
            {
              ...base,
              key: `p:${p.id}:${d}`,
              title: p.have ? `${p.name} should finish today` : `Buy ${p.name}`,
              text: p.have ? 'Bought a new one, or is some left?' : p.brand || 'It is on your buying list',
            },
            false,
          );
        if (p.early && p.have && day === d + 3)
          add(
            {
              ...base,
              key: `e:${p.id}:${d}`,
              title: `${p.name} finishes in 3 days`,
              text: `Order it now. It should finish on ${full(day)}.`,
            },
            false,
          );
      }
    if (q.sunday.on && weekday(d) === 6 && s.items.length && s.reset !== d)
      add(
        {
          key: `s:${d}`,
          day: d,
          min: mins(q.sunday.time)!,
          title: 'Sunday reset',
          text: 'Ten minutes to look back and plan the week',
          push: 'once',
          kind: 'sunday',
          id: '',
          times: 0,
        },
        false,
      );
  }
  for (const p of s.plans) {
    const r = phaseReady(s, p, now);
    if (r?.time && (p.asked === undefined || p.asked + 7 <= now))
      add(
        {
          key: `f:${p.id}:${now}`,
          day: now,
          min: 10 * 60,
          title: `${p.name}: ${phaseName(p, r.next)}`,
          text: 'Start the next phase now, or wait a week?',
          push: 'once',
          kind: 'phase',
          id: p.id,
          times: 0,
        },
        false,
      );
  }
  return out.sort((a, b) => a.day - b.day || a.min - b.min).slice(0, 200);
}
