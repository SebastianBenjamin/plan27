// One plan: how it stands, its phases and habits, and everything that can be done with it.
import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { copyPlan, canStart, dropPlan, endPlan, extendPlan, nextPhase, pausePlan, resumePlan, startPlan, waitPhase } from '../core/actions';
import { fullYear, plural, range } from '../core/dates';
import { itemWords, phaseAt, phaseName, phaseReady, planState, stat } from '../core/rules';
import { act, say } from '../store';
import { Btn, Card, Icon, goBack, H, Nothing, Page, Round, Row, Sure, T } from '../ui/kit';
import { useApp } from '../ui/use';
export default function Goal() {
  const { id } = useLocalSearchParams<{ id: string }>(),
    { s, now, c } = useApp(),
    p = s.plans.find(x => x.id === id);
  if (!p)
    return (
      <Page back title="Plan">
        <Nothing title="This plan is gone" text="It may have been deleted." act="Go back" onPress={goBack} />
      </Page>
    );
  const st = planState(p, now),
    k = phaseAt(p, now),
    ready = phaseReady(s, p, now),
    items = s.items.filter(i => i.plan === p.id),
    ids = items.filter(i => i.must).map(i => i.id),
    days = range(p.start, Math.min(now, p.ended ?? now, p.end ?? now))
      .map(d => ({ d, p: stat(s, d, now) }))
      .map(({ d, p: x }) => ({ d, must: x.must.filter(q => ids.includes(q)), ok: x.ok }))
      .filter(x => x.must.length && (x.d < now || x.must.every(q => x.ok.includes(q)))),
    good = days.filter(x => x.must.every(q => x.ok.includes(q))).length,
    when = {
      draft: 'Draft',
      ended: 'Ended',
      paused: 'Paused',
      soon: `Starts ${fullYear(p.start)}`,
      on: p.end === undefined ? `Since ${fullYear(p.start)}` : `${plural(p.end - now, 'day')} left`,
    }[st];
  return (
    <Page
      back
      title={p.name}
      sub={when}
      right={<Round name="pen" label="Change the plan" onPress={() => router.push({ pathname: '/newplan', params: { id: p.id } })} />}
    >
      {!!p.why && (
        <T size={17} style={{ marginTop: 10, marginHorizontal: 4 }}>
          {p.why}
        </T>
      )}
      {days.length > 0 && (
        <Card main style={{ marginTop: 14 }}>
          <T color={c.on}>Days with every must-do</T>
          <T b size={34} color={c.on}>
            {good} of {days.length}
          </T>
        </Card>
      )}
      {p.phases.length > 0 && (
        <>
          <H>Phases</H>
          <Card pad={0} style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
            {p.phases.map((x, i) => (
              <Row
                key={i}
                title={phaseName(p, i)}
                sub={`${plural(x.weeks, 'week')}${st === 'draft' ? '' : i < k ? ', done' : i === k ? ', now' : ''}`}
              />
            ))}
          </Card>
          {ready && (
            <Card style={{ marginTop: 10 }}>
              <T b>{ready.ok ? `Ready for ${phaseName(p, ready.next)}` : `Next: ${phaseName(p, ready.next)}`}</T>
              <T dim style={{ marginTop: 4 }}>
                {ready.ok
                  ? 'You are keeping your must-dos.'
                  : `Do all your must-dos on ${plural(ready.need, 'more day')} to be ready. You can also start it now.`}
              </T>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                <Btn small text="Start it now" onPress={() => act(`${phaseName(p, ready.next)} started`, t => nextPhase(t, p.id, now))} />
                {ready.time && (
                  <Btn
                    small
                    kind="soft"
                    text="Wait a week"
                    onPress={() => act('I will ask again in a week', t => waitPhase(t, p.id, now))}
                  />
                )}
              </View>
            </Card>
          )}
        </>
      )}
      <H right={String(items.length)}>Habits and tasks</H>
      {st !== 'ended' && (
        <Btn text="Add a habit" onPress={() => router.push({ pathname: '/item', params: { plan: p.id } })} style={{ marginBottom: 10 }} />
      )}
      {items.length > 0 && (
        <Card pad={0} style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
          {items.map(i => (
            <Row
              key={i.id}
              title={i.name}
              sub={[i.must ? 'Must-do' : '', itemWords(i), p.phases.length && i.phase ? `from ${phaseName(p, i.phase)}` : '']
                .filter(Boolean)
                .join(', ')}
              right={<Icon name="pen" size={19} color={c.mut} />}
              onPress={() => router.push({ pathname: '/item', params: { id: i.id } })}
            />
          ))}
        </Card>
      )}
      <View style={{ gap: 10, marginTop: 20 }}>
        <Btn
          small
          kind="soft"
          text="Change name, dates or phases"
          onPress={() => router.push({ pathname: '/newplan', params: { id: p.id } })}
        />
        {st === 'draft' && (
          <Btn
            text="Start this plan"
            onPress={() => {
              const e = canStart(s, now, p.id);
              if (e) say(e);
              else act(`${p.name} started`, t => startPlan(t, p.id, now));
            }}
          />
        )}
        {(st === 'on' || st === 'soon') && (
          <Btn small kind="soft" text="Pause it" onPress={() => act('Paused. Your streak is safe.', t => pausePlan(t, p.id, now))} />
        )}
        {st === 'paused' && <Btn text="Carry on" onPress={() => act('Welcome back', t => resumePlan(t, p.id, now))} />}
        {(st === 'ended' || (st === 'on' && p.end !== undefined)) && (
          <Btn
            small
            kind="soft"
            text={st === 'ended' ? 'Carry on for another month' : 'Add a month'}
            onPress={() => act('One more month', t => extendPlan(t, p.id, 1, now))}
          />
        )}
        <Btn
          small
          kind="soft"
          text={st === 'ended' ? 'Do it again' : 'Copy it'}
          onPress={() => {
            act('Copied as a draft', t => copyPlan(t, p.id, now));
            goBack();
          }}
        />
        {(st === 'on' || st === 'paused') && (
          <Sure text="End this plan" again="Tap again to end it" onPress={() => act(`${p.name} ended`, t => endPlan(t, p.id, now))} />
        )}
        {st === 'ended' && items.length > 0 && (
          <Btn
            small
            kind="soft"
            text="Remove the plan, keep its habits"
            onPress={() => {
              act('Habits kept', t => dropPlan(t, p.id, true));
              goBack();
            }}
          />
        )}
        <Sure
          text="Delete the plan and its habits"
          onPress={() => {
            act(`${p.name} deleted`, t => dropPlan(t, p.id, false));
            goBack();
          }}
        />
      </View>
    </Page>
  );
}
