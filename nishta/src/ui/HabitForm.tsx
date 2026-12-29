// One page for adding or changing a habit, task or reminder. It asks one thing after the other and hides nothing.
// The plan steps and the rest of the app use the same page.
import React from 'react';
import { View } from 'react-native';
import { clock, minutesNow, plural } from '../core/dates';
import { Item, Phase, Plan } from '../core/model';
import { allowed, askNotes } from '../core/nudge';
import { itemWords, longWords, phaseName, repeatWords } from '../core/rules';
import { Btn, Card, Chips, DateRow, Err, Field, H, Page, pickTime, Round, Seg, Stepper, SwitchRow, T, TimeRow } from './kit';
import { PushPick, pushWords } from './PushPick';
import { EndPick, RepeatPick } from './Repeat';
import { useApp } from './use';
const LONG = [15, 30, 45, 60, 75, 90, 105, 120, 150, 180, 240, 300, 360, 420, 480];
export const KIND = { habit: 'habit', task: 'task', reminder: 'reminder' } as const;
const ABOUT = {
  habit: 'Something you do again and again, like gym or prayer.',
  task: 'Something to finish once, like paying a bill.',
  reminder: 'Only reminds you. It does not count in your progress.',
};
// "Every day, 07:00" and the rest of it, as someone would say it
export const itemLine = (i: Item) => (i.rep.type === 'days' && !i.rep.days.length ? 'No days chosen yet' : itemWords(i));
export const remindLine = (i: Item) => (i.remind ? pushWords(i).replace(/^./, x => x.toUpperCase()) : 'No reminder');
const Ask = ({ title, sub }: { title: string; sub?: string }) => (
  <View style={{ marginTop: 26, marginHorizontal: 4 }}>
    <T b size={19} head>
      {title}
    </T>
    {!!sub && (
      <T dim size={14} style={{ marginTop: 2 }}>
        {sub}
      </T>
    )}
  </View>
);
type Props = {
  item: Item;
  fresh: boolean;
  onChange: (p: Partial<Item>) => void;
  err: string;
  onBack: () => void;
  onSave: () => void;
  onAnother?: () => void; // save, then start on the next one
  phases?: Phase[]; // of the plan it belongs to
  plans?: Plan[]; // to choose from; left out while a plan is being made
  inPlan?: string; // the name of the plan that is being made
  children?: React.ReactNode;
};
export function HabitForm({ item: i, fresh, onChange: set, err, onBack, onSave, onAnother, phases = [], plans, inPlan, children }: Props) {
  const { now, minute, c } = useApp(),
    planned = !!inPlan || !!i.plan,
    once = i.rep.type === 'once',
    kind = KIND[i.kind];
  const setTime = (time: string | undefined) => {
    // A time is mostly wanted for a reminder, so a new one gets it. It can be turned off just below.
    set({ time, ...(fresh ? { remind: !!time || i.kind === 'reminder' } : {}) });
    if (time && fresh && !allowed().notes) void askNotes();
  };
  const next = () => clock((Math.ceil(((minute || minutesNow()) + 1) / 30) * 30) % 1440);
  return (
    <Page
      onBack={onBack}
      title={fresh ? `New ${kind}` : `Edit ${kind}`}
      sub={inPlan ? `For ${inPlan}` : fresh ? 'Only the name is needed' : i.name}
      foot={
        <>
          <Err text={err} />
          {!!i.name.trim() && (
            <View style={{ marginTop: err ? 10 : 0, marginBottom: 10, marginHorizontal: 4 }}>
              <T b lines={1}>
                {i.name.trim()}
              </T>
              <T dim size={13.5} live>
                {[itemLine(i), i.must ? 'must-do' : '', remindLine(i).toLowerCase()].filter(Boolean).join(', ')}
              </T>
            </View>
          )}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {onAnother && <Btn kind="soft" text="Save, add next" onPress={onAnother} style={{ flex: 1 }} />}
            <Btn text="Save" onPress={onSave} style={{ flex: 1 }} />
          </View>
        </>
      }
    >
      <Seg
        items={[
          ['habit', 'Habit'],
          ['task', 'Task'],
          ['reminder', 'Reminder'],
        ]}
        value={i.kind}
        onChange={k =>
          set({
            kind: k,
            ...(fresh ? (k === 'task' ? { rep: { type: 'once' } } : i.rep.type === 'once' ? { rep: { type: 'daily' } } : {}) : {}),
            ...(k === 'reminder' ? { remind: true, must: false } : {}),
          })
        }
      />
      <T dim size={14} style={{ marginTop: 8, marginHorizontal: 4 }}>
        {ABOUT[i.kind]}
      </T>
      <Field
        label="Name"
        value={i.name}
        onChange={name => set({ name })}
        hint={{ habit: 'Morning run', task: 'Pay the bill', reminder: 'Drink water' }[i.kind]}
        auto={fresh && !i.name}
      />

      <Ask title="How often?" />
      <RepeatPick
        bare
        rep={i.rep}
        start={i.start}
        onChange={rep => set({ rep, ...(rep.type === 'once' ? { end: { type: 'never' } } : {}) })}
      />
      {once && (
        <View style={{ marginTop: 12 }}>
          <DateRow title="Day" value={i.start} min={fresh ? now : undefined} onChange={d => d !== undefined && set({ start: d })} />
        </View>
      )}

      <Ask title="What time?" />
      <View style={{ height: 10 }} />
      <Chips
        items={[
          ['any', 'Any time'],
          ['at', 'At a set time'],
        ]}
        value={i.time ? 'at' : 'any'}
        onChange={k => {
          if (k === 'any') return setTime(undefined);
          if (i.time) return;
          const t = next();
          setTime(t);
          pickTime(t, setTime);
        }}
      />
      {!!i.time && (
        <Card pad={0} style={{ paddingHorizontal: 16, paddingVertical: 4, marginTop: 12 }}>
          <TimeRow bare title="Starts at" value={i.time} onChange={t => t && setTime(t)} />
          <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 60, gap: 6 }}>
            <View style={{ flex: 1 }}>
              <T b>Takes</T>
              <T dim size={13} live>
                {longWords(i.long)}
              </T>
            </View>
            <Round name="minus" label="Shorter" size={44} onPress={() => set({ long: LONG.filter(x => x < i.long).pop() ?? 15 })} />
            <Round name="plus" label="Longer" size={44} onPress={() => set({ long: LONG.find(x => x > i.long) ?? 480 })} />
          </View>
        </Card>
      )}

      <Ask title="Should it remind you?" sub={i.remind && !i.time ? 'It has no time, so it comes at 09:00.' : undefined} />
      <View style={{ height: 10 }} />
      <Chips
        items={[
          ...(i.kind === 'reminder' ? [] : [['no', 'No reminder'] as ['no', string]]),
          ['note', 'Notification'],
          ['full', 'Full screen alarm'],
        ]}
        value={!i.remind ? 'no' : i.full ? 'full' : 'note'}
        onChange={k => {
          set({ remind: k !== 'no', full: k === 'full' });
          if (k !== 'no' && !allowed().notes) void askNotes();
        }}
      />
      {i.remind && <PushPick value={i} onChange={set} shown />}

      {i.kind !== 'reminder' && (
        <>
          <Ask title="Is it a must-do?" sub="Must-dos build your streak. Pick only what matters most, 5 a day at most." />
          <View style={{ height: 10 }} />
          <Chips
            items={[
              ['no', 'No'],
              ['yes', 'Yes, a must-do'],
            ]}
            value={i.must ? 'yes' : 'no'}
            onChange={k => set({ must: k === 'yes' })}
          />
        </>
      )}

      {plans && plans.length > 0 && (
        <>
          <Ask title="Is it part of a plan?" />
          <View style={{ height: 10 }} />
          <Chips
            items={[['', 'No plan'], ...plans.map(p => [p.id, p.name] as [string, string])]}
            value={i.plan ?? ''}
            onChange={k => set({ plan: k || undefined, phase: 0 })}
          />
        </>
      )}
      {phases.length > 1 && planned && !once && (
        <>
          <Ask title="Which phase does it start in?" sub="You will see it from that phase on." />
          <View style={{ height: 10 }} />
          <Chips
            items={phases.map((_, k) => [k, phaseName({ phases } as Plan, k)] as [number, string])}
            value={Math.min(i.phase, phases.length - 1)}
            onChange={phase => set({ phase })}
          />
        </>
      )}
      {!once && (
        <>
          <Ask title="From when to when?" sub={planned ? 'It also stops when the plan ends.' : undefined} />
          <View style={{ height: 10 }} />
          {!inPlan && (
            <DateRow title="Starts" value={i.start} min={fresh ? now : undefined} onChange={d => d !== undefined && set({ start: d })} />
          )}
          <EndPick end={i.end} start={Math.max(i.start, now)} onChange={end => set({ end })} never={planned ? 'With the plan' : 'Never'} />
        </>
      )}

      <H>Good to have</H>
      <Card pad={0} style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
        {['every', 'monthly'].includes(i.rep.type) && (
          <SwitchRow
            title="Count from when I do it"
            sub={`${repeatWords(i.rep, i.start)}, counted from the day you last did it`}
            on={i.fromDone}
            onChange={fromDone => set({ fromDone })}
          />
        )}
        <SwitchRow
          title="Hide the name"
          sub="Widgets and notifications say Personal task"
          on={i.hidden}
          onChange={hidden => set({ hidden })}
        />
      </Card>
      {i.kind !== 'reminder' && (
        <View style={{ marginTop: 10 }}>
          <Stepper
            text={`${plural(i.points, 'point')} when done`}
            less={() => set({ points: Math.max(0, i.points - 1) })}
            more={() => set({ points: Math.min(10, i.points + 1) })}
          />
        </View>
      )}
      <Field label="Note, optional" value={i.note} onChange={note => set({ note })} lines={2} hint="Anything to remember about it" />
      {children}
      <View style={{ height: 8, backgroundColor: c.bg }} />
    </Page>
  );
}
