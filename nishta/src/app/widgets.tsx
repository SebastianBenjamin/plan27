import React, { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { quiet, say } from '../store';
import { LOOKS } from '../theme/looks';
import { Btn, Chips, Page, Sheet, T } from '../ui/kit';
import { WidgetPic } from '../ui/WidgetPic';
import { useApp } from '../ui/use';
import { pin } from '../widgets/bridge';
import { lookFor } from '../widgets/draw';
import { WIDGETS } from '../widgets/list';
export default function WidgetsPage() {
  const { s, c, dark, r } = useApp(),
    w = Math.min(useWindowDimensions().width, 620) - 72,
    [one, setOne] = useState('');
  return (
    <Page back title="Widgets" sub="Use Nishta without opening it">
      <T dim style={{ marginTop: 10 }}>
        Add one here, or hold an empty place on your home screen. To resize a widget, hold it and drag its edges.
      </T>
      <View style={{ gap: 22, marginTop: 18 }}>
        {WIDGETS.map(x => (
          <View key={x.id}>
            <T b size={17}>
              {x.name}
            </T>
            <T dim size={14}>
              {x.about}
            </T>
            <View
              style={{ backgroundColor: dark ? '#33505b' : '#b9cbd1', borderRadius: r, padding: 16, marginTop: 10, alignItems: 'center' }}
            >
              <WidgetPic
                s={s}
                id={x.id}
                w={x.size[0] === 2 ? 150 : w}
                h={x.size[1] === 1 ? 64 : x.size[1] === 2 ? 156 : x.size[1] === 3 ? 240 : 330}
              />
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              <Btn
                small
                text="Add to home screen"
                onPress={() =>
                  void pin(x.id)
                    .then(k => k !== true && k !== undefined && say('Hold an empty place on your home screen, then choose Widgets'))
                    .catch(() => say('Hold an empty place on your home screen, then choose Widgets'))
                }
              />
              {!s.set.same && <Btn small kind="soft" text={lookFor(s, x.id).name} onPress={() => setOne(x.id)} />}
            </View>
          </View>
        ))}
      </View>
      <T dim size={13.5} style={{ marginTop: 20, color: c.mut }}>
        {s.set.same
          ? 'Widgets match the app. To give each its own theme, turn that off in Appearance.'
          : 'Tap a theme name to change it for one widget.'}
      </T>
      <Sheet open={!!one} onClose={() => setOne('')} title="Theme for this widget">
        <Chips
          items={LOOKS.map(l => [l.name, l.name] as [string, string])}
          value={one ? lookFor(s, one).name : ''}
          onChange={k => (quiet(t => ({ ...t, set: { ...t.set, widgets: { ...t.set.widgets, [one]: k } } })), setOne(''))}
        />
      </Sheet>
    </Page>
  );
}
