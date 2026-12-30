// Pages, media, voice, paper, PDF and the copy file: the phone's side (modules/nudge, BookModule.kt).
import { requireNativeModule } from 'expo-modules-core';
import { PermissionsAndroid } from 'react-native';
import type { Media } from './pages';
const N = requireNativeModule('NishtaBook');
export type Picked = { uri: string; name: string; size: number; mime: string };
export type Where = { on: boolean; path: string; at: number; secs: number };
export type Look = 'plain' | 'colour' | 'text';
// What went wrong, in one word: locked, full, gone, password, kind, memory
export const trouble = (e: unknown) => /NISHTA:(\w+)/.exec(String((e as Error)?.message ?? e))?.[1] ?? '';
const url = (p: string) => (p.startsWith('file:') ? p : 'file://' + p);
export const phone = {
  read: (name: string): string | null => N.read(name),
  write: (name: string, text: string): void => N.write(name, text),
  drop: (name: string): void => N.drop(name),
  names: (): string[] => N.names(),
  owners: (): string[] => N.owners(),
  erase: (all: boolean): void => N.erase(all),
  hide: (): void => N.hide(),
  clean: (): void => N.clean(),
  pick: async (what: 'photo' | 'video' | 'gallery' | 'picture' | 'files' | 'one'): Promise<Picked[]> => JSON.parse(await N.pick(what)),
  add: async (uri: string, owner: string, id: string): Promise<Media> => JSON.parse(await N.add(uri, owner, id)),
  show: async (owner: string, id: string, end: string): Promise<string> => url(await N.show(owner, id, end)),
  move: (ids: string[], from: string, to: string): Promise<void> => N.move(ids, from, to),
  sweep: (owner: string, keep: string[]): void => N.sweep(owner, keep),
  free: (): number => N.free(),
  video: (path: string, secret: boolean): Promise<void> => N.video(path.replace('file://', ''), secret),
  openOut: (owner: string, id: string, name: string, mime: string): Promise<boolean> => N.openOut(owner, id, name, mime),
  // 'no' was said before and Android does not ask again
  mayRecord: async (): Promise<'yes' | 'no' | 'never'> => {
    const r = await PermissionsAndroid.request('android.permission.RECORD_AUDIO' as never);
    return r === 'granted' ? 'yes' : r === 'never_ask_again' ? 'never' : 'no';
  },
  recStart: (): Promise<boolean> => N.recStart(),
  recHold: (on: boolean): boolean => N.recHold(on),
  recLoud: (): number => N.recLoud(),
  recStop: (): string => N.recStop(),
  recDrop: (): void => N.recDrop(),
  play: (path: string, at: number): Promise<boolean> => N.play(path.replace('file://', ''), at),
  pause: (): void => N.pause(),
  seek: (at: number): void => N.seek(at),
  stop: (): void => N.stop(),
  where: (): Where => {
    const w = JSON.parse(N.where());
    return { ...w, path: w.path ? url(w.path) : '' };
  },
  awake: (on: boolean) => void N.awake(on).catch(() => {}),
  paper: async (uri: string): Promise<{ path: string; w: number; h: number; q: number[] }> => {
    const p = JSON.parse(await N.paper(uri));
    return { ...p, path: url(p.path) };
  },
  paperLook: async (path: string, look: Look): Promise<string> => url(await N.paperLook(path.replace('file://', ''), look)),
  paperCut: (path: string, q: number[], look: Look): Promise<string> => N.paperCut(path.replace('file://', ''), q, look),
  print: (view: string, pdf: boolean, cuts: number[], name: string): Promise<string> => N.print(view, pdf, cuts, name),
  sendOut: (path: string, mime: string): Promise<void> => N.sendOut(path, mime),
  saveTo: async (name: string, mime: string): Promise<string> => (JSON.parse(await N.saveTo(name, mime)) as Picked[])[0]?.uri ?? '',
  fill: (uri: string, path: string): Promise<void> => N.fill(uri, path),
  copyMake: (uri: string, password: string, parts: string, pages: string[], media: string[][], vault: boolean): Promise<void> =>
    N.copyMake(uri, password, parts, pages, media, vault),
  copyOpen: (uri: string, password: string): Promise<string> => N.copyOpen(uri, password),
  copyPage: (name: string): Promise<string | null> => N.copyPage(name),
  copyApply: async (what: string[], vault: boolean): Promise<{ pages: number; media: number }> =>
    JSON.parse(await N.copyApply(what, vault)),
  copyDrop: (): void => N.copyDrop(),
};
