import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { checkItem, dropItem, saveItem } from '../core/actions';
import { plural } from '../core/dates';
import { Item, Kind, newItem } from '../core/model';
import { allowed, askNotes } from '../core/nudge';
import { itemWords, longWords, phaseName, planState } from '../core/rules';
import { act } from '../store';
import { Btn, Card, Chips, DateRow, Err, Field, goBack, Label, Page, Round, Seg, Stepper, Sure, SwitchRow, T, TimeRow } from '../ui/kit';
import { PushPick } from '../ui/PushPick';
import { EndPick, RepeatPick } from '../ui/Repeat';
import { useApp } from '../ui/use';
const LONG = [15, 30, 45, 60, 75, 90, 105, 120, 150, 180, 240, 300, 360, 420, 480];
export default function ItemForm() {
  const q = useLocalSearchParams<{ id?: string; day?: string; time?: string; name?: string; kind?: Kind }>(),
    { s, now, c, dark, r } = useApp(),
    old = s.items.find(i => i.id === q.id),
    [i, setI] = useState<Item>(
      () =>
        old ??
        newItem(q.day ? Number(q.day) : now, {
          made: now,
          name: q.name ?? '',
          time: q.time || undefined,
          kind: q.kind ?? 'habit',
          ...(q.kind === 'task' ? { rep: { type: 'once' } } : {}),
        }),
    ),
    [err, setErr] = useState(''),
    set = (p: Partial<Item>) => {
      setI(x => ({ ...x, ...p }));
      setErr('');
    },
    plans = s.plans.filter(p => planState(p, now) !== 'ended'),
    plan = plans.find(p => p.id === i.plan);
  const save = () => {
    const n = { ...i, name: i.name.trim(), note: i.note.trim(), fromDone: i.fromDone && ['every', 'monthly'].includes(i.rep.type) },
      e = checkItem(s, n, now);
    if (e) return setErr(e);
    act(old ? `${n.name} saved` : `${n.name} added`, t => saveItem(t, n));
    if (!s.ready) router.dismissAll?.();
    if (!s.ready) router.replace('/');
    else goBack();
  };
  const remind = async (on: boolean) => {
    set({ remind: on });
    if (on && !allowed().notes) await askNotes();
  };
  return (
    <Page
      back
      title={old ? 'Change it' : 'New'}
      sub={old ? undefined : 'Habit, task or reminder'}
      foot={<Btn text="Save" onPress={save} />}
    >
      <Seg
        style={{ marginTop: 14 }}
        items={[
          ['habit', 'Habit'],
          ['task', 'Task'],
          ['reminder', 'Reminder'],
        ]}
        value={i.kind}
        onChange={kind =>
          set({
            kind,
            ...(old ? {} : kind === 'task' ? { rep: { type: 'once' } } : i.rep.type === 'once' ? { rep: { type: 'daily' } } : {}),
            ...(kind === 'reminder' ? { remind: true, must: false } : {}),
          })
        }
      />
      <Field label="What" value={i.name} onChange={name => set({ name })} hint="Type what you want to do" auto={!old && !i.name} />
      <RepeatPick rep={i.rep} start={i.start} onChange={rep => set({ rep, ...(rep.type === 'once' ? { end: { type: 'never' } } : {}) })} />
      <View style={{ marginTop: 12 }}>
        <DateRow
          title={i.rep.type === 'once' ? 'Day' : 'Starts'}
          value={i.start}
          min={old ? undefined : now}
          onChange={d => d !== undefined && set({ start: d })}
        />
      </View>
      {i.rep.type !== 'once' && <EndPick end={i.end} start={Math.max(i.start, now)} onChange={end => set({ end })} />}
      <Label>Time and options</Label>
      <Card pad={0} style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
        <TimeRow bare title="Time" value={i.time} none onChange={time => set({ time })} />
        {!!i.time && (
          <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 60, gap: 6 }}>
            <View style={{ flex: 1 }}>
              <T b>How long</T>
              <T dim size={13} live>
                {longWords(i.long)}
              </T>
            </View>
            <Round name="minus" label="Shorter" size={44} onPress={() => set({ long: LONG.filter(x => x < i.long).pop() ?? 15 })} />
            <Round name="plus" label="Longer" size={44} onPress={() => set({ long: LONG.find(x => x > i.long) ?? 480 })} />
          </View>
        )}
        {['every', 'monthly'].includes(i.rep.type) && (
          <SwitchRow
            title="Count from when I do it"
            sub="Stays until done, then the next turn is set"
            on={i.fromDone}
            onChange={fromDone => set({ fromDone })}
          />
        )}
        {i.kind !== 'reminder' && (
          <SwitchRow title="Must-do" sub="Counts for your streak, 5 a day at most" on={i.must} onChange={must => set({ must })} />
        )}
        <SwitchRow title="Remind me" sub={i.time ? `At ${i.time}` : 'At 09:00, as it has no time'} on={i.remind} onChange={remind} />
        <SwitchRow
          title="Hide the name"
          sub="Widgets and notifications say Personal task"
          on={i.hidden}
          onChange={hidden => set({ hidden })}
        />
      </Card>
      {i.remind && <PushPick value={i} onChange={set} />}
      {i.kind !== 'reminder' && (
        <>
          <Label>Points when done</Label>
          <Stepper
            text={plural(i.points, 'point')}
            less={() => set({ points: Math.max(0, i.points - 1) })}
            more={() => set({ points: Math.min(10, i.points + 1) })}
          />
        </>
      )}
      {plans.length > 0 && (
        <>
          <Label>Part of a plan</Label>
          <Chips
            items={[['', 'No plan'], ...plans.map(p => [p.id, p.name] as [string, string])]}
            value={i.plan ?? ''}
            onChange={k => set({ plan: k || undefined, phase: 0 })}
          />
          {!!plan?.phases.length && (
            <>
              <Label>Starts in</Label>
              <Chips
                items={plan.phases.map((_, k) => [k, phaseName(plan, k)] as [number, string])}
                value={i.phase}
                onChange={phase => set({ phase })}
              />
            </>
          )}
        </>
      )}
      <Field label="Note, optional" value={i.note} onChange={note => set({ note })} lines={2} hint="Anything to remember about it" />
      {!!i.name.trim() && !(i.rep.type === 'days' && !i.rep.days.length) && (
        <View style={{ backgroundColor: dark ? c.line : c.card, borderRadius: Math.min(r, 20), padding: 14, marginTop: 16 }}>
          <T live>{itemWords(i)}</T>
        </View>
      )}
      <Err text={err} />
      {old && (
        <View style={{ marginTop: 18 }}>
          <Btn
            small
            kind="soft"
            text={old.on ? 'Turn it off for now' : 'Turn it on again'}
            onPress={() => {
              act(old.on ? `${old.name} is off` : `${old.name} is on`, t => saveItem(t, { ...old, on: !old.on }));
              goBack();
            }}
          />
          <Sure
            text="Delete"
            onPress={() => {
              act(`${old.name} deleted`, t => dropItem(t, old.id));
              goBack();
            }}
          />
        </View>
      )}
    </Page>
  );
}
