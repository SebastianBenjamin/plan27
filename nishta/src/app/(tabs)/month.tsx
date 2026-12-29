import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { buy } from '../../core/actions';
import { full, monthName, monthOf } from '../../core/dates';
import { newId, Share } from '../../core/model';
import { productWords, toBuy } from '../../core/rules';
import { act, quiet } from '../../store';
import { Btn, Card, Err, Field, H, Icon, Nothing, Page, Round, Row, Sheet, T, Tap } from '../../ui/kit';
import { rs } from '../../ui/Products';
import { Wipe } from '../../ui/motion';
import { useApp } from '../../ui/use';
const num = (t: string) => Math.max(0, Number(t.replace(/[^0-9.]/g, '')) || 0);
export default function Month() {
  const { s, now, c, r, look } = useApp(),
    real = monthOf(now),
    [m, setM] = useState(real),
    [split, setSplit] = useState(false),
    need = toBuy(s, m).filter(p => m === real || (p.have ? monthOf(p.finish!) === m : (p.buy ?? real) === m)),
    got = s.buys.filter(b => monthOf(b.day) === m),
    left = need.reduce((a, p) => a + p.price, 0),
    spent = got.reduce((a, b) => a + b.price, 0),
    used = s.shares.reduce((a, x) => a + x.amount, 0),
    rest = s.salary - used,
    col = [c.acc, c.two === c.acc ? c.mut : c.two, c.ink, c.mut, c.line];
  return (
    <Page
      tabs
      title={monthName(m, true)}
      sub="What to buy and how to split"
      right={
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Round name="left" label="Month before" onPress={() => setM(m - 1)} />
          <Round name="right" label="Next month" onPress={() => setM(m + 1)} />
        </View>
      }
    >
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
        <Card main style={{ flex: 1 }}>
          <T size={14} color={c.on}>
            Still to buy
          </T>
          <T b size={27} color={c.on} lines={1}>
            {rs(left)}
          </T>
        </Card>
        <Card style={{ flex: 1 }}>
          <T size={14} dim>
            Spent on products
          </T>
          <T b size={27} lines={1}>
            {rs(spent)}
          </T>
        </Card>
      </View>
      <H>To buy</H>
      {need.length ? (
        <Card pad={0} style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
          {need.map(p => (
            <Row
              key={p.id}
              title={p.name}
              sub={[p.brand, productWords(p, now)].filter(Boolean).join(', ')}
              right={p.price ? rs(p.price) : undefined}
              onPress={() => router.push({ pathname: '/product', params: { id: p.id } })}
              left={
                <Tap
                  role="checkbox"
                  label={`Bought ${p.name}`}
                  on={false}
                  disabled={m !== real}
                  onPress={() => act(`${p.name} bought`, t => buy(t, p.id, now))}
                  style={{ width: 44, alignItems: 'center' }}
                >
                  <View style={{ width: 24, height: 24, borderRadius: r ? 8 : 0, borderWidth: 2, borderColor: c.tint }} />
                </Tap>
              }
            />
          ))}
        </Card>
      ) : s.products.length ? (
        <Card>
          <T dim>Nothing to buy this month.</T>
        </Card>
      ) : (
        <Nothing
          title="Nothing to buy"
          text="Products you need this month will be listed here."
          act="Add a product"
          onPress={() => router.push('/product')}
        />
      )}
      {got.length > 0 && (
        <>
          <H>Bought</H>
          <Card pad={0} style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
            {[...got].reverse().map(b => (
              <Row key={b.id} title={b.name} sub={full(b.day)} right={rs(b.price)} />
            ))}
          </Card>
        </>
      )}
      <H>Salary split</H>
      {s.salary > 0 ? (
        <Tap
          label="Change the salary split"
          onPress={() => setSplit(true)}
          style={{ backgroundColor: c.card, borderRadius: r, padding: 16 }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T b>{rs(s.salary)}</T>
            <Icon name="pen" size={19} color={c.mut} />
          </View>
          <Wipe>
            <View style={{ flexDirection: 'row', gap: 3, height: 16, marginVertical: 12 }}>
              {s.shares
                .filter(x => x.amount)
                .map((x, i) => (
                  <View key={x.id} style={{ flex: x.amount, backgroundColor: col[i % 4], borderRadius: look.r ? 4 : 0 }} />
                ))}
              {rest > 0 && <View style={{ flex: rest, backgroundColor: c.line, borderRadius: look.r ? 4 : 0 }} />}
            </View>
          </Wipe>
          {s.shares.map((x, i) => (
            <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 30 }}>
              <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: col[i % 4] }} />
              <T style={{ flex: 1 }} lines={1}>
                {x.name}
              </T>
              <T b>{rs(x.amount)}</T>
            </View>
          ))}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 30 }}>
            <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: c.line }} />
            <T style={{ flex: 1 }}>{rest < 0 ? 'Too much by' : 'Left over'}</T>
            <T b color={rest < 0 ? c.tint : undefined}>
              {rs(Math.abs(rest))}
            </T>
          </View>
        </Tap>
      ) : (
        <Nothing
          title="No split yet"
          text="Say how each month's salary should be divided. What you spend stays in your money app."
          act="Plan the split"
          onPress={() => setSplit(true)}
        />
      )}
      <Sheet open={split} onClose={() => setSplit(false)} title="Salary split">
        <Split key={String(split)} close={() => setSplit(false)} />
      </Sheet>
    </Page>
  );
}
function Split({ close }: { close: () => void }) {
  const { s } = useApp(),
    [sal, setSal] = useState(s.salary ? String(s.salary) : ''),
    [l, setL] = useState(s.shares.map(x => ({ ...x, t: String(x.amount) }))),
    rest = num(sal) - l.reduce((a, x) => a + num(x.t), 0),
    [err, setErr] = useState('');
  const save = () => {
    if (l.some(x => !x.name.trim() && num(x.t))) return setErr('Give each part a name.');
    const shares: Share[] = l.filter(x => x.name.trim()).map(x => ({ id: x.id, name: x.name.trim(), amount: num(x.t) }));
    quiet(t => ({ ...t, salary: num(sal), shares }));
    close();
  };
  return (
    <>
      <Field label="Monthly salary, ₹" kind="number" value={sal} onChange={setSal} />
      {l.map((x, i) => (
        <View key={x.id} style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
          <View style={{ flex: 1.4 }}>
            <Field
              label={`Part ${i + 1}`}
              value={x.name}
              onChange={name => setL(l.map(y => (y.id === x.id ? { ...y, name } : y)))}
              hint="Name"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="₹" kind="number" value={x.t} onChange={t => setL(l.map(y => (y.id === x.id ? { ...y, t } : y)))} />
          </View>
          <Tap
            label={`Remove part ${i + 1}`}
            onPress={() => setL(l.filter(y => y.id !== x.id))}
            style={{ height: 54, width: 40, alignItems: 'center' }}
          >
            <Icon name="x" size={18} />
          </Tap>
        </View>
      ))}
      <Btn
        small
        kind="soft"
        text="Add a part"
        onPress={() => setL([...l, { id: newId(), name: '', amount: 0, t: '' }])}
        style={{ marginTop: 14 }}
      />
      <T b style={{ marginVertical: 14 }} live>
        {rest < 0 ? `Too much by ${rs(-rest)}` : `Left over: ${rs(rest)}`}
      </T>
      <Err text={err} />
      <Btn text="Save" onPress={save} style={{ marginTop: 8 }} />
    </>
  );
}
