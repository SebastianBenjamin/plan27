import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { checkItem, dropItem, saveItem } from '../core/actions';
import { Item, Kind, newItem } from '../core/model';
import { phaseAt, planState } from '../core/rules';
import { act } from '../store';
import { HabitForm } from '../ui/HabitForm';
import { Btn, goBack, Sure } from '../ui/kit';
import { useApp } from '../ui/use';
export default function ItemPage() {
  const q = useLocalSearchParams<{
      id?: string;
      day?: string;
      time?: string;
      name?: string;
      kind?: Kind;
      plan?: string;
      hidden?: string;
    }>(),
    { s, now } = useApp(),
    old = s.items.find(i => i.id === q.id),
    into = s.plans.find(p => p.id === q.plan),
    make = () =>
      newItem(Math.max(q.day ? Number(q.day) : now, into?.start ?? 0), {
        made: now,
        name: q.name ?? '',
        time: q.time || undefined,
        remind: !!q.time,
        kind: q.kind ?? 'habit',
        // From a locked page: its name stays off widgets and notifications until that is changed
        hidden: q.hidden === '1',
        plan: into?.id,
        phase: into?.phases.length ? phaseAt(into, now) : 0,
        ...(q.kind === 'task' ? { rep: { type: 'once' } } : {}),
      }),
    [i, setI] = useState<Item>(() => old ?? make()),
    [err, setErr] = useState(''),
    plans = s.plans.filter(p => planState(p, now) !== 'ended'),
    plan = plans.find(p => p.id === i.plan);
  const save = (again: boolean) => {
    const n = { ...i, name: i.name.trim(), note: i.note.trim(), fromDone: i.fromDone && ['every', 'monthly'].includes(i.rep.type) },
      e = checkItem(s, n, now);
    if (e) return setErr(e);
    act(old ? `${n.name} saved` : `${n.name} added`, t => saveItem(t, n));
    if (again)
      return setI({
        ...make(),
        name: '',
        time: undefined,
        remind: false,
        kind: i.kind,
        rep: i.kind === 'task' ? { type: 'once' } : { type: 'daily' },
      });
    if (!s.ready) {
      router.dismissAll?.();
      router.replace('/');
    } else goBack();
  };
  return (
    <HabitForm
      key={i.id}
      item={i}
      fresh={!old}
      err={err}
      onChange={p => {
        setI(x => ({ ...x, ...p }));
        setErr('');
      }}
      onBack={goBack}
      onSave={() => save(false)}
      onAnother={old ? undefined : () => save(true)}
      phases={plan?.phases}
      plans={plans}
    >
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
    </HabitForm>
  );
}
