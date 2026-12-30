import assert from 'node:assert/strict';
import test from 'node:test';
import * as A from '../src/core/actions';
import { dayOf } from '../src/core/dates';
import { empty, newItem, newProduct, State } from '../src/core/model';
import { contrast, LOOKS, PALETTES } from '../src/theme/looks';
import { draw, lookFor } from '../src/widgets/draw';
import { WIDGETS } from '../src/widgets/list';
import type { Node, Tap } from '../src/widgets/node';
const mon = dayOf(2027, 0, 4),
  item = (name: string, m = {}) => newItem(mon, { name, ...m });
let s: State = {
  ...empty(),
  ready: true,
  items: [item('Gym', { time: '18:30', must: true }), item('Secret thing', { time: '19:00', hidden: true }), item('Water')],
};
s = A.saveProduct(s, newProduct({ name: 'Cream', finish: mon }));
const walk = (n: Node, f: (n: Node) => void): void => {
  f(n);
  if ('c' in n) n.c.forEach(x => walk(x, f));
};
const all = (n: Node) => {
  const words: string[] = [],
    taps: Tap[] = [];
  walk(n, x => {
    if (x.k === 'text') words.push(x.t);
    if ('label' in x && x.label) words.push(x.label);
    if ('tap' in x && x.tap) taps.push(x.tap);
  });
  return { words, taps, json: JSON.stringify(n) };
};
test('every widget draws in every look, size and state', () => {
  for (const l of LOOKS)
    for (const w of WIDGETS)
      for (const [x, y] of [
        [40, 40],
        [57, 57],
        [110, 40],
        [130, 110],
        [180, 110],
        [276, 130],
        [330, 300],
        [400, 600],
      ])
        for (const t of [s, empty(), { ...empty(), ready: true }])
          for (const ask of ['', 'late', 'skip'] as const) {
            const o = all(draw({ ...t, set: { ...t.set, theme: l.name } }, { id: w.id, w: x, h: y }, true, mon, 1110, ask));
            assert.ok(!/NaN|undefined|null/.test(o.json), `${l.name} ${w.id} ${x}x${y}`);
            assert.ok(o.taps.length, `${w.id} ${x}x${y} can be tapped`);
          }
});
test('every word on every widget can be read, in every look with every palette', () => {
  let t = s;
  for (const n of ['One', 'Two']) t = A.saveItem(t, item(n, { time: '18:30', must: true }));
  t = A.tick(t, mon, t.items[0].id, mon);
  const check = (n: Node, bg: string, name: string): void => {
    if (n.k === 'text')
      assert.ok(contrast(n.color, bg) >= 4.4, `${name}: ${n.t} ${n.color} on ${bg} is ${contrast(n.color, bg).toFixed(2)}`);
    else if ('c' in n) n.c.forEach(x => check(x, n.s.bg ?? bg, name));
  };
  for (const l of LOOKS)
    for (const p of ['own', ...PALETTES.map(x => x.name)])
      for (const w of WIDGETS)
        for (const [x, y] of [
          [130, 110],
          [330, 300],
        ])
          for (const dark of [true, false])
            for (const ask of w.id === 'Now' ? (['', 'late', 'skip'] as const) : ([''] as const))
              check(
                draw({ ...t, set: { ...t.set, theme: l.name, palette: p } }, { id: w.id, w: x, h: y }, dark, mon, 1110, ask),
                '#000000',
                `${l.name} ${p} ${w.id} ${x} ${dark ? 'dark' : 'light'} ${ask}`,
              );
});
test('a palette is on every widget, also on one with a theme of its own', () => {
  const t = { ...s, set: { ...s.set, theme: 'Orbit', palette: 'Moss', same: false, widgets: { Now: 'Kite' } } },
    moss = PALETTES.find(p => p.name === 'Moss')!;
  assert.equal(lookFor(t, 'Now').name, 'Kite');
  assert.equal(lookFor(t, 'DayRing').name, 'Orbit');
  for (const id of ['Now', 'DayRing']) assert.equal(lookFor(t, id).dark, moss.dark);
  // Saved before there were palettes
  const { palette: _, ...old } = t.set;
  assert.equal(lookFor({ ...t, set: old as typeof t.set }, 'Now').dark, LOOKS.find(l => l.name === 'Kite')!.dark);
});
test('the Now widget can be answered on the home screen', () => {
  const g = (ask: '' | 'late' | 'skip', w = 330) => all(draw(s, { id: 'Now', w, h: 130 }, true, mon, 1110, ask)).taps;
  assert.deepEqual(
    g('')
      .filter(t => t.do !== 'open')
      .map(t => t.do),
    ['tick', 'ask', 'ask'],
  );
  assert.deepEqual(
    g('late').map(t => t.do),
    ['late', 'late', 'late', 'ask'],
  );
  assert.deepEqual(
    g('skip', 276).map(t => t.do),
    ['skip', 'skip', 'ask'],
  );
  assert.deepEqual(
    g('skip').map(t => t.do),
    ['skip', 'skip', 'skip', 'ask'],
  );
});
test('private names never reach a widget', () => {
  for (const w of WIDGETS) assert.ok(!all(draw(s, { id: w.id, w: 330, h: 300 }, true, mon, 1150, '')).json.includes('Secret'), w.id);
});
test('quick add suggests only what was added twice', () => {
  const add = (t: State, n: string) => A.saveItem(t, newItem(mon, { name: n, kind: 'task', rep: { type: 'once' } }));
  const g = (t: State) => all(draw(t, { id: 'QuickAdd', w: 330, h: 140 }, true, mon, 600, '')).taps.filter(x => x.do === 'add');
  assert.equal(g(add(s, 'Call home')).length, 0);
  assert.equal(g(add(add(s, 'Call home'), 'call home')).length, 1);
});
test('a finished product is answered on the home screen', () => {
  assert.deepEqual(
    all(draw(s, { id: 'RunningOut', w: 276, h: 130 }, true, mon, 600, '')).taps.map(t => t.do),
    ['open', 'buy', 'left', 'wait'],
  );
});
test('the calendar widgets keep the order of the day', () => {
  let t = s;
  for (const [n, at, once] of [
    ['Zed late', '20:00', true],
    ['Early one', '07:00', false],
  ] as const)
    t = A.saveItem(
      t,
      newItem(mon, { name: n, kind: once ? 'task' : 'habit', time: at, rep: once ? { type: 'once' } : { type: 'daily' } } as never),
    );
  const words = JSON.stringify(draw(t, { id: 'CalWeek', w: 340, h: 300 }, true, mon, 600, ''));
  assert.ok(words.indexOf('Early one') > 0 && words.indexOf('Early one') < words.indexOf('Zed late'));
});
