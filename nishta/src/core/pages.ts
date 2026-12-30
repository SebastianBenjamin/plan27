// Notes and journal pages: what they are made of, and everything about them that can be worked out without a phone.
import { addMonths, Day, short, utc } from './dates';
import { newId, State } from './model';
import type { Stroke } from './draw';
import { due } from './rules';
export type Media = {
  id: string;
  name: string; // as it was called on the phone, with its ending
  size: number;
  mime: string;
  w?: number;
  h?: number;
  secs?: number;
};
export type Line = { id: string; t: string; on: boolean };
export type Block =
  | { id: string; k: 'text'; t: string; big?: boolean }
  | { id: string; k: 'list'; items: Line[] }
  | { id: string; k: 'draw'; s: Stroke[]; h: number; paper: Paper } // h: height when it is 1000 wide
  | { id: string; k: 'photo'; f: Media; s?: Stroke[] }
  | { id: string; k: 'video'; f: Media }
  | { id: string; k: 'audio'; f: Media; lev?: number[] }
  | { id: string; k: 'file'; f: Media };
export type Paper = 'plain' | 'lines' | 'dots' | 'grid';
// did: what was ticked and skipped, kept with a journal page, so deleting a habit later does not empty it
export type Did = { id?: string; name: string; at: string; done: boolean; why?: string; own?: boolean }; // own: a private one
// What is true now, and what was kept of habits that are not there any more
export const didOf = (kept: Did[] | undefined, now: Did[], there: (id: string) => boolean): Did[] => [
  ...now,
  ...(kept ?? []).filter(x => !now.some(y => y.id === x.id) && !(x.id && there(x.id))),
];
export type Sheet = { title: string; mood?: number; blocks: Block[]; did?: Did[] };
export type Note = Sheet & { id: string; pin?: number; lock?: boolean; made: number; at: number };
export type Ready = { id: string; name: string; blocks: Block[] };
export const MOODS = ['Rough', 'Low', 'Okay', 'Good', 'Great'];
export const ASK = ['What was good today?', 'What was hard, and why?', 'What will you do differently tomorrow?'];
export const textBlock = (t = '', big?: boolean): Block => ({ id: newId(), k: 'text', t, ...(big ? { big } : {}) });
export const listBlock = (l: string[] = ['']): Block => ({
  id: newId(),
  k: 'list',
  items: l.map(t => ({ id: newId(), t, on: false })),
});
export const media = (b: Block) => ('f' in b ? b.f : undefined);
export const filesOf = (l: Block[]) => l.flatMap(b => media(b)?.id ?? []);
export const isEmpty = (b: Block) =>
  b.k === 'text' ? !b.t.trim() : b.k === 'list' ? b.items.every(i => !i.t.trim()) : b.k === 'draw' ? !b.s.length : false;
