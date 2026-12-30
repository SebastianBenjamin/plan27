import React from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import type { Settings } from '../core/model';
import { setIcon } from '../core/nudge';
import { quiet, say } from '../store';
import { hero } from '../theme/hero';
import { Colors, LOOKS, lookOf, OWN, PALETTES } from '../theme/looks';
import { Card, H, Page, Seg, SwitchRow, T, Tap } from '../ui/kit';
import { useApp } from '../ui/use';
import { tally } from './welcome';
const steps = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="24" fill="#1e4fd8"/><path d="M17 77H34V60H51V43H68V26H83" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><circle cx="34" cy="37" r="8" fill="#ffd21f"/></svg>`;
// The colours of a palette at a glance: page, main colour and second colour
const drop = (q: Colors) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><circle cx="24" cy="24" r="23" fill="${q.bg}"/><path d="M24 5A19 19 0 0 0 24 43Z" fill="${q.acc}"/><path d="M24 5A19 19 0 0 1 43 24H24Z" fill="${q.two}"/><path d="M43 24A19 19 0 0 1 24 43V24Z" fill="${q.ink}"/><circle cx="24" cy="24" r="23" fill="none" stroke="${q.line}" stroke-width="2"/></svg>`;
export default function LookPage() {
  const { s, c, dark, r } = useApp(),
    put = (p: Partial<Settings>) => quiet(t => ({ ...t, set: { ...t.set, ...p } }));
  return (
    <Page back title="Appearance" sub="Look of the app and widgets">
      <H>Light or dark</H>
      <Seg
        items={[
          ['phone', 'As phone'],
          ['light', 'Light'],
          ['dark', 'Dark'],
        ]}
        value={s.set.mode}
        onChange={mode => put({ mode })}
      />
      <H>Colours</H>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 }}>
        {[OWN, ...PALETTES.map(p => p.name)].map(p => {
          const l = lookOf(s.set.theme, p),
            on = p === (s.set.palette ?? OWN); // a copy from an older version has none
          return (
            <Tap
              key={p}
              label={p === OWN ? `The colours of ${l.name}` : `${p} colours`}
              on={on}
              onPress={() => put({ palette: p })}
              style={{ width: '25%', minHeight: 84, alignItems: 'center', justifyContent: 'flex-start' }}
            >
              <View style={{ padding: 3, borderRadius: 32, borderWidth: 3, borderColor: on ? c.tint : 'transparent' }}>
                <SvgXml xml={drop(dark ? l.dark : l.light)} width={48} height={48} />
              </View>
              <T b={on} size={13} lines={2} style={{ marginTop: 3, textAlign: 'center' }}>
                {p === OWN ? "Theme's own" : p}
              </T>
            </Tap>
          );
        })}
      </View>
      <H>Theme</H>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 }}>
        {LOOKS.map(x => {
          const l = lookOf(x.name, s.set.palette),
            q = dark ? l.dark : l.light,
            on = l.name === s.set.theme;
          return (
            <Tap
              key={l.name}
              label={`${l.name} theme`}
              on={on}
              onPress={() => put({ theme: l.name })}
              style={{
                width: '48.5%',
                height: 138,
                borderRadius: Math.min(l.r, 24),
                backgroundColor: q.bg,
                borderWidth: 3,
                borderColor: on ? c.tint : c.line,
                padding: 12,
                justifyContent: 'space-between',
              }}
            >
              <T b size={18 / l.scale} color={q.ink} style={{ fontFamily: l.big ?? l.font.bold }}>
                {l.name}
              </T>
              <SvgXml xml={hero(l.name, q, 130, 66, 2, 5)} width={130} height={66} />
            </Tap>
          );
        })}
        {LOOKS.length % 2 > 0 && <View style={{ width: '48.5%' }} />}
      </View>
      <H>Animations</H>
      <Card pad={0} style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
        <SwitchRow title="Animations" sub="Each theme moves in its own way" on={!s.set.still} onChange={v => put({ still: !v })} />
      </Card>
      <H>Widgets</H>
      <Card pad={0} style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
        <SwitchRow
          title="Widgets match the app"
          sub="Off lets each widget keep its own theme"
          on={s.set.same}
          onChange={same => put({ same })}
        />
      </Card>
      <H>App icon</H>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {(
          [
            ['tally', 'Tally', tally('#14210a', '#f1f5f3', '#b9f27c')],
            ['steps', 'Steps', steps],
          ] as const
        ).map(([k, n, xml]) => (
          <Tap
            key={k}
            label={`${n} icon`}
            on={s.set.icon === k}
            onPress={() => {
              if (s.set.icon === k) return;
              put({ icon: k });
              setIcon(k);
              say('The new icon shows in a few seconds');
            }}
            style={{ alignItems: 'center', padding: 12, borderRadius: r, borderWidth: 3, borderColor: s.set.icon === k ? c.tint : c.line }}
          >
            <SvgXml xml={xml} width={72} height={72} />
            <T b size={14} style={{ marginTop: 6 }}>
              {n}
            </T>
          </Tap>
        ))}
      </View>
      <T dim size={13} style={{ marginTop: 8 }}>
        Your phone may move the icon to a new place on the home screen.
      </T>
    </Page>
  );
}
