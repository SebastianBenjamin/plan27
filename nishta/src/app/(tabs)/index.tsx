import { router } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { late, putOff, setMark, skip, tick } from '../../core/actions';
import { Day, full, inDays, MON, monday, plural, short, utc, WEEK, WEEKDAY, weekday } from '../../core/dates';
import { WHYS } from '../../core/model';
import { dayList, Due, isMust, lateBy, missed, planOn, queue, shownAt, stat } from '../../core/rules';
import { act } from '../../store';
import { Btn, Card, Chips, Field, H, Icon, Nothing, Page, Round, Seg, Sheet, T, Tap, TickBox } from '../../ui/kit';
import { Cheer, Hero } from '../../ui/motion';
import { NowCard } from '../../ui/NowCard';
import { useApp } from '../../ui/use';
type Ask = { kind: 'skip' | 'late' | 'more'; x: Due } | null;
export default function Today() {
  const { s, now, minute, c, r } = useApp(),
    [view, setView] = useState<'now' | 'all'>('now'),
    [day, setDay] = useState<Day | null>(null),
    [cal, setCal] = useState(false),
    [ask, setAsk] = useState<Ask>(null),
    d = day ?? now,
    list = dayList(s, d, now),
    q = queue(s, now, now, minute),
    st = stat(s, d, now),
    of = st.must.length,
    x = q[0],
    plan = s.plans.find(p => planOn(p, now)),
    week = plan ? `, week ${Math.floor((now - plan.start) / 7) + 1}` : '',
    miss = missed(s, now);
  const done = (y: Due) =>
    act(d > now ? '' : y.mark?.s === 'done' ? `${y.item.name} is open again` : `${y.item.name} done`, t => tick(t, d, y.item.id, now));
  const sub = (y: Due) =>
    [
      y.since !== undefined ? `From ${short(y.since)}` : miss.includes(y.item.id) && d === now ? 'Missed yesterday, so do it first' : '',
      y.flex !== undefined ? `${y.flex} more this week` : '',
      y.item.note,
      s.plans.length > 1 ? (s.plans.find(p => p.id === y.item.plan)?.name ?? '') : '',
    ]
      .filter(Boolean)
      .join(', ');
  const head = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Tap onPress={() => setCal(true)} label={`${WEEKDAY[weekday(d)]} ${full(d)}. Choose another day`} style={{ flex: 1 }}>
        <T b size={25}>
          {WEEKDAY[weekday(d)]}
        </T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <T dim size={14} lines={1} style={{ flexShrink: 1 }}>
            {full(d)}
            {d === now ? week : `, ${inDays(d - now)}`}
          </T>
          <Icon name="down" size={16} color={c.mut} />
        </View>
      </Tap>
      {of > 0 && (
        <View accessible accessibilityLabel={`${st.ok.length} of ${plural(of, 'must-do')} done`} style={{ alignItems: 'flex-end' }}>
          <T b size={17} color={c.tint}>
            {st.ok.length} of {of}
          </T>
          <T dim size={12}>
            must-dos
          </T>
        </View>
      )}
      <Round name="bell" label="Reminders" onPress={() => router.push('/alerts')} />
      <Round
        name="plus"
        label="Add a habit or task"
        main
        onPress={() => router.push({ pathname: '/item', params: { day: String(Math.max(d, now)) } })}
      />
    </View>
  );
  const tile = (y: Due) => {
    const on = y.mark?.s === 'done',
      sk = y.mark?.s === 'skip';
    return (
      <Tap
        key={y.item.id}
        role="checkbox"
        on={on}
        disabled={d > now}
        label={`${y.item.name}${y.at !== null ? `, ${shownAt(s, y, d)}` : ''}${sk ? ', skipped' : ''}`}
        hint="Hold for a note, skip or change"
        onPress={() => done(y)}
        onLong={() => setAsk({ kind: 'more', x: y })}
        style={{
          width: '48.5%',
          minHeight: 82,
          padding: 14,
          borderRadius: Math.min(r, 20),
          backgroundColor: on ? c.acc : c.card,
          justifyContent: 'space-between',
        }}
      >
        <T size={13} color={on ? c.on : c.mut}>
          {sk ? 'Skipped' : shownAt(s, y, d) || 'Any time'}
        </T>
        <T b lines={2} color={on ? c.on : c.ink}>
          {y.item.name}
        </T>
      </Tap>
    );
  };
  const whole = () => {
    const must = list.filter(y => isMust(y, d)),
      rest = list.filter(y => !isMust(y, d));
    if (!list.length)
      return (
        <Nothing
          title={d < now ? 'Nothing was planned' : 'Nothing planned'}
          text="Add a habit or a task and it shows up here on its day."
          act="Add one"
          onPress={() => router.push({ pathname: '/item', params: { day: String(Math.max(d, now)) } })}
        />
      );
    return (
      <>
        {must.length > 0 && (
          <>
            <H right={`${st.ok.length} of ${must.length}`}>Must-dos</H>
            <Card pad={6}>
              {must.map(y => {
                const on = y.mark?.s === 'done';
                return (
                  <Tap
                    key={y.item.id}
                    role="checkbox"
                    on={on}
                    disabled={d > now}
                    label={y.item.name}
                    hint="Hold for a note, skip or change"
                    onPress={() => done(y)}
                    onLong={() => setAsk({ kind: 'more', x: y })}
                    style={{ minHeight: 50, paddingHorizontal: 10 }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <TickBox on={on} />
                      <T b style={{ flex: 1 }} dim={on}>
                        {y.item.name}
                      </T>
                      <T dim size={14}>
                        {y.mark?.s === 'skip' ? 'Skipped' : shownAt(s, y, d)}
                      </T>
                    </View>
                  </Tap>
                );
              })}
            </Card>
          </>
        )}
        {rest.length > 0 && (
          <>
            <H right={`${rest.filter(y => y.mark?.s === 'done').length} of ${rest.length}`}>{must.length ? 'The rest' : 'Today'}</H>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 }}>{rest.map(tile)}</View>
          </>
        )}
        <T dim size={13} style={{ marginTop: 14, textAlign: 'center' }}>
          Tap to tick. Hold for a note, skip or change.
        </T>
      </>
    );
  };
  const end = () => {
    const all = list.length;
    if (!all)
      return (
        <Nothing
          title="Nothing planned today"
          text="Add a habit or a task and it shows up here on its day."
          act="Add one"
          onPress={() => router.push('/item')}
        />
      );
    const w = 220;
    return (
      <View style={{ alignItems: 'center', marginTop: 40 }}>
        <View>
          <Hero w={w} h={170} n={of ? st.ok.length : 5} of={of || 5} />
          {st.done === all && <Cheer />}
        </View>
        <T b size={30} style={{ marginTop: 18, textAlign: 'center' }}>
          {st.done === all ? (all > 1 ? `All ${all} done` : 'Done for today') : "That's the day"}
        </T>
        <T dim style={{ marginTop: 6, textAlign: 'center' }}>
          {of ? `${st.ok.length} of ${plural(of, 'must-do')} done.` : `${st.done} of ${all} done.`}
        </T>
        <Btn small kind="soft" text="See the whole day" onPress={() => setView('all')} style={{ marginTop: 18 }} />
      </View>
    );
  };
  const m = ask?.x;
  return (
    <Page tabs plain>
      {head}
      {day === null || day === now ? (
        <Seg
          style={{ marginTop: 14 }}
          items={[
            ['now', 'Now'],
            ['all', 'Whole day'],
          ]}
          value={view}
          onChange={setView}
        />
      ) : (
        <Btn small kind="soft" text="Back to today" onPress={() => setDay(null)} style={{ marginTop: 14 }} />
      )}
      {(day !== null && day !== now) || view === 'all' ? (
        whole()
      ) : x ? (
        <>
          <NowCard
            time={shownAt(s, x, now)}
            must={isMust(x, now)}
            title={x.item.name}
            sub={sub(x)}
            done={st.ok.length}
            of={of}
            onDone={() => done(x)}
            onSkip={() => setAsk({ kind: 'skip', x })}
            onLate={() => setAsk({ kind: 'late', x })}
            onOpen={() => setAsk({ kind: 'more', x })}
          />
          <View style={{ marginTop: 18, marginHorizontal: 4, gap: 8 }}>
            {q.slice(1, 4).map(y => (
              <View key={y.item.id} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                <T b lines={1} style={{ flex: 1 }}>
                  {y.item.name}
                </T>
                <T dim>{shownAt(s, y, now) || 'Any time'}</T>
              </View>
            ))}
          </View>
        </>
      ) : (
        end()
      )}
      <Sheet
        open={ask?.kind === 'skip'}
        onClose={() => setAsk(null)}
        title="Why are you skipping?"
        sub="Your Sunday reset uses this to fix the plan."
      >
        <Chips
          items={WHYS.map(w => [w, w])}
          value={undefined}
          onChange={w => {
            act(`Skipped: ${w.toLowerCase()}`, t => skip(t, d, m!.item.id, w, now));
            setAsk(null);
          }}
        />
        <Btn
          small
          kind="soft"
          text="Do it tomorrow instead"
          style={{ marginTop: 14 }}
          onPress={() => {
            act(`${m!.item.name} moved to tomorrow`, t => putOff(t, d, m!.item.id));
            setAsk(null);
          }}
        />
      </Sheet>
      <Sheet
        open={ask?.kind === 'late'}
        onClose={() => setAsk(null)}
        title="How late are you?"
        sub={lateBy(s, now) ? `Today is already ${lateBy(s, now)} minutes later.` : 'The rest of today moves by this much.'}
      >
        <Chips
          items={[
            [15, '15 minutes'],
            [30, '30 minutes'],
            [60, '1 hour'],
          ]}
          value={undefined}
          onChange={k => {
            const over = list.filter(y => !y.mark && y.at !== null && y.at + lateBy(s, now) + k >= 1440).length;
            act(over ? `Moved. ${plural(over, 'task')} would now be after midnight.` : `Moved by ${k} minutes`, t => late(t, now, k));
            setAsk(null);
          }}
        />
        {lateBy(s, now) > 0 && (
          <Btn
            small
            kind="soft"
            text="Back to the usual times"
            style={{ marginTop: 14 }}
            onPress={() => {
              act('Usual times again', t => ({ ...t, late: { day: 0, min: 0 } }));
              setAsk(null);
            }}
          />
        )}
      </Sheet>
      <Sheet
        open={ask?.kind === 'more'}
        onClose={() => setAsk(null)}
        title={m?.item.name ?? ''}
        sub={m ? [m.item.time ?? '', m.item.note].filter(Boolean).join(', ') : ''}
      >
        {m && <More key={m.item.id + d} x={m} d={d} close={() => setAsk(null)} onSkip={() => setAsk({ kind: 'skip', x: m })} />}
      </Sheet>
      <Sheet open={cal} onClose={() => setCal(false)} title="Go to a day">
        <Calendar
          value={d}
          onPick={k => {
            setDay(k === now ? null : k);
            setCal(false);
          }}
        />
      </Sheet>
    </Page>
  );
}
function More({ x, d, close, onSkip }: { x: Due; d: Day; close: () => void; onSkip: () => void }) {
  const { s, now } = useApp(),
    mk = s.log[d]?.[x.item.id],
    [note, setNote] = useState(mk?.note ?? '');
  return (
    <>
      <Field label="Note for this day" value={note} onChange={setNote} lines={2} hint="How did it go?" />
      <View style={{ gap: 10, marginTop: 14 }}>
        <Btn
          small
          text={mk?.s === 'done' ? 'Save the note' : 'Mark done'}
          onPress={() => {
            act(mk?.s === 'done' ? 'Note saved' : `${x.item.name} done`, t =>
              setMark(t, d, x.item.id, { s: 'done', note: note.trim() || undefined }, now),
            );
            close();
          }}
        />
        {mk && (
          <Btn
            small
            kind="soft"
            text="Open it again"
            onPress={() => {
              act(`${x.item.name} is open again`, t => setMark(t, d, x.item.id, null, now));
              close();
            }}
          />
        )}
        {!mk && <Btn small kind="soft" text="Skip or move" onPress={onSkip} />}
        <Btn
          small
          kind="soft"
          text="Change it"
          onPress={() => {
            close();
            router.push({ pathname: '/item', params: { id: x.item.id } });
          }}
        />
      </View>
    </>
  );
}
function Calendar({ value, onPick }: { value: Day; onPick: (d: Day) => void }) {
  const { s, now, c, r } = useApp(),
    [k, setK] = useState(utc(value).getUTCFullYear() * 12 + utc(value).getUTCMonth()),
    first = Math.floor(Date.UTC(Math.floor(k / 12), k % 12, 1) / 864e5),
    last = Math.floor(Date.UTC(Math.floor(k / 12), (k % 12) + 1, 1) / 864e5) - 1,
    from = monday(first),
    rows = Math.ceil((last - from + 1) / 7);
  return (
    <ScrollView scrollEnabled={false}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
        <Round name="left" label="Month before" onPress={() => setK(k - 1)} />
        <T b size={17} style={{ flex: 1, textAlign: 'center' }}>
          {MON[k % 12]} {Math.floor(k / 12)}
        </T>
        <Round name="right" label="Next month" onPress={() => setK(k + 1)} />
      </View>
      <View style={{ flexDirection: 'row' }}>
        {WEEK.map(w => (
          <T key={w} dim size={12} style={{ flex: 1, textAlign: 'center' }}>
            {w}
          </T>
        ))}
      </View>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={{ flexDirection: 'row' }}>
          {Array.from({ length: 7 }, (_, j) => {
            const d = from + i * 7 + j,
              inside = d >= first && d <= last,
              p = d <= now ? s.past[d] : undefined,
              good = p && p.must.length > 0 && p.ok.length === p.must.length;
            return inside ? (
              <Tap
                key={j}
                label={full(d)}
                on={d === value}
                onPress={() => onPick(d)}
                style={{
                  flex: 1,
                  height: 46,
                  alignItems: 'center',
                  margin: 1,
                  borderRadius: r ? 23 : 0,
                  backgroundColor: d === value ? c.ink : good ? c.acc : 'transparent',
                  borderWidth: d === now ? 2 : 0,
                  borderColor: c.tint,
                }}
              >
                <T b={d === now} color={d === value ? c.bg : good ? c.on : c.ink}>
                  {utc(d).getUTCDate()}
                </T>
              </Tap>
            ) : (
              <View key={j} style={{ flex: 1, margin: 1 }} />
            );
          })}
        </View>
      ))}
    </ScrollView>
  );
}
