import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { AppState, View } from 'react-native';
import { saveItem } from '../core/actions';
import type { Item, Quiet, Settings } from '../core/model';
import { allowed, askNotes, settings } from '../core/nudge';
import { itemWords } from '../core/rules';
import { quiet } from '../store';
import { Btn, Card, Chips, H, Page, Sheet, SwitchRow, T, TimeRow } from '../ui/kit';
import { useApp } from '../ui/use';
import { PushPick, pushWords } from '../ui/PushPick';
export default function Alerts() {
  const { s, c } = useApp(),
    [ok, setOk] = useState(allowed),
    [one, setOne] = useState<Item | null>(null),
    look = useCallback(() => setOk(allowed()), []),
    put = (p: Partial<Settings>) => quiet(t => ({ ...t, set: { ...t.set, ...p } })),
    q = s.set,
    on = s.items.filter(i => i.on),
    alarm = on.some(i => i.remind && i.full),
    x = one && s.items.find(i => i.id === one.id);
  useFocusEffect(look);
  useEffect(() => {
    const a = AppState.addEventListener('change', look);
    return () => a.remove();
  }, []);
  const times = (k: 'sleep' | 'work', v: Quiet) =>
    v.on && (
      <>
        <TimeRow bare title="From" value={v.from} onChange={t => t && put({ [k]: { ...v, from: t } })} />
        <TimeRow bare title="To" value={v.to} onChange={t => t && put({ [k]: { ...v, to: t } })} />
      </>
    );
  const box = { paddingHorizontal: 16, paddingVertical: 4 };
  return (
    <Page back title="Reminders" sub="Set on this phone, no internet needed">
      {!ok.notes && (
        <Card main style={{ marginTop: 14 }}>
          <T b color={c.on}>
            Notifications are off
          </T>
          <T color={c.on}>Nishta cannot remind you until you allow them.</T>
          <Btn
            small
            kind="soft"
            text="Allow"
            onPress={() => void askNotes().then(look)}
            style={{ marginTop: 10, alignSelf: 'flex-start' }}
          />
        </Card>
      )}
      {ok.notes && !ok.exact && (
        <Card style={{ marginTop: 14 }}>
          <T b>Reminders may come late</T>
          <T dim>Allow alarms, so they come on the minute.</T>
          <Btn small text="Allow" onPress={() => settings('exact')} style={{ marginTop: 10, alignSelf: 'flex-start' }} />
        </Card>
      )}
      {ok.notes && alarm && !ok.full && (
        <Card style={{ marginTop: 14 }}>
          <T b>Reminders cannot fill the screen</T>
          <T dim>They still come. Allow full screen to see them on a locked phone.</T>
          <Btn small text="Allow" onPress={() => settings('full')} style={{ marginTop: 10, alignSelf: 'flex-start' }} />
        </Card>
      )}
      <H>What reminds you</H>
      {on.length ? (
        <Card pad={0} style={box}>
          {[...on]
            .sort((a, b) => Number(b.must) - Number(a.must) || (a.time ?? '99').localeCompare(b.time ?? '99'))
            .map(i => (
              <SwitchRow
                key={i.id}
                title={i.name}
                sub={[i.must ? 'Must-do' : '', itemWords(i), i.remind ? pushWords(i) : ''].filter(Boolean).join(', ')}
                on={i.remind}
                onOpen={i.remind ? () => setOne(i) : undefined}
                onChange={remind => (quiet(t => saveItem(t, { ...i, remind })), remind && setOne(i))}
              />
            ))}
        </Card>
      ) : (
        <Card>
          <T dim>Your habits and tasks will be listed here.</T>
        </Card>
      )}
      <H>Also</H>
      <Card pad={0} style={box}>
        <SwitchRow
          title="Products"
          sub={`On the day one should finish, ${q.products.time}`}
          on={q.products.on}
          onChange={v => put({ products: { ...q.products, on: v } })}
        />
        {q.products.on && (
          <TimeRow bare title="Product time" value={q.products.time} onChange={t => t && put({ products: { ...q.products, time: t } })} />
        )}
        <SwitchRow
          title="Journal"
          sub={q.evening.on ? `Every evening at ${q.evening.time}, unless you have written` : 'Asks how the day was, in the evening'}
          on={q.evening.on}
          onChange={v => (put({ evening: { ...q.evening, on: v } }), v && void askNotes().then(look))}
        />
        {q.evening.on && (
          <TimeRow bare title="Journal time" value={q.evening.time} onChange={t => t && put({ evening: { ...q.evening, time: t } })} />
        )}
        <SwitchRow
          title="Sunday reset"
          sub={`Every Sunday, ${q.sunday.time}`}
          on={q.sunday.on}
          onChange={v => put({ sunday: { ...q.sunday, on: v } })}
        />
        {q.sunday.on && (
          <TimeRow bare title="Sunday time" value={q.sunday.time} onChange={t => t && put({ sunday: { ...q.sunday, time: t } })} />
        )}
      </Card>
      <H>Quiet hours</H>
      <Card pad={0} style={box}>
        <SwitchRow
          title="While I sleep"
          sub={q.sleep.on ? `${q.sleep.from} to ${q.sleep.to}, only full screen ones come` : 'Off'}
          on={q.sleep.on}
          onChange={v => put({ sleep: { ...q.sleep, on: v } })}
        />
        {times('sleep', q.sleep)}
        <SwitchRow
          title="At work"
          sub={q.work.on ? `Monday to Friday, ${q.work.from} to ${q.work.to}, only must-dos` : 'Off'}
          on={q.work.on}
          onChange={v => put({ work: { ...q.work, on: v } })}
        />
        {times('work', q.work)}
      </Card>
      <H>Privacy</H>
      <Card pad={0} style={box}>
        <SwitchRow title="Hide private tasks" sub="Say Personal task instead of the name" on={q.hide} onChange={hide => put({ hide })} />
      </Card>
      <Sheet open={!!x && x.remind} onClose={() => setOne(null)} title={x?.name ?? ''}>
        {x && (
          <>
            <TimeRow title="Time" value={x.time} none onChange={time => quiet(t => saveItem(t, { ...x, time }))} />
            <PushPick value={x} onChange={p => quiet(t => saveItem(t, { ...x, ...p }))} />
            <Btn text="OK" onPress={() => setOne(null)} style={{ marginTop: 16 }} />
          </>
        )}
      </Sheet>
    </Page>
  );
}
