// The first question about products: what is in use now, and when each one should finish. It can be skipped.
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { BackHandler, View } from 'react-native';
import { saveProduct } from '../core/actions';
import { full } from '../core/dates';
import { newProduct, Product } from '../core/model';
import { allowed, askNotes } from '../core/nudge';
import { goodLink } from '../core/rules';
import { act } from '../store';
import { Btn, Card, Chips, DateRow, Err, Field, Page, Row, T } from '../ui/kit';
import { Bar } from '../ui/motion';
import { useApp } from '../ui/use';
const SPANS: [number, string][] = [
  [7, '1 week'],
  [14, '2 weeks'],
  [30, '1 month'],
  [60, '2 months'],
  [90, '3 months'],
];
export default function Setup() {
  const { s, now, c } = useApp(),
    [list, setList] = useState<Product[]>([]),
    [typed, setTyped] = useState(''),
    [k, setK] = useState(-1),
    [err, setErr] = useState(''),
    p = list[k],
    set = (x: Partial<Product>) => {
      setErr('');
      setList(l => l.map((q, i) => (i === k ? { ...q, ...x } : q)));
    };
  const home = () => {
    router.dismissAll?.();
    router.replace('/');
  };
  const add = () => {
    const n = typed.trim();
    if (!n) return setErr('Type a product first.');
    if ([...list, ...s.products].some(x => x.name.toLowerCase() === n.toLowerCase())) return setErr('It is already there.');
    setList([...list, newProduct({ name: n, open: now })]);
    setTyped('');
    setErr('');
  };
  const back = () => {
    setErr('');
    if (k >= 0) setK(k - 1);
    else home();
  };
  useEffect(() => {
    const l = BackHandler.addEventListener('hardwareBackPress', () => (back(), true));
    return () => l.remove();
  });
  const next = () => {
    if (k < 0) {
      let l = list;
      if (typed.trim()) {
        l = [...list, newProduct({ name: typed.trim(), open: now })];
        setList(l);
        setTyped('');
      }
      return l.length ? setK(0) : home();
    }
    if (p && p.link.trim() && !goodLink(p.link)) return setErr('The link does not look right. It should start with https://');
    if (k < list.length) return setK(k + 1);
    act(list.length === 1 ? 'Product saved' : 'Products saved', t =>
      list.reduce((a, x) => saveProduct(a, { ...x, link: x.link.trim(), brand: x.brand.trim() }), t),
    );
    if (!allowed().notes) void askNotes();
    home();
  };
  return (
    <Page
      onBack={back}
      title="Products"
      sub={k < 0 ? 'You can skip this' : k < list.length ? `${k + 1} of ${list.length}` : 'Last check'}
      foot={
        <>
          <Err text={err} />
          <View style={{ height: err ? 10 : 0 }} />
          <Btn
            text={k < 0 ? (list.length || typed.trim() ? 'Next' : 'Skip for now') : k < list.length ? 'Next' : 'Open my day'}
            onPress={next}
          />
        </>
      }
    >
      <View style={{ height: 8, borderRadius: 4, backgroundColor: c.line, marginTop: 14 }}>
        <Bar part={k < 0 ? 0.08 : 0.15 + (0.85 * (k + 1)) / (list.length + 1)} color={c.acc} height={8} r={4} />
      </View>
      {k < 0 ? (
        <>
          <T b size={29} style={{ marginTop: 20 }} head>
            What are you using now?
          </T>
          <T dim style={{ marginTop: 6 }}>
            Add creams, shampoo or anything that runs out.
          </T>
          <Field label="Product" value={typed} onChange={t => (setTyped(t), setErr(''))} hint="Type a product" onDone={add} />
          <Btn small kind="soft" text="Add" onPress={add} style={{ marginTop: 10 }} />
          {list.length > 0 && (
            <Card pad={0} style={{ paddingHorizontal: 16, marginTop: 14 }}>
              {list.map(x => (
                <Row
                  key={x.id}
                  title={x.name}
                  right={<Btn small kind="plain" text="Remove" onPress={() => setList(list.filter(y => y.id !== x.id))} />}
                />
              ))}
            </Card>
          )}
        </>
      ) : p ? (
        <>
          <T b size={29} style={{ marginTop: 20 }} head>
            When will your {p.name.toLowerCase()} finish?
          </T>
          <Field label="Which one do you use?" value={p.brand} onChange={brand => set({ brand })} hint="Brand and size" />
          <Field
            label="Link to buy it again, optional"
            kind="url"
            value={p.link}
            onChange={link => set({ link })}
            hint="Paste the product link"
          />
          <T dim size={14} style={{ marginTop: 18, marginBottom: 8, marginHorizontal: 4 }}>
            About how long will it last?
          </T>
          <Chips items={SPANS} value={p.finish === undefined ? undefined : p.finish - now} onChange={d => set({ finish: now + d })} />
          <View style={{ marginTop: 12 }}>
            <DateRow title="Or pick the date" value={p.finish} min={now} onChange={finish => set({ finish })} none />
          </View>
          <Card main style={{ marginTop: 14 }}>
            <T size={14} color={c.on}>
              {p.finish === undefined ? 'No date, so no reminder' : 'I will remind you on'}
            </T>
            <T b size={25} color={c.on} live>
              {p.finish === undefined ? 'You can add it later' : full(p.finish)}
            </T>
          </Card>
        </>
      ) : (
        <>
          <T b size={29} style={{ marginTop: 20 }} head>
            Your products are set
          </T>
          <T dim style={{ marginTop: 6 }}>
            You can add or change products any time in Plan.
          </T>
          <Card pad={0} style={{ paddingHorizontal: 16, marginTop: 16 }}>
            {[...list]
              .sort((a, b) => (a.finish ?? 9e9) - (b.finish ?? 9e9))
              .map(x => (
                <Row key={x.id} title={x.name} right={x.finish === undefined ? 'No date' : full(x.finish)} />
              ))}
          </Card>
        </>
      )}
    </Page>
  );
}
