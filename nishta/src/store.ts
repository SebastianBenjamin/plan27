// One store for the app, the widgets and answers to notifications. They can run in the same process, so all go through here.
import { useSyncExternalStore } from 'react';
import { putOff, setMark } from './core/actions';
import { today } from './core/dates';
import { empty, State } from './core/model';
import { answers } from './core/nudge';
import { closeDays, doneOn } from './core/rules';
import * as disk from './core/storage';
let state: State | null = null,
  raw = '',
  undo: State | null = null,
  toast: { id: number; text: string; undo: boolean } | null = null,
  n = 0;
const subs = new Set<() => void>(),
  saved = new Set<(s: State) => void>();
const tell = () => subs.forEach(f => f());
const merge = (d: Partial<State>): State => {
  const e = empty();
  // Fill in what an older version did not have
  const items = (d.items ?? []).map(i => ({ ...i, full: i.full ?? false, sound: i.sound ?? 'both', long: i.long ?? 30 }));
  return {
    ...e,
    ...d,
    items,
    set: { ...e.set, ...d.set, sleep: { ...e.set.sleep, ...d.set?.sleep }, work: { ...e.set.work, ...d.set?.work } },
  };
};
export function load(): State {
  if (!state) {
    raw = disk.read() ?? '';
    try {
      state = raw ? merge(JSON.parse(raw)) : empty();
    } catch {
      state = empty();
    }
  }
  return state;
}
export function save(next: State) {
  if (next === state) return;
  state = next;
  raw = JSON.stringify(next);
  disk.write(raw);
  tell();
  saved.forEach(f => f(next));
}
// When the app comes back, a day has passed, or a widget or notification was used.
export function refresh() {
  const r = disk.read() ?? '';
  if (r !== raw) {
    state = null;
    load();
    tell();
  }
  const now = today();
  let s = closeDays(load(), now);
  for (const a of answers()) {
    if (a.kind !== 'item' || !s.items.some(i => i.id === a.id) || doneOn(s, a.day, a.id)) continue;
    s =
      a.what === 'done'
        ? setMark(s, a.day, a.id, { ...s.log[a.day]?.[a.id], s: 'done' }, now)
        : a.what === 'tomorrow'
          ? putOff(s, a.day, a.id)
          : setMark(s, a.day, a.id, { s: 'skip' }, now);
  }
  save(s);
}
export const onSave = (f: (s: State) => void) => {
  saved.add(f);
  return () => void saved.delete(f);
};
// A change the person made. It can be undone from the message at the bottom.
export function act(text: string, change: (s: State) => State) {
  const before = load();
  undo = before;
  toast = { id: ++n, text, undo: true };
  save(change(before));
  tell();
}
export const quiet = (change: (s: State) => State) => save(change(load()));
export function takeBack() {
  if (undo) {
    const u = undo;
    undo = null;
    toast = null;
    save(u);
    tell();
  }
}
export function hideToast(id: number) {
  if (toast?.id === id) {
    toast = null;
    tell();
  }
}
export const say = (text: string) => {
  undo = null;
  toast = { id: ++n, text, undo: false };
  tell();
};
const sub = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};
export const useStore = () => useSyncExternalStore(sub, load, load);
export const useToast = () =>
  useSyncExternalStore(
    sub,
    () => toast,
    () => toast,
  );
export const eraseAll = () => {
  undo = null;
  toast = null;
  save(empty());
};
