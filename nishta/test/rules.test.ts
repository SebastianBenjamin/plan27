import { addShared, howTo, readShared, repeat, twins, Incoming } from '../src/core/share';
import { blocks, calList, monthDays } from '../src/core/cal';
import assert from 'node:assert/strict';
import test from 'node:test';
import * as A from '../src/core/actions';
import { dayOf, monthOf, WEEK, weekday } from '../src/core/dates';
import { empty, Item, newItem, newProduct, Plan, State } from '../src/core/model';
import { quick } from '../src/core/quick';
import { nudges } from '../src/core/remind';
import * as R from '../src/core/rules';
const D = (m: number, d: number, y = 2027) => dayOf(y, m - 1, d);
const mon = D(1, 4); // a Monday
const st = (items: Item[], more: Partial<State> = {}): State => ({ ...empty(), ready: true, items, ...more });
const names = (s: State, d: number, now = d) => R.dayList(s, d, now).map(x => x.item.name);
const I = (name: string, more: Partial<Item> = {}) => newItem(mon, { name, ...more });
test('starts with nothing at all', () => {
  const e = empty();
  assert.deepEqual([e.items.length, e.plans.length, e.products.length, e.shares.length, e.ready], [0, 0, 0, 0, false]);
  assert.deepEqual(nudges(e, mon, 7, 0), []);
  assert.deepEqual(R.streaks(e, mon), { now: 0, best: 0 });
});
test('the week starts on Monday', () => assert.equal(WEEK[weekday(mon)], 'Mon'));
test('every kind of repeat falls on the right days', () => {
  const on = (rep: Item['rep'], days: number[]) => days.filter(d => R.falls({ rep, start: mon }, d));
  const w = Array.from({ length: 70 }, (_, i) => mon + i);
  assert.equal(on({ type: 'daily' }, w).length, 70);
  assert.deepEqual(on({ type: 'days', days: [0, 5] }, w.slice(0, 7)), [mon, mon + 5]);
  assert.deepEqual(on({ type: 'every', n: 4, unit: 'day' }, w.slice(0, 10)), [mon, mon + 4, mon + 8]);
  assert.deepEqual(on({ type: 'every', n: 2, unit: 'week' }, w.slice(0, 30)), [mon, mon + 14, mon + 28]);
  assert.deepEqual(on({ type: 'every', n: 1, unit: 'month' }, w), [mon, D(2, 4), D(3, 4)]);
  assert.deepEqual(on({ type: 'monthly', date: 31 }, w), [D(1, 31), D(2, 28)]);
  assert.deepEqual(on({ type: 'once' }, w), [mon]);
  assert.equal(R.falls({ rep: { type: 'every', n: 1, unit: 'month' }, start: D(1, 31) }, D(2, 28)), true);
});
test('nothing shows before it starts, and it stops at its end', () => {
  const a = I('A', { start: mon + 2, end: { type: 'date', day: mon + 4 } }),
    s = st([a]);
  assert.deepEqual(
    [1, 2, 4, 5].map(k => names(s, mon + k).length),
    [0, 1, 1, 0],
  );
  let b = st([I('B', { end: { type: 'count', n: 2 } })]);
  const id = b.items[0].id;
  b = A.tick(A.tick(b, mon, id, mon), mon + 1, id, mon + 1);
  assert.deepEqual([names(b, mon + 1), names(b, mon + 2)], [['B'], []]);
});
test('a task that was not done moves to the next day until it is done or skipped', () => {
  let s = st([I('Bank', { kind: 'task', rep: { type: 'once' } })]);
  const id = s.items[0].id;
  assert.deepEqual(names(s, mon + 3), ['Bank']);
  assert.equal(R.dayList(s, mon + 3, mon + 3)[0].since, mon);
  assert.deepEqual(names(s, mon + 2, mon + 3), []);
  const t = A.tick(s, mon + 3, id, mon + 3);
  assert.deepEqual([names(t, mon + 3), names(t, mon + 4)], [['Bank'], []]);
  s = A.skip(s, mon, id, 'Tired', mon);
  assert.deepEqual(names(s, mon + 1), []);
});
test('beard trim counts from the day it was last done and waits until done', () => {
  let s = st([I('Trim', { rep: { type: 'every', n: 4, unit: 'day' }, fromDone: true })]);
  const id = s.items[0].id;
  assert.deepEqual([names(s, mon), names(s, mon + 2)], [['Trim'], ['Trim']]);
  s = A.tick(s, mon + 2, id, mon + 2);
  assert.deepEqual(
    [3, 5, 6, 8].map(k => names(s, mon + k).length),
    [0, 0, 1, 1],
  );
});
test('three times a week shows until it is done three times, and is a must only when days run out', () => {
  let s = st([I('Run', { rep: { type: 'times', n: 3 }, must: true })]);
  const id = s.items[0].id,
    must = (d: number) => R.dayList(s, d, d).some(x => R.isMust(x, d));
  assert.deepEqual([must(mon), must(mon + 3), must(mon + 4), must(mon + 6)], [false, false, true, true]);
  for (const k of [0, 1, 2]) s = A.tick(s, mon + k, id, mon + k);
  assert.deepEqual([names(s, mon + 3), names(s, mon + 7)], [[], ['Run']]);
});
test('putting off moves it by one day', () => {
  let s = st([I('A', { rep: { type: 'days', days: [0] } }), I('T', { rep: { type: 'once' } })]);
  s = A.putOff(A.putOff(s, mon, s.items[0].id), mon, s.items[1].id);
  assert.deepEqual([names(s, mon), names(s, mon + 1), names(s, mon + 2, mon + 1)], [[], ['A', 'T'], []]);
});
const run = (pattern: string) => {
  let s = st([I('M', { must: true })]);
  const id = s.items[0].id;
  [...pattern].forEach((c, k) => {
    if (c === '1') s = A.tick(s, mon + k, id, mon + k);
    s = R.closeDays(s, mon + k + 1);
  });
  return R.streaks(s, mon + pattern.length);
};
test('one miss is forgiven, two in a row end the streak', () => {
  assert.equal(run('1111').now, 4);
  assert.equal(run('11011').now, 4);
  assert.equal(run('110').now, 2);
  assert.equal(run('11001').now, 1);
  assert.deepEqual(run('1110011'), { now: 2, best: 3 });
});
test('changing a habit later does not rewrite past days', () => {
  let s = st([I('M', { must: true })]);
  const id = s.items[0].id;
  s = R.closeDays(A.tick(s, mon, id, mon), mon + 1);
  s = A.dropItem(s, id);
  assert.deepEqual(s.past[mon].ok, [id]);
  assert.equal(R.streaks({ ...s, items: [I('N', { must: true, made: mon + 1, start: mon + 1 })] }, mon + 1).now, 1);
});
test('ticking a past day corrects that day', () => {
  let s = R.closeDays(st([I('M', { must: true })]), mon + 2);
  assert.equal(R.kept(s.past[mon]), false);
  s = A.tick(s, mon, s.items[0].id, mon + 2);
  assert.equal(R.kept(s.past[mon]), true);
});
test('no more than five must-dos on a day', () => {
  const five = Array.from({ length: 5 }, (_, k) => I('M' + k, { must: true, rep: { type: 'days', days: [0, 1] } })),
    s = st(five);
  assert.match(A.checkItem(s, I('X', { must: true }), mon), /must-dos/);
  assert.equal(A.checkItem(s, I('X', { must: true, rep: { type: 'days', days: [4] } }), mon), '');
  assert.equal(A.checkItem(s, five[0], mon), '');
  assert.match(A.checkItem(s, I(' '), mon), /name/);
  assert.match(A.checkItem(s, I('X', { rep: { type: 'days', days: [] } }), mon), /day/);
});
const P = (more: Partial<Plan> = {}): Plan => ({
  id: 'p',
  name: 'P',
  why: '',
  start: mon,
  phases: [],
  began: [mon],
  draft: false,
  pauses: [],
  ...more,
});
test('a plan starts, pauses without hurting the streak, and ends', () => {
  let s = A.savePlan(st([]), P({ end: mon + 20 }), [I('H', { must: true })]);
  const id = s.items[0].id;
  assert.deepEqual([names(s, mon - 1), names(s, mon), names(s, mon + 21)], [[], ['H'], []]);
  s = A.tick(s, mon, id, mon);
  s = A.pausePlan(s, 'p', mon + 1);
  s = R.closeDays(s, mon + 5);
  assert.equal(R.streaks(s, mon + 5).now, 1);
  s = A.resumePlan(s, 'p', mon + 5);
  assert.deepEqual([names(s, mon + 3, mon + 5), names(s, mon + 5)], [[], ['H']]);
  assert.deepEqual(names(A.endPlan(s, 'p', mon + 6), mon + 6), []);
});
test('phases open when started, and the app only suggests them', () => {
  const plan = P({
    phases: [
      { name: 'Base', weeks: 1 },
      { name: '', weeks: 2 },
    ],
  });
  let s = A.savePlan(st([]), plan, [I('A', { must: true }), I('B', { phase: 1 })]);
  assert.deepEqual(names(s, mon + 8), ['A']);
  for (let k = 0; k < 7; k++) s = R.closeDays(k < 3 ? A.tick(s, mon + k, s.items[0].id, mon + k) : s, mon + k + 1);
  let r = R.phaseReady(s, s.plans[0], mon + 7)!;
  assert.deepEqual([r.time, r.ok, r.kept, r.of, r.need], [true, false, 3, 7, 3]);
  s = A.nextPhase(s, 'p', mon + 7);
  assert.deepEqual(names(s, mon + 7), ['A', 'B']);
  assert.equal(R.phaseReady(s, s.plans[0], mon + 7), null);
  assert.equal(R.phaseName(s.plans[0], 1), 'Phase 2');
});
test('three active plans at most, and a copy is a draft', () => {
  let s = { ...st([]), plans: ['a', 'b', 'c'].map(id => P({ id })) };
  assert.match(A.canStart(s, mon), /3 active plans/);
  s = A.savePlan({ ...st([]) }, P(), [I('H')]);
  s = A.copyPlan(s, 'p', mon + 9);
  assert.equal(s.plans[1].draft, true);
  assert.deepEqual(names(s, mon + 9), ['H']);
  assert.equal(s.items.length, 2);
  s = A.startPlan(s, s.plans[1].id, mon + 10);
  assert.deepEqual(names(s, mon + 10), ['H', 'H']);
  assert.equal(A.dropPlan(s, 'p', true).items.length, 2);
  assert.equal(A.dropPlan(s, 'p', false).items.length, 1);
});
test('Now shows what is due, then what comes next', () => {
  let s = st([I('Late', { time: '08:00' }), I('Soon', { time: '18:30' }), I('Any'), I('Night', { time: '22:00' })]);
  const q = (m: number) => R.queue(s, mon, mon, m).map(x => x.item.name);
  assert.deepEqual(q(9 * 60), ['Late', 'Any', 'Soon', 'Night']);
  assert.deepEqual(q(18 * 60 + 20), ['Late', 'Soon', 'Any', 'Night']);
  s = A.late(s, mon, 30);
  assert.equal(R.shownAt(s, R.dayList(s, mon, mon)[0], mon), '08:30');
  assert.equal(R.lateBy(s, mon + 1), 0);
});
test('reminders: times, quiet hours, late, missed and hidden names', () => {
  let s = st([
    I('Gym', { time: '18:30', remind: true, must: true }),
    I('Trim', { time: '23:00', remind: true, hidden: true }),
    I('Wake', { time: '06:00', remind: true, full: true }),
    I('No', { time: '12:00' }),
  ]);
  let n = nudges(s, mon, 0, 0);
  assert.deepEqual(
    n.map(x => [x.title, x.min]),
    [
      ['Wake', 360],
      ['Gym', 1110],
      ['Personal task', 1380],
    ],
  );
  s = { ...s, set: { ...s.set, sleep: { on: true, from: '22:45', to: '06:15' } } };
  assert.deepEqual(
    nudges(s, mon, 0, 0).map(x => x.title),
    ['Wake', 'Gym'],
  );
  assert.deepEqual(
    nudges(A.late(s, mon, 30), mon, 0, 1100).map(x => x.min),
    [1140],
  );
  s = R.closeDays(s, mon + 1);
  const g = nudges(s, mon + 1, 0, 0).find(x => x.title === 'Gym')!;
  assert.match(g.text, /missed this yesterday/);
  assert.equal(g.push, 'repeat');
  assert.equal(
    nudges(A.tick(s, mon + 1, s.items[0].id, mon + 1), mon + 1, 0, 0).some(x => x.title === 'Gym'),
    false,
  );
});
test('work hours silence only what is not a must-do', () => {
  const s = st([I('A', { time: '12:00', remind: true, must: true }), I('B', { time: '12:00', remind: true })], {});
  s.set.work.on = true;
  assert.deepEqual(
    nudges(s, mon, 0, 0).map(x => x.title),
    ['A'],
  );
  assert.deepEqual(
    nudges(s, mon + 5, 0, 0).map(x => x.title),
    ['A', 'B'],
  );
});
test('products: finish, early, late, spare and learning', () => {
  let s = A.saveProduct(st([]), newProduct({ name: 'Cream', price: 100, days: 60, open: mon, finish: mon + 60 }));
  const id = s.products[0].id,
    p = () => s.products[0];
  assert.equal(nudges(s, mon + 60, 0, 0)[0].title, 'Cream should finish today');
  s = A.buy(s, id, mon + 50, 120);
  assert.deepEqual([p().spare, p().finish, s.buys.length], [1, mon + 60, 1]);
  assert.deepEqual(nudges(s, mon + 60, 0, 0), []);
  s = A.finished(s, id, mon + 70);
  assert.deepEqual([p().spare, p().have, p().open, p().finish], [0, true, mon + 70, mon + 140]);
  s = A.finished(s, id, mon + 140, mon + 145);
  assert.deepEqual([p().have, p().ask], [false, mon + 145]);
  assert.equal(nudges(s, mon + 145, 0, 0)[0].title, 'Buy Cream');
  s = A.buy(s, id, mon + 145);
  assert.equal(p().finish, mon + 145 + 70);
  s = A.renew(s, id, mon + 215, 30);
  assert.deepEqual([p().have, p().finish, p().spare], [true, mon + 245, 0]);
  s = A.moreLeft(s, id, mon + 250);
  assert.equal(p().finish, mon + 250);
  assert.deepEqual(R.toBuy(s, monthOf(mon + 250)).length, 1);
});
test('an early product reminder comes three days before', () => {
  const s = A.saveProduct(st([]), newProduct({ name: 'Cream', early: true, open: mon, finish: mon + 10 }));
  assert.equal(nudges(s, mon + 7, 0, 0)[0].title, 'Cream finishes in 3 days');
});
test('undoing a buy takes the bill back too', () => {
  let s = A.saveProduct(st([]), newProduct({ name: 'Cream', have: false, price: 90 }));
  s = A.unbuy(A.buy(s, s.products[0].id, mon), s.products[0].id);
  assert.deepEqual([s.products[0].have, s.buys.length], [false, 0]);
});
test('the Sunday reset finds what kept slipping and why', () => {
  let s = st([I('Sleep', { must: true }), I('Fine', { must: true })]);
  const [a, b] = s.items.map(i => i.id);
  for (let k = 0; k < 7; k++) {
    s = A.tick(s, mon + k, b, mon + k);
    if (k < 3) s = A.skip(s, mon + k, a, 'Tired', mon + k);
    else s = A.tick(s, mon + k, a, mon + k);
    s = R.closeDays(s, mon + k + 1);
  }
  assert.deepEqual(
    A.slips(s, mon + 7).map(x => [x.name, x.missed, x.why]),
    [['Sleep', 3, 'Tired']],
  );
});
test('clashes are found', () => {
  assert.equal(
    R.clash([
      { name: 'A', time: '18:30', days: [0, 1] },
      { name: 'B', time: '18:30', days: [2] },
    ]),
    null,
  );
  assert.equal(
    R.clash([
      { name: 'A', time: '18:30', days: [0, 1] },
      { name: 'B', time: '18:30', days: [1] },
    ])?.day,
    1,
  );
});
test('quick add understands days, dates and times', () => {
  const q = (t: string) => {
    const r = quick(t, mon);
    return [r.name, r.day - mon, r.time];
  };
  assert.deepEqual(q('call the bank tomorrow 5 pm'), ['Call the bank', 1, '17:00']);
  assert.deepEqual(q('meet Arun at 18:45'), ['Meet Arun', 0, '18:45']);
  assert.deepEqual(q('gym friday 7am'), ['Gym', 4, '07:00']);
  assert.deepEqual(q('monday report'), ['Report', 7, undefined]);
  assert.deepEqual(q('pay rent 6 jan'), ['Pay rent', 2, undefined]);
  assert.deepEqual(q('buy 12 eggs'), ['Buy 12 eggs', 0, undefined]);
  assert.deepEqual(q('call 25:99'), ['Call 25:99', 0, undefined]);
  assert.deepEqual(q('sunday 12 am'), ['', 6, '00:00']);
  assert.deepEqual(q('  '), ['', 0, undefined]);
});

