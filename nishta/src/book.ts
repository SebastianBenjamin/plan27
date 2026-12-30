// The page that is open, and the lock on the journal. Pages of the journal and locked notes are only ever kept encrypted; open notes are in the state.
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import type { Day } from './core/dates';
import { today } from './core/dates';
import { newId, State } from './core/model';
import { vault } from './core/nudge';
import {
  blank,
  Block,
  Did,
  didOf,
  entryOf,
  filesOf,
  Index,
  insert,
  newNote,
  Note,
  packed,
  saveNote,
  Sheet,
  tidy,
  titleOf,
} from './core/pages';
import { phone, trouble } from './core/phone';
import { forget, load, quiet, say, takeOver } from './store';
export const IDLE = 5 * 60_000;
const AWAY = 60_000,
  PICKING = 15 * 60_000;
export type Doc = Sheet & {
  key: string; // the day or the note
  day?: Day;
  id?: string;
  lock: boolean;
  owner: string; // where its media is
  fresh: boolean; // not saved yet
};
// titles: of locked notes, only while the lock is open
type Book = { open: boolean; index: Index; doc: Doc | null; focus?: string; titles: Record<string, string> };
let book: Book = { open: false, index: {}, doc: null, titles: {} },
  cursor: number | undefined,
  dirty = false,
  timer: ReturnType<typeof setTimeout> | undefined,
  picking = 0,
  moving = false,
  seen = 0, // when something was touched last
  stay = 0, // how long the next time in the background may take
  seenAt = 0;
// Media that can still be brought back with Undo
const held = new Set<string>();
// A recording or a drawing that is not on its page yet puts itself there before the lock closes
const keepers = new Set<() => Promise<void> | void>();
export const beforeLock = (f: () => Promise<void> | void) => {
  keepers.add(f);
  return () => void keepers.delete(f);
};
let keeping: Promise<unknown> | undefined;
// The lock of the journal and the lock of the app can both ask at the same moment
export function keepAll(): Promise<unknown> | undefined {
  if (keeping) return keeping;
  const l = [...keepers].map(f => f()).filter(Boolean);
  if (l.length)
    keeping = Promise.all(l)
      .catch(() => {})
      .then(() => (keeping = undefined));
  return keeping;
}
const subs = new Set<() => void>(),
  tell = (p: Partial<Book>) => {
    book = { ...book, ...p };
    subs.forEach(f => f());
  };
export const useBook = () =>
  useSyncExternalStore(
    f => (subs.add(f), () => void subs.delete(f)),
    () => book,
    () => book,
  );
