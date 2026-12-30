// Draws the widgets as a page to look at, and the pictures for Android's widget picker.
// npx tsx test/sheet.ts <out.html> sizes|looks|cal|picker [palette]
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as A from '../src/core/actions';
import { dayOf } from '../src/core/dates';
import { empty, newItem, newProduct, State } from '../src/core/model';
import { flip, listBlock, newNote, saveNote, textBlock } from '../src/core/pages';
import { fontFile } from './font-file';
import { LOOKS } from '../src/theme/looks';
import { Ask, draw } from '../src/widgets/draw';
import { WIDGETS } from '../src/widgets/list';
import { html } from './html';
const [out, mode, palette = 'own'] = process.argv.slice(2),
  mon = dayOf(2027, 0, 4),
  item = (name: string, m = {}) => newItem(mon, { name, ...m });
let s: State = {
  ...empty(),
  ready: true,
  items: [
    item('Wake up early', { time: '06:00', must: true }),
    item('Exercise', { time: '18:30', must: true }),
    item('Read', { time: '21:00', must: true }),
    item('Call home', { time: '20:00' }),
    item('Drink water'),
  ],
};
s = A.tick(s, mon, s.items[0].id, mon);
s = A.saveProduct(s, newProduct({ name: 'Shampoo', finish: mode === 'sizes' ? mon : mon + 9 }));
s = A.saveProduct(s, newProduct({ name: 'Toothpaste', finish: mon + 16 }));
s = saveNote(
  s,
  newNote({ title: 'Packing list', pin: 1, blocks: [flip([listBlock(['Chargers', 'Shoes', 'Books', 'Water bottle'])], '')[0]] }),
);
s = {
  ...s,
  notes: s.notes.map(n => ({
    ...n,
    blocks: n.blocks.map(b => (b.k === 'list' ? { ...b, items: b.items.map((x, i) => ({ ...x, on: i === 0 })) } : b)),
  })),
};
s = saveNote(s, newNote({ title: 'Shop sizes', pin: 2, blocks: [textBlock('Shirt, shoes and belt, so I never have to guess')] }));
s = { ...s, notes: s.notes.map(n => (n.title === 'Packing list' ? { ...n, pin: 3 } : n)) };
const cell = (look: string, id: string, w: number, h: number, dark: boolean, ask: Ask = '') => {
  const l = LOOKS.find(x => x.name === look)!;
  return `<div class="w" id="${id}" style="width:${w}px;height:${h}px;--fam:'${look}';--big:'${look} big';font-family:'${look}'">${html(draw({ ...s, set: { ...s.set, theme: l.name, palette } }, { id, w, h }, dark, mon, 1110, ask))}</div>`;
};
let body = '';
if (mode === 'picker')
  for (const w of WIDGETS)
    body += cell('Stack', w.id, w.size[0] * 73 - 16, w.size[1] * 118 - 16 > 400 ? 330 : [0, 60, 146, 250, 330][w.size[1]], true);
else if (mode === 'cal')
  LOOKS.forEach(
    (l, i) =>
      (body += `<section>${cell(l.name, 'CalDay', 330, 330, i % 2 === 0)}${cell(l.name, 'CalWeek', 330, 240, i % 2 === 1)}${cell(l.name, 'CalMonth', 330, 330, i % 2 === 0)}${i < 2 ? cell(l.name, 'CalDay', 200, 200, true) + cell(l.name, 'CalWeek', 240, 140, true) + cell(l.name, 'CalMonth', 240, 210, true) + cell(l.name, 'CalMonth', 330, 500, true) : ''}</section>`),
  );
else if (mode === 'looks')
  LOOKS.forEach(
    (l, i) =>
      (body += `<section>${cell(l.name, 'Now', 330, 150, i % 2 === 0)}${cell(l.name, 'DayRing', 150, 150, i % 2 === 0)}${cell(l.name, 'NextUp', 276, 150, i % 2 === 1)}${cell(l.name, 'QuickAdd', 276, 60, i % 2 === 1)}</section>`),
  );
else
  for (const [w, h] of [
    [57, 57],
    [130, 60],
    [130, 130],
    [200, 110],
    [276, 110],
    [330, 150],
    [330, 330],
  ])
    for (const look of ['Stack', 'Sunrise'])
      body += `<section>${WIDGETS.map(x => cell(look, x.id, w, h, true)).join('')}${cell(look, 'Now', w, h, true, 'late')}${cell(look, 'Now', w, h, true, 'skip')}</section>`;
const faces = LOOKS.map(l => {
  const f = fontFile(l);
  return `@font-face{font-family:'${l.name}';src:url('file://${resolve(f.text)}');font-weight:400}@font-face{font-family:'${l.name}';src:url('file://${resolve(f.bold)}');font-weight:700}@font-face{font-family:'${l.name} big';src:url('file://${resolve(f.big)}');font-weight:100 900}`;
}).join('');
writeFileSync(
  out,
  `<meta charset="utf-8"><style>${faces}*{box-sizing:border-box}body{margin:10px;background:${mode === 'picker' ? 'transparent' : '#3b5866'};width:max-content}section{display:flex;gap:10px;margin-bottom:10px;align-items:flex-start}.w{overflow:hidden;flex:none;}.row,.col,.stack{display:flex;min-width:0;min-height:0;flex-shrink:0}.flex{}.col{flex-direction:column}.stack{display:grid;place-items:center}.stack>*{grid-area:1/1}.t{min-width:0;overflow:hidden;text-overflow:ellipsis}.g{display:inline-flex;flex:none}</style>${body}`,
);
