// Stand-ins for trying the pages in a browser while developing. Nothing is encrypted here; the phone uses phone.ts.
import type { Media } from './pages';
import { vault } from './nudge';
export type Picked = { uri: string; name: string; size: number; mime: string };
export type Where = { on: boolean; path: string; at: number; secs: number };
export type Look = 'plain' | 'colour' | 'text';
export const trouble = (e: unknown) => /NISHTA:(\w+)/.exec(String((e as Error)?.message ?? e))?.[1] ?? '';
const K = 'dev-box:',
  M = 'dev-media:',
  need = () => {
    if (vault.read() === null) throw new Error('NISHTA:locked');
  },
  keys = (p: string) => Object.keys(localStorage).filter(k => k.startsWith(p));
// A test can put files here to be picked: globalThis.nishtaPick = [{ uri: 'data:...', name, size, mime }]
const g = globalThis as { nishtaPick?: Picked[]; nishtaCopy?: string; nishtaOut?: string[] };
const size = (src: string) =>
  new Promise<{ w: number; h: number }>(ok => {
    const i = new Image();
    i.onload = () => ok({ w: i.naturalWidth, h: i.naturalHeight });
    i.onerror = () => ok({ w: 0, h: 0 });
    i.src = src;
  });
let rec = { on: false, at: 0 },
  snd: Where = { on: false, path: '', at: 0, secs: 0 },
  since = 0;
const now = () => (snd.on ? Math.min(snd.secs, snd.at + (Date.now() - since) / 1000) : snd.at);
export const phone = {
  read: (name: string): string | null => (need(), localStorage.getItem(K + name)),
  write: (name: string, text: string) => (need(), localStorage.setItem(K + name, text)),
  drop: (name: string) => localStorage.removeItem(K + name),
  names: () => keys(K).map(k => k.slice(K.length)),
  owners: () => [...new Set(keys(M).map(k => k.slice(M.length).split('/')[0]))],
  erase: (all: boolean) => [...keys(K), ...keys(M).filter(k => all || !k.startsWith(M + 'open/'))].forEach(k => localStorage.removeItem(k)),
  hide: () => {},
  clean: () => {},
  pick: async (_: string): Promise<Picked[]> => g.nishtaPick ?? [],
  add: async (uri: string, owner: string, id: string): Promise<Media> => {
    const p = g.nishtaPick?.find(x => x.uri === uri) ?? { uri, name: 'Voice.m4a', size: 1000, mime: 'audio/mp4' };
    localStorage.setItem(`${M}${owner}/${id}`, uri);
    const pic = p.mime.startsWith('image/') || p.mime.startsWith('video/');
    return {
      id,
      name: p.name,
      size: p.size,
      mime: p.mime,
      ...(pic ? await size(uri) : {}),
      ...(p.mime.startsWith('image/') ? {} : { secs: 42 }),
    };
  },
  show: async (owner: string, id: string, _end: string) => {
    const x = localStorage.getItem(`${M}${owner}/${id}`) ?? localStorage.getItem(`${M}${owner}/${id.replace(/p$/, '')}`);
    if (!x) throw new Error('NISHTA:gone');
    return x;
  },
  move: async (ids: string[], from: string, to: string) =>
    ids.forEach(i => {
      const v = localStorage.getItem(`${M}${from}/${i}`);
      if (v) (localStorage.setItem(`${M}${to}/${i}`, v), localStorage.removeItem(`${M}${from}/${i}`));
    }),
  sweep: (owner: string, keep: string[]) =>
    keys(`${M}${owner}/`)
      .filter(k => !keep.includes(k.split('/')[1]))
      .forEach(k => localStorage.removeItem(k)),
  free: () => 5e9,
  video: async (_p: string, _s: boolean) => {},
  openOut: async (_o: string, _i: string, _n: string, _m: string) => true,
  mayRecord: async (): Promise<'yes' | 'no' | 'never'> => 'yes',
  recStart: async () => ((rec = { on: true, at: Date.now() }), true),
  recHold: (_: boolean) => true,
  recLoud: () => 0.2 + 0.7 * Math.abs(Math.sin(Date.now() / 170)),
  recStop: () => ((rec.on = false), 'data:audio/mp4;base64,AAAA'),
  recDrop: () => {},
  play: async (path: string, at: number) => (
    (snd = { on: true, path, at: snd.path === path ? now() : at, secs: 42 }),
    (since = Date.now()),
    true
  ),
  pause: () => void (snd = { ...snd, at: now(), on: false }),
  seek: (at: number) => ((snd = { ...snd, at }), void (since = Date.now())),
  stop: () => void (snd = { on: false, path: '', at: 0, secs: 0 }),
  where: (): Where => ({ ...snd, at: now(), on: snd.on && now() < snd.secs }),
  awake: (_: boolean) => {},
  paper: async (uri: string) => ({ path: uri, ...(await size(uri)), q: [0.12, 0.1, 0.9, 0.07, 0.94, 0.9, 0.08, 0.93] }),
  paperLook: async (path: string, _: Look) => path,
  paperCut: async (path: string, _q: number[], _l: Look) => path,
  print: async (_v: string, pdf: boolean, cuts: number[], name: string) => ((g.nishtaOut = [String(pdf), name, String(cuts.length)]), name),
  sendOut: async (_p: string, _m: string) => {},
  saveTo: async (name: string, _: string) => name,
  fill: async (_u: string, _p: string) => {},
  copyMake: async (_u: string, password: string, parts: string, pages: string[], media: string[][], v: boolean) => {
    g.nishtaCopy = JSON.stringify({
      password,
      parts,
      box: Object.fromEntries(pages.map(p => [p, localStorage.getItem(K + p)])),
      media: Object.fromEntries(media.map(([o, i]) => [`${o}/${i}`, localStorage.getItem(`${M}${o}/${i}`)])),
      vault: v ? vault.read() : null,
    });
  },
  copyOpen: async (_u: string, password: string): Promise<string> => {
    const x = JSON.parse(g.nishtaCopy ?? 'null');
    if (!x) throw new Error('NISHTA:kind');
    if (x.password !== password) throw new Error('NISHTA:password');
    return x.parts;
  },
  copyPage: async (name: string): Promise<string | null> => JSON.parse(g.nishtaCopy!).box[name] ?? null,
  copyApply: async (what: string[], v: boolean) => {
    const x = JSON.parse(g.nishtaCopy!),
      mine = (k: string) => what.some(w => k.startsWith(w));
    for (const [k, t] of Object.entries(x.media)) if (mine(k)) localStorage.setItem(M + k, t as string);
    for (const [k, t] of Object.entries(x.box)) if (mine(k)) localStorage.setItem(K + k, t as string);
    if (v && x.vault) vault.write(x.vault);
    return { pages: Object.keys(x.box).filter(mine).length, media: Object.keys(x.media).length };
  },
  copyDrop: () => {},
};
