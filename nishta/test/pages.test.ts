import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayOf } from '../src/core/dates';
import { addPoint, near, pathOf, Stroke, tooSmall } from '../src/core/draw';
import { empty, newItem, State } from '../src/core/model';
import * as P from '../src/core/pages';
import { nudges } from '../src/core/remind';
import { LOOKS } from '../src/theme/looks';
import { moodSvg } from '../src/theme/mood';
import { draw } from '../src/widgets/draw';
import type { Node, Tap } from '../src/widgets/node';
const now = dayOf(2027, 0, 4),
  T = P.textBlock,
  file = (k: 'photo' | 'file', id = 'f1'): P.Block => ({ id, k, f: { id, name: 'Plan.pdf', size: 1, mime: 'x' } });
test('there is always one empty line at the end, and none in between', () => {
  const l = P.tidy([T('a'), T(' '), T('b')]);
  assert.deepEqual(
    l.map(b => (b.k === 'text' ? b.t : b.k)),
    ['a\nb'],
  );
  assert.deepEqual(
    P.tidy([T('a'), file('photo')]).map(b => b.k),
    ['text', 'photo', 'text'],
  );
  assert.equal(P.tidy([]).length, 1);
});
test('something new lands after the line the person is on, or takes the empty last place', () => {
  const a = T('a'),
    b = T('b');
  assert.deepEqual(
    P.insert([a, b], [file('photo')], a.id).map(x => x.id),
    [a.id, 'f1', b.id],
  );
  const l = P.insert([a, T()], [file('photo')]);
  assert.deepEqual(
    l.map(x => x.k),
    ['text', 'photo', 'text'],
  );
});
test('parts move up and down, but not below the empty last line', () => {
  const l = P.tidy([T('a'), file('photo')]);
  assert.equal(P.shift(l, 'f1', -1)[0].id, 'f1');
  assert.equal(P.canShift(l, 'f1', 1), false);
  assert.equal(P.canShift(l, l[0].id, -1), false);
});
test('an empty page is not a page, a mood alone is', () => {
  assert.ok(P.blank({ title: ' ', blocks: [T(' '), P.listBlock()] }));
  assert.ok(!P.blank({ title: '', mood: 0, blocks: [] }));
  assert.ok(!P.blank({ title: '', blocks: [file('file')] }));
});
test('a locked note says nothing about itself', () => {
  const n = P.newNote({ title: 'Secret', lock: true, blocks: [T('words')] });
  assert.equal(P.titleOf(n), 'Locked note');
  assert.equal(P.found(n, 'secret'), false);
  assert.equal(P.found(n, ''), true);
  assert.equal(P.pinned({ ...empty(), notes: [{ ...n, pin: 1 }] }).length, 0);
});
test('lines that can be a task: words and open list lines, once each', () => {
  const l = P.listBlock(['Buy milk', 'Call home']);
  if (l.k === 'list') l.items[0].on = true;
  assert.deepEqual(P.linesOf({ title: '', blocks: [T('Run early\n\nCall home'), l] }), ['Run early', 'Call home']);
  assert.equal(P.taskName('- Ask for leave.'), 'Ask for leave');
  assert.ok(P.taskName('word '.repeat(40)).length <= 80);
});
test('a ready-made copy has new names and nothing ticked', () => {
  const l = P.listBlock(['a']);
  if (l.k === 'list') l.items[0].on = true;
  const [c] = P.fresh([l, file('photo')]);
  assert.ok(c.k === 'list' && !c.items[0].on && c.items[0].id !== (l.k === 'list' ? l.items[0].id : ''));
  assert.equal(P.fresh([file('photo')]).length, 0);
  for (const k of P.KINDS) assert.ok(k.make().length >= 1);
});
test('on this day: a year, a month and a week ago, never a day that is not the same', () => {
  const e = { t: 'x', n: 0 },
    at = (...l: number[]) => Object.fromEntries(l.map(d => [d, e]));
  assert.deepEqual(
    P.onThisDay(at(dayOf(2026, 0, 4), dayOf(2025, 0, 4), dayOf(2026, 11, 4), now - 7), now).map(x => x.words),
    ['A year ago today', '2 years ago today', 'A month ago', 'A week ago'],
  );
  assert.equal(P.onThisDay(at(dayOf(2027, 1, 28)), dayOf(2028, 1, 29)).length, 0);
  assert.equal(P.onThisDay(at(dayOf(2027, 1, 28)), dayOf(2027, 2, 31)).length, 0);
});
test('what goes with good days needs two weeks of moods', () => {
  const run = newItem(now - 40, { name: 'Run' }),
    s: State = { ...empty(), items: [run], log: {} },
    x: P.Index = {};
  for (let i = 0; i < 14; i++) {
    x[now - i] = { t: '', n: 0, m: i % 2 ? 4 : 1 };
    if (i % 2) s.log[now - i] = { [run.id]: { s: 'done' } };
  }
  assert.deepEqual(P.goodWith(s, x, now - 180, now), [{ id: run.id, name: 'Run', good: 7, of: 7, other: 0, not: 7 }]);
  // As good without it as with it: that says nothing
  const same = Object.fromEntries(Object.keys(x).map(d => [d, { t: '', n: 0, m: 4 }]));
  assert.equal(P.goodWith(s, same, now - 180, now).length, 0);
  delete x[now];
  assert.equal(P.goodWith(s, x, now - 180, now).length, 0);
});
test('searching the journal finds words and moods', () => {
  const x: P.Index = { 1: { t: 'Ran by the Sea', n: 0 }, 2: { t: '', n: 0, m: 4 } };
  assert.deepEqual(P.searchDays(x, 'sea'), [1]);
  assert.deepEqual(P.searchDays(x, 'great'), [2]);
  assert.deepEqual(P.searchDays(x, ''), [2, 1]);
});
test('corners of a paper may not cross', () => {
  assert.equal(P.crossed([0.1, 0.1, 0.9, 0.1, 0.9, 0.9, 0.1, 0.9]), false);
  assert.equal(P.crossed([0.9, 0.1, 0.1, 0.1, 0.9, 0.9, 0.1, 0.9]), true);
});
test('sizes and lengths in words', () => {
  assert.equal(P.sizeWords(1_240_000), '1.2 MB');
  assert.equal(P.sizeWords(312_000_000), '312 MB');
  assert.equal(P.secsWords(42.4), '0:42');
  assert.equal(P.secsWords(3725), '1:02:05');
});
test('the eraser finds the line under it and no other', () => {
  const s = (k: Stroke['k'], p: number[]): Stroke => ({ k, p, c: 'ink', w: 10 });
  assert.ok(near(s('free', [0, 0, 500, 0]), 250, 20));
  assert.ok(!near(s('free', [0, 0, 500, 0]), 250, 120));
  assert.ok(near(s('box', [100, 100, 500, 500]), 100, 300) && !near(s('box', [100, 100, 500, 500]), 300, 300));
  assert.ok(near(s('circle', [100, 100, 500, 500]), 300, 100) && !near(s('circle', [100, 100, 500, 500]), 110, 110));
  assert.ok(near(s('free', [50, 50]), 55, 50));
  assert.ok(tooSmall(s('box', [1, 1, 3, 3])) && !tooSmall(s('free', [1, 1])));
  assert.equal(addPoint([0, 0], 1, 1).length, 2);
  for (const k of ['free', 'line', 'arrow', 'box', 'circle'] as const)
    assert.doesNotMatch(pathOf(s(k, [10, 10, 200, 90])), /NaN|undefined/);
});
test('every theme has five moods of its own', () => {
  const seen = new Set<string>();
  for (const l of LOOKS) {
    const all = P.MOODS.map((_, i) => moodSvg(l.name, l.dark, i));
    assert.equal(new Set(all).size, 5);
    all.forEach(x => assert.doesNotMatch(x, /NaN|undefined/));
    seen.add(l.name);
  }
  assert.equal(seen.size, LOOKS.length);
});
test('the evening reminder comes at night, but not on a day with a page', () => {
  const s: State = {
      ...empty(),
      set: { ...empty().set, evening: { on: true, time: '23:00' }, sleep: { on: true, from: '22:45', to: '06:15' } },
    },
    j = (t: State) => nudges(t, now, 1, 600).filter(n => n.kind === 'journal');
  assert.equal(j(s).length, 2);
  assert.deepEqual(
    j({ ...s, wrote: now }).map(n => n.day),
    [now + 1],
  );
  assert.equal(j({ ...s, set: { ...s.set, evening: { on: false, time: '23:00' } } }).length, 0);
});
test('the note widget ticks lines, turns pages and never shows a locked note', () => {
  const l = P.listBlock(['One', 'Two']),
    a = P.newNote({ title: 'First', pin: 2, blocks: [l] }),
    b = P.newNote({ title: 'Second', pin: 1, blocks: [T('words')] }),
    x = P.newNote({ title: 'Hidden', pin: 9, lock: true }),
    s = { ...empty(), ready: true, notes: [a, b, x] },
    at = (by: number, h = 240) => draw(s, { id: 'Note', w: 330, h }, true, now, 600, '', by);
  const taps = (n: Node): Tap[] => (n.k === 'svg' ? [] : [...(n.tap ? [n.tap] : []), ...('c' in n ? n.c.flatMap(taps) : [])]);
  assert.ok(JSON.stringify(at(0)).includes('First') && JSON.stringify(at(1)).includes('Second') && JSON.stringify(at(2)).includes('First'));
  assert.equal(taps(at(0)).filter(t => t.do === 'line').length, 2);
  assert.ok(!JSON.stringify([at(0), at(1), at(-1)]).includes('Hidden'));
  for (const h of [80, 110, 150, 500]) at(0, h);
});

