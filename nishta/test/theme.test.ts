import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { Colors, contrast, LOOKS, lookOf, OWN, PALETTES, quietOn } from '../src/theme/looks';
import { moodSvg } from '../src/theme/mood';
import { MOVES } from '../src/theme/motion';
import { hero } from '../src/theme/hero';
const ratio = contrast,
  readable = (name: string, c: Colors, least: number) => {
    assert.deepEqual(Object.keys(c).sort(), ['acc', 'bg', 'card', 'ink', 'line', 'mut', 'on', 'tint', 'two']);
    for (const [k, v] of Object.entries(c)) assert.match(v, /^#[0-9a-f]{6}$/, `${name} ${k}`);
    for (const [a, b] of [
      [c.ink, c.bg],
      [c.ink, c.card],
      [c.mut, c.bg],
      [c.mut, c.card],
      [c.on, c.acc],
      [c.on, quietOn(c)],
      [c.tint, c.bg],
      [c.tint, c.card],
    ])
      assert.ok(ratio(a, b) >= 4.5, `${name} ${a} on ${b}`);
    assert.ok(ratio(c.two, c.bg) >= least, `${name}: the second colour is seen`);
    assert.notEqual(c.card, c.bg, name);
  };
test('22 looks, each readable in light and dark', () => {
  assert.equal(LOOKS.length, 22);
  assert.equal(new Set(LOOKS.map(l => l.name)).size, 22);
  for (const l of LOOKS) for (const c of [l.light, l.dark]) readable(l.name, c, 1.4);
});
test('ten palettes, each readable, and each fits every look', () => {
  assert.equal(PALETTES.length, 10);
  assert.equal(new Set([OWN, ...PALETTES.map(p => p.name)]).size, 11);
  for (const p of PALETTES) {
    for (const c of [p.light, p.dark]) readable(p.name, c, 1.6);
    for (const l of LOOKS) {
      const m = lookOf(l.name, p.name);
      assert.deepEqual({ ...m, light: l.light, dark: l.dark }, l);
      assert.equal(m.light, p.light);
      assert.equal(m.dark, p.dark);
      assert.equal(m, lookOf(l.name, p.name));
    }
  }
});
test('without a palette, or with an unknown one, a look keeps its own colours', () => {
  for (const l of LOOKS) for (const p of [undefined, OWN, 'Gone']) assert.equal(lookOf(l.name, p), l);
  assert.equal(lookOf('Gone'), LOOKS[0]);
});
test('every look moves in its own way and has a mood of its own', () => {
  const moves = LOOKS.map(l => JSON.stringify(MOVES[l.name] ?? assert.fail(l.name)));
  assert.equal(new Set(moves).size, LOOKS.length);
  const c = LOOKS[0].dark;
  for (const l of LOOKS.slice(1)) assert.notEqual(moodSvg(l.name, c, 2), moodSvg('Stack', c, 2), l.name);
});
test('every font file exists', () => {
  const r = createRequire(process.cwd() + '/package.json'),
    FILES = Object.fromEntries(
      [...readFileSync('src/theme/fonts.ts', 'utf8').matchAll(/(\w+): require\('([^']+)'\)/g)].map(m => [m[1], m[2]]),
    );
  for (const f of Object.values(FILES)) assert.ok(r.resolve(f));
  for (const l of LOOKS) for (const f of [l.font.regular, l.font.bold, l.big].filter(Boolean)) assert.ok(f! in FILES, f);
});
test('every picture can be drawn at any size and progress', () => {
  for (const l of LOOKS)
    for (const [w, h] of [
      [350, 120],
      [130, 126],
      [60, 40],
      [24, 24],
      [390, 200],
    ])
      for (let of = 1; of <= 9; of++)
        for (let k = 0; k <= of * 4; k++) {
          const n = k / 4,
            x = hero(l.name, l.dark, w, h, n, of);
          assert.ok(!/NaN|undefined|Infinity|\de-\d/.test(x), `${l.name} ${n}/${of} ${w}x${h}`);
          assert.ok(x.length > 150, `${l.name} has a picture`);
          // A name that stands twice in one tag stops the picture on Android
          for (const tag of x.match(/<[a-z][^>]*>/g) ?? []) {
            const names = tag.match(/ [a-z][\w-]*(?==")/gi) ?? [];
            assert.equal(new Set(names).size, names.length, `${l.name}: ${tag}`);
          }
          assert.equal((x.match(/<[a-z]/g) ?? []).length, (x.match(/\/>|<\//g) ?? []).length, `${l.name} is closed`);
        }
});
