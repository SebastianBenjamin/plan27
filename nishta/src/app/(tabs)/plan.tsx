import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { nextPhase, saveItem, waitPhase } from '../../core/actions';
import { plural } from '../../core/dates';
import { Item, Plan } from '../../core/model';
import { itemWords, phaseAt, phaseName, phaseReady, planState } from '../../core/rules';
import { act, quiet } from '../../store';
import { Btn, Card, H, Icon, Nothing, Page, Row, Seg, Switch, T, Tap } from '../../ui/kit';
import { Buy } from '../../ui/Buy';
import { Bar } from '../../ui/motion';
import { useApp } from '../../ui/use';
type V = 'plans' | 'habits' | 'buy';
export default function PlanTab() {
  const { s, now, c, r } = useApp(),
    ask = useLocalSearchParams<{ v?: string }>().v,
    // Links from an older version say products
    go: V | undefined = !ask ? undefined : ask === 'habits' || ask === 'buy' ? ask : ask === 'products' ? 'buy' : 'plans',
    [v, setV] = useState<V>(go ?? 'plans');
  useEffect(() => {
    if (go) setV(go);
  }, [go]);
  const card = (p: Plan) => {
    const st = planState(p, now),
      k = phaseAt(p, now),
      f = phaseReady(s, p, now),
      total = p.end === undefined ? 0 : p.end - p.start,
      main = st === 'on',
      ink = main ? c.on : c.ink,
      n = s.items.filter(i => i.plan === p.id && i.rep.type !== 'once').length;
    return (
      <Tap
        key={p.id}
        label={p.name}
        onPress={() => router.push({ pathname: '/goal', params: { id: p.id } })}
        style={{ backgroundColor: main ? c.acc : c.card, borderRadius: r, padding: 18, alignItems: 'stretch' }}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
          <T b size={14} color={ink} lines={1} style={{ flex: 1 }}>
            {p.phases.length && st === 'on'
              ? p.name
              : { draft: 'Draft', ended: 'Ended', paused: 'Paused', soon: 'Starts soon', on: 'Plan' }[st]}
          </T>
          {st === 'on' && p.end !== undefined && (
            <T b size={14} color={ink}>
              {plural(p.end - now, 'day')} left
            </T>
          )}
        </View>
        <T b size={24} color={ink} style={{ marginTop: 6 }}>
          {p.phases.length && st === 'on' ? `You are in phase ${k + 1} of ${p.phases.length}: ${phaseName(p, k)}` : p.name}
        </T>
        {total > 0 && st === 'on' && (
          <View style={{ height: 10, borderRadius: 5, borderWidth: 1, borderColor: ink, marginTop: 12 }}>
            <Bar part={Math.min(1, Math.max(0, (now - p.start) / total))} color={ink} height={8} r={4} />
          </View>
        )}
        <T size={14} color={ink} style={{ marginTop: 8 }}>
          {f
            ? f.ok
              ? `You are ready for ${phaseName(p, f.next)}.`
              : `Next: ${phaseName(p, f.next)}. Do all your must-dos on ${plural(f.need, 'more day')} to be ready.`
            : plural(n, 'habit')}
        </T>
        {st !== 'ended' && !f?.time && (
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            {(
              [
                ['Add a habit', () => router.push({ pathname: '/item', params: { plan: p.id } })],
                ['See all', () => router.push({ pathname: '/goal', params: { id: p.id } })],
              ] as [string, () => void][]
            ).map(([t, go]) => (
              <Tap
                key={t}
                label={`${t}, ${p.name}`}
                onPress={go}
                style={{ borderRadius: r, backgroundColor: main ? ink : c.line, paddingHorizontal: 16 }}
              >
                <T b size={14} color={main ? c.acc : c.ink}>
                  {t}
                </T>
              </Tap>
            ))}
          </View>
        )}
        {f?.time && (p.asked === undefined || p.asked + 7 <= now) && (
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            {(
              [
                ['Start it now', () => act(`${phaseName(p, f.next)} started`, t => nextPhase(t, p.id, now))],
                ['Wait a week', () => act('I will ask again in a week', t => waitPhase(t, p.id, now))],
              ] as [string, () => void][]
            ).map(([t, go]) => (
              <Tap key={t} onPress={go} style={{ borderRadius: r, backgroundColor: ink, paddingHorizontal: 16 }}>
                <T b size={14} color={main ? c.acc : c.card}>
                  {t}
                </T>
              </Tap>
            ))}
          </View>
        )}
      </Tap>
    );
  };
  const live = s.plans.filter(p => ['on', 'soon', 'paused'].includes(planState(p, now))),
    rest = s.plans.filter(p => !live.includes(p));
  const row = (i: Item) => (
    <View key={i.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View style={{ flex: 1, opacity: i.on ? 1 : 0.6 }}>
        <Row title={i.name} sub={itemWords(i)} onPress={() => router.push({ pathname: '/item', params: { id: i.id } })} />
      </View>
      <Switch label={i.name} on={i.on} onChange={on => quiet(t => saveItem(t, { ...i, on }))} />
    </View>
  );
  const groups: [string, Item[]][] = [
    ['Must-dos', s.items.filter(i => i.must)],
    ['Habits', s.items.filter(i => !i.must && i.kind === 'habit')],
    ['Tasks', s.items.filter(i => !i.must && i.kind === 'task' && !(i.rep.type === 'once' && Object.values(s.log).some(l => l[i.id])))],
    ['Reminders', s.items.filter(i => i.kind === 'reminder')],
  ];
  return (
    <Page
      tabs
      title="Plan"
      sub="Plans, habits, buying"
      add={{
        label: v === 'plans' ? 'New plan' : v === 'buy' ? 'Add a product' : 'Add a habit or task',
        go: () => router.push(v === 'plans' ? '/newplan' : v === 'buy' ? '/product' : '/item'),
      }}
    >
      <Seg
        items={[
          ['plans', 'Plans'],
          ['habits', 'Habits'],
          ['buy', 'Buy'],
        ]}
        value={v}
        onChange={setV}
      />
      {v === 'plans' && (
        <>
          {!s.plans.length && (
            <Nothing
              title="No plans yet"
              text="A plan is a goal with dates and the habits that get you there."
              act="Create a plan"
              onPress={() => router.push('/newplan')}
            />
          )}
          <View style={{ gap: 10, marginTop: 16 }}>{live.map(card)}</View>
          {rest.length > 0 && (
            <>
              <H>Drafts and past plans</H>
              <View style={{ gap: 10 }}>{rest.map(card)}</View>
            </>
          )}
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
            {s.plans.length > 0 && <Btn small kind="soft" text="New plan" onPress={() => router.push('/newplan')} style={{ flex: 1 }} />}
            <Btn small kind="soft" text="Import a plan" onPress={() => router.push('/import')} style={{ flex: 1 }} />
          </View>
        </>
      )}
      {v === 'habits' && (
        <>
          {!s.items.length && (
            <Nothing
              title="No habits yet"
              text="Add something you want to do, once or again and again."
              act="Add a habit"
              onPress={() => router.push('/item')}
            />
          )}
          {groups
            .filter(g => g[1].length)
            .map(([t, l]) => (
              <View key={t}>
                <H right={t === 'Must-dos' ? `${l.filter(i => i.on).length} in all` : String(l.length)}>{t}</H>
                <Card pad={0} style={{ paddingLeft: 16, paddingRight: 10, paddingVertical: 4 }}>
                  {l.map(row)}
                </Card>
              </View>
            ))}
        </>
      )}
      {v === 'buy' && <Buy />}
      {v !== 'buy' && s.items.length > 0 && (
        <Card pad={0} style={{ paddingHorizontal: 16, marginTop: 16 }}>
          <Row
            title="Stats"
            sub="Streaks and how each must-do goes"
            onPress={() => router.push('/stats')}
            right={<Icon name="right" size={20} />}
          />
          <Row
            title="Sunday reset"
            sub="Look back and plan the week"
            onPress={() => router.push('/reset')}
            right={<Icon name="right" size={20} />}
          />
        </Card>
      )}
    </Page>
  );
}
