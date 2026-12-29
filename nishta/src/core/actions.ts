// Every change to the data. Each one takes the state and gives back a new one.
import { addMonths, Day, mins, minutesNow, monthOf, plural, range } from './dates';
import { Buy, Item, Mark, MAX_MUST, MAX_PLANS, newId, Plan, Product, State, Why } from './model';
import { lastsFor, mustPeak, planState, snapshot } from './rules';
const again = (s: State, d: Day, now: Day): State => (d < now ? { ...s, past: { ...s.past, [d]: snapshot(s, d, now) } } : s);
export function setMark(s: State, d: Day, id: string, m: Mark | null, now: Day): State {
  const day: Record<string, Mark> = { ...s.log[d] };
  if (m) day[id] = m;
  else delete day[id];
  const log: State['log'] = { ...s.log, [d]: day };
  if (!Object.keys(day).length) delete log[d];
  return again({ ...s, log }, d, now);
}
const count = (s: State, d: Day, id: string, n: number, at: number): State => ({
  ...s,
  counts: { ...s.counts, [d]: { ...s.counts[d], [id]: { n, at } } },
});
// Something that is done many times a day counts up by one, and is done with the last one.
export function tick(s: State, d: Day, id: string, now: Day, minute = minutesNow()): State {
  const did = s.log[d]?.[id]?.s === 'done',
    many = s.items.find(i => i.id === id)?.many;
  if (many) {
    const n = did ? many.goal - 1 : (s.counts[d]?.[id]?.n ?? 0) + 1,
      t = count(s, d, id, n, did ? -1 : minute);
    if (did) return setMark(t, d, id, null, now);
    if (n < many.goal) return t;
    s = t;
  }
  return setMark(s, d, id, did ? null : { ...s.log[d]?.[id], s: 'done', why: undefined }, now);
}
export const skip = (s: State, d: Day, id: string, why: Why, now: Day) => setMark(s, d, id, { ...s.log[d]?.[id], s: 'skip', why }, now);
export const late = (s: State, d: Day, min: number): State => ({ ...s, late: { day: d, min: (s.late.day === d ? s.late.min : 0) + min } });
// Puts something off to the next day.
export function putOff(s: State, d: Day, id: string): State {
  const i = s.items.find(x => x.id === id);
  if (!i) return s;
  if (i.rep.type === 'once') return { ...s, items: s.items.map(x => (x.id === id ? { ...x, start: d + 1 } : x)) };
  return { ...s, moved: { ...s.moved, [d]: [...(s.moved[d] ?? []).filter(x => x !== id), id] } };
}
export const saveItem = (s: State, i: Item): State => ({
  ...s,
  ready: true,
  items: s.items.some(x => x.id === i.id) ? s.items.map(x => (x.id === i.id ? i : x)) : [...s.items, i],
});
export const dropItem = (s: State, id: string): State => ({ ...s, items: s.items.filter(i => i.id !== id) });
export function checkItem(s: State, i: Item, now: Day): string {
  if (!i.name.trim()) return 'Give it a name first.';
  if (i.rep.type === 'days' && !i.rep.days.length) return 'Pick at least one day.';
  if (i.many && mins(i.many.to)! <= mins(i.many.from)!) return 'The last time must be after the first.';
  if (i.end.type === 'date' && i.end.day < i.start) return 'The end must be after the start.';
  if (i.must) {
    const p = mustPeak(s, i, now);
    if (p.n > MAX_MUST) return `That day would have ${p.n} must-dos. The most is ${MAX_MUST}, so turn one off first.`;
  }
  return '';
}
// ---------- Plans
export const active = (s: State, now: Day, not = '') =>
  s.plans.filter(p => p.id !== not && ['on', 'soon', 'paused'].includes(planState(p, now)));
export function savePlan(s: State, p: Plan, items: Item[]): State {
  const ids = new Set(items.map(i => i.id));
  return {
    ...s,
    ready: true,
    plans: s.plans.some(x => x.id === p.id) ? s.plans.map(x => (x.id === p.id ? p : x)) : [...s.plans, p],
    items: [
      ...s.items.filter(i => !ids.has(i.id) && i.plan !== p.id),
      ...items.map(i => ({
        ...i,
        plan: p.id,
        start: Math.max(i.start, p.start),
        phase: Math.min(i.phase, Math.max(0, p.phases.length - 1)),
      })),
    ],
  };
}
export const canStart = (s: State, now: Day, not = '') =>
  active(s, now, not).length < MAX_PLANS
    ? ''
    : `You already have ${plural(MAX_PLANS, 'active plan')}. End or pause one, or save this as a draft.`;
const plan = (s: State, id: string, f: (p: Plan) => Plan): State => ({ ...s, plans: s.plans.map(p => (p.id === id ? f(p) : p)) });
export const startPlan = (s: State, id: string, now: Day) =>
  plan(s, id, p => {
    const start = Math.max(p.start, now);
    return { ...p, draft: false, start, began: [start] };
  });
export const pausePlan = (s: State, id: string, now: Day) => plan(s, id, p => ({ ...p, pauses: [...p.pauses, { from: now }] }));
export const resumePlan = (s: State, id: string, now: Day) =>
  plan(s, id, p => ({
    ...p,
    pauses: p.pauses.map(x => (x.to === undefined ? { ...x, to: now } : x)).filter(x => x.to === undefined || x.to > x.from),
  }));