export const peek = () => book;
export const boxOf = (day: Day) => `j-${day}`;
export const noteBox = (id: string) => `n-${id}`;
// ---------- The lock
export const touch = () => {
  seen = Date.now();
  vault.touch();
};
// After the PIN was right
export function enter() {
  try {
    tell({ open: true, index: JSON.parse(phone.read('index') ?? '{}'), titles: readTitles() });
  } catch {
    // The list of days is made again from the pages themselves
    tell({ open: true, index: rebuild(), titles: readTitles() });
  }
  touch();
  // Undo that was tapped while it was locked
  const l = load().back ?? [];
  if (l.length) {
    quiet(s => ({ ...s, back: undefined }), true);
    for (const n of l)
      try {
        if (n < 0) restoreBlock();
        else restoreDay(n);
      } catch {
        say('One page could not be put back');
      }
  }
  sweepLocked();
}
function readTitles() {
  const out: Record<string, string> = {};
  for (const n of load().notes)
    if (n.lock)
      try {
        out[n.id] = titleOf({ ...(JSON.parse(phone.read(noteBox(n.id))!) as Sheet), lock: undefined });
      } catch {
        // It keeps its plain name
      }
  return out;
}
function rebuild(): Index {
  const x: Index = {};
  for (const n of phone.names())
    if (/^j-\d+$/.test(n))
      try {
        x[n.slice(2)] = entryOf(JSON.parse(phone.read(n)!) as Sheet);
      } catch {
        // One page that cannot be read does not hide the others
      }
  phone.write('index', JSON.stringify(x));
  return x;
}
let closing = false;
export function lockBook() {
  if (closing) return;
  const wait = keepAll();
  if (!wait) return shut();
  // The key stays for the moment it takes to encrypt a recording
  closing = true;
  void wait.then(() => ((closing = false), shut()));
}
function shut() {
  flush();
  vault.lock();
  phone.hide();
  if (book.open || book.doc?.lock) tell({ open: false, index: {}, titles: {}, doc: book.doc?.lock ? null : book.doc });
}
// Still open? Looked at every few seconds, and locks when nothing was touched for a while.
export function check() {
  const long = picking ? Date.now() - picking > PICKING : Date.now() - seen > IDLE;
  if (book.open && (long || !vault.open(24 * 3600_000))) lockBook();
  return book.open;
}
setInterval(check, 5000);
// The camera and the pickers are other apps: the journal waits for them longer.
export async function away<X>(f: () => Promise<X>): Promise<X> {
  flush();
  picking = Date.now();
  try {
    return await f();
  } finally {
    picking = 0;
    if (book.open) touch();
  }
}
// A video plays in a window of its own, for as long as it lasts
export const stayFor = (ms: number) => (stay = ms);
let left = 0;
// How long the app may be away before it locks, asked when it went to the background
export const mayBeAway = () => (picking ? PICKING : AWAY + stay);
let limit = AWAY;
export const awayFor = () => limit;
AppState.addEventListener('change', x => {
  if (x === 'background') {
    left = Date.now();
    // Android gives the photo back before it says that the app is in front again
    limit = mayBeAway();
    stay = 0;
    flush();
    phone.pause();
  }
  if (x === 'active' && left) {
    if (book.open && Date.now() - left > limit) lockBook();
    left = 0;
    refreshNote();
  }
});
// ---------- Opening and saving a page
const fill = (p: Partial<Sheet> | null): Sheet => ({ title: p?.title ?? '', mood: p?.mood, blocks: tidy(p?.blocks ?? []), did: p?.did });
export function openDay(day: Day) {
  if (book.doc?.day === day) return;
  flush();
  const raw = phone.read(boxOf(day));
  dirty = false;
  tell({
    doc: { ...fill(raw ? JSON.parse(raw) : null), key: boxOf(day), day, lock: true, owner: boxOf(day), fresh: !raw },
    focus: undefined,
  });
}
export function openNote(id: string) {
  if (book.doc?.id === id) return refreshNote();
  flush();
  const n = load().notes.find(x => x.id === id);
  if (!n) return tell({ doc: null });
  const lock = !!n.lock,
    raw = lock ? phone.read(noteBox(id)) : null;
  dirty = false;
  seenAt = n.at;
  tell({
    doc: { ...fill(lock ? (raw ? JSON.parse(raw) : null) : n), key: id, id, lock, owner: lock ? noteBox(id) : 'open', fresh: false },
    focus: undefined,
  });
}
export function startNote(p: Partial<Sheet> = {}) {
  flush();
  const id = newId();
  dirty = false;
  tell({ doc: { ...fill(p), key: id, id, lock: false, owner: 'open', fresh: true }, focus: undefined });
  if (!blank(book.doc!)) change(d => d);
  return id;
}
// A line was ticked on the widget while the note was open here
function refreshNote() {
  const d = book.doc,
    n = d?.id && !d.lock ? load().notes.find(x => x.id === d.id) : undefined;
  if (d && n && !dirty && n.at !== seenAt) {
    seenAt = n.at;
    tell({ doc: { ...d, ...fill(n) } });
  }
}
export function change(f: (d: Doc) => Doc) {
  if (!book.doc) return;
  dirty = true;
  if (book.open) touch();
  tell({ doc: f(book.doc) });
  clearTimeout(timer);
  timer = setTimeout(flush, 700);
}
// The mood of a day, without opening its page
export function setMood(day: Day, mood?: number) {
  const was = book.doc?.day === day ? null : book.doc;
  if (was) flush();
  openDay(day);
  change(d => ({ ...d, mood }));
  flush();
  if (!was) tell({ doc: null });
}
export const setBlocks = (f: (l: Block[]) => Block[]) => change(d => ({ ...d, blocks: f(d.blocks) }));
export const setFocus = (id?: string, at?: number) => {
  cursor = at;
  if (book.focus !== id) book = { ...book, focus: id };
};
// The next thing goes after this one
export const put = (l: Block[]) => {
  setBlocks(b => insert(b, l, book.focus, cursor));
  setFocus(l[l.length - 1]?.id);
};
let didNow: ((day: Day) => Did[]) | undefined;
export const whatDid = (f: (day: Day) => Did[]) => (didNow = f);
export function flush() {
  clearTimeout(timer);
  const d = book.doc;
  if (!d || !dirty) return;
  dirty = false;
  const at = Date.now(),
    p = packed<Sheet>({ title: d.title, mood: d.mood, blocks: d.blocks });
  try {
    if (d.day !== undefined) {
      const index = { ...book.index };
      if (blank(p)) {
        phone.drop(d.owner);
        delete index[d.day];
      } else {
        const did = didOf(d.did, didNow?.(d.day) ?? [], id => load().items.some(i => i.id === id));
        phone.write(d.owner, JSON.stringify({ ...p, did: did.length ? did : undefined }));
        index[d.day] = entryOf(p);
      }
      phone.write('index', JSON.stringify(index));
      const wrote = Object.keys(index).length ? Math.max(...Object.keys(index).map(Number)) : undefined;
      if (load().wrote !== wrote) quiet(s => ({ ...s, wrote, ready: true }));
      tell({ index, doc: { ...d, fresh: false } });
      return;
    }
    const old = load().notes.find(n => n.id === d.id);
    if (d.fresh && blank(p)) return;
    seenAt = at;
    if (d.lock) {
      phone.write(d.owner, JSON.stringify(p));
      if (old) quiet(s => saveNote(s, { ...old, at }), true);
      tell({ titles: { ...book.titles, [d.id!]: titleOf(p) } });
    } else quiet(s => saveNote(s, { ...(old ?? newNote({ id: d.id! }, at)), ...p, at }), !old?.pin);
    if (d.fresh) tell({ doc: { ...d, fresh: false } });
  } catch (e) {
    dirty = true;
    say(
      trouble(e) === 'full'
        ? 'The phone is full, so the last words were not saved. Make some room, then type again.'
        : 'The last words could not be saved. Keep this page open and try again.',
    );
  }
}
// Leaving a page: what was removed from it goes for good, and an emptied note goes too.
export function closeDoc(key: string) {
  const d = book.doc;
  if (!d || d.key !== key) return;
  flush();
  phone.stop();
  if (!dirty) {
    // What was opened to be shown goes at once
    if (d.lock) phone.hide();
    if (d.id && !d.lock && blank(packed(d))) quiet(s => ({ ...s, notes: s.notes.filter(n => n.id !== d.id) }));
  }
  tell({ doc: null, focus: undefined });
}
// ---------- Media
export const TOO_BIG = 50_000_000;
// Copies something onto the page. Gives back what went wrong, as a sentence.
export async function addMedia(uri: string, make: (f: Awaited<ReturnType<typeof phone.add>>) => Block): Promise<string> {
  const d = book.doc;
  if (!d) return 'The page is closed. Open it and try again.';
  try {
    const f = await phone.add(uri, d.owner, newId());
    if (book.doc?.key !== d.key) return 'The page was closed before it was added.';
    put([make(f)]);
    flush();
    return '';
  } catch (e) {
    const w = trouble(e);
    return w === 'full'
      ? 'There is not enough room on the phone for this file.'
      : w === 'locked'
        ? 'The journal locked itself. Open it and try again.'
        : 'This file could not be added. Try another one.';
  }
}
export const blockFor = (f: Awaited<ReturnType<typeof phone.add>>): Block =>
  f.mime.startsWith('image/') && f.w
    ? { id: newId(), k: 'photo', f }
    : f.mime.startsWith('video/')
      ? { id: newId(), k: 'video', f }
      : f.mime.startsWith('audio/')
        ? { id: newId(), k: 'audio', f }
        : { id: newId(), k: 'file', f };
