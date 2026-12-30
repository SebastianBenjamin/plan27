// A page as a picture or a PDF, for someone else. It is always on white paper, whatever the theme.
import React, { useRef, useState } from 'react';
import { LayoutChangeEvent, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { touch, useBook } from '../book';
import { WEEKDAY, fullYear, weekday } from '../core/dates';
import { Block, didOf, isEmpty, media, MOODS, saidOf, secsWords, sizeWords, titleOf } from '../core/pages';
import { phone, trouble } from '../core/phone';
import { PRIVATE } from '../core/rules';
import { say } from '../store';
import { LOOKS } from '../theme/looks';
import { moodSvg } from '../theme/mood';
import { useSecret } from '../ui/Gate';
import { Btn, Card, Page, Seg, SwitchRow, T } from '../ui/kit';
import { Drawing, Photo } from '../ui/Pages';
import { useApp } from '../ui/use';
import { didOn } from './page';
const INK = '#1c1c1c',
  SOFT = '#5c5c5c',
  W = 360;
export default function Send() {
  const { doc } = useBook(),
    { s, c, look, r } = useApp(),
    [pdf, setPdf] = useState(false),
    [date, setDate] = useState(true),
    [did, setDid] = useState(false),
    [busy, setBusy] = useState(false),
    ends = useRef<Record<string, number>>({}),
    tall = useRef(1);
  useSecret(!!doc?.lock);
  if (!doc) return <Page back title="Send" />;
  const day = doc.day,
    done = day === undefined ? [] : didOf(doc.did, didOn(day), k => s.items.some(i => i.id === k)),
    light = LOOKS.find(l => l.name === look.name)!.light,
    title =
      day === undefined ? doc.title.trim() || titleOf({ title: '', blocks: doc.blocks }) : `${WEEKDAY[weekday(day)]} ${fullYear(day)}`,
    file =
      title
        .replace(/[^\p{L}\p{N} _-]/gu, ' ')
        .trim()
        .slice(0, 60) || 'Note',
    mime = pdf ? 'application/pdf' : 'image/png',
    // Where a sheet of the PDF may end
    mark = (k: string) => (e: LayoutChangeEvent) => void (ends.current[k] = e.nativeEvent.layout.y + e.nativeEvent.layout.height);
  const make = async (save: boolean) => {
    if (busy) return;
    touch();
    setBusy(true);
    try {
      const cuts = Object.values(ends.current).map(y => y / tall.current),
        path = await phone.print('send-page', pdf, cuts, file);
      if (!save) await phone.sendOut(path, mime);
      else {
        const to = await phone.saveTo(file + (pdf ? '.pdf' : '.png'), mime);
        if (to) {
          await phone.fill(to, path);
          say('Saved');
        }
      }
    } catch (e) {
      say(trouble(e) === 'memory' ? 'This page is too long for one picture. Send it as a PDF.' : 'It could not be made. Try again.');
    }
    setBusy(false);
  };
  const p = (key: string, t: string, more: object = {}, size = 15) => (
    <View key={key} onLayout={mark(key)}>
      <T size={size / look.scale} color={INK} style={{ lineHeight: size * 1.5, ...more }}>
        {t}
      </T>
    </View>
  );
  const part = (b: Block): React.ReactNode => {
    if (isEmpty(b)) return null;
    if (b.k === 'text')
      return b.t.split('\n').map((t, i) =>
        b.big ? (
          <View key={b.id + i} onLayout={mark(b.id + i)} style={{ marginTop: 8 }}>
            <T b size={18 / look.scale} color={INK}>
              {t}
            </T>
          </View>
        ) : (
          p(b.id + i, t || ' ')
        ),
      );
    if (b.k === 'list')
      return b.items
        .filter(i => i.t.trim())
        .map(i => (
          <View key={i.id} onLayout={mark(i.id)} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', paddingVertical: 3 }}>
            <SvgXml
              width={17}
              height={22}
              xml={`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -3 17 22"><rect x="1" y="1" width="15" height="15" rx="4" fill="${i.on ? light.tint : 'none'}" stroke="${light.tint}" stroke-width="2"/>${i.on ? '<path d="M4.500 8.500l3 3 5-6" fill="none" stroke="#fff" stroke-width="2"/>' : ''}</svg>`}
            />
            <T size={15 / look.scale} color={i.on ? SOFT : INK} style={{ flex: 1, textDecorationLine: i.on ? 'line-through' : 'none' }}>
              {i.t}
            </T>
          </View>
        ));
    if (b.k === 'photo')
      return (
        <View key={b.id} onLayout={mark(b.id)} style={{ paddingVertical: 6 }}>
          <Photo f={b.f} s={b.s} owner={doc.owner} w={W - 40} r={8} />
        </View>
      );
    if (b.k === 'draw')
      return (
        <View key={b.id} onLayout={mark(b.id)} style={{ paddingVertical: 6 }}>
          <Drawing s={b.s} h={b.h} w={W - 40} ink={INK} bg="#ffffff" />
        </View>
      );
    const f = media(b)!;
    return p(
      b.id,
      `${b.k === 'file' ? 'File' : saidOf(b)}: ${b.k === 'audio' && b.lev ? '' : f.name + ', '}${f.secs ? secsWords(f.secs) : sizeWords(f.size)}`,
      { color: SOFT },
    );
  };
  const others = doc.blocks.some(b => ['video', 'audio', 'file'].includes(b.k));
  return (
    <Page
      back
      title={day === undefined ? 'Send this note' : 'Send this page'}
      sub={title}
      foot={
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Btn kind="soft" text="Save" disabled={busy} onPress={() => void make(true)} style={{ flex: 1 }} />
          <Btn
            text={busy ? 'Making it' : pdf ? 'Send the PDF' : 'Send the picture'}
            disabled={busy}
            onPress={() => void make(false)}
            style={{ flex: 2 }}
          />
        </View>
      }
    >
      <Seg
        items={[
          ['pic', 'Picture'],
          ['pdf', 'PDF'],
        ]}
        value={pdf ? 'pdf' : 'pic'}
        onChange={k => setPdf(k === 'pdf')}
        style={{ marginTop: 8 }}
      />
      {day !== undefined && (
        <Card pad={0} style={{ paddingHorizontal: 16, marginTop: 10 }}>
          <SwitchRow title="Date" on={date} onChange={setDate} />
          {done.length > 0 && <SwitchRow title="What you did that day" on={did} onChange={setDid} />}
        </Card>
      )}
      <T dim size={13.5} style={{ marginTop: 10, marginHorizontal: 4 }}>
        {[
          doc.lock ? 'What you send is open to whoever gets it. Your page stays locked.' : '',
          others ? 'Video, voice and files are only named in it.' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      </T>
      <View style={{ alignItems: 'center', marginTop: 12 }}>
        <View style={{ borderRadius: Math.min(r, 12), overflow: 'hidden', borderWidth: 1, borderColor: c.line }}>
          <View
            nativeID="send-page"
            collapsable={false}
            onLayout={e => void (tall.current = e.nativeEvent.layout.height)}
            style={{ width: W, maxWidth: '100%', padding: 20, backgroundColor: '#ffffff' }}
          >
            {day !== undefined
              ? (date || doc.mood !== undefined) && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }} onLayout={mark('top')}>
                    {doc.mood !== undefined && <SvgXml xml={moodSvg(look.name, light, doc.mood)} width={34} height={34} />}
                    <T b size={(date ? 18 : 15) / look.scale} color={INK} style={{ flex: 1 }}>
                      {date ? title : MOODS[doc.mood!]}
                    </T>
                  </View>
                )
              : !!doc.title.trim() && (
                  <View onLayout={mark('top')} style={{ marginBottom: 8 }}>
                    <T b size={24 / look.scale} color={INK}>
                      {doc.title.trim()}
                    </T>
                  </View>
                )}
            {doc.blocks.map(part)}
            {did && (
              <View onLayout={mark('did')} style={{ marginTop: 12, borderTopWidth: 1, borderColor: '#d5d5d5', paddingTop: 10 }}>
                <T b size={15 / look.scale} color={INK}>
                  What I did: {done.filter(x => x.done).length} of {done.length}
                </T>
                <T size={14 / look.scale} color={SOFT}>
                  {done
                    .filter(x => x.done)
                    // Private ones keep their names to themselves
                    .map(x => (x.own ? PRIVATE : x.name))
                    .join(', ')}
                </T>
              </View>
            )}
          </View>
        </View>
      </View>
    </Page>
  );
}
