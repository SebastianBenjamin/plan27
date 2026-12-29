// The present task, laid out in the way of the chosen look.
import React from 'react';
import { useWindowDimensions, View } from 'react-native';
import { hero } from '../theme/hero';
import type { Kids } from './kit';
import { Btn, Svg, T, Tap } from './kit';
import { useApp } from './use';
export type NowProps = { time: string; must: boolean; title: string; sub: string; done: number; of: number; onDone: () => void; onLate: () => void; onSkip: () => void; onOpen: () => void };
// Font sizes for the name: long names get smaller ones.
const fit = (t: string, big: number) => (t.length <= 6 ? big : t.length <= 12 ? big * 0.72 : t.length <= 22 ? big * 0.54 : big * 0.42);
export function NowCard(p: NowProps) {
  const { c, look, pill, dark } = useApp(),
    n = look.name,
    w = Math.min(useWindowDimensions().width, 620) - 40,
    of = p.of || 5,
    pic = (pw: number, h: number) => <Svg xml={hero(n, c, pw, h, p.done, of)} w={pw} h={h} label={p.of ? `${p.done} of ${p.of} must-dos done` : 'No must-dos today'} />,
    when = [p.time, p.must ? 'must-do' : ''].filter(Boolean).join(', ');
  const Name = ({ big, color, center }: { big: number; color?: string; center?: boolean }) => (
    <Tap onPress={p.onOpen} label={p.title} hint="Opens it for a note or a change" style={{ minHeight: 0 }}>
      <T b big size={fit(p.title, big) / look.scale} color={color} lines={3} style={{ textAlign: center ? 'center' : 'left', lineHeight: fit(p.title, big) * 1.2, letterSpacing: look.big ? 0 : -0.5 }}>
        {p.title}
      </T>
    </Tap>
  );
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
      <Name big={big} />
      <Sub />
    </>
  );
  if (n === 'Stack') {
    const soft = "#9ed563",
      B = ({ text, onPress, main }: { text: string; onPress: () => void; main?: boolean }) => (
        <Tap onPress={onPress} style={{ flex: main ? undefined : 1, minHeight: main ? 58 : 48, borderRadius: pill, backgroundColor: main ? c.on : soft, alignItems: 'center' }}>
          <T b size={main ? 17 : 15} color={main ? '#ffffff' : c.on}>
            {text}
          </T>
        </Tap>
      );
    return (
      <View style={{ marginTop: 16, paddingTop: 22 }}>
        <View style={{ position: 'absolute', top: 0, left: 28, right: 28, height: 80, borderRadius: 26, backgroundColor: dark ? '#36482b' : '#d3e3bd' }} />
        <View style={{ position: 'absolute', top: 11, left: 14, right: 14, height: 80, borderRadius: 26, backgroundColor: dark ? '#5f7f42' : '#c4e59c' }} />
        <View style={{ backgroundColor: c.acc, borderRadius: 30, padding: 22, minHeight: 360 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', minHeight: 28 }}>
            <T b color={c.on}>
              {p.time || 'Any time'}
            </T>
            {p.must && (
              <View style={{ backgroundColor: c.on, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 3 }}>
                <T b size={13} color={c.acc}>
                  Must-do
                </T>
              </View>
            )}
          </View>
          <View style={{ marginTop: 16 }}>
            <Name big={52} color={c.on} />
          </View>
          <Sub color={c.on} />
          <View style={{ flex: 1, minHeight: 20 }} />
          <B main text="Mark done" onPress={p.onDone} />
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
            <B text="Running late" onPress={p.onLate} />
            <B text="Skip" onPress={p.onSkip} />
          </View>
        </View>
      </View>
    );
  }
  const Bleed = ({ children }: Kids) => <View style={{ marginHorizontal: -20 }}>{children}</View>;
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
          <Name big={92} />
          <Sub />
          <View style={{ height: 14 }} />
          {pic(w, 24 * of)}
          {acts}
        </View>
      );
    case 'Sunrise':
      return (
        <View style={{ marginTop: 14 }}>
          <Bleed>
            {pic(w + 40, 190)}
            <View style={{ backgroundColor: c.acc, marginTop: -1, paddingHorizontal: 24, paddingBottom: 18 }}>
              {!!when && <T color={c.on}>{when}</T>}
              <Name big={46} color={c.on} />
              <Sub color={c.on} />
            </View>
          </Bleed>
          {acts}
        </View>
      );
    case 'Blocks':
      return (
        <View style={{ marginTop: 16 }}>
          {pic(w, 90)}
          <View style={{ backgroundColor: c.card, borderWidth: 2, borderColor: c.acc, borderRadius: 6, padding: 18, marginTop: 14 }}>{words(42)}</View>
          {acts}
        </View>
      );
    case 'Track':
    case 'Dial':
      return (
        <View style={{ marginTop: 16 }}>
          <View style={{ alignItems: 'center' }}>
            {pic(n === 'Dial' ? 290 : w, n === 'Dial' ? 290 : 268)}
            <View style={{ position: 'absolute', top: 0, bottom: 0, width: n === 'Dial' ? 168 : Math.max(120, w - 170), alignItems: 'center', justifyContent: 'center' }}>
              {!!p.time && (
                <T b color={c.tint}>
                  {p.time}
                </T>
              )}
              <Name big={n === 'Dial' ? 44 : 54} center />
              {p.title.length < 13 && <Sub center />}
            </View>
          </View>
          {acts}
        </View>
      );
    case 'Tiles':
      return (
        <View style={{ marginTop: 16 }}>
          <View style={{ backgroundColor: c.acc, borderRadius: 8, padding: 20 }}>
            {!!when && (
              <T b color={c.on}>
                {when}
              </T>
            )}
            <Name big={56} color={c.on} />
            <Sub color={c.on} />
          </View>
          <View style={{ height: 14 }} />
          {pic(w, of >= 4 ? 66 : 80)}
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
              <Name big={62} color={c.on} />
              <Sub color={c.on} />
            </View>
            <View style={{ borderTopWidth: 2, borderStyle: 'dashed', borderColor: c.on, marginHorizontal: 24 }} />
            <View accessible accessibilityLabel={`${p.done} of ${p.of} must-dos done`} style={{ flexDirection: 'row', justifyContent: 'center', gap: Math.min(22, w / 16), paddingVertical: 20 }}>
              {Array.from({ length: of }, (_, i) => (
                <View key={i} style={{ width: 38, height: 38, borderRadius: 19, borderWidth: 2, borderColor: i < p.done ? c.bg : c.on, backgroundColor: i < p.done ? c.bg : 'transparent' }} />
              ))}
            </View>
            {(['left', 'right'] as const).map(k => (
              <View key={k} style={{ position: 'absolute', [k]: -14, bottom: 66, width: 28, height: 28, borderRadius: 14, backgroundColor: c.bg }} />
            ))}
          </View>
          {acts}
        </View>
      );
    case 'Poster':
      return (
        <View style={{ marginTop: 10 }}>
          <Name big={150} />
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
      return (
        <View style={{ marginTop: 16 }}>
          {n === 'Weave' ? pic(w, 176) : <Bleed>{pic(w + 40, 190)}</Bleed>}
          <View style={{ height: 12 }} />
          {words(48)}
          {acts}
        </View>
      );
    // Words first: Chalk, Stars, Pulse
    default:
      return (
        <View style={{ marginTop: 18 }}>
          {words(n === 'Chalk' ? 72 : 54)}
          <View style={{ height: 10 }} />
          {n === 'Pulse' ? <Bleed>{pic(w + 40, 176)}</Bleed> : pic(w, n === 'Chalk' ? 136 : 170)}
          {acts}
        </View>
      );
  }
}
