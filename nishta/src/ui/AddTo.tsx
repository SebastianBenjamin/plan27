// "Add to this page": everything a page can hold, and a question for when you don't know what to write.
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Keyboard, View } from 'react-native';
import { addMedia, away, blockFor, put, TOO_BIG } from '../book';
import { ASK, listBlock, sizeWords, textBlock } from '../core/pages';
import { phone, Picked } from '../core/phone';
import { say } from '../store';
import type { IconName } from './icons';
import { Btn, Icon, Label, Sheet, T, Tap } from './kit';
import { useApp } from './use';
export type Adder = {
  busy: string;
  pick: (what: 'photo' | 'video' | 'gallery' | 'files') => void;
  sheets: React.ReactNode;
  photo: () => void;
  more: () => void;
};
export function useAdder(day: boolean): Adder {
  const { c, r } = useApp(),
    [busy, setBusy] = useState(''),
    [open, setOpen] = useState<'' | 'all' | 'photo'>(''),
    [big, setBig] = useState<{ p: Picked; go: (yes: boolean) => void } | null>(null);
  const pick = async (what: 'photo' | 'video' | 'gallery' | 'files') => {
    setOpen('');
    Keyboard.dismiss();
    const l = await away(() => phone.pick(what)).catch(() => []);
    let bad = '';
    for (const [i, p] of l.entries()) {
      if (p.size > TOO_BIG && !p.mime.startsWith('image/')) {
        const yes = await new Promise<boolean>(go => setBig({ p, go }));
        setBig(null);
        if (!yes) continue;
      }
      setBusy(l.length > 1 ? `Adding ${i + 1} of ${l.length}` : p.size > 5e6 ? `Adding ${sizeWords(p.size)}` : 'Adding');
      bad = (await away(() => addMedia(p.uri, blockFor))) || bad;
    }
    setBusy('');
    if (bad) say(bad);
  };
  const close = () => setOpen(''),
    go = (f: () => void) => () => (close(), Keyboard.dismiss(), f());
  const tile = (icon: IconName, title: string, sub: string, f: () => void) => (
    <Tap
      key={title}
      label={`${title}. ${sub}`}
      onPress={f}
      style={{
        width: '48.5%',
        minHeight: 86,
        borderRadius: Math.min(r, 20),
        backgroundColor: c.card,
        padding: 14,
        justifyContent: 'space-between',
      }}
    >
      <Icon name={icon} size={26} color={c.tint} />
      <View style={{ marginTop: 10 }}>
        <T b>{title}</T>
        <T dim size={13}>
          {sub}
        </T>
      </View>
    </Tap>
  );
  const sheets = (
    <>
      <Sheet open={open === 'all'} onClose={close} title="Add to this page">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 }}>
          {tile('photo', 'Photo or video', 'Camera or gallery', () => setOpen('photo'))}
          {tile(
            'draw',
            'Drawing',
            'Pen, marker and shapes',
            go(() => router.push('/draw')),
          )}
          {tile(
            'mic',
            'Voice',
            'Talk instead of typing',
            go(() => router.push('/voice')),
          )}
          {tile(
            'list',
            'Checklist',
            'Lines you can tick',
            go(() => put([listBlock()])),
          )}
          {tile(
            'scan',
            'Paper',
            'A bill or page, cut straight',
            go(() => router.push('/paper')),
          )}
          {tile('file', 'File', 'PDF, Word, music, anything', () => void pick('files'))}
        </View>
        <Tap
          label="Heading"
          onPress={go(() => put([textBlock('', true)]))}
          style={{ marginTop: 10, minHeight: 48, borderRadius: Math.min(r, 20), backgroundColor: c.card, paddingHorizontal: 14 }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Icon name="head" size={22} color={c.tint} />
            <T b>Heading</T>
          </View>
        </Tap>
        {day && (
          <>
            <Label>Don't know what to write?</Label>
            <View style={{ gap: 8 }}>
              {ASK.map(q => (
                <Tap
                  key={q}
                  onPress={go(() => put([textBlock(q, true), textBlock()]))}
                  style={{ minHeight: 48, borderRadius: Math.min(r, 20), backgroundColor: c.card, paddingHorizontal: 16 }}
                >
                  <T>{q}</T>
                </Tap>
              ))}
            </View>
          </>
        )}
      </Sheet>
      <Sheet open={open === 'photo'} onClose={close} title="Photo or video">
        <View style={{ gap: 8 }}>
          <Btn text="Choose from the gallery" onPress={() => void pick('gallery')} />
          <Btn kind="soft" text="Take a photo" onPress={() => void pick('photo')} />
          <Btn kind="soft" text="Record a video" onPress={() => void pick('video')} />
        </View>
      </Sheet>
      <Sheet
        open={!!big}
        onClose={() => big?.go(false)}
        title={big ? `This one is ${sizeWords(big.p.size)}` : ''}
        sub={big ? `${big.p.name} is copied into Nishta, so it takes that much room again. ${sizeWords(phone.free())} is free.` : ''}
      >
        <Btn text="Add it" onPress={() => big?.go(true)} />
        <Btn kind="plain" text="Leave it out" onPress={() => big?.go(false)} style={{ marginTop: 6 }} />
      </Sheet>
    </>
  );
  return {
    busy,
    pick: w => void pick(w),
    sheets,
    photo: () => (Keyboard.dismiss(), setOpen('photo')),
    more: () => (Keyboard.dismiss(), setOpen('all')),
  };
}
// The row under the page. Nothing is hidden behind the plus: it only has the things that are used less.
export function AddBar({ a }: { a: Adder }) {
  const { c } = useApp(),
    l: [IconName, string, () => void][] = [
      ['photo', 'Photo', a.photo],
      ['draw', 'Draw', () => (Keyboard.dismiss(), router.push('/draw'))],
      ['mic', 'Voice', () => (Keyboard.dismiss(), router.push('/voice'))],
      ['list', 'List', () => put([listBlock()])],
      ['plus', 'More', a.more],
    ];
  return (
    <View>
      {!!a.busy && (
        <T b live size={14} color={c.tint} style={{ textAlign: 'center', paddingVertical: 8 }}>
          {a.busy}
        </T>
      )}
      <View style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: c.line, marginHorizontal: -20, paddingHorizontal: 10 }}>
        {l.map(([i, t, f]) => (
          <Tap
            key={t}
            label={t === 'More' ? 'More to add' : `Add: ${t}`}
            onPress={f}
            style={{ flex: 1, alignItems: 'center', minHeight: 58, gap: 3 }}
          >
            <Icon name={i} size={23} color={c.ink} />
            <T b size={12} lines={1}>
              {t}
            </T>
          </Tap>
        ))}
      </View>
    </View>
  );
}
