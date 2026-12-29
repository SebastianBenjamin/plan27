import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { BackHandler, View } from 'react-native';
import { canStart, checkItem, savePlan } from '../core/actions';
import { addMonths, Day, fullYear, monday, plural, range, WEEK, WEEKDAY } from '../core/dates';
import { Item, MAX_MUST, newId, newItem, Phase, Plan } from '../core/model';
import { clash, falls, phaseName, repeatWords, weekdaysOf } from '../core/rules';
import { act, load } from '../store';
import { Btn, Card, Chips, DateRow, Days, Err, Field, goBack, Label, Page, Sheet, Stepper, T, Tap, TimeRow } from '../ui/kit';
import { RepeatPick } from '../ui/Repeat';
import { Bar } from '../ui/motion';
import { useApp } from '../ui/use';
type Ends = 'none' | '1' | '3' | '6' | '12' | 'date';
export default function NewPlan() {
  const q = useLocalSearchParams<{ id?: string; step?: string }>(),
    { s, now, c, r, pill } = useApp(),
    old = s.plans.find(p => p.id === q.id),
    [step, setStep] = useState(Number(q.step ?? 0)),
    [name, setName] = useState(old?.name ?? ''),
    [why, setWhy] = useState(old?.why ?? ''),
    [start, setStart] = useState<Day>(old?.start ?? now),
    [ends, setEnds] = useState<Ends>(old ? (old.end === undefined ? 'none' : 'date') : 'none'),
    [date, setDate] = useState<Day | undefined>(old?.end),
    [phases, setPhases] = useState<Phase[]>(old?.phases ?? []),
    [items, setItems] = useState<Item[]>(() => (old ? s.items.filter(i => i.plan === old.id) : [])),
    [typed, setTyped] = useState(''),
    [open, setOpen] = useState<string | null>(null),
    [err, setErr] = useState('');
  const end = ends === 'none' ? undefined : ends === 'date' ? date : addMonths(start, Number(ends)),
    must = items.filter(i => i.must).length,
    one = items.find(i => i.id === open),
    set = (id: string, p: Partial<Item>) => {
      setErr('');
      setItems(l => l.map(i => (i.id === id ? { ...i, ...p } : i)));
    },
    span = `From ${fullYear(start)}${end === undefined ? ', no end date' : ` to ${fullYear(end)}, ${plural(end - start, 'day')}`}`;
  const back = () => {
    setErr('');
    if (step) setStep(step - 1);
    else goBack();
  };
  useEffect(() => {
    const l = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!step) return false;
      back();
      return true;
    });
    return () => l.remove();
  });
  const withTyped = () => (typed.trim() ? [...items, newItem(start, { name: typed.trim(), made: now })] : items);
  const add = () => {
    if (!typed.trim()) return setErr('Type a habit or task first.');
    setItems(withTyped());
    setTyped('');
    setErr('');
  };
  const next = () => {
    if (step === 0 && !name.trim()) return setErr('Give your plan a name first.');
    if (step === 1 && ends === 'date' && date === undefined) return setErr('Pick the end date first.');
    if (step === 1 && end !== undefined && end <= start) return setErr('The end must be after the start.');
    if (step === 3) {
      const l = withTyped();
      if (!l.length) return setErr('Add at least one habit or task.');
      if (l.some(i => i.rep.type === 'days' && !i.rep.days.length)) return setErr('Pick at least one day for each.');
      setItems(l);
      setTyped('');
    }
    setErr('');
    setStep(step + 1);
  };
  const save = (draft: boolean) => {
    if (!draft && !(old && !old.draft)) {
      const e = canStart(s, now, old?.id);
      if (e) return setErr(e);
    }
    const p: Plan = {
      id: old?.id ?? newId(),
      name: name.trim(),
      why: why.trim(),
      start,
      end,
      phases,
      began: old && !old.draft ? old.began.slice(0, Math.max(1, phases.length)) : [start],
      draft,
      pauses: old?.pauses ?? [],
    };
    // Must-dos are counted together with those of other plans.
    if (!draft) {
      let t = savePlan(load(), p, []);
      for (const i of items) {
        const e = i.must ? checkItem(t, { ...i, plan: p.id, start: Math.max(i.start, start) }, now) : '';
        if (e) return setErr(`${i.name}: ${e}`);
        t = { ...t, items: [...t.items, { ...i, plan: p.id }] };
      }
    }
    const first = !s.ready;
    act(draft ? 'Saved as a draft' : old && !old.draft ? 'Plan saved' : `${p.name} started`, t => savePlan(t, p, items));
    if (old) return goBack();
    router.dismissAll?.();
    router.replace(first ? '/' : '/plan');
    if (first) router.push('/products');
  };
  const from = Math.max(start, now),
    wk = range(monday(from) + 7, monday(from) + 13).map(
      d => items.filter(i => i.rep.type === 'times' || falls({ rep: i.rep, start: monday(from) }, d)).length,
    ),
    top = Math.max(1, ...wk),
    bad = clash(items.map(i => ({ name: i.name, time: i.time, days: weekdaysOf(i) }))),
    tip = bad
      ? `${bad.a} and ${bad.b} are both at ${bad.time} on ${WEEKDAY[bad.day]}.`
      : top > 10
        ? `${WEEKDAY[wk.indexOf(top)]} has ${top} things. Move a few to another day.`
        : 'No clashes, and no day is overloaded.';
  const TITLES = [
    ['What is your goal?', 'Only the name is needed.'],
    ['How long is it?', 'You can change the dates later.'],
    ['Split it into phases?', 'Optional. New habits can start in a later phase.'],
    ['What will you do?', 'Add the habits and tasks for this plan.'],
    [name.trim(), span],
  ];
  return (
    <Page
      onBack={back}
      title={old ? 'Change the plan' : 'New plan'}
      sub={`Step ${step + 1} of 5`}
      foot={
        <>
          <Err text={err} />
          <View style={{ height: err ? 10 : 0 }} />
          {step < 4 ? (
            <Btn text={step === 2 && !phases.length ? 'Skip phases' : 'Next'} onPress={next} />
          ) : (
            <View style={{ gap: 8 }}>
              <Btn text={old && !old.draft ? 'Save' : 'Start this plan'} onPress={() => save(false)} />
              {(!old || old.draft) && <Btn small kind="soft" text="Save as a draft" onPress={() => save(true)} />}
            </View>
          )}
        </>
      }
    >
      <View style={{ height: 8, borderRadius: 4, backgroundColor: c.line, marginTop: 14 }}>
        <Bar part={(step + 1) / 5} color={c.acc} height={8} r={4} />
      </View>
      <T b size={29} style={{ marginTop: 20 }} head>
        {TITLES[step][0]}
      </T>
      <T dim style={{ marginTop: 6 }}>
        {TITLES[step][1]}
      </T>
      {step === 0 && (
        <>
          <Field label="Plan name" value={name} onChange={t => (setName(t), setErr(''))} hint="Name your plan" auto={!old} />
          <Field label="Why it matters to you, optional" value={why} onChange={setWhy} lines={2} hint="You will see this on hard days" />
        </>
      )}
      {step === 1 && (
        <>
          <View style={{ height: 18 }} />
          <DateRow title="Starts" value={start} min={old && !old.draft ? undefined : now} onChange={d => d !== undefined && setStart(d)} />
          <Label>Ends</Label>
          <Chips
            items={[
              ['none', 'No end'],
              ['1', '1 month'],
              ['3', '3 months'],
              ['6', '6 months'],
              ['12', '1 year'],
              ['date', 'Pick a date'],
            ]}
            value={ends}
            onChange={k => (setEnds(k as Ends), setErr(''))}
          />
          {ends === 'date' && (
            <View style={{ marginTop: 12 }}>
              <DateRow title="Last day" value={date} min={start + 1} onChange={d => (setDate(d), setErr(''))} />
            </View>
          )}
          <Card style={{ marginTop: 18 }}>
            <T live>{span}</T>
          </Card>
        </>
      )}
      {step === 2 && (
        <View style={{ gap: 12, marginTop: 6 }}>
          {phases.map((p, k) => (
            <View key={k}>
              <Field
                label={`Phase ${k + 1}`}
                value={p.name}
                onChange={t => setPhases(phases.map((x, j) => (j === k ? { ...x, name: t } : x)))}
                hint="Name it, or leave it empty"
              />
              <View style={{ height: 8 }} />
              <Stepper
                text={plural(p.weeks, 'week')}
                less={() => setPhases(phases.map((x, j) => (j === k ? { ...x, weeks: Math.max(1, x.weeks - 1) } : x)))}
                more={() => setPhases(phases.map((x, j) => (j === k ? { ...x, weeks: Math.min(52, x.weeks + 1) } : x)))}
              />
              <Btn
                small
                kind="plain"
                text="Remove"
                onPress={() => {
                  setPhases(phases.filter((_, j) => j !== k));
                  setItems(
                    items.map(i => ({ ...i, phase: i.phase > k ? i.phase - 1 : Math.min(i.phase, Math.max(0, phases.length - 2)) })),
                  );
                }}
              />
            </View>
          ))}
          <Btn small kind="soft" text="Add a phase" onPress={() => setPhases([...phases, { name: '', weeks: 4 }])} />
        </View>
      )}
      {step === 3 && (
        <>
          <Field label="Habit or task" value={typed} onChange={t => (setTyped(t), setErr(''))} hint="Type a habit or task" onDone={add} />
          <Btn small kind="soft" text="Add" onPress={add} style={{ marginTop: 10 }} />
          <View style={{ gap: 10, marginTop: 14 }}>
            {items.map(i => (
              <Card key={i.id} pad={14}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <T b size={16} style={{ flex: 1 }}>
                    {i.name}
                  </T>
                  <Btn small kind="plain" text="Remove" onPress={() => setItems(items.filter(x => x.id !== i.id))} />
                </View>
                {i.rep.type === 'daily' || i.rep.type === 'days' ? (
                  <Days
                    value={weekdaysOf(i)}
                    onChange={days => set(i.id, { rep: days.length === 7 ? { type: 'daily' } : { type: 'days', days } })}
                  />
                ) : (
                  <T dim>{repeatWords(i.rep, i.start)}</T>
                )}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10, alignItems: 'center' }}>
                  <Tap
                    role="checkbox"
                    on={i.must}
                    label={`${i.name} is a must-do`}
                    onPress={() =>
                      !i.must && must >= MAX_MUST
                        ? setErr(`You already have ${MAX_MUST} must-dos. Turn one off first.`)
                        : set(i.id, { must: !i.must })
                    }
                    style={{ borderRadius: pill, paddingHorizontal: 14, backgroundColor: i.must ? c.acc : c.line }}
                  >
                    <T b size={14} color={i.must ? c.on : c.ink}>
                      Must-do
                    </T>
                  </Tap>
                  <Tap
                    label={`More for ${i.name}`}
                    onPress={() => setOpen(i.id)}
                    style={{ borderRadius: pill, paddingHorizontal: 14, backgroundColor: c.line }}
                  >
                    <T b size={14}>
                      {[i.time, phases.length ? `from ${phaseName({ phases } as Plan, Math.min(i.phase, phases.length - 1))}` : '']
                        .filter(Boolean)
                        .join(', ') || 'Time and repeat'}
                    </T>
                  </Tap>
                </View>
              </Card>
            ))}
          </View>
        </>
      )}
      {step === 4 && (
        <>
          {!!why.trim() && (
            <T size={17} style={{ marginTop: 12 }}>
              {why.trim()}
            </T>
          )}
          <Card style={{ marginTop: 16 }}>
            <T b>A full week</T>
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 12 }}>
              {wk.map((n, d) => (
                <View
                  key={d}
                  accessible
                  accessibilityLabel={`${WEEKDAY[d]}, ${plural(n, 'thing')}`}
                  style={{ flex: 1, alignItems: 'center' }}
                >
                  <View style={{ height: 90, width: '100%', justifyContent: 'flex-end' }}>
                    <View
                      style={{
                        height: Math.max(6, (90 * n) / top),
                        backgroundColor: n > 10 ? c.two : n ? c.acc : c.line,
                        borderRadius: Math.min(r, 8),
                      }}
                    />
                  </View>
                  <T b style={{ marginTop: 6 }}>
                    {n}
                  </T>
                  <T dim size={12}>
                    {WEEK[d]}
                  </T>
                </View>
              ))}
            </View>
          </Card>
          {bad || top > 10 ? (
            <Err text={tip} />
          ) : (
            <Card style={{ marginTop: 10 }}>
              <T>{tip}</T>
            </Card>
          )}
          <T dim style={{ marginTop: 12, marginHorizontal: 4 }}>
            {must ? `${must} of ${MAX_MUST} must-dos used.` : 'No must-dos yet, so this plan will not build a streak.'}
          </T>
        </>
      )}
      <Sheet open={!!one} onClose={() => setOpen(null)} title={one?.name ?? ''}>
        {one && (
          <>
            <TimeRow title="Time" value={one.time} none onChange={time => set(one.id, { time, remind: !!time })} />
            <RepeatPick rep={one.rep} start={start} onChange={rep => set(one.id, { rep })} />
            {phases.length > 0 && (
              <>
                <Label>Starts in</Label>
                <Chips
                  items={phases.map((_, k) => [k, phaseName({ phases } as Plan, k)] as [number, string])}
                  value={Math.min(one.phase, phases.length - 1)}
                  onChange={phase => set(one.id, { phase })}
                />
              </>
            )}
            <Btn text="OK" onPress={() => setOpen(null)} style={{ marginTop: 20 }} />
          </>
        )}
      </Sheet>
    </Page>
  );
}
