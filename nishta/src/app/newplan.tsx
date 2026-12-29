import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { BackHandler, View } from 'react-native';
import { canStart, checkItem, savePlan } from '../core/actions';
import { addMonths, Day, fullYear, monday, plural, range, WEEK, WEEKDAY } from '../core/dates';
import { Item, MAX_MUST, newId, newItem, Phase, Plan } from '../core/model';
import { clash, falls, phaseName, repeatWords, weekdaysOf } from '../core/rules';
import { act, load } from '../store';
import { Btn, Card, Chips, DateRow, Days, Err, Field, goBack, Label, Page, Sheet, Stepper, T, Tap, TimeRow } from '../ui/kit';
import { HabitForm, itemLine, remindLine } from '../ui/HabitForm';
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
    // The habit that is being written, on its own page
    [form, setForm] = useState<Item | null>(null),
    [err, setErr] = useState('');
  const end = ends === 'none' ? undefined : ends === 'date' ? date : addMonths(start, Number(ends)),
    must = items.filter(i => i.must).length,
    span = `From ${fullYear(start)}${end === undefined ? ', no end date' : ` to ${fullYear(end)}, ${plural(end - start, 'day')}`}`;
  const back = () => {
    setErr('');
    if (form) return setForm(null);
    if (step) setStep(step - 1);
    else goBack();
  };
  useEffect(() => {
    const l = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!step && !form) return false;
      back();
      return true;
    });
    return () => l.remove();
  });
  const write = () => {
    setErr('');
    setForm(newItem(start, { made: now }));
  };
  const keep = (again: boolean) => {
    if (!form) return;
    const n = {
        ...form,
        name: form.name.trim(),
        note: form.note.trim(),
        fromDone: form.fromDone && ['every', 'monthly'].includes(form.rep.type),
      },
      e = checkItem(
        { ...s, items: [...s.items.filter(i => i.plan !== old?.id || !old), ...items].map(i => ({ ...i, plan: undefined })) },
        { ...n, plan: undefined },
        now,
      );
    if (e) return setErr(e);
    setItems(items.some(i => i.id === n.id) ? items.map(i => (i.id === n.id ? n : i)) : [...items, n]);
    if (again) write();
    else setForm(null);
  };
  const next = () => {
    if (step === 0 && !name.trim()) return setErr('Give your plan a name first.');
    if (step === 1 && ends === 'date' && date === undefined) return setErr('Pick the end date first.');
    if (step === 1 && end !== undefined && end <= start) return setErr('The end must be after the start.');
    if (step === 3) {
      if (!items.length) return setErr('Add at least one habit or task.');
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
  if (form)
    return (
      <HabitForm
        key={form.id}
        item={form}
        fresh={!items.some(i => i.id === form.id)}
        err={err}
        onChange={p => {
          setForm(x => x && { ...x, ...p });
          setErr('');
        }}
        onBack={back}
        onSave={() => keep(false)}
        onAnother={items.some(i => i.id === form.id) ? undefined : () => keep(true)}
        phases={phases}
        inPlan={name.trim()}
      />
    );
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
            <Btn
              kind={step === 3 && !items.length ? 'soft' : 'main'}
              text={step === 2 && !phases.length ? 'Skip phases' : 'Next'}
              onPress={next}
            />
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
          {!items.length && (
            <Card style={{ marginTop: 18 }}>
              <T b size={17}>
                Nothing added yet
              </T>
              <T dim style={{ marginTop: 4 }}>
                Add one habit at a time. For each one you choose the days, the time and the reminder on one page.
              </T>
            </Card>
          )}
          <View style={{ gap: 10, marginTop: items.length ? 18 : 0 }}>
            {items.map(i => (
              <Card key={i.id}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <T b size={18} style={{ flex: 1 }}>
                    {i.name}
                  </T>
                  {i.must && (
                    <View style={{ backgroundColor: c.acc, borderRadius: pill, paddingHorizontal: 11, paddingVertical: 4 }}>
                      <T b size={12.5} color={c.on}>
                        Must-do
                      </T>
                    </View>
                  )}
                </View>
                <T style={{ marginTop: 6 }}>{itemLine(i)}</T>
                <T dim size={14}>
                  {remindLine(i)}
                </T>
                {phases.length > 1 && i.rep.type !== 'once' && (
                  <T dim size={14}>
                    From phase {Math.min(i.phase, phases.length - 1) + 1},{' '}
                    {phaseName({ phases } as Plan, Math.min(i.phase, phases.length - 1))}
                  </T>
                )}
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                  <Btn
                    small
                    kind="soft"
                    text="Edit"
                    onPress={() => (setErr(''), setForm(i))}
                    style={{ flex: 1, backgroundColor: c.line }}
                  />
                  <Btn
                    small
                    kind="soft"
                    text="Remove"
                    onPress={() => setItems(items.filter(x => x.id !== i.id))}
                    style={{ flex: 1, backgroundColor: c.line }}
                  />
                </View>
              </Card>
            ))}
          </View>
          <Btn
            kind={items.length ? 'soft' : 'main'}
            text={items.length ? 'Add another habit' : 'Add a habit'}
            onPress={write}
            style={{ marginTop: 14 }}
          />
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
    </Page>
  );
}
