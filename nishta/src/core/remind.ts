// The reminders for the coming days, as plain data. The phone sets them itself, so they come without internet.
import { clock, Day, full, inDays, mins, minutesNow, range, weekday } from './dates';
import type { Push, Sound, State } from './model';
import { dayList, isMust, lateBy, missed, phaseReady, phaseName, shownName, slots } from './rules';
export type Nudge = {
  key: string;
  day: Day;
  min: number;
  title: string;
  text: string;
  push: Push;
  full?: boolean;
  sound?: Sound;
  kind: 'item' | 'product' | 'sunday' | 'phase' | 'journal';
  id: string;
  times: number;
  many?: boolean;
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
    // The journal has its own time, late in the evening
    if (!n.full && n.kind !== 'journal' && q.sleep.on && inside(n.min, q.sleep.from, q.sleep.to)) return;
    if (!must && q.work.on && weekday(n.day) < 5 && inside(n.min, q.work.from, q.work.to)) return;
    out.push(n);
  };
  for (const d of range(now, now + days)) {
    const miss = d === now ? missed(s, d) : [];
    for (const x of dayList(s, d, now)) {
      const i = x.item;
      if (i.remind && i.many && !x.mark && d < now + 4) {
        // Each time has its own reminder until the day's number is reached. A new one takes the place of the last.
        slots(i.many).forEach(min => {
          add(
            {
              key: `i:${i.id}:${d}#${min}`,
              day: d,
              min,
              title: shownName(s, i),
              text: `${d === now ? (x.n ?? 0) : 0} of ${i.many!.goal} so far today`,
              push: 'once',
              full: i.full,
              sound: i.sound,
              kind: 'item',
              id: i.id,
              times: 0,
              many: true,
            },
            isMust(x, d),
          );
        });
        continue;
      }
      if (i.many) continue;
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
    // A birthday or a bill can say so some days before
    for (const i of s.items) {
      if (!i.remind || !i.ahead || !['once', 'monthly', 'yearly'].includes(i.rep.type)) continue;
      const x = dayList({ ...s, items: [i] }, d + i.ahead, now)[0];
      if (!x || x.mark || x.since !== undefined) continue;
      add(
        {
          key: `a:${i.id}:${d}`,
          day: d,
          min: mins(i.time) ?? 540,
          title: shownName(s, i),
          text: `${inDays(i.ahead).replace(/^./, y => y.toUpperCase())}, on ${full(d + i.ahead)}`,
          push: 'once',
          full: false,
          sound: i.sound,
          kind: 'item',
          id: i.id,
          times: 0,
        },
        false,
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
    if (q.evening.on && s.wrote !== d)
      add(
        {
          key: `d:${d}`,
          day: d,
          min: mins(q.evening.time)!,
          title: 'How was today?',
          text: 'Your journal is waiting',
          push: 'once',
          kind: 'journal',
          id: '',
          times: 0,
        },
        true,
      );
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
  return out.sort((a, b) => a.day - b.day || a.min - b.min).slice(0, 400);
}