// ---------- Locking one note, and deleting
export async function lockNote(on: boolean): Promise<string> {
  flush();
  const d = book.doc;
  if (!d?.id) return 'The note is closed. Open it and try again.';
  // An empty note can be locked before anything is written
  if (!load().notes.some(n => n.id === d.id)) quiet(s => saveNote(s, newNote({ id: d.id!, title: d.title })), true);
  const old = load().notes.find(n => n.id === d.id)!;
  if (dirty) return 'It could not be saved. Try again.';
  if (moving) return 'It is still busy. Try again in a moment.';
  const to = on ? noteBox(d.id) : 'open',
    id = d.id,
    ids = filesOf(d.blocks);
  moving = true;
  try {
    // The new place is complete before the old one goes
    if (on) phone.write(to, JSON.stringify(packed<Sheet>({ title: d.title, blocks: d.blocks })));
    await phone.move(ids, d.owner, to);
    // What was typed while a large video moved belongs to it too
    flush();
    const now = book.doc?.id === id ? book.doc : null,
      raw = !now && !on ? phone.read(noteBox(id)) : null,
      was = now ?? (raw ? (JSON.parse(raw) as Sheet) : (load().notes.find(n => n.id === id) ?? d)),
      p = packed<Sheet>({ title: was.title, blocks: was.blocks }),
      at = Date.now();
    if (on) phone.write(to, JSON.stringify(p));
    dirty = false;
    quiet(s => saveNote(s, on ? { id, title: '', blocks: [], lock: true, made: old.made, at } : { ...old, ...p, lock: undefined, at }));
    if (!on) {
      phone.drop(noteBox(id));
      phone.sweep(noteBox(id), []);
    }
    // Its readable words are not left behind in the file of the open notes
    if (on) forget();
    phone.hide();
    seenAt = at;
    tell({
      ...(now ? { doc: { ...now, lock: on, owner: to, fresh: false } } : {}),
      titles: { ...book.titles, [id]: titleOf(p) },
    });
    return '';
  } catch (e) {
    if (on) phone.drop(to);
    return trouble(e) === 'full' ? 'There is not enough room on the phone to do this.' : 'That did not work. Nothing was changed.';
  } finally {
    moving = false;
  }
}
// ---------- Undo, also after the page was left
const goneBox = (day: Day) => `x-${day}`;
const setIndex = (x: Index) => {
  phone.write('index', JSON.stringify(x));
  const l = Object.keys(x).map(Number);
  quiet(s => ({ ...s, wrote: l.length ? Math.max(...l) : undefined }));
  tell({ index: x });
};
// Now, or as soon as the journal is open again, also after a restart. n: the day, or -1 for the part that was taken off a page.
const whenOpen = (n: number, f: () => void) => {
  if (book.open) return f();
  quiet(s => ({ ...s, back: [...(s.back ?? []), n] }), true);
  say('It comes back when you open the journal');
};
function restoreDay(day: Day) {
  flush();
  const box = boxOf(day),
    raw = phone.read(goneBox(day));
  if (!raw) return;
  const old = JSON.parse(raw) as Sheet,
    here = book.doc?.day === day ? book.doc : null,
    now = here
      ? packed<Sheet>({ title: '', mood: here.mood, blocks: here.blocks })
      : (JSON.parse(phone.read(box) ?? 'null') as Sheet | null),
    // Something new was written there since: both stay
    p: Sheet = now && !blank(now) ? { ...old, mood: now.mood ?? old.mood, blocks: [...old.blocks, ...now.blocks] } : old;
  phone.write(box, JSON.stringify(p));
  phone.drop(goneBox(day));
  setIndex({ ...book.index, [day]: entryOf(p) });
  dirty = false;
  if (here) tell({ doc: { ...here, ...fill(p), fresh: false } });
}
// Takes one part off the page. It can come back, wherever the person is by then.
type Off = { b: Block; key: string; day?: Day; id?: string; owner: string; lock: boolean; title: string; before: Block[]; after: Block[] };
const kept = (blocks: Block[]) => packed<Sheet>({ title: '', blocks }).blocks;
function putBack({ b, before, after }: Off, l: Block[]): Block[] {
  if (l.some(x => x.id === b.id)) return l;
  // Nothing was changed since: exactly as it was. Else after the part it stood behind.
  if (JSON.stringify(kept(l)) === JSON.stringify(kept(after))) return before;
  const old = before.slice(
      0,
      before.findIndex(x => x.id === b.id),
    ),
    at = [...old].reverse().find(x => l.some(y => y.id === x.id)),
    i = at ? l.findIndex(x => x.id === at.id) + 1 : 0;
  return tidy([...l.slice(0, i), b, ...l.slice(i)]);
}
function restoreBlock(o: Off | null = JSON.parse(phone.read('undo') ?? 'null')) {
  if (!o) return;
  if (book.doc?.key === o.key) return setBlocks(l => putBack(o, l));
  const n = load().notes.find(x => x.id === o.id);
  if (o.id && !o.lock && (!n || !n.lock))
    return quiet(s =>
      saveNote(s, n ? { ...n, blocks: kept(putBack(o, n.blocks)) } : newNote({ id: o.id!, title: o.title, blocks: kept(o.before) })),
    );
  const p = JSON.parse(phone.read(o.owner) ?? 'null') as Sheet | null,
    q: Sheet = { ...(p ?? { title: o.title }), blocks: kept(putBack(o, p?.blocks ?? [])) };
  phone.write(o.owner, JSON.stringify(q));
  if (o.day !== undefined) setIndex({ ...book.index, [o.day]: entryOf(q) });
}
export function removeBlock(b: Block, said: string) {
  const d = book.doc;
  if (!d) return;
  const files = filesOf([b]),
    after = tidy(d.blocks.filter(x => x.id !== b.id)),
    o: Off = { b, key: d.key, day: d.day, id: d.id, owner: d.owner, lock: d.lock, title: d.title, before: d.blocks, after };
  files.forEach(f => held.add(f));
  setBlocks(() => after);
  if (d.lock)
    try {
      phone.write('undo', JSON.stringify(o));
      const l = JSON.parse(phone.read('sweep') ?? '[]') as string[];
      if (files.length && !l.includes(d.owner)) phone.write('sweep', JSON.stringify([...l, d.owner]));
    } catch {
      // It only takes a little room until the page is deleted
    }
  takeOver(`${said} removed`, () => (d.lock ? whenOpen(-1, () => restoreBlock(o)) : restoreBlock(o)));
}
// What was removed from locked pages in an earlier session goes for good. Only the key can tell what is still used.
let swept = false;
function sweepLocked() {
  if (swept) return;
  swept = true;
  try {
    const l = JSON.parse(phone.read('sweep') ?? '[]') as string[];
    for (const o of l) {
      const p = phone.read(o),
        gone = phone.read(o.replace(/^j-/, 'x-'));
      if (p)
        phone.sweep(o, [
          ...filesOf((JSON.parse(p) as Sheet).blocks),
          ...(gone ? filesOf((JSON.parse(gone) as Sheet).blocks) : []),
          ...held,
        ]);
    }
    if (l.length) phone.drop('sweep');
  } catch {
    // The next time
  }
}
export function deleteDoc() {
  flush();
  const d = book.doc;
  if (!d) return;
  dirty = false;
  tell({ doc: null, focus: undefined });
  if (d.day !== undefined) {
    const day = d.day,
      raw = phone.read(d.owner),
      { [day]: _, ...rest } = book.index;
    // It waits, still encrypted, until the app starts again. Its media too.
    if (raw) phone.write(goneBox(day), raw);
    phone.drop(d.owner);
    setIndex(rest);
    takeOver('Page deleted', () => raw && whenOpen(day, () => restoreDay(day)));
    return;
  }
  const n = load().notes.find(x => x.id === d.id);
  if (!n) return;
  quiet(s => ({ ...s, notes: s.notes.filter(x => x.id !== n.id) }));
  takeOver('Note deleted', () => quiet(s => saveNote(s, n as Note)));
}
// When the app starts: media and pages that nothing belongs to any more
export function sweepAll() {
  try {
    phone.clean();
    const s = load(),
      wait = s.back ?? [],
      names = new Set(phone.names());
    if (!wait.includes(-1)) (phone.drop('undo'), names.delete('undo'));
    phone.sweep(
      'open',
      s.notes.flatMap(n => filesOf(n.blocks)),
    );
    // A deleted page goes for good, unless Undo was tapped and it waits for the PIN
    for (const n of names)
      if (n.startsWith('x-')) wait.includes(Number(n.slice(2))) ? names.add(n.replace('x-', 'j-')) : (phone.drop(n), names.delete(n));
    for (const n of names) if (n.startsWith('n-') && !s.notes.some(x => x.lock && noteBox(x.id) === n)) (phone.drop(n), names.delete(n));
    for (const o of phone.owners()) if (o !== 'open' && !names.has(o)) phone.sweep(o, []);
  } catch {
    // Tidying up can wait for the next start
  }
}
// ---------- A copy of everything, and bringing it back
export type Parts = { journal: boolean; notes: boolean; plans: boolean; vault: boolean; videos: boolean };
type InCopy = {
  v: 1;
  at: number;
  has: Parts;
  notes: Note[];
  mine: State['mine'];
  plans?: Partial<State>;
  count: { days: number; notes: number };
};
const PLANS = [
  'ready',
  'plans',
  'items',
  'log',
  'past',
  'counts',
  'late',
  'moved',
  'products',
  'buys',
  'salary',
  'shares',
  'reset',
  'set',
] as const;
export const lockedNotes = () => load().notes.filter(n => n.lock).length;
export const needsKey = (p: Parts) => vault.state().made && (p.journal || p.vault || (p.notes && lockedNotes() > 0));
export async function makeCopy(uri: string, password: string, has: Parts) {
  flush();
  const s = load(),
    names = phone.names(),
    pages: string[] = [],
    media: string[][] = [];
  const take = (owner: string, l: Block[]) => l.forEach(b => 'f' in b && (has.videos || b.k !== 'video') && media.push([owner, b.f.id]));
  for (const n of names)
    if ((has.journal && n.startsWith('j-')) || (has.notes && s.notes.some(x => x.lock && noteBox(x.id) === n))) {
      pages.push(n);
      take(n, (JSON.parse(phone.read(n)!) as Sheet).blocks);
    }
  if (has.journal && names.includes('index')) pages.push('index');
  if (has.notes) s.notes.forEach(n => take('open', n.blocks));
  const parts: InCopy = {
    v: 1,
    at: Date.now(),
    has: { ...has, vault: has.vault && vault.state().made },
    notes: has.notes ? s.notes : [],
    mine: has.notes ? s.mine : [],
    plans: has.plans ? Object.fromEntries(PLANS.map(k => [k, s[k]])) : undefined,
    count: { days: pages.filter(p => p.startsWith('j-')).length, notes: has.notes ? s.notes.length : 0 },
  };
  await phone.copyMake(uri, password, JSON.stringify(parts), pages, media, parts.has.vault);
  quiet(t => ({ ...t, copied: parts.at }), true);
}
export async function readCopy(uri: string, password: string): Promise<InCopy> {
  const p = JSON.parse(await phone.copyOpen(uri, password)) as InCopy;
  if (p.v !== 1) throw new Error('NISHTA:newer');
  return p;
}
// Each part that was chosen takes the place of what is here now.
export async function bringBack(p: InCopy, has: Parts) {
  flush();
  tell({ doc: null });
  const locked = p.notes.filter(n => n.lock).map(n => noteBox(n.id)),
    what = [...(has.journal ? ['j-', 'index'] : []), ...(has.notes ? ['open', ...(locked.length ? ['n-'] : [])] : [])],
    before = phone.names();
  await phone.copyApply(what, has.vault);
  // Pages that are here but not in the copy
  const now = new Set<string>(has.notes ? locked : []);
  if (has.journal) {
    const index = JSON.parse((await phone.copyPage('index')) ?? '{}') as Index;
    Object.keys(index).forEach(d => now.add(boxOf(Number(d))));
    phone.write('index', JSON.stringify(index));
    const l = Object.keys(index).map(Number);
    quiet(s => ({ ...s, wrote: l.length ? Math.max(...l) : undefined }));
  }
  for (const n of before)
    if (!now.has(n) && ((has.journal && n.startsWith('j-')) || (has.notes && n.startsWith('n-')))) {
      phone.drop(n);
      phone.sweep(n, []);
    }
  quiet(s => ({
    ...s,
    ...(has.plans && p.plans ? { ...p.plans, set: { ...s.set, ...p.plans.set, lock: s.set.lock } } : {}),
    ...(has.notes ? { notes: p.notes, mine: p.mine } : {}),
    ready: true,
  }));
  phone.copyDrop();
  if (book.open) enter();
}
// all: everything goes. Else only what the vault locks; open notes keep their photos.
export function eraseBook(all = false) {
  dirty = false;
  phone.erase(all);
  tell({ open: false, index: {}, titles: {}, doc: null });
  quiet(s => ({ ...s, wrote: undefined, notes: s.notes.filter(n => !n.lock) }));
}
export const isToday = (d: Day) => d === today();