export const endPlan = (s: State, id: string, now: Day) => plan(s, id, p => ({ ...p, ended: now }));
export const extendPlan = (s: State, id: string, months: number, now: Day) =>
  plan(s, id, p => ({ ...p, ended: undefined, end: p.end === undefined ? undefined : addMonths(Math.max(p.end, now), months) }));
export const nextPhase = (s: State, id: string, now: Day) =>
  plan(s, id, p => (p.began.length < p.phases.length ? { ...p, began: [...p.began, now], asked: undefined } : p));
export const waitPhase = (s: State, id: string, now: Day) => plan(s, id, p => ({ ...p, asked: now }));
export const dropPlan = (s: State, id: string, keep: boolean): State => ({
  ...s,
  plans: s.plans.filter(p => p.id !== id),
  items: keep ? s.items.map(i => (i.plan === id ? { ...i, plan: undefined, phase: 0 } : i)) : s.items.filter(i => i.plan !== id),
});
export function copyPlan(s: State, id: string, now: Day): State {
  const p = s.plans.find(x => x.id === id);
  if (!p) return s;
  const k = newId(),
    c: Plan = {
      ...p,
      id: k,
      name: `${p.name} again`,
      draft: true,
      start: now,
      end: p.end === undefined ? undefined : now + (p.end - p.start),
      began: [now],
      pauses: [],
      ended: undefined,
      asked: undefined,
    };
  return {
    ...s,
    plans: [...s.plans, c],
    items: [...s.items, ...s.items.filter(i => i.plan === id).map(i => ({ ...i, id: newId(), plan: k, start: now, made: now }))],
  };
}
// ---------- Products
export const saveProduct = (s: State, p: Product): State => ({
  ...s,
  products: s.products.some(x => x.id === p.id) ? s.products.map(x => (x.id === p.id ? p : x)) : [...s.products, p],
});
export const dropProduct = (s: State, id: string): State => ({ ...s, products: s.products.filter(p => p.id !== id) });
const bill = (p: Product, day: Day, price: number): Buy => ({ id: newId(), product: p.id, name: p.name, day, price });
// Buying. While the old one is still in use, the new one waits as a spare.
export function buy(s: State, id: string, now: Day, price?: number): State {
  const p = s.products.find(x => x.id === id);
  if (!p) return s;
  const cost = price ?? p.price,
    n = p.have
      ? { ...p, spare: p.spare + 1, price: cost, ask: undefined }
      : { ...p, have: true, price: cost, open: now, finish: p.days ? now + lastsFor(p) : undefined, ask: undefined, buy: undefined };
  return { ...saveProduct(s, n), buys: [...s.buys, bill(p, now, cost)] };
}
export function unbuy(s: State, id: string): State {
  const p = s.products.find(x => x.id === id),
    b = [...s.buys].reverse().find(x => x.product === id);
  if (!p) return s;
  return {
    ...saveProduct(s, p.spare ? { ...p, spare: p.spare - 1 } : { ...p, have: false, open: undefined, finish: undefined }),
    buys: b ? s.buys.filter(x => x !== b) : s.buys,
  };
}
// The old one is empty. A spare is opened at once; otherwise it goes on the buying list. What it really lasted is remembered.
export function finished(s: State, id: string, now: Day, ask?: Day): State {
  const p = s.products.find(x => x.id === id);
  if (!p) return s;
  const uses = p.open !== undefined && now > p.open ? [...p.uses, { open: p.open, end: now }].slice(-6) : p.uses,
    q = { ...p, uses };
  return saveProduct(
    s,
    p.spare
      ? { ...q, spare: p.spare - 1, open: now, finish: now + lastsFor(q), ask: undefined }
      : { ...q, have: false, open: undefined, finish: undefined, buy: monthOf(ask ?? now), ask },
  );
}
// Finished and bought on the same day.
export function renew(s: State, id: string, now: Day, days?: number, price?: number): State {
  const t = buy(finished(s, id, now), id, now, price),
    p = t.products.find(x => x.id === id);
  return p && days ? saveProduct(t, { ...p, days, finish: now + days }) : t;
}
export const moreLeft = (s: State, id: string, finish: Day): State => {
  const p = s.products.find(x => x.id === id);
  return p ? saveProduct(s, { ...p, finish, ask: undefined }) : s;
};
// ---------- The Sunday reset
export type Slip = { id: string; name: string; missed: number; of: number; why?: Why };
export function slips(s: State, now: Day): Slip[] {
  const l = range(now - 7, now - 1),
    out: Slip[] = [];
  for (const i of s.items.filter(x => x.on)) {
    const seen = l.filter(d => s.past[d]?.must.includes(i.id) || s.log[d]?.[i.id]),
      bad = seen.filter(d => s.log[d]?.[i.id]?.s !== 'done');
    if (bad.length < 2) continue;
    const c: Partial<Record<Why, number>> = {};
    bad.forEach(d => {
      const w = s.log[d]?.[i.id]?.why;
      if (w) c[w] = (c[w] ?? 0) + 1;
    });
    out.push({
      id: i.id,
      name: i.name,
      missed: bad.length,
      of: seen.length,
      why: (Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] as Why) ?? undefined,
    });
  }
  return out.sort((a, b) => b.missed - a.missed).slice(0, 4);
}
