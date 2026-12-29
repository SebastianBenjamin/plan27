// Stand-ins for trying the app in a browser while developing. Nothing is encrypted here; the phone uses nudge.ts.
import type { State } from './model';
export type VaultState = { made: boolean; question: string; finger: boolean; waitPin: number; waitAnswer: number };
export type Answer = { id: string; day: number; kind: string; what: 'done' | 'skip' | 'tomorrow' };
export const setNow = (_: State) => {};
export const schedule = (_: State) => {};
export const answers = (): Answer[] => [];
export const onAnswer = (_: () => Promise<void>) => {};
export const allowed = () => ({ notes: false, exact: true, full: true });
export const settings = (_: string) => {};
export const askNotes = async () => false;
export const setIcon = (_: string) => {};
type Box = { pin: string; question: string; answer: string; data: string };
const get = (): Box | null => JSON.parse(localStorage.getItem('dev-vault') ?? 'null'),
  put = (b: Box) => localStorage.setItem('dev-vault', JSON.stringify(b)),
  plain = (a: string) => a.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
let open = false,
  seen = 0;
export const vault = {
  state: (): VaultState => ({ made: !!get(), question: get()?.question ?? '', finger: false, waitPin: 0, waitAnswer: 0 }),
  open: (limit: number) => (open = open && Date.now() - seen < limit),
  touch: () => void (seen = Date.now()),
  lock: () => void (open = false),
  read: () => (open ? get()!.data : null),
  write: (data: string) => (open ? (put({ ...get()!, data }), true) : false),
  erase: () => (localStorage.removeItem('dev-vault'), void (open = false)),
  create: async (pin: string, question: string, answer: string) => (
    put({ pin, question, answer: plain(answer), data: '[]' }),
    (seen = Date.now()),
    void (open = true)
  ),
  pin: async (p: string) => ((seen = Date.now()), (open = get()?.pin === p)),
  answer: async (a: string) => ((seen = Date.now()), (open = get()?.answer === plain(a))),
  newPin: async (pin: string) => (open ? (put({ ...get()!, pin }), true) : false),
  newQuestion: async (question: string, a: string) => (open ? (put({ ...get()!, question, answer: plain(a) }), true) : false),
  fingerReady: () => false,
  fingerOff: () => {},
  finger: async (_s: boolean, _t: string) => false,
  copy: (_: string) => {},
  secret: (_: boolean) => {},
};
export const tryOut = (_full: boolean, _sound: string) => {};
const clip = globalThis as { nishtaClip?: string };
export const pasteText = () => clip.nishtaClip ?? '';
export const takeShared = () => '';
export const copyText = (t: string) => void (clip.nishtaClip = t);
export const pickText = async () => clip.nishtaClip ?? '';