export const blank = (p: Sheet) => !p.title.trim() && p.mood === undefined && p.blocks.every(isEmpty);
// There is always a place to go on writing at the end. Empty places in between go away.
export function tidy(l: Block[]): Block[] {
  const out: Block[] = [];
  l.forEach((b, i) => {
    const was = out[out.length - 1];
    if (b.k === 'text' && !b.big && was?.k === 'text' && !was.big) {
      // Two texts that meet are one text again
      if (b.t.trim()) out[out.length - 1] = { ...was, t: was.t.trim() ? `${was.t.trimEnd()}\n${b.t}` : b.t };
    } else if (
      b.k !== 'text' ||
      b.t.trim() ||
      i === l.length - 1 ||
      (b.big && i === l.length - 2) ||
      (!b.big && was?.k === 'text' && was.big)
    ) {
      // A heading with nothing under it gets a line to write on before the next one
      if (b.k === 'text' && b.big && was?.k === 'text' && was.big) out.push(textBlock());
      out.push(b);
    }
  });
  const last = out[out.length - 1];
  return last?.k === 'text' && !last.big ? out : [...out, textBlock()];
}
// What is kept: without the empty parts
export const packed = <T extends Sheet>(p: T): T => ({ ...p, title: p.title.trim(), blocks: p.blocks.filter(b => !isEmpty(b)) });
// pos: where in that text the person is writing. What is added lands there, between the two halves.
export function insert(l: Block[], add: Block[], after?: string, pos?: number): Block[] {
  const i = after ? l.findIndex(b => b.id === after) : -1,
    here = l[i];
  if (here?.k === 'text' && !here.big && pos !== undefined && here.t.slice(pos).trim() && add.length) {
    const a = here.t.slice(0, pos).trimEnd(),
      z = here.t.slice(pos).trimStart();
    return tidy([...l.slice(0, i), ...(a ? [{ ...here, t: a }] : []), ...add, textBlock(z), ...l.slice(i + 1)]);
  }
  const // An empty last line is where the person is: new things take its place
    at = i >= 0 ? i + 1 : l.length && isEmpty(l[l.length - 1]) ? l.length - 1 : l.length;
  return tidy([...l.slice(0, at), ...add, ...l.slice(at)]);
}
export function shift(l: Block[], id: string, by: 1 | -1): Block[] {
  const i = l.findIndex(b => b.id === id);
  let j = i + by;
  // Past the empty lines under headings; the one at the end is not a place
  while (l[j]?.k === 'text' && isEmpty(l[j]) && j < l.length - 1) j += by;
  if (i < 0 || j < 0 || j >= l.length || (l[j].k === 'text' && isEmpty(l[j]))) return l;
  const next = l[j];
  // Past a long text it goes one paragraph at a time
  if (next.k === 'text' && !next.big && next.t.trim().includes('\n')) {
    const all = next.t.trim(),
      cut = by < 0 ? all.lastIndexOf('\n') : all.indexOf('\n'),
      parts: Block[] = [{ ...next, t: all.slice(0, cut).trimEnd() }, l[i], textBlock(all.slice(cut + 1).trimStart())];
    return tidy(by < 0 ? [...l.slice(0, j), ...parts, ...l.slice(i + 1)] : [...l.slice(0, i), ...parts, ...l.slice(j + 1)]);
  }
  const out = [...l];
  [out[i], out[j]] = [out[j], out[i]];
  return tidy(out);
}
export const canShift = (l: Block[], id: string, by: 1 | -1) => shift(l, id, by) !== l;
const words = (f: Media) => f.name.replace(/\.[^.]{1,5}$/, '');
export const saidOf = (b: Block): string =>
  b.k === 'text'
    ? b.t.trim()
    : b.k === 'list'
      ? b.items
          .map(i => i.t.trim())
          .filter(Boolean)
          .join(', ')
      : b.k === 'draw'
        ? 'Drawing'
        : b.k === 'photo'
          ? 'Photo'
          : b.k === 'video'
            ? 'Video'
            : b.k === 'audio'
              ? 'Voice note'
              : words(b.f);
// All words of a page, for searching and for its first lines in a list
export const wordsOf = (l: Block[]) =>
  l
    .map(b => (b.k === 'text' || b.k === 'list' || b.k === 'file' ? saidOf(b) : ''))
    .filter(Boolean)
    .join('\n');
// Lines after each other, read as sentences
const flow = (t: string) => t.trim().replace(/([.!?,:;])?\s*\n\s*/g, (_, x) => (x ? x + ' ' : '. '));
export const firstWords = (p: Sheet, max = 160) => {
  const t = flow(wordsOf(p.blocks));
  return (t || [...new Set(p.blocks.filter(b => !isEmpty(b)).map(saidOf))].join(', ')).slice(0, max);
};
export const titleOf = (n: Pick<Note, 'title' | 'blocks' | 'lock'>) =>
  n.lock ? 'Locked note' : n.title.trim() || firstWords({ title: '', blocks: n.blocks }, 48) || 'Note';
export const ticks = (l: Block[]) => {
  const all = l.flatMap(b => (b.k === 'list' ? b.items.filter(i => i.t.trim()) : []));
  return { on: all.filter(i => i.on).length, of: all.length };
};
export const flip = (l: Block[], line: string): Block[] =>
  l.map(b =>
    b.k === 'list' && b.items.some(i => i.id === line) ? { ...b, items: b.items.map(i => (i.id === line ? { ...i, on: !i.on } : i)) } : b,
  );