test('calendar: things at the same time stand side by side, later ones start again on the left', () => {
  const s = {
      ...empty(),
      items: [
        I('A', { time: '09:00', long: 60 }),
        I('B', { time: '09:30', long: 30 }),
        I('C', { time: '10:00', long: 30 }),
        I('D', { time: '23:50', long: 60 }),
        I('E'),
      ],
    },
    b = blocks(s, calList(s, mon, mon), mon);
  assert.deepEqual(
    b.map(x => [x.x.item.name, x.lane, x.lanes, x.to]),
    [
      ['A', 0, 2, 600],
      ['B', 1, 2, 600],
      ['C', 0, 1, 630],
      ['D', 0, 1, 1440],
    ],
  );
  assert.equal(monthDays(2027 * 12 + 1).length, 28); // February 2027 starts on a Monday
  assert.equal(monthDays(2027 * 12 + 4).length % 7, 0);
});

test('quick add reads dates the way people type them', () => {
  // mon is Monday 4 January 2027
  const g = (t: string) => {
    const q = quick(t, mon);
    return [q.name, q.day - mon, q.time, q.dated];
  };
  assert.deepEqual(g('Bike insurance, january 9th'), ['Bike insurance', 5, undefined, true]);
  assert.deepEqual(g('Bike insurance jan 9 5 pm'), ['Bike insurance', 5, '17:00', true]);
  assert.deepEqual(g('Bike insurance, 9th of January'), ['Bike insurance', 5, undefined, true]);
  assert.deepEqual(g('Pay rent 9/1'), ['Pay rent', 5, undefined, true]);
  assert.deepEqual(g('Buy milk, eggs tomorrow'), ['Buy milk, eggs', 1, undefined, true]);
  assert.deepEqual(g('Tomorrow, call dad at 7:30 pm'), ['Call dad', 1, '19:30', true]);
  assert.deepEqual(g('Dentist day after tomorrow 11:00'), ['Dentist', 2, '11:00', true]);
  assert.deepEqual(g('Renew pass in 2 weeks'), ['Renew pass', 14, undefined, true]);
  assert.deepEqual(g('Meet Joe sat'), ['Meet Joe', 5, undefined, true]);
  assert.deepEqual(g('Buy sun cream'), ['Buy sun cream', 0, undefined, false]);
  assert.deepEqual(g('Buy 1/2 kg rice'), ['Buy 1/2 kg rice', 0, undefined, false]);
  assert.deepEqual(g('Run march 10 km'), ['Run march 10 km', 0, undefined, false]);
  assert.deepEqual(g('Mark the marching band'), ['Mark the marching band', 0, undefined, false]);
  assert.equal(g('Tax 30/2')[1], 0);
});

