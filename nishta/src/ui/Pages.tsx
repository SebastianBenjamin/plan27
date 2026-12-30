// What a note or a journal page is made of, on the screen.
import { router } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, LayoutChangeEvent, Platform, TextInput, useWindowDimensions, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { peek, setBlocks, setFocus, touch } from '../book';
import { drawingSvg, paperSvg, Stroke } from '../core/draw';
import { newId } from '../core/model';
import { Block, canShift, Line, Media, MOODS, Paper, saidOf, secsWords, shift, sizeWords } from '../core/pages';
import { phone } from '../core/phone';
import { say, takeOver } from '../store';
import { moodSvg } from '../theme/mood';
import { Btn, Icon, Sheet, T, Tap, TickBox } from './kit';
import { Pop } from './motion';
import { useApp } from './use';
export const Mood = ({ level, size = 38, on = true }: { level: number; size?: number; on?: boolean }) => {
  const { c, look } = useApp();
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={MOODS[level]}>
      <SvgXml xml={moodSvg(look.name, c, level, on)} width={size} height={size} />
    </View>
  );
};
export function MoodPick({ value, onChange }: { value?: number; onChange: (m: number | undefined) => void }) {
  const { c, look, r } = useApp();
  return (
    <View style={{ flexDirection: 'row' }}>
      {MOODS.map((n, i) => {
        const on = value === i,
          // The chosen one stands on a tile of its own, not only in another colour
          pic = (
            <SvgXml
              xml={moodSvg(look.name, on ? { ...c, tint: c.bg, acc: c.bg, card: c.ink, bg: c.ink } : c, i, on)}
              width={44}
              height={44}
            />
          );
        return (
          <Tap
            key={n}
            role="checkbox"
            on={on}
            label={n}
            onPress={() => onChange(on ? undefined : i)}
            style={{
              flex: 1,
              alignItems: 'center',
              paddingVertical: 6,
              gap: 4,
              borderRadius: Math.min(r, 14),
              backgroundColor: on ? c.ink : 'transparent',
            }}
          >
            {on ? <Pop>{pic}</Pop> : pic}
            <T b size={12.5} lines={1} color={on ? c.bg : c.ink}>
              {n}
            </T>
          </Tap>
        );
      })}
    </View>
  );
}
// Where a file can be shown from. A locked one is opened first, so it takes a moment.
export function useShown(id: string, owner: string, end: string, go = true) {
  const [x, setX] = useState<{ uri: string; bad: boolean }>({ uri: '', bad: false });
  useEffect(() => {
    if (!go) return;
    let on = true;
    phone
      .show(owner, id, end)
      .then(uri => on && setX({ uri, bad: false }))
      .catch(() => on && setX({ uri: '', bad: true }));
    return () => void (on = false);
  }, [id, owner, end, go]);
  return x;
}
export function Drawing({
  s,
  h,
  w,
  paper = 'plain',
  ink,
  bg,
}: {
  s: Stroke[];
  h: number;
  w: number;
  paper?: Paper;
  ink?: string;
  bg?: string;
}) {
  const { c } = useApp(),
    xml = useMemo(() => drawingSvg(s, h, ink ?? c.ink, bg === undefined ? paperSvg(paper, h, c.line) : ''), [s, h, ink, c, paper, bg]);
  return <SvgXml xml={xml} width={w} height={(w * h) / 1000} />;
}
export function useWidth(): [number, (e: LayoutChangeEvent) => void] {
  const [w, setW] = useState(Math.min(useWindowDimensions().width, 620) - 40);
  // A page behind another one has no width for a moment
  return [w, e => e.nativeEvent.layout.width > 0 && setW(e.nativeEvent.layout.width)];
}
export function Photo({ f, s, owner, w, r }: { f: Media; s?: Stroke[]; owner: string; w: number; r: number }) {
  const { c } = useApp(),
    x = useShown(f.id, owner, ''),
    h = (w * (f.h ?? 3)) / (f.w ?? 4);
  return (
    <View style={{ width: w, height: h, borderRadius: r, overflow: 'hidden', backgroundColor: c.card, justifyContent: 'center' }}>
      {x.bad ? (
        <T dim style={{ textAlign: 'center' }}>
          This photo cannot be found
        </T>
      ) : (
        !!x.uri && <Image source={{ uri: x.uri }} style={{ position: 'absolute', width: w, height: h }} accessibilityIgnoresInvertColors />
      )}
      {!!s?.length && (
        <View style={{ position: 'absolute' }}>
          <Drawing s={s} h={(1000 * h) / w} w={w} ink="#ffffff" bg="" />
        </View>
      )}
    </View>
  );
}
function Video({ f, owner, w, r }: { f: Media; owner: string; w: number; r: number }) {
  const { c } = useApp(),
    x = useShown(f.id + 'p', owner, '', !!f.w),
    [busy, setBusy] = useState(false),
    h = Math.min(w * 1.2, (w * (f.h ?? 9)) / (f.w ?? 16));
  const play = async () => {
    if (busy) return;
    setBusy(true);
    await phone
      .show(
        owner,
        f.id,
        f.name
          .split('.')
          .pop()
          ?.toLowerCase()
          .replace(/[^a-z0-9]/g, '') || 'mp4',
      )
      .then(p => phone.video(p, owner !== 'open'))
      .catch(() => say('This video could not be opened'));
    setBusy(false);
  };
  return (
    <Tap
      label={`Play the video${f.secs ? `, ${secsWords(f.secs)}` : ''}`}
      onPress={() => void play()}
      style={{ width: w, height: h, borderRadius: r, overflow: 'hidden', backgroundColor: c.card, alignItems: 'center' }}
    >
      {!!x.uri && <Image source={{ uri: x.uri }} resizeMode="cover" style={{ position: 'absolute', width: w, height: h }} />}
      <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: c.acc, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="play" size={30} color={c.on} />
      </View>
      <View
        style={{
          position: 'absolute',
          left: 10,
          bottom: 10,
          backgroundColor: '#000000b0',
          borderRadius: 8,
          paddingHorizontal: 8,
          paddingVertical: 2,
        }}
      >
        <T b size={13} color="#ffffff">
          {busy ? 'Opening' : [f.secs ? secsWords(f.secs) : '', sizeWords(f.size)].filter(Boolean).join(', ')}
        </T>
      </View>
    </Tap>
  );
}
const LEV = [3, 5, 8, 4, 6, 9, 7, 4, 6, 8, 5, 3, 6, 9, 7, 5, 8, 4, 3, 6, 8, 9, 5, 4, 7, 6, 3, 5];
export function Bars({
  lev,
  part,
  h,
  on,
  off,
  gap = 2,
}: {
  lev: number[];
  part: number;
  h: number;
  on: string;
  off: string;
  gap?: number;
}) {
  return (
    <View style={{ flex: 1, height: h, flexDirection: 'row', alignItems: 'center', gap }}>
      {lev.map((v, i) => (
        <View
          key={i}
          style={{ flex: 1, height: Math.max(3, (h * (v + 1)) / 10), borderRadius: 3, backgroundColor: i / lev.length < part ? on : off }}
        />
      ))}
    </View>
  );
}
function Audio({ f, lev, owner, end }: { f: Media; lev?: number[]; owner: string; end: React.ReactNode }) {
  const { c, r } = useApp(),
    [st, setSt] = useState({ on: false, at: 0, secs: f.secs ?? 0 }),
    path = useRef('');
  useEffect(() => {
    if (!st.on) return;
    const i = setInterval(() => {
      const w = phone.where(),
        mine = w.path === path.current;
      if (mine && w.on) touch();
      setSt(o => (mine ? { on: w.on, at: w.on ? w.at : w.at >= w.secs - 0.3 ? 0 : w.at, secs: w.secs || o.secs } : { ...o, on: false }));
    }, 250);
    return () => clearInterval(i);
  }, [st.on]);
  const go = async () => {
    if (st.on) {
      phone.pause();
      return setSt({ ...st, on: false });
    }
    try {
      path.current = await phone.show(
        owner,
        f.id,
        f.name
          .split('.')
          .pop()
          ?.toLowerCase()
          .replace(/[^a-z0-9]/g, '') || 'm4a',
      );
      if (st.at === 0) phone.stop();
      if (await phone.play(path.current, st.at)) setSt({ ...st, on: true });
      else say('This sound could not be played');
    } catch {
      say('This sound could not be opened');
    }
  };
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: c.card,
        borderRadius: Math.min(r, 20),
        paddingLeft: 10,
        paddingVertical: 8,
      }}
    >
      <Tap
        label={st.on ? 'Pause' : `Play ${lev ? 'the voice note' : f.name}`}
        onPress={() => void go()}
        style={{ width: 44, height: 44, borderRadius: r ? 22 : 0, backgroundColor: c.acc, alignItems: 'center' }}
      >
        <Icon name={st.on ? 'pause' : 'play'} size={20} color={c.on} />
      </Tap>
      <View style={{ flex: 1, gap: 2 }}>
        {!lev && (
          <T b size={14} lines={1}>
            {f.name}
          </T>
        )}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Bars lev={lev ?? LEV} part={st.secs ? st.at / st.secs : 0} h={lev ? 30 : 18} on={c.tint} off={c.mut} />
          <T b size={13.5}>
            {secsWords(st.at || st.secs)}
          </T>
        </View>
      </View>
      {end}
    </View>
  );
}
function File({ f, owner, end }: { f: Media; owner: string; end: React.ReactNode }) {
  const { c, r } = useApp(),
    [ask, setAsk] = useState(false);
  const open = () => {
    setAsk(false);
    void phone
      .openOut(owner, f.id, f.name, f.mime)
      .then(ok => !ok && say('No app on this phone can open this file'))
      .catch(() => say('This file could not be opened'));
  };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.card, borderRadius: Math.min(r, 20) }}>
      <Tap
        label={`Open ${f.name}, ${sizeWords(f.size)}`}
        onPress={() => (owner === 'open' ? open() : setAsk(true))}
        style={{ flex: 1, minHeight: 60, paddingLeft: 14 }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Icon name="file" size={24} color={c.tint} />
          <View style={{ flex: 1 }}>
            <T b lines={1}>
              {f.name}
            </T>
            <T dim size={13}>
              {sizeWords(f.size)}
            </T>
          </View>
        </View>
      </Tap>
      {end}
      <Sheet
        open={ask}
        onClose={() => setAsk(false)}
        title="Open it in another app?"
        sub="This page is locked, but the app that opens the file can see it and may keep a copy."
      >
        <Btn text="Open it" onPress={open} />
        <Btn kind="plain" text="Cancel" onPress={() => setAsk(false)} style={{ marginTop: 6 }} />
      </Sheet>
    </View>
  );
}
const web = Platform.OS === 'web';
function Words({ b, hint, auto }: { b: Extract<Block, { k: 'text' }>; hint?: string; auto?: boolean }) {
  const { c, look } = useApp(),
    z = (b.big ? 21 : 17) * look.scale;
  return (
    <TextInput
      accessibilityLabel={b.big ? 'Heading' : 'Text'}
      value={b.t}
      multiline
      autoFocus={auto}
      scrollEnabled={false}
      placeholder={hint}
      placeholderTextColor={c.mut}
      numberOfLines={
        web
          ? Math.max(
              1,
              b.t.split('\n').reduce((a, l) => a + Math.max(1, Math.ceil(l.length / 38)), 0),
            )
          : undefined
      }
      onFocus={() => setFocus(b.id)}
      onSelectionChange={e => setFocus(b.id, e.nativeEvent.selection.end)}
      onChangeText={t => setBlocks(l => l.map(x => (x.id === b.id ? { ...b, t } : x)))}
      maxFontSizeMultiplier={1.4}
      style={{
        color: c.ink,
        fontFamily: b.big ? look.font.bold : look.font.regular,
        fontSize: z,
        lineHeight: z * 1.5,
        padding: 0,
        paddingVertical: 6,
        minHeight: 44,
        textAlignVertical: 'top',
      }}
    />
  );
}
function List({ b, end }: { b: Extract<Block, { k: 'list' }>; end: React.ReactNode }) {
  const { c, r, look } = useApp(),
    [fresh, setFresh] = useState(b.items.length === 1 && !b.items[0].t ? b.items[0].id : ''),
    set = (f: (l: Line[]) => Line[]) => setBlocks(l => l.map(x => (x.id === b.id ? { ...b, items: f(b.items) } : x)));
  const add = (after?: string) => {
    const n = { id: newId(), t: '', on: false };
    setFresh(n.id);
    set(l => {
      const i = after ? l.findIndex(x => x.id === after) + 1 : l.length;
      return [...l.slice(0, i), n, ...l.slice(i)];
    });
  };
  return (
    <View style={{ backgroundColor: c.card, borderRadius: Math.min(r, 20), paddingLeft: 12, paddingVertical: 4 }}>
      {b.items.map((i, k) => (
        <View key={i.id} style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
          <Tap
            role="checkbox"
            on={i.on}
            label={i.t || 'Empty line'}
            onPress={() => set(l => l.map(x => (x.id === i.id ? { ...x, on: !x.on } : x)))}
            style={{ width: 44, height: 48 }}
          >
            <TickBox on={i.on} />
          </Tap>
          <TextInput
            accessibilityLabel={`Line ${k + 1}`}
            value={i.t}
            autoFocus={i.id === fresh}
            placeholder="Write a line"
            placeholderTextColor={c.mut}
            onFocus={() => setFocus(b.id)}
            multiline
            scrollEnabled={false}
            numberOfLines={web ? Math.max(1, Math.ceil(i.t.length / 32)) : undefined}
            submitBehavior="submit"
            returnKeyType="next"
            onSubmitEditing={() => i.t.trim() && add(i.id)}
            onKeyPress={e => e.nativeEvent.key === 'Backspace' && !i.t && b.items.length > 1 && set(l => l.filter(x => x.id !== i.id))}
            onChangeText={t => {
              // Some keyboards write the Enter into the line
              const [a, ...more] = t.split('\n');
              if (!more.length) return set(l => l.map(x => (x.id === i.id ? { ...x, t } : x)));
              const n = more.map(m => ({ id: newId(), t: m, on: false }));
              setFresh(n[n.length - 1].id);
              set(l => l.flatMap(x => (x.id === i.id ? [{ ...x, t: a }, ...n] : [x])));
            }}
            maxFontSizeMultiplier={1.4}
            style={{
              flex: 1,
              minHeight: 48,
              padding: 0,
              paddingVertical: 12,
              textAlignVertical: 'top',
              color: i.on ? c.mut : c.ink,
              textDecorationLine: i.on ? 'line-through' : 'none',
              fontFamily: look.font.regular,
              fontSize: 16.5 * look.scale,
            }}
          />
          {k === 0 && end}
        </View>
      ))}
      <Tap label="Add a line" onPress={() => add()} style={{ alignSelf: 'flex-start', paddingRight: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <Icon name="plus" size={22} color={c.mut} />
          <T dim>Add a line</T>
        </View>
      </Tap>
    </View>
  );
}
export function BlockView({
  b,
  owner,
  hint,
  all,
  onMenu,
  auto,
}: {
  b: Block;
  owner: string;
  hint?: string;
  all: Block[];
  onMenu: (b: Block) => void;
  auto?: boolean;
}) {
  const { c, r } = useApp(),
    [w, onLayout] = useWidth(),
    round = Math.min(r, 20);
  void all;
  const dots = (over?: boolean) => (
    <Tap
      label={`${b.k === 'text' ? 'Heading' : saidOf(b).split(',')[0] || 'Checklist'}: move or remove`}
      onPress={() => onMenu(b)}
      style={
        over
          ? {
              position: 'absolute',
              top: 8,
              right: 8,
              width: 44,
              height: 44,
              borderRadius: r ? 22 : 0,
              backgroundColor: c.bg,
              alignItems: 'center',
            }
          : { width: 46, height: 48, alignItems: 'center' }
      }
    >
      <Icon name="dots" color={over ? c.ink : c.mut} />
    </Tap>
  );
  if (b.k === 'text')
    return b.big ? (
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginTop: 8 }}>
        <View style={{ flex: 1 }}>
          <Words b={b} hint="Heading" auto={auto} />
        </View>
        {dots()}
      </View>
    ) : (
      <Words b={b} hint={hint} auto={auto} />
    );
  return (
    <View onLayout={onLayout} style={{ marginVertical: 7 }}>
      {b.k === 'list' && <List b={b} end={dots()} />}
      {b.k === 'audio' && <Audio f={b.f} lev={b.lev} owner={owner} end={dots()} />}
      {b.k === 'file' && <File f={b.f} owner={owner} end={dots()} />}
      {b.k === 'video' && (
        <>
          <Video f={b.f} owner={owner} w={w} r={round} />
          {dots(true)}
        </>
      )}
      {b.k === 'photo' && (
        <>
          <Tap label="Photo. Open it" onPress={() => router.push({ pathname: '/photo', params: { b: b.id } })}>
            <Photo f={b.f} s={b.s} owner={owner} w={w} r={round} />
          </Tap>
          {dots(true)}
        </>
      )}
      {b.k === 'draw' && (
        <>
          <Tap
            label="Drawing. Change it"
            onPress={() => router.push({ pathname: '/draw', params: { b: b.id } })}
            style={{ backgroundColor: c.card, borderRadius: round, overflow: 'hidden' }}
          >
            <Drawing s={b.s} h={b.h} w={w} paper={b.paper} />
          </Tap>
          {dots(true)}
        </>
      )}
    </View>
  );
}
// Move, change or remove one part of the page
export function BlockMenu({ b, all, onClose }: { b: Block | null; all: Block[]; onClose: () => void }) {
  const go = (by: 1 | -1) => (setBlocks(l => shift(l, b!.id, by)), onClose()),
    name = b ? (b.k === 'text' ? 'Heading' : b.k === 'list' ? 'Checklist' : b.k === 'file' ? b.f.name : saidOf(b)) : '';
  return (
    <Sheet open={!!b} onClose={onClose} title={name}>
      {b && (
        <View style={{ gap: 8 }}>
          {(b.k === 'photo' || b.k === 'draw') && (
            <Btn
              text={b.k === 'photo' ? 'Draw on it' : 'Change it'}
              onPress={() => (onClose(), router.push({ pathname: '/draw', params: { b: b.id } }))}
            />
          )}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Btn kind="soft" text="Move up" disabled={!canShift(all, b.id, -1)} onPress={() => go(-1)} style={{ flex: 1 }} />
            <Btn kind="soft" text="Move down" disabled={!canShift(all, b.id, 1)} onPress={() => go(1)} style={{ flex: 1 }} />
          </View>
          <Btn
            kind="warn"
            text="Remove it"
            onPress={() => {
              const i = all.findIndex(x => x.id === b.id),
                key = peek().doc?.key;
              setBlocks(l => l.filter(x => x.id !== b.id));
              onClose();
              removed(b, i, key);
            }}
          />
        </View>
      )}
    </Sheet>
  );
}
const removed = (b: Block, i: number, key?: string) =>
  takeOver(`${b.k === 'text' ? 'Heading' : b.k === 'list' ? 'Checklist' : saidOf(b)} removed`, () => {
    if (peek().doc?.key === key) setBlocks(l => [...l.slice(0, i), b, ...l.slice(i)]);
  });
