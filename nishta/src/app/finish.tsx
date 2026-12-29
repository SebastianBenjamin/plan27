// On the day a product should finish: bought, some left, buy later, or not used any more.
import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { buy, finished, moreLeft, renew, saveProduct } from '../core/actions';
import { addMonths, Day, full, monthOf, monthStart, weekday } from '../core/dates';
import { goodLink, lastsFor, productWords, spanWords } from '../core/rules';
import { act } from '../store';
import { Btn, Card, Chips, DateRow, Field, goBack, Nothing, Page, Row, T } from '../ui/kit';
import { openLink, rs } from '../ui/Products';
import { useApp } from '../ui/use';
export default function Finish() {
  const { id } = useLocalSearchParams<{ id: string }>(),
    { s, now, c } = useApp(),
    p = s.products.find(x => x.id === id),
    [mode, setMode] = useState<'' | 'bought' | 'left' | 'later'>(''),
    [price, setPrice] = useState(p?.price ? String(p.price) : ''),
    [day, setDay] = useState<Day | undefined>();
  if (!p)
    return (
      <Page back title="Product">
        <Nothing title="This product is gone" text="It may have been deleted." act="Go back" onPress={goBack} />
      </Page>
    );
  const last = [...s.buys].reverse().find(b => b.product === p.id),
    cost = Number(price.replace(/[^0-9.]/g, '')) || 0,
    seven = monthStart(monthOf(now)) + 6,
    salary = seven > now ? seven : addMonths(seven, 1),
    sat = now + ((5 - weekday(now) + 7) % 7 || 7),
    end = (text: string, f: Parameters<typeof act>[1]) => {
      act(text, f);
      goBack();
    };
  const later = (d: Day) =>
    end(p.have ? `On your buying list. I will remind you on ${full(d)}.` : `I will remind you on ${full(d)}.`, t =>
      p.have ? finished(t, p.id, now, d) : saveProduct(t, { ...p, ask: d, buy: monthOf(d) }),
    );
  return (
    <Page onBack={mode ? () => setMode('') : goBack} title={p.name} sub={p.brand || undefined}>
      {mode === '' && (
        <>
          <Card main style={{ marginTop: 16, padding: 22 }}>
            <T b color={c.on}>
              Today, {full(now)}
            </T>
            <T b size={29} color={c.on} style={{ marginTop: 10 }}>
              {!p.have
                ? `Buy ${p.name.toLowerCase()}`
                : p.finish === undefined || p.finish <= now
                  ? `Your ${p.name.toLowerCase()} should ${p.finish !== undefined && p.finish < now ? 'have finished' : 'finish today'}`
                  : productWords(p, now)}
            </T>
            {last && (
              <T color={c.on} style={{ marginTop: 6 }}>
                {rs(last.price)} last time{p.store ? `, from ${p.store}` : ''}
              </T>
            )}
          </Card>
          <View style={{ gap: 10, marginTop: 12 }}>
            {p.have && p.spare > 0 && (
              <Btn text="Finished, open the spare" onPress={() => end(`New ${p.name.toLowerCase()} opened`, t => finished(t, p.id, now))} />
            )}
            <Btn kind={p.spare ? 'soft' : 'main'} text="I bought a new one" onPress={() => setMode('bought')} />
            {goodLink(p.link) && <Btn kind="soft" text={`Buy it: open ${p.store || 'the link'}`} onPress={() => openLink(p.link)} />}
          </View>
          <Card pad={0} style={{ paddingHorizontal: 16, marginTop: 12 }}>
            {p.have && <Row title="I still have some left" sub="Move the finish date" onPress={() => setMode('left')} />}
            <Row
              title={p.have ? 'Finished, but I will buy later' : 'I will buy it later'}
              sub="Remind me on another day"
              onPress={() => setMode('later')}
            />
            <Row
              title="I stopped using it"
              sub="No more reminders"
              onPress={() => end(`${p.name} is hidden`, t => saveProduct(t, { ...p, on: false }))}
            />
          </Card>
        </>
      )}
      {mode === 'bought' && (
        <>
          <T b size={27} style={{ marginTop: 18 }} head>
            How long will the new one last?
          </T>
          <T dim style={{ marginTop: 6 }}>
            {p.uses.length ? `Your last ones lasted about ${spanWords(lastsFor(p))}.` : 'I will remember what it really lasts.'}
          </T>
          <Field label="Price, ₹" kind="number" value={price} onChange={setPrice} />
          <View style={{ height: 16 }} />
          <Chips
            items={[...new Set([lastsFor(p) || 60, 14, 30, 60, 90])].map(d => [d, spanWords(d)] as [number, string])}
            value={undefined}
            onChange={d =>
              end(`It should finish on ${full(now + d)}`, t =>
                p.have ? renew(t, p.id, now, d, cost) : saveAfter(buy(t, p.id, now, cost), p.id, d, now),
              )
            }
          />
          {p.have && p.finish !== undefined && p.finish > now && (
            <Btn
              small
              kind="soft"
              text="Keep it as a spare for later"
              style={{ marginTop: 16 }}
              onPress={() => end(`Spare ${p.name.toLowerCase()} saved`, t => buy(t, p.id, now, cost))}
            />
          )}
        </>
      )}
      {mode === 'left' && (
        <>
          <T b size={27} style={{ marginTop: 18 }} head>
            How much longer will it last?
          </T>
          <T dim style={{ marginTop: 6, marginBottom: 16 }}>
            I will not ask again until then.
          </T>
          <Chips
            items={[
              [3, '3 days'],
              [7, '1 week'],
              [14, '2 weeks'],
              [30, '1 month'],
            ]}
            value={undefined}
            onChange={d => end(`I will ask again on ${full(now + d)}`, t => moreLeft(t, p.id, now + d))}
          />
        </>
      )}
      {mode === 'later' && (
        <>
          <T b size={27} style={{ marginTop: 18 }} head>
            When will you buy it?
          </T>
          <T dim style={{ marginTop: 6, marginBottom: 16 }}>
            It stays on your buying list until you do.
          </T>
          <Chips
            items={[
              ...new Map([
                [now + 1, 'Tomorrow'],
                [sat, 'Saturday'],
                [salary, full(salary)],
              ] as [number, string][]),
            ]}
            value={undefined}
            onChange={later}
          />
          <View style={{ marginTop: 12 }}>
            <DateRow title="Another day" value={day} min={now + 1} onChange={d => (setDay(d), d !== undefined && later(d))} />
          </View>
        </>
      )}
    </Page>
  );
}
const saveAfter = (s: Parameters<typeof saveProduct>[0], id: string, days: number, now: Day) => {
  const p = s.products.find(x => x.id === id);
  return p ? saveProduct(s, { ...p, days, finish: now + days }) : s;
};
