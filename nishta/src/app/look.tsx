import React from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import type { Settings } from '../core/model';
import { setIcon } from '../core/nudge';
import { quiet, say } from '../store';
import { hero } from '../theme/hero';
import { LOOKS } from '../theme/looks';
import { Card, H, Page, Seg, SwitchRow, T, Tap } from '../ui/kit';
import { useApp } from '../ui/use';
import { tally } from './welcome';
const steps = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="24" fill="#1e4fd8"/><path d="M17 77H34V60H51V43H68V26H83" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><circle cx="34" cy="37" r="8" fill="#ffd21f"/></svg>`;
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
      <H>Theme</H>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 }}>
        {LOOKS.map(l => {
          const q = dark ? l.dark : l.light,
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
        <View style={{ width: '48.5%' }} />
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