const shape = (l: P.Block[]) => l.map(b => (b.k === 'text' ? b.t : b.k));
test('a photo lands where the person is writing, and the text joins again when it goes', () => {
  const a = T('one\ntwo'),
    l = P.insert([a], [file('photo')], a.id, 3);
  assert.deepEqual(shape(l), ['one', 'photo', 'two']);
  assert.deepEqual(shape(P.tidy(l.filter(b => b.k !== 'photo'))), ['one\ntwo']);
  assert.deepEqual(shape(P.insert([a], [file('photo')], a.id, 7)), ['one\ntwo', 'photo', '']);
  assert.deepEqual(shape(P.insert([a], [file('photo')], a.id, 0)), ['photo', 'one\ntwo']);
});
test('a photo moves past a long text one paragraph at a time', () => {
  let l = P.tidy([T('one\ntwo\nthree'), file('photo')]);
  l = P.shift(l, 'f1', -1);
  assert.deepEqual(shape(l), ['one\ntwo', 'photo', 'three']);
  l = P.shift(l, 'f1', -1);
  assert.deepEqual(shape(l), ['one', 'photo', 'two\nthree']);
  l = P.shift(l, 'f1', -1);
  assert.deepEqual(shape(l), ['photo', 'one\ntwo\nthree']);
  l = P.shift(P.shift(P.shift(l, 'f1', 1), 'f1', 1), 'f1', 1);
  assert.deepEqual(shape(l), ['one\ntwo\nthree', 'photo', '']);
});
test('every heading has a line under it to write on', () => {
  const l = P.tidy([T('Agenda', true), T('Decided', true), T('Next', true)]);
  assert.deepEqual(shape(l), ['Agenda', '', 'Decided', '', 'Next', '']);
  // They are not kept, and come back when the page is opened again
  assert.deepEqual(shape(P.packed({ title: '', blocks: l }).blocks), ['Agenda', 'Decided', 'Next']);
  assert.deepEqual(shape(P.tidy([T('To buy', true), P.listBlock(['Milk'])])), ['To buy', 'list', '']);
});
test('what was done stays with the page when a habit is deleted, and an untick counts', () => {
  const d = (id: string): P.Did => ({ id, name: id, at: '', done: true });
  assert.deepEqual(
    P.didOf([d('gone'), d('run'), d('gym')], [d('gym')], id => id !== 'gone').map(x => x.id),
    ['gym', 'gone'],
  );
});
test('headings move past the empty lines under them', () => {
  const [a, b] = [T('One', true), T('Two', true)],
    l = P.tidy([a, b]);
  assert.equal(P.canShift(l, a.id, -1), false);
  assert.deepEqual(shape(P.shift(l, b.id, -1)).filter(Boolean), ['Two', 'One']);
  assert.deepEqual(shape(P.shift(l, a.id, 1)).filter(Boolean), ['Two', 'One']);
  assert.equal(P.canShift(l, b.id, 1), false);
});