test('a plan written by an AI is read, checked and added', () => {
  const t =
      'Sure! Here it is:\n```json\n{"plan":{"name":"Get fit","why":"x","start":"2027-01-04","end":"2027-04-04","phases":[["A",2],["B",6]]},"items":[{"name":"Gym","repeat":"4 a week","time":"18:30","phase":2,"must":true,"remind":"full","sound":"vib","again":true},{"name":"Walk","repeat":"mon-fri","time":"7:05"},{"name":"Pay","kind":"task","repeat":"once","start":"2027-01-09","plan":false},{"name":"Old","repeat":"once","start":"2026-12-01"},{"name":"Odd","repeat":"sometimes"},]}\n```\nEnjoy!',
    x = readShared(t, mon) as Incoming;
  assert.equal(x.plan!.name, 'Get fit');
  assert.deepEqual(
    x.items.map(i => [i.name, i.rep.type, i.time, i.phase, i.must, i.remind, i.full, i.sound, i.push, !!i.plan]),
    [
      ['Gym', 'times', '18:30', 1, true, true, true, 'vib', 'repeat', true],
      ['Walk', 'days', '07:05', 0, false, true, false, 'both', 'once', true],
      ['Pay', 'once', undefined, 0, false, false, false, 'both', 'once', false],
    ],
  );
  assert.equal(x.notes.length, 2);
  const s = addShared(empty(), x, mon);
  assert.ok(typeof s !== 'string' && s.ready && s.plans.length === 1 && s.items.length === 3);
  assert.deepEqual(twins(s as State, x), { plan: true, items: 3 });
  // The example in the instructions must be readable too
  assert.equal((readShared(howTo(mon), mon) as Incoming).items[0].name, 'Gym');
});
test('text from outside cannot break anything', () => {
  for (const t of [
    '',
    'hello',
    '{',
    '[]',
    '{"items":"x"}',
    '{"items":[null,5,{"name":{}},{"name":""}]}',
    '{"plan":{"name":"P","start":"2027-13-40"}}'.replace('"P"', '""'),
  ])
    assert.equal(typeof readShared(t, mon), 'string', t);
  const x = readShared(
    '{"plan":{"name":"P","phases":"no"},"items":[{"name":"A","time":"99:99","minutes":1e9,"phase":50,"repeat":"daily","must":"yes","sound":"loud"}]}',
    mon,
  ) as Incoming;
  assert.deepEqual(
    [x.items[0].time, x.items[0].long, x.items[0].phase, x.items[0].must, x.items[0].sound],
    [undefined, 720, 0, false, 'both'],
  );
  const many = readShared(
    JSON.stringify({ items: Array.from({ length: 6 }, (_, i) => ({ name: 'M' + i, repeat: 'daily', must: true })) }),
    mon,
  ) as Incoming;
  assert.equal(typeof addShared(empty(), many, mon), 'string');
  assert.equal(repeat('sat-mon')!.type, 'days');
  assert.equal(repeat('mon-xyz'), null);
});