// Every line that can be made a task
export const linesOf = (p: Sheet): string[] => [
  ...new Set(
    p.blocks
      .flatMap(b => (b.k === 'text' ? (b.big ? [] : b.t.split('\n')) : b.k === 'list' ? b.items.filter(i => !i.on).map(i => i.t) : []))
      .map(t => t.trim())
      .filter(Boolean),
  ),
];
export const taskName = (t: string) => {
  const s = t.replace(/^[-*•\s]+/, '').replace(/[.\s]+$/, '');
  if (s.length <= 80) return s;
  const cut = s.slice(0, 80);
  return cut.slice(0, Math.max(40, cut.lastIndexOf(' '))).trim();
};
export const sizeWords = (n: number) =>
  n < 1000
    ? `${n} B`
    : n < 1e6
      ? `${Math.round(n / 1000)} KB`
      : n < 1e9
        ? `${(n / 1e6).toFixed(n < 1e7 ? 1 : 0)} MB`
        : `${(n / 1e9).toFixed(1)} GB`;
export const secsWords = (s: number) => {
  const n = Math.max(0, Math.round(s)),
    m = Math.floor(n / 60);
  return m >= 60
    ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`
    : `${m}:${String(n % 60).padStart(2, '0')}`;
};
// ---------- Notes in the state
export const newNote = (p: Partial<Note> = {}, at = Date.now()): Note => ({ id: newId(), title: '', blocks: [], made: at, at, ...p });
export const saveNote = (s: State, n: Note): State => ({
  ...s,
  ready: true,
  notes: s.notes.some(x => x.id === n.id) ? s.notes.map(x => (x.id === n.id ? n : x)) : [...s.notes, n],
});
export const dropNote = (s: State, id: string): State => ({ ...s, notes: s.notes.filter(n => n.id !== id) });
export const byNew = (a: Note, b: Note) => (b.pin ?? 0) - (a.pin ?? 0) || b.at - a.at;
export const pinned = (s: State) => s.notes.filter(n => n.pin && !n.lock).sort(byNew);
export const found = (n: Note, q: string) => {
  const t = q.trim().toLowerCase();
  return !t || (!n.lock && `${n.title}\n${wordsOf(n.blocks)}`.toLowerCase().includes(t));
};
export const whenWords = (at: number, now: Day, clock = false) => {
  const t = new Date(at),
    d = Math.floor(Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / 864e5);
  if (clock)
    return `${d === now ? 'Today' : short(d)}, ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
  return d === now ? 'Today' : d === now - 1 ? 'Yesterday' : short(d);
};
// A copy with new names inside, so ticking one does not tick the other
export const fresh = (l: Block[]): Block[] =>
  l
    .filter(b => b.k === 'text' || b.k === 'list')
    .map(b =>
      b.k === 'list'
        ? { ...b, id: newId(), items: b.items.filter(i => i.t.trim()).map(i => ({ id: newId(), t: i.t, on: false })) }
        : { ...b, id: newId() },
    );
const lines =
    (...t: string[]) =>
    () => [listBlock(t)],
  heads =
    (...t: string[]) =>
    () =>
      t.flatMap(x => [textBlock(x, true), textBlock()]);
