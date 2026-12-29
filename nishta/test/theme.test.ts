import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { LOOKS } from '../src/theme/looks';
import { hero } from '../src/theme/hero';
const lum = (h: string) => {
  const v = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
};
const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
test('fifteen looks, each readable in light and dark', () => {
  assert.equal(LOOKS.length, 15);
  for (const l of LOOKS)
    for (const c of [l.light, l.dark])
      for (const [a, b] of [
        [c.ink, c.bg],
        [c.ink, c.card],
        [c.mut, c.bg],
        [c.mut, c.card],
        [c.on, c.acc],
        [c.tint, c.bg],
        [c.tint, c.card],
      ])
        assert.ok(ratio(a, b) >= 4.5, `${l.name} ${a} on ${b}`);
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
      [390, 200],
    ])
      for (let of = 1; of <= 5; of++)
        for (let n = 0; n <= of; n++)
          assert.ok(!/NaN|undefined|Infinity|\de-\d/.test(hero(l.name, l.dark, w, h, n, of)), `${l.name} ${n}/${of} ${w}x${h}`);
});
