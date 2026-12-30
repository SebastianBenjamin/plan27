// A bill or a letter: a photo of it, cut out along its edges and straightened.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, PanResponder, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { addMedia, away, blockFor, touch, useBook } from '../book';
import { crossed } from '../core/pages';
import { Look, phone, trouble } from '../core/phone';
import { say } from '../store';
import { useSecret } from '../ui/Gate';
import { Btn, Chips, goBack, Page, T } from '../ui/kit';
import { useApp } from '../ui/use';
type Shot = { path: string; w: number; h: number; q: number[] };
export default function PaperPage() {
  const { doc } = useBook(),
    { c, r } = useApp(),
    [x, setX] = useState<Shot | null>(null),
    [q, setQ] = useState<number[]>([]),
    [look, setLook] = useState<Look>('text'),
    [pic, setPic] = useState(''),
    [busy, setBusy] = useState(''),
    [box, setBox] = useState({ w: 0, h: 0 });
  useSecret(!!doc?.lock);
  useEffect(() => {
    if (!doc) goBack();
  }, [!doc]);
  const pick = async (what: 'photo' | 'picture') => {
    const [p] = await away(() => phone.pick(what)).catch(() => []);
    if (!p) return;
    touch();
    setBusy('Looking for the edges');
    try {
      const s = await phone.paper(p.uri);
      setX(s);
      setQ(s.q);
      setPic(s.path);
    } catch (e) {
      say(trouble(e) === 'memory' ? 'This photo is too large. Try a smaller one.' : 'This photo could not be read. Try another one.');
    }
    setBusy('');
  };
  useEffect(() => {
    if (!x) return;
    let on = true;
    if (look === 'plain') setPic(x.path);
    else
      void phone
        .paperLook(x.path, look)
        .then(p => on && setPic(p))
        .catch(() => {});
    return () => void (on = false);
  }, [x, look]);
  const s = x && box.w ? Math.min(box.w / x.w, box.h / x.h) : 0,
    w = x ? x.w * s : 0,
    h = x ? x.h * s : 0,
    ref = useRef({ q, w, h, i: -1, from: [0, 0] });
  Object.assign(ref.current, { q, w, h });
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: e => {
          const o = ref.current,
            px = e.nativeEvent.locationX,
            py = e.nativeEvent.locationY,
            d = [0, 1, 2, 3].map(i => Math.hypot(o.q[i * 2] * o.w - px, o.q[i * 2 + 1] * o.h - py)),
            i = d.indexOf(Math.min(...d));
          touch();
          o.i = d[i] < 70 ? i : -1;
          o.from = [o.q[i * 2], o.q[i * 2 + 1]];
        },
        onPanResponderMove: (_, g) => {
          const o = ref.current;
          if (o.i < 0) return;
          const n = [...o.q],
            in1 = (v: number) => Math.max(0, Math.min(1, v));
          n[o.i * 2] = in1(o.from[0] + g.dx / o.w);
          n[o.i * 2 + 1] = in1(o.from[1] + g.dy / o.h);
          if (!crossed(n)) setQ((o.q = n));
        },
      }),
    [],
  );
  const add = async () => {
    if (!x || busy) return;
    setBusy('Cutting it out');
    const bad = await phone
      .paperCut(x.path, q, look)
      .then(uri => addMedia(uri, f => blockFor({ ...f, name: 'Paper.jpg' })))
      .catch(() => 'This paper could not be cut out. Try another photo.');
    setBusy('');
    if (bad) say(bad);
    else goBack();
  };
  if (!x)
    return (
      <Page back title="Paper" sub="A bill, a letter or a page of a book">
        <View style={{ flex: 1, justifyContent: 'center', paddingBottom: 40 }}>
          <View style={{ alignItems: 'center' }}>
            <SvgXml
              width={170}
              height={190}
              xml={`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 170 190"><path d="M38 28L132 18 142 162 28 172z" fill="${c.card}" stroke="${c.tint}" stroke-width="4" stroke-linejoin="round"/><path d="M58 58l54-6M56 84l62-6M55 110l64-6M54 136l38-4" stroke="${c.mut}" stroke-width="6" stroke-linecap="round"/><g fill="${c.tint}"><circle cx="38" cy="28" r="9"/><circle cx="132" cy="18" r="9"/><circle cx="142" cy="162" r="9"/><circle cx="28" cy="172" r="9"/></g></svg>`}
            />
          </View>
          <T b size={24} style={{ textAlign: 'center', marginTop: 20 }}>
            {busy || 'Lay it on something darker'}
          </T>
          <T dim style={{ textAlign: 'center', marginTop: 6 }}>
            Nishta finds the edges, cuts it out and makes it straight.
          </T>
          <Btn text="Take a photo" disabled={!!busy} onPress={() => void pick('photo')} style={{ marginTop: 24 }} />
          <Btn
            kind="soft"
            text="Choose from the gallery"
            disabled={!!busy}
            onPress={() => void pick('picture')}
            style={{ marginTop: 10 }}
          />
        </View>
      </Page>
    );
  const p = [0, 1, 2, 3].map(i => [q[i * 2] * w, q[i * 2 + 1] * h]),
    edge = `M${p.map(a => a.map(v => v.toFixed(1)).join(' ')).join('L')}Z`;
  return (
    <Page
      back
      fixed
      title="Paper"
      sub="Drag the corners"
      right={<Btn small kind="soft" text="Another photo" onPress={() => setX(null)} style={{ minHeight: 44, paddingHorizontal: 12 }} />}
    >
      <View
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center', marginTop: 6 }}
        onLayout={e => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height - 28 })}
      >
        {w > 0 && (
          <View {...pan.panHandlers} accessible accessibilityLabel="Photo with four corners to drag" style={{ width: w, height: h }}>
            <View pointerEvents="none">
              <Image source={{ uri: pic }} style={{ width: w, height: h, borderRadius: Math.min(r, 8) }} />
              <View style={{ position: 'absolute', left: -14, top: -14 }}>
                <SvgXml
                  width={w + 28}
                  height={h + 28}
                  xml={`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-14 -14 ${w + 28} ${h + 28}"><path d="M0 0H${w}V${h}H0Z${edge}" fill="#08090a" fill-opacity="0.5" fill-rule="evenodd"/><path d="${edge}" fill="none" stroke="${c.acc}" stroke-width="3"/>${p.map(a => `<circle cx="${a[0].toFixed(1)}" cy="${a[1].toFixed(1)}" r="12" fill="${c.acc}" stroke="${c.on}" stroke-width="2.5"/>`).join('')}</svg>`}
                />
              </View>
            </View>
          </View>
        )}
      </View>
      <View style={{ gap: 10, paddingVertical: 12 }}>
        <Chips
          items={[
            ['text', 'Clear text'],
            ['colour', 'Colour'],
            ['plain', 'As it is'],
          ]}
          value={look}
          onChange={setLook}
        />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Btn kind="soft" text="Find edges" onPress={() => setQ(x.q)} style={{ flex: 1 }} />
          <Btn text={busy || 'Add to the page'} disabled={!!busy} onPress={() => void add()} style={{ flex: 1.4 }} />
        </View>
      </View>
    </Page>
  );
}