test('many times a day: counts up, comes back at the next time, and is done with the last one', () => {
  const w = I('Water', { many: { every: 60, from: '09:00', to: '12:00', goal: 3 }, remind: true, must: true });
  let s = st([w]);
  const q = (min: number) => R.queue(s, mon, mon, min).map(x => x.item.name);
  assert.deepEqual(R.slots(w.many!), [540, 600, 660, 720]);
  assert.deepEqual(q(500), []);
  assert.equal(R.nextToday(s, mon, 500)!.at, '09:00');
  assert.deepEqual(q(545), ['Water']);
  s = A.tick(s, mon, w.id, mon, 545);
  assert.deepEqual(q(550), []);
  assert.deepEqual(q(605), ['Water']);
  assert.equal(R.shownAt(s, R.dayList(s, mon, mon)[0], mon), '1 of 3');
  s = A.tick(s, mon, w.id, mon, 665);
  assert.deepEqual(q(670), []);
  assert.equal(R.stat(s, mon, mon).done, 0);
  const l = nudges(s, mon, 6, 670).filter(n => n.id === w.id);
  assert.deepEqual(
    [l[0].min, l.filter(n => n.day === mon).length, l.filter(n => n.day === mon + 1).length, l.filter(n => n.day === mon + 5).length],
    [720, 1, 4, 0],
  );
  s = A.tick(s, mon, w.id, mon, 725);
  assert.equal(R.stat(s, mon, mon).ok.length, 1);
  assert.equal(nudges(s, mon, 0, 670).length, 0);
  s = A.tick(s, mon, w.id, mon, 730);
  assert.equal(R.shownAt(s, R.dayList(s, mon, mon)[0], mon), '2 of 3');
  assert.ok(A.checkItem(s, { ...w, many: { ...w.many!, to: '08:00' } }, mon));
});
test('birthdays come every year, and can be announced before', () => {
  const b = I('Birthday', { kind: 'reminder', rep: { type: 'yearly' }, start: dayOf(2027, 0, 12), remind: true, ahead: 7 }),
    s = st([b]);
  for (const y of [2027, 2028, 2035]) assert.ok(R.falls(b, dayOf(y, 0, 12)), String(y));
  assert.ok(!R.falls(b, dayOf(2028, 1, 12)));
  const leap = I('Leap', { rep: { type: 'yearly' }, start: dayOf(2028, 1, 29) });
  assert.ok(R.falls(leap, dayOf(2029, 1, 28)) && R.falls(leap, dayOf(2032, 1, 29)));
  const l = nudges(s, mon, 14, 0).filter(n => n.kind === 'item');
  assert.deepEqual(
    l.map(n => [n.day - mon, n.key[0]]),
    [
      [1, 'a'],
      [8, 'i'],
    ],
  );
  assert.equal(R.itemWords(b), 'Every year on 12 January');
});
test('an AI can ask for many times a day and for every year', () => {
  const x = readShared(
    '{"items":[{"name":"Water","every":{"minutes":90,"from":"09:00","to":"21:00"}},{"name":"Mom","kind":"reminder","repeat":"yearly","start":"2027-05-02","before":1},{"name":"Bad","every":{"minutes":1,"from":"x"}}]}',
    mon,
  ) as Incoming;
  assert.deepEqual(
    x.items.map(i => [i.name, i.many?.goal, i.rep.type, i.ahead, i.remind]),
    [
      ['Water', 9, 'daily', undefined, true],
      ['Mom', undefined, 'yearly', 1, true],
      ['Bad', 145, 'daily', undefined, true],
    ],
  );
});

test('the progress picture counts everything on a day without must-dos', () => {
  const p = (must: number, ok: number, all: number, done: number) =>
    R.parts({ must: Array(must).fill('a'), ok: Array(ok).fill('a'), all, done, pts: 0 });
  assert.deepEqual(p(2, 1, 6, 4), { n: 1, of: 2 });
  assert.deepEqual(p(0, 0, 3, 2), { n: 2, of: 3 });
  assert.deepEqual(p(0, 0, 0, 0), { n: 0, of: 5 });
  assert.deepEqual(p(0, 0, 12, 1), { n: 1, of: 5 });
  assert.deepEqual(p(0, 0, 12, 11), { n: 4, of: 5 });
  assert.deepEqual(p(0, 0, 12, 12), { n: 5, of: 5 });
});
