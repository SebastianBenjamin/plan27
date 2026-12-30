import type { Day } from './dates';
import type { Note, Ready } from './pages';
export type Repeat =
  | { type: 'once' }
  | { type: 'daily' }
  | { type: 'days'; days: number[] } // 0 = Monday
  | { type: 'every'; n: number; unit: 'day' | 'week' | 'month' }
  | { type: 'times'; n: number } // so many times a week, on any day
  | { type: 'monthly'; date: number } // 1 to 31; a short month uses its last day
  | { type: 'yearly' }; // on the date it starts
// Many times a day: every so many minutes between two times, until it was done goal times
export type Many = { every: number; from: string; to: string; goal: number };
export type End = { type: 'never' } | { type: 'date'; day: Day } | { type: 'count'; n: number };
export type Push = 'once' | 'repeat'; // repeat: again and again until it is answered
export type Sound = 'both' | 'vib' | 'none';
export type Kind = 'habit' | 'task' | 'reminder';
export type Item = {
  id: string;
  kind: Kind;
  name: string;
  note: string;
  plan?: string;
  phase: number; // the phase of its plan it starts in, 0 for the first
  rep: Repeat;
  start: Day;
  end: End;
  fromDone: boolean; // the next turn is counted from the day it was last done
  time?: string;
  many?: Many; // instead of a time
  ahead?: number; // also reminds this many days before
  must: boolean;
  remind: boolean;
  push: Push;
  full: boolean; // fills the screen
  sound: Sound;
  long: number; // minutes it takes, for the calendar
  hidden: boolean; // shown as "Personal task" on widgets and notifications
  points: number;
  on: boolean;
  made: Day;
};
export type Phase = { name: string; weeks: number };
export type Pause = { from: Day; to?: Day };
export type Plan = {
  id: string;
  name: string;
  why: string;
  start: Day;
  end?: Day;
  phases: Phase[];
  began: Day[]; // the day each phase was started; its length says which phase it is in
  draft: boolean;
  ended?: Day;
  pauses: Pause[];
  asked?: Day; // "wait a week" was chosen on this day
};
export type Why = 'Tired' | 'No time' | 'Forgot' | 'Sick';
export const WHYS: Why[] = ['Tired', 'No time', 'Forgot', 'Sick'];
export type Mark = { s: 'done' | 'skip'; why?: Why; note?: string };
export type Use = { open: Day; end: Day };
export type Product = {
  id: string;
  type: string;
  name: string;
  brand: string;
  price: number;
  store: string;
  link: string;
  days: number; // how long one pack lasts, 0 for something bought once
  have: boolean;
  open?: Day;
  finish?: Day;
  spare: number;
  buy?: number; // the month it should be bought in, year * 12 + month
  ask?: Day; // bought later: ask again on this day
  remind: boolean;
  early: boolean; // also three days before
  uses: Use[];
  on: boolean;
};
export type Buy = { id: string; product: string; name: string; day: Day; price: number };
export type Share = { id: string; name: string; amount: number };
// What was asked and done on a day that is over, so later changes to habits do not rewrite the past.
export type Past = { must: string[]; ok: string[]; all: number; done: number; pts: number };
export type Quiet = { on: boolean; from: string; to: string };
export type Settings = {
  theme: string;
  palette: string; // 'own', or the name of a palette that is laid over every theme
  mode: 'phone' | 'light' | 'dark';
  still?: boolean; // no animations
  same: boolean; // widgets match the app
  widgets: Record<string, string>; // otherwise each widget has a theme of its own
  icon: 'tally' | 'steps';
  sleep: Quiet;
  work: Quiet;
  sunday: { on: boolean; time: string };
  products: { on: boolean; time: string };
  hide: boolean;
  lock: boolean;
  evening: { on: boolean; time: string }; // asks for the journal
  ago: boolean; // older pages of the same day on the Journal page
};
export type State = {
  v: 1;
  ready: boolean;
  plans: Plan[];
  items: Item[];
  log: Record<string, Record<string, Mark>>; // day, then item
  past: Record<string, Past>;
  counts: Record<string, Record<string, { n: number; at: number }>>; // day, then item: how often so far, and the minute of the last one
  late: { day: Day; min: number };
  moved: Record<string, string[]>; // items put off from a day to the next one
  products: Product[];
  buys: Buy[];
  salary: number;
  shares: Share[];
  reset?: Day; // the last Sunday reset
  notes: Note[]; // of a locked one only that it is there
  mine: Ready[]; // own ready-made notes
  wrote?: Day; // the last day with a journal page, so the evening reminder can stay away
  copied?: number; // when the last copy was saved
  back?: number[]; // days whose deleted page comes back at the next PIN; -1 for a part of a page
  set: Settings;
};
export const empty = (): State => ({
  v: 1,
  ready: false,
  plans: [],
  items: [],
  log: {},
  past: {},
  counts: {},
  late: { day: 0, min: 0 },
  moved: {},
  products: [],
  buys: [],
  salary: 0,
  shares: [],
  notes: [],
  mine: [],
  set: {
    theme: 'Stack',
    palette: 'own',
    mode: 'phone',
    same: true,
    widgets: {},
    icon: 'tally',
    sleep: { on: false, from: '22:45', to: '06:15' },
    work: { on: false, from: '10:00', to: '17:00' },
    sunday: { on: true, time: '19:30' },
    products: { on: true, time: '09:00' },
    hide: true,
    lock: false,
    evening: { on: false, time: '22:30' },
    ago: true,
  },
});
let last = 0;
export const newId = () => {
  last = Math.max(last + 1, Date.now());
  return last.toString(36);
};
export const newItem = (day: Day, more: Partial<Item> = {}): Item => ({
  id: newId(),
  kind: 'habit',
  name: '',
  note: '',
  phase: 0,
  rep: { type: 'daily' },
  start: day,
  end: { type: 'never' },
  fromDone: false,
  must: false,
  remind: false,
  push: 'once',
  full: false,
  sound: 'both',
  long: 30,
  hidden: false,
  points: 1,
  on: true,
  made: day,
  ...more,
});
export const newProduct = (more: Partial<Product> = {}): Product => ({
  id: newId(),
  type: '',
  name: '',
  brand: '',
  price: 0,
  store: '',
  link: '',
  days: 60,
  have: true,
  spare: 0,
  remind: true,
  early: false,
  uses: [],
  on: true,
  ...more,
});
export const MAX_MUST = 5;
export const MAX_PLANS = 3;