export type Kind = {
  name: string;
  title: string;
  icon: 'bag' | 'month' | 'talk' | 'pin' | 'calendar' | 'book';
  make: () => Block[];
  says: string[];
  list: boolean;
};
const kind = (name: string, title: string, icon: Kind['icon'], list: boolean, ...says: string[]): Kind => ({
  name,
  title,
  icon,
  list,
  says,
  make: list ? lines(...says) : heads(...says),
});
export const KINDS: Kind[] = [
  kind('Packing', 'Packing list', 'bag', true, 'Clothes for each day', 'Chargers', 'Toothbrush and creams', 'Shoes', 'ID and tickets'),
  kind('Shopping', 'Shopping list', 'month', true, 'Milk', 'Eggs', 'Fruit', 'Rice', 'Soap'),
  kind('Meeting', 'Meeting', 'talk', false, 'Who was there', 'What was decided', 'What I have to do', 'By when', 'Open questions'),
  kind('Trip', 'Trip', 'pin', false, 'Where and when', 'How to get there', 'Where to stay', 'Things to see', 'Money for it'),
  kind(
    'Week',
    'My week',
    'calendar',
    false,
    'Three things that matter',
    'People to call',
    'What to finish',
    'What can wait',
    'Something to look forward to',
  ),
  kind('Book', 'Book', 'book', false, 'Title and writer', 'Why I picked it', 'Best idea', 'What I will try', 'Who should read it'),
];
// ---------- The journal. Its index is locked together with the pages.
export type Entry = { m?: number; t: string; n: number }; // mood, all words, how many parts are not words
export type Index = Record<string, Entry>;
export const entryOf = (p: Sheet): Entry => ({
  ...(p.mood === undefined ? {} : { m: p.mood }),
  t: wordsOf(p.blocks.filter(b => !(b.k === 'text' && ASK.includes(b.t.trim())))),
  n: p.blocks.filter(b => !isEmpty(b) && b.k !== 'text' && b.k !== 'list').length,
});
export const entryWords = (e: Entry) =>
  flow(e.t).slice(0, 200) || (e.n ? (e.n === 1 ? '1 photo, drawing or file' : `${e.n} photos, drawings or files`) : 'Only a mood');
export const daysOf = (x: Index) =>
  Object.keys(x)
    .map(Number)
    .sort((a, b) => b - a);
export const searchDays = (x: Index, q: string) => {
  const t = q.trim().toLowerCase();
  return daysOf(x).filter(d => !t || x[d].t.toLowerCase().includes(t) || (x[d].m !== undefined && MOODS[x[d].m!].toLowerCase() === t));
};
// Older pages of the same day: years first, then a month and a week ago
export const onThisDay = (x: Index, now: Day): { day: Day; words: string }[] => {
  const out: { day: Day; words: string }[] = [],
    // 29 February and the 31st are not in every year or month
    same = (d: Day) => utc(d).getUTCDate() === utc(now).getUTCDate();
  for (let y = 1; y <= 30; y++) {
    const d = addMonths(now, -12 * y);
    if (x[d] && same(d)) out.push({ day: d, words: y === 1 ? 'A year ago today' : `${y} years ago today` });
  }
  for (const [d, words] of [
    [addMonths(now, -1), 'A month ago'],
    [now - 7, 'A week ago'],
  ] as const)
    if (x[d] && (d === now - 7 || same(d))) out.push({ day: d, words });
  return out;
};
// Which habits go together with good days. Says nothing until there is enough to go on.
export function goodWith(s: State, x: Index, from: Day, to: Day) {
  const moods = daysOf(x).filter(d => d >= from && d <= to && x[d].m !== undefined);
  if (moods.length < 14) return [];
  return (
    s.items
      .filter(i => i.rep.type !== 'once' && i.kind !== 'reminder')
      .map(i => {
        const did = moods.filter(d => s.log[d]?.[i.id]?.s === 'done'),
          // Only days it was due: a Monday habit says nothing about a Friday
          not = moods.filter(d => !did.includes(d) && due(s, i, d, d)),
          fine = (l: Day[]) => l.filter(d => x[d].m! >= 3).length;
        return { id: i.id, name: i.name, good: fine(did), of: did.length, other: not.length ? fine(not) / not.length : 0, not: not.length };
      })
      // Only what makes a clear difference to the days without it
      .filter(y => y.of >= 5 && y.not >= 5 && y.good / y.of >= y.other + 0.1)
      .sort((a, b) => b.good / b.of - a.good / a.of || b.of - a.of)
      .slice(0, 4)
  );
}
// Four corners, clockwise. Crossed or folded over: not a sheet of paper.
export const crossed = (q: number[]) =>
  [0, 1, 2, 3].some(i => {
    const at = (k: number) => [q[((i + k) % 4) * 2], q[((i + k) % 4) * 2 + 1]],
      [a, b, c] = [at(0), at(1), at(2)];
    return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) <= 0.002;
  });
