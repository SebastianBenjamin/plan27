// The present task, laid out in the way of the chosen look.
import React, { useRef, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import type { Kids } from './kit';
import { Btn, T, Tap } from './kit';
import { Enter, Gone, Hero, Pop, useStill } from './motion';
import { mix, quietOn } from '../theme/looks';
import { useApp } from './use';
export type NowProps = {
  time: string;
  must: boolean;
  title: string;
  sub: string;
  done: number;
  of: number;
  what: string;
  onDone: () => void;
  onLate: () => void;
  onSkip: () => void;
  onOpen: () => void;
};
const BLEED = { marginHorizontal: -20 };
// Font sizes for the name: long names get smaller ones.
const fit = (t: string, big: number) => (t.length <= 6 ? big : t.length <= 12 ? big * 0.72 : t.length <= 22 ? big * 0.54 : big * 0.42);
export function NowCard(p: NowProps) {
  const { c, look } = useApp(),
    n = look.name,
    w = Math.min(useWindowDimensions().width, 620) - 40,
    of = p.of || 5,
    pic = (pw: number, h: number) => <Hero w={pw} h={h} n={p.done} of={of} label={`${p.done} of ${p.of} ${p.what} done`} />,
    when = [p.time, p.must ? 'must-do' : ''].filter(Boolean).join(', ');
  const title = (big: number, color?: string, center?: boolean) => (
    <Tap onPress={p.onOpen} label={p.title} hint="Opens it for a note or a change" style={{ minHeight: 0 }}>
      <T
        b
        big
        size={fit(p.title, big) / look.scale}
        color={color}
        lines={3}
        style={{ textAlign: center ? 'center' : 'left', lineHeight: fit(p.title, big) * 1.2, letterSpacing: look.big ? 0 : -0.5 }}
      >
        {p.title}
      </T>
    </Tap>
  );
  // The words come in again with each new task
  const name = (big: number, color?: string, center?: boolean, still?: boolean) =>
    still ? title(big, color, center) : <Enter key={p.title}>{title(big, color, center)}</Enter>;
  const Sub = ({ color, center }: { color?: string; center?: boolean }) =>
    p.sub ? (
      <T color={color} lines={2} style={{ textAlign: center ? 'center' : 'left' }}>
        {p.sub}
      </T>
    ) : null;
  const acts = (
    <View style={{ marginTop: 14 }}>
      <Btn text="Mark done" onPress={p.onDone} />
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
        <Btn small kind="soft" text="Running late" onPress={p.onLate} style={{ flex: 1 }} />
        <Btn small kind="soft" text="Skip" onPress={p.onSkip} style={{ flex: 1 }} />
      </View>
    </View>
  );
  const When = () =>
    when ? (
      <T b color={c.tint}>
        {when}
      </T>
    ) : null;
  const words = (big: number) => (
    <>
      <When />
      {name(big)}
      <Sub />
    </>
  );
  if (n === 'Stack') {
    return <Deck {...p} name={(big, color) => name(big, color, false, true)} />;
  }
  switch (n) {
    case 'Paper':
      return (
        <View style={{ marginTop: 18, borderTopWidth: 5, borderColor: c.ink, paddingTop: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T>{p.time || 'Any time'}</T>
            {p.must && (
              <T b color={c.tint}>
                Must-do
              </T>
            )}
          </View>
          {name(92)}
          <Sub />
          <View style={{ height: 14 }} />
          {pic(w, 24 * of)}
          {acts}
        </View>
      );
    case 'Sunrise':
    case 'Street':
      return (
        <View style={{ marginTop: 14 }}>
          <View style={BLEED}>
            {pic(w + 40, n === 'Street' ? 184 : 190)}
            <View style={{ backgroundColor: c.acc, marginTop: -1, paddingHorizontal: 24, paddingBottom: 18 }}>
              {!!when && <T color={c.on}>{when}</T>}
              {name(46, c.on)}
              <Sub color={c.on} />
            </View>
          </View>
          {acts}
        </View>
      );
    case 'Blocks':
    case 'Domino':
      return (
        <View style={{ marginTop: 16 }}>
          {pic(w, n === 'Domino' ? 130 : 90)}
          <View style={{ backgroundColor: c.card, borderWidth: 2, borderColor: c.acc, borderRadius: look.r, padding: 18, marginTop: 14 }}>
            {words(n === 'Domino' ? 50 : 42)}
          </View>
          {acts}
        </View>
      );
    case 'Track':
    case 'Dial':
      return (
        <View style={{ marginTop: 16 }}>
          <View style={{ alignItems: 'center' }}>
            {pic(n === 'Dial' ? 290 : w, n === 'Dial' ? 290 : 268)}
            <View
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                width: n === 'Dial' ? 168 : Math.max(120, w - 170),
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {!!p.time && (
                <T b color={c.tint}>
                  {p.time}
                </T>
              )}
              {name(n === 'Dial' ? 44 : 54, undefined, true)}
              {p.title.length < 13 && <Sub center />}
            </View>
          </View>
          {acts}
        </View>
      );
    case 'Tiles':
    case 'Zip':
      return (
        <View style={{ marginTop: 16 }}>
          <View style={{ backgroundColor: c.acc, borderRadius: look.r, padding: 20 }}>
            {!!when && (
              <T b color={c.on}>
                {when}
              </T>
            )}
            {name(56, c.on)}
            <Sub color={c.on} />
          </View>
          <View style={{ height: 14 }} />
          {pic(w, n === 'Zip' ? 124 : of >= 4 ? 66 : 80)}
          {acts}
        </View>
      );
    case 'Ticket':
      return (
        <View style={{ marginTop: 16 }}>
          <View style={{ backgroundColor: c.acc, borderRadius: 18 }}>
            <View style={{ padding: 22 }}>
              {!!when && (
                <T b color={c.on}>
                  {when}
                </T>
              )}
              {name(62, c.on)}
              <Sub color={c.on} />
            </View>
            <View style={{ borderTopWidth: 2, borderStyle: 'dashed', borderColor: c.on, marginHorizontal: 24 }} />
            <View
              accessible
              accessibilityLabel={`${p.done} of ${p.of} ${p.what} done`}
              style={{ flexDirection: 'row', justifyContent: 'center', gap: Math.min(22, w / 16), paddingVertical: 20 }}
            >
              {Array.from({ length: of }, (_, i) => (
                <View key={i} style={{ width: 38, height: 38, borderRadius: 19, borderWidth: 2, borderColor: i < p.done ? c.bg : c.on }}>
                  {i < p.done && <Pop style={{ width: 38, height: 38, borderRadius: 19, margin: -2, backgroundColor: c.bg }} />}
                </View>
              ))}
            </View>
            {(['left', 'right'] as const).map(k => (
              <View
                key={k}
                style={{ position: 'absolute', [k]: -14, bottom: 66, width: 28, height: 28, borderRadius: 14, backgroundColor: c.bg }}
              />
            ))}
          </View>
          {acts}
        </View>
      );
    case 'Poster':
      return (
        <View style={{ marginTop: 10 }}>
          {name(150)}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
            <T b size={16}>
              {p.time || 'Any time'}
            </T>
            <T b size={16} lines={1} style={{ flexShrink: 1 }}>
              {p.sub}
            </T>
          </View>
          <View style={{ height: 14 }} />
          {pic(w, 34)}
          {acts}
        </View>
      );
    // Picture first, then the words
    case 'Contour':
    case 'Fold':
    case 'Weave':
    case 'Bridge':
    case 'Orbit':
      return (
        <View style={{ marginTop: 16 }}>
          {n === 'Weave' ? pic(w, 176) : <View style={BLEED}>{pic(w + 40, 190)}</View>}
          <View style={{ height: 12 }} />
          {words(48)}
          {acts}
        </View>
      );
    // Words first: Chalk, Stars, Pulse, Tune, Kite
    default:
      return (
        <View style={{ marginTop: 18 }}>
          {words(n === 'Chalk' ? 72 : 54)}
          <View style={{ height: 10 }} />
          {n === 'Pulse' || n === 'Tune' ? (
            <View style={BLEED}>{pic(w + 40, 176)}</View>
          ) : (
            pic(w, n === 'Chalk' ? 136 : n === 'Kite' ? 185 : 170)
          )}
          {acts}
        </View>
      );
  }
}
// The cards of Stack: the answered one flies off, the next one is dealt.
type DeckProps = NowProps & { name: (big: number, color?: string) => React.ReactNode };
function Deck(p: DeckProps) {
  const { c, pill, look } = useApp(),
    still = useStill(),
    last = useRef<NowProps>(p),
    [gone, setGone] = useState<{ id: number; p: NowProps } | null>(null);
  if (last.current.title !== p.title) {
    const old = last.current;
    last.current = p;
    if (!still) setGone({ id: Date.now(), p: old });
  }
  last.current = p;
  const btn = (text: string, onPress: () => void, main?: boolean) => (
    <Tap
      onPress={onPress}
      style={{
        flex: main ? undefined : 1,
        minHeight: main ? 58 : 48,
        borderRadius: pill,
        backgroundColor: main ? c.on : quietOn(c),
        alignItems: 'center',
      }}
    >
      <T b size={main ? 17 : 15} color={main ? c.acc : c.on}>
        {text}
      </T>
    </Tap>
  );
  const card = (q: NowProps, name: React.ReactNode) => (
    <View style={{ backgroundColor: c.acc, borderRadius: 30, padding: 22, minHeight: 360 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', minHeight: 28 }}>
        <T b color={c.on}>
          {q.time || 'Any time'}
        </T>
        {q.must && (
          <View style={{ backgroundColor: c.on, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 3 }}>
            <T b size={13} color={c.acc}>
              Must-do
            </T>
          </View>
        )}
      </View>
      <View style={{ marginTop: 16 }}>{name}</View>
      {!!q.sub && (
        <T color={c.on} lines={2}>
          {q.sub}
        </T>
      )}
      <View style={{ flex: 1, minHeight: 20 }} />
      {btn('Mark done', q.onDone, true)}
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
        {btn('Running late', q.onLate)}
        {btn('Skip', q.onSkip)}
      </View>
    </View>
  );
  return (
    <View style={{ marginTop: 16, paddingTop: 22 }}>
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: 28,
          right: 28,
          height: 80,
          borderRadius: 26,
          backgroundColor: mix(c.acc, c.bg, 0.7),
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: 11,
          left: 14,
          right: 14,
          height: 80,
          borderRadius: 26,
          backgroundColor: mix(c.acc, c.bg, 0.42),
        }}
      />
      <View>
        <Enter key={p.title}>{card(p, p.name(52, c.on))}</Enter>
        {gone && (
          <Gone key={gone.id} onEnd={() => setGone(null)}>
            {card(
              gone.p,
              <T
                b
                size={fit(gone.p.title, 52) / look.scale}
                color={c.on}
                lines={3}
                style={{ lineHeight: fit(gone.p.title, 52) * 1.2, letterSpacing: -0.5 }}
              >
                {gone.p.title}
              </T>,
            )}
          </Gone>
        )}
      </View>
    </View>
  );
}
