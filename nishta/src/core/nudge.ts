// The phone's own side: exact reminders, the encrypted vault, the fingerprint and the app icon (modules/nudge).
import { requireNativeModule } from 'expo-modules-core';
import { AppRegistry, PermissionsAndroid, Platform } from 'react-native';
import { Day, today, utc } from './dates';
import type { Sound, State } from './model';
import { nudges } from './remind';
import { dayList, ending, slots } from './rules';
export type VaultState = { made: boolean; question: string; finger: boolean; waitPin: number; waitAnswer: number };
const N = requireNativeModule('NishtaNudge');
const at = (d: Day, min: number) => {
  const t = utc(d);
  return new Date(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate(), 0, min).getTime();
};
let timer: ReturnType<typeof setTimeout> | undefined;
export function setNow(s: State) {
  clearTimeout(timer);
  const now = today(),
    list = nudges(s, now, 21).map(n => ({
      key: n.key,
      id: n.id,
      day: n.day,
      kind: n.kind,
      push: n.push,
      many: !!n.many,
      plain: n.key.startsWith('a:'),
      full: !!n.full,
      sound: n.sound ?? 'both',
      title: n.title,
      text: n.text,
      at: at(n.day, n.min),
      to:
        n.kind === 'item'
          ? 'nishta://'
          : n.kind === 'product'
            ? `nishta://finish?id=${n.id}`
            : n.kind === 'sunday'
              ? 'nishta://reset'
              : n.kind === 'journal'
                ? `nishta://page?day=${n.day}`
                : `nishta://goal?id=${n.id}`,
    }));
  // What is on the screen stays there as long as it is still open.
  const live = [
    ...[now, now - 1].flatMap(d =>
      dayList(s, d, now)
        .filter(x => !x.mark && x.item.remind)
        .flatMap(x =>
          // Of the times that are over, only what is still missing stays on the screen
          x.item.many
            ? d === now
              ? slots(x.item.many).flatMap(m => (m > (x.last ?? -1) ? [`i:${x.item.id}:${d}#${m}`] : []))
              : []
            : [`i:${x.item.id}:${d}`],
        ),
    ),
    ...ending(s, now).map(p => `p:${p.id}:${now}`),
    ...s.products.filter(p => !p.have && p.ask === now).map(p => `p:${p.id}:${now}`),
    ...s.products.filter(p => p.early && p.have && p.finish === now + 3).map(p => `e:${p.id}:${now}`),
    ...(s.reset === now ? [] : [`s:${now}`]),
    ...(s.wrote === now ? [] : [`d:${now}`]),
    ...s.items.filter(i => i.ahead).map(i => `a:${i.id}:${now}`),
    ...s.plans.map(p => `f:${p.id}:${now}`),
  ];
  N.setAll(JSON.stringify(list), live);
}
export function schedule(s: State) {
  clearTimeout(timer);
  timer = setTimeout(() => setNow(s), 600);
}
export type Answer = { id: string; day: Day; kind: string; what: 'done' | 'skip' | 'tomorrow' };
export const answers = (): Answer[] => JSON.parse(N.take());
export const onAnswer = (f: () => Promise<void>) => AppRegistry.registerHeadlessTask('NishtaAnswer', () => f);
export const allowed = (): { notes: boolean; exact: boolean; full: boolean } => N.allowed();
export const settings = (what: 'notes' | 'exact' | 'full') => N.settings(what);
export async function askNotes(): Promise<boolean> {
  if (Platform.OS === 'android' && Number(Platform.Version) >= 33 && !allowed().notes) {
    const r = await PermissionsAndroid.request('android.permission.POST_NOTIFICATIONS' as never);
    if (r === 'never_ask_again') settings('notes');
  } else if (!allowed().notes) settings('notes');
  return allowed().notes;
}
// Shows a sample in 5 seconds
export const tryOut = (full: boolean, sound: Sound) => N.tryOut(full, sound);
// Text from the clipboard, and text that another app shared to Nishta
export const pasteText = (): string => N.pasteText() ?? '';
export const takeShared = (): string => N.takeShared() ?? '';
export const pickText = (): Promise<string> => N.pickText();
export const copyText = (t: string) => N.copyText(t);
export const setIcon = (name: 'tally' | 'steps') => N.setIcon(name === 'tally' ? 'Tally' : 'Steps');
export const vault = {
  state: (): VaultState => JSON.parse(N.vaultState()),
  open: (limit: number): boolean => N.vaultOpen(limit),
  touch: () => N.vaultTouch(),
  lock: () => N.vaultLock(),
  read: (): string | null => N.vaultRead(),
  write: (json: string): boolean => N.vaultWrite(json),
  erase: () => N.vaultErase(),
  create: (pin: string, question: string, answer: string): Promise<void> => N.vaultCreate(pin, question, answer),
  pin: (pin: string): Promise<boolean> => N.vaultPin(pin),
  answer: (a: string): Promise<boolean> => N.vaultAnswer(a),
  newPin: (pin: string): Promise<boolean> => N.vaultNewPin(pin),
  newQuestion: (q: string, a: string): Promise<boolean> => N.vaultNewQuestion(q, a),
  fingerReady: (): boolean => N.fingerReady(),
  fingerOff: () => N.fingerOff(),
  finger: (save: boolean, title: string): Promise<boolean> => N.finger(save, title),
  copy: (t: string) => N.copySecret(t),
  secret: (on: boolean) => void N.private(on).catch(() => {}),
};
