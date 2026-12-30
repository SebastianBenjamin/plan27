// Talking instead of typing. The recording waits here until it is kept.
import { useNavigation, usePreventRemove } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { AppState, Linking, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { addMedia, beforeLock, peek, touch, useBook } from '../book';
import { newId } from '../core/model';
import { secsWords } from '../core/pages';
import { phone } from '../core/phone';
import { load, say } from '../store';
import { moodSvg } from '../theme/mood';
import { useSecret } from '../ui/Gate';
import { Btn, goBack, Page, Sheet, T } from '../ui/kit';
import { useStill } from '../ui/motion';
import { Bars } from '../ui/Pages';
import { useApp } from '../ui/use';
type St = 'none' | 'on' | 'hold' | 'busy';
const MOST = 3 * 3600;
export default function Voice() {
  const { doc } = useBook(),
    { c, look } = useApp(),
    still = useStill(),
    nav = useNavigation(),
    [st, setSt] = useState<St>('none'),
    [secs, setSecs] = useState(0),
    [lev, setLev] = useState<number[]>([]),
    [no, setNo] = useState(false),
    [done, setDone] = useState(false),
    next = useRef<unknown>(null),
    keepNow = useRef<() => Promise<void>>(async () => {}),
    [sure, setSure] = useState<'' | 'again' | 'back'>(''),
    t = useRef({ st, from: 0, sum: 0, all: [] as number[], done: false, kept: false });
  t.current.st = st;
  useSecret(!!doc?.lock);
  const length = () => t.current.sum + (t.current.st === 'on' ? (Date.now() - t.current.from) / 1000 : 0);
  useEffect(() => {
    if (st !== 'on') return;
    phone.awake(true);
    const i = setInterval(() => {
      touch();
      const n = Math.round(phone.recLoud() * 9);
      t.current.all.push(n);
      setLev(l => [...l, n].slice(-40));
      const k = length();
      setSecs(k);
      if (k > MOST || phone.free() < 60e6)
        (hold(),
          say(
            k > MOST
              ? 'Paused after 3 hours. Keep it, then start a new one.'
              : 'Paused, because the phone is nearly full. Keep what you have.',
          ));
    }, 200);
    return () => (clearInterval(i), phone.awake(false));
  }, [st]);
  const hold = () => {
    if (t.current.st !== 'on') return;
    t.current.sum = length();
    phone.recHold(true);
    setSecs(t.current.sum);
    setSt('hold');
  };
  useEffect(() => {
    // Android takes the microphone away from apps in the background
    const a = AppState.addEventListener('change', x => x !== 'active' && hold());
    // The journal locks: the recording goes onto the page first
    const k = beforeLock(() => {
      if (peek().doc?.lock || load().set.lock) return t.current.st === 'on' || t.current.st === 'hold' ? keepNow.current() : undefined;
    });
    return () => {
      k();
      a.remove();
      if (!t.current.done) phone.recDrop();
    };
  }, []);
  // Back asks before a recording is thrown away
  usePreventRemove(!done && !!doc && (st === 'on' || st === 'hold') && secs >= 5, ({ data }) => {
    hold();
    next.current = data.action;
    setSure('back');
  });
  const leave = () => {
    t.current.done = true;
    setDone(true);
  };
  useEffect(() => {
    if (!done) return;
    if (next.current) nav.dispatch(next.current as never);
    else goBack();
  }, [done]);
  // The page locked itself or is gone
  useEffect(() => {
    if (!doc) (phone.recDrop(), leave());
  }, [!doc]);
  const start = async () => {
    const may = await phone.mayRecord();
    if (may !== 'yes') return may === 'never' ? setNo(true) : say('Nishta needs the microphone to record. Tap Start to allow it.');
    if (!(await phone.recStart())) return say('The microphone is in use by another app. Try again in a moment.');
    t.current = { ...t.current, sum: 0, all: [], from: Date.now() };
    setLev([]);
    setSecs(0);
    setSt('on');
  };
  const go = () => {
    if (st === 'none') return void start();
    if (st === 'on') return hold();
    if (!phone.recHold(false)) return say('It could not go on. Keep what you have and start a new one.');
    t.current.from = Date.now();
    setSt('on');
  };
  const keep = async () => {
    // Done was tapped while the lock was already keeping it
    if (t.current.kept) return;
    t.current.kept = true;
    hold();
    setSt('busy');
    const uri = phone.recStop(),
      all = t.current.all,
      n = Math.min(36, Math.max(1, all.length)),
      // As many bars as fit, each one the loudest of its part
      bars = Array.from({ length: n }, (_, i) =>
        Math.max(1, ...all.slice(Math.floor((i * all.length) / n), Math.floor(((i + 1) * all.length) / n))),
      ),
      d = new Date(),
      name = `Voice ${d.getHours()}.${String(d.getMinutes()).padStart(2, '0')}.m4a`;
    const bad = uri
      ? await addMedia(uri, f => ({ id: newId(), k: 'audio', f: { ...f, name, secs: f.secs ?? t.current.sum }, lev: bars }))
      : 'Nothing was recorded. Try again.';
    if (bad) say(bad);
    next.current = null;
    leave();
  };
  keepNow.current = keep;
  const drop = () => {
    phone.recDrop();
    t.current.sum = 0;
    setSecs(0);
    setLev([]);
    setSt('none');
    setSure('');
  };
  const loud = st === 'on' && !still ? (lev[lev.length - 1] ?? 0) / 9 : 0.25,
    ring = (z: number, o: number) => (
      <View style={{ position: 'absolute', opacity: o }}>
        <SvgXml xml={moodSvg(look.name, { ...c, tint: 'none', acc: c.acc }, 4)} width={z} height={z} />
      </View>
    );
  return (
    <Page
      back
      title="Voice"
      sub={doc?.lock ? 'Locked with the page' : 'Only on this phone'}
      foot={
        <View style={{ gap: 10 }}>
          {st === 'none' ? (
            <Btn text="Start" onPress={go} />
          ) : (
            <>
              <Btn text={st === 'busy' ? 'Keeping it' : 'Keep it'} disabled={st === 'busy' || secs < 0.5} onPress={() => void keep()} />
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Btn kind="soft" text={st === 'on' ? 'Pause' : 'Go on'} disabled={st === 'busy'} onPress={go} style={{ flex: 1.5 }} />
                <Btn
                  kind="plain"
                  text="Start again"
                  disabled={st === 'busy'}
                  onPress={() => (hold(), length() < 5 ? drop() : setSure('again'))}
                  style={{ flex: 1 }}
                />
              </View>
            </>
          )}
        </View>
      }
    >
      <View style={{ height: 250, alignItems: 'center', justifyContent: 'center', marginTop: 10 }}>
        {ring(170 + 80 * loud, 0.16)}
        {ring(150 + 46 * loud, 0.32)}
        {ring(136, 1)}
      </View>
      <T b size={52} style={{ textAlign: 'center' }}>
        {secsWords(Math.floor(secs))}
      </T>
      <T dim size={16} live style={{ textAlign: 'center' }}>
        {{ none: 'Tap Start and talk', on: 'Listening', hold: 'Paused', busy: 'Keeping it' }[st]}
      </T>
      <View style={{ height: 60, marginTop: 20, flexDirection: 'row' }}>
        <Bars
          lev={[...lev, ...Array(Math.max(0, 40 - lev.length)).fill(0)].slice(-40)}
          part={Math.min(1, lev.length / 40)}
          h={56}
          on={c.tint}
          off={c.line}
          gap={3}
        />
      </View>
      <Sheet open={!!sure} onClose={() => setSure('')} title="Throw this recording away?" sub={`It is ${secsWords(secs)} long.`}>
        <Btn text="Keep it" onPress={() => (setSure(''), void keep())} />
        <Btn
          kind="warn"
          text="Throw it away"
          onPress={() => {
            const b = sure === 'back';
            drop();
            if (b) leave();
          }}
          style={{ marginTop: 6 }}
        />
      </Sheet>
      <Sheet
        open={no}
        onClose={() => setNo(false)}
        title="The microphone is off"
        sub="Open the settings of Nishta, tap Permissions, then Microphone, and allow it."
      >
        <Btn text="Open settings" onPress={() => (setNo(false), void Linking.openSettings())} />
      </Sheet>
    </Page>
  );
}
