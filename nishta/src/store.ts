// One store for the app, the widgets and answers to notifications. They can run in the same process, so all go through here.
import { useSyncExternalStore } from 'react';
import { putOff, setMark, tick } from './core/actions';
import { today } from './core/dates';
import { empty, State } from './core/model';
import { answers } from './core/nudge';
import { closeDays, doneOn } from './core/rules';
import * as disk from './core/storage';
let state: State | null = null,
  raw = '',
  undo: ((s: State) => State) | null = null,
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
    notes: d.notes ?? [],
    mine: d.mine ?? [],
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
// still: nothing on the widgets or in the reminders changes with it, as while typing a note
export function save(next: State, still = false) {
  if (next === state) return;
  state = next;
  raw = JSON.stringify(next);
  disk.write(raw);
  tell();
  if (!still) saved.forEach(f => f(next));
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
        ? tick(s, a.day, a.id, now)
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
// back: how, for changes to notes. Others put back what was there and leave the notes alone, which may have been written in since.
export function act(text: string, change: (s: State) => State, back?: (s: State) => State) {
  const before = load();
  undo = back ?? (s => ({ ...before, notes: s.notes, mine: s.mine, wrote: s.wrote, copied: s.copied, back: s.back }));
  toast = { id: ++n, text, undo: true };
  save(change(before));
  tell();
}
export const quiet = (change: (s: State) => State, still = false) => save(change(load()), still);
export function takeBack() {
  if (undo) {
    const u = undo;
    undo = null;
    toast = null;
    save(u(load()));
    tell();
  }
}
// Something that was done outside the state, with its own way back
export function takeOver(text: string, back: () => void) {
  undo = s => (back(), load() ?? s);
  toast = { id: ++n, text, undo: true };
  tell();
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
export const forget = disk.forget;
export const eraseAll = () => {
  undo = null;
  toast = null;
  save(empty());
  forget();
};
