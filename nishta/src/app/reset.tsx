// Ten minutes on Sunday: how the week went, what kept slipping and what is coming.
import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { saveItem, slips } from '../core/actions';
import { clock, mins, plural, range, WEEKDAY, weekday } from '../core/dates';
import type { Item } from '../core/model';
import { dayList, kept, productWords, stat } from '../core/rules';
import { act, quiet } from '../store';
import { Btn, Card, goBack, H, Icon, Page, Row, T } from '../ui/kit';
import { useApp } from '../ui/use';
export default function Reset() {
  const { s, now } = useApp(),
    [seen, setSeen] = useState<string[]>([]),
    week = range(now - (weekday(now) === 6 ? 6 : 7), now)
      .filter(d => d < now || kept(stat(s, d, now)))
      .map(d => stat(s, d, now))
      .filter(p => p.must.length),
    good = week.filter(kept).length,
    bad = slips(s, now).filter(x => !seen.includes(x.id)),
    next = range(now + 1, now + 7).flatMap(d =>
      dayList(s, d, now)
        .filter(x => !['daily', 'days', 'times'].includes(x.item.rep.type))
        .map(x => ({ d, x })),
    ),
    prod = s.products.filter(p => p.on && p.have && !p.spare && p.finish !== undefined && p.finish <= now + 7),
    did = (id: string) => setSeen(l => [...l, id]);
  const fix = (i: Item, why?: string): [string, () => void][] => {
    const out: [string, () => void][] = [],
      to = (text: string, p: Partial<Item>) => () => (act(text, t => saveItem(t, { ...i, ...p })), did(i.id)),
      m = mins(i.time);
    if (m !== null && m + 30 < 1440 && why !== 'Forgot')
      out.push([`Move to ${clock(m + 30)}`, to(`${i.name} moved to ${clock(m + 30)}`, { time: clock(m + 30) })]);
    if (why === 'Forgot' || !i.remind)
      out.push([
        i.remind ? 'Repeat until I answer' : 'Remind me',
        to('Reminder set', { remind: true, push: i.remind ? 'repeat' : i.push }),
      ]);
    if (i.rep.type === 'daily') out.push(['Do it 4 times a week', to(`${i.name}: 4 times a week`, { rep: { type: 'times', n: 4 } })]);
    return out.slice(0, 2);
  };
  return (
    <Page
      back
      title="Sunday reset"
      sub="About 10 minutes"
      foot={
        <Btn
          text="Start the week"
          onPress={() => {
            quiet(t => ({ ...t, reset: now }));
            goBack();
          }}
        />
      }
    >
      <T b size={30} style={{ marginTop: 18 }}>
        {week.length ? `${good} of ${plural(week.length, 'day')} with every must-do` : 'No must-dos this week'}
      </T>
      <T dim style={{ marginTop: 6 }}>
        {bad.length
          ? bad.length === 1
            ? 'One thing kept slipping.'
            : `${bad.length} things kept slipping.`
          : week.length
            ? 'Nothing kept slipping. Well done.'
            : 'Mark up to five habits as must-dos to build a streak.'}
      </T>
      {bad.length > 0 && <H>Fix the plan</H>}
      <View style={{ gap: 10 }}>
        {bad.map(x => {
          const i = s.items.find(y => y.id === x.id)!;
          return (
            <Card key={x.id}>
              <T b size={17}>
                {x.name}
              </T>
              <T dim style={{ marginTop: 2 }}>
                Missed {plural(x.missed, 'time')}
                {x.why ? `. Mostly: ${x.why.toLowerCase()}.` : '.'}
              </T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
                {fix(i, x.why).map(([t, f]) => (
                  <Btn key={t} small text={t} onPress={f} />
                ))}
                <Btn small kind="plain" text="Change it" onPress={() => router.push({ pathname: '/item', params: { id: x.id } })} />
                <Btn small kind="plain" text="Leave it" onPress={() => did(x.id)} />
              </View>
            </Card>
          );
        })}
      </View>
      {s.wrote !== undefined && s.wrote >= now - 6 && (
        <Card pad={0} style={{ paddingHorizontal: 16, marginTop: 22 }}>
          <Row
            title="Your week in the journal"
            sub="Moods, and what you wrote"
            right={<Icon name="right" size={20} />}
            onPress={() => router.push('/lookback')}
          />
        </Card>
      )}
      <H>Next week</H>
      <Card pad={0} style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
        {next.length ? (
          next
            .slice(0, 12)
            .map(({ d, x }) => (
              <Row key={d + x.item.id} title={x.item.name} right={WEEKDAY[weekday(d)] + (x.item.time ? `, ${x.item.time}` : '')} />
            ))
        ) : (
          <T dim style={{ paddingVertical: 16 }}>
            Only your usual habits.
          </T>
        )}
      </Card>
      {prod.length > 0 && (
        <>
          <H>To buy</H>
          <Card pad={0} style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
            {prod.map(p => (
              <Row
                key={p.id}
                title={p.name}
                sub={productWords(p, now)}
                onPress={() => router.push({ pathname: '/finish', params: { id: p.id } })}
              />
            ))}
          </Card>
        </>
      )}
    </Page>
  );
}
