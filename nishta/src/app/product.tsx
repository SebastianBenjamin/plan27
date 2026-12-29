import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { dropProduct, saveProduct } from '../core/actions';
import { monthName, monthOf } from '../core/dates';
import { newProduct, Product } from '../core/model';
import { allowed, askNotes } from '../core/nudge';
import { goodLink } from '../core/rules';
import { act } from '../store';
import { Btn, Card, Chips, DateRow, Err, Field, goBack, Label, Page, Sure, SwitchRow, T } from '../ui/kit';
import { useApp } from '../ui/use';
export const LASTS: [number, string][] = [
  [14, '2 weeks'],
  [30, '1 month'],
  [60, '2 months'],
  [90, '3 months'],
  [180, '6 months'],
  [0, 'One-time buy'],
];
export default function ProductForm() {
  const q = useLocalSearchParams<{ id?: string }>(),
    { s, now } = useApp(),
    old = s.products.find(p => p.id === q.id),
    [p, setP] = useState<Product>(() => old ?? newProduct({ open: now, finish: now + 60 })),
    [price, setPrice] = useState(old?.price ? String(old.price) : ''),
    [err, setErr] = useState(''),
    set = (x: Partial<Product>) => {
      setP(o => ({ ...o, ...x }));
      setErr('');
    },
    types = [...new Set(s.products.map(x => x.type).filter(Boolean))].sort(),
    m = monthOf(now),
    link = p.link.trim();
  const save = () => {
    if (!p.name.trim()) return setErr('Give it a name first.');
    if (link && !goodLink(link)) return setErr('The link does not look right. It should start with https://');
    const n: Product = {
      ...p,
      name: p.name.trim(),
      type: p.type.trim(),
      brand: p.brand.trim(),
      store: p.store.trim(),
      link,
      price: Math.max(0, Number(price.replace(/[^0-9.]/g, '')) || 0),
      open: p.have ? (p.open ?? now) : undefined,
      finish: p.have && p.days ? p.finish : undefined,
      spare: p.have ? p.spare : 0,
      buy: p.have ? undefined : (p.buy ?? m),
      ask: p.have ? undefined : p.ask,
    };
    act(old ? `${n.name} saved` : `${n.name} added`, t => ({ ...saveProduct(t, n), ready: true }));
    if (n.remind && !allowed().notes) void askNotes();
    goBack();
  };
  return (
    <Page back title={old ? 'Edit product' : 'New product'} foot={<Btn text="Save" onPress={save} />}>
      <Field label="Item" value={p.name} onChange={name => set({ name })} hint="Type a product" auto={!old} />
      <Field label="Brand and size" value={p.brand} onChange={brand => set({ brand })} hint="Which one do you use?" />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Field label="Price, ₹" kind="number" value={price} onChange={setPrice} />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Store" value={p.store} onChange={store => set({ store })} />
        </View>
      </View>
      <Field label="Link to buy it" kind="url" value={p.link} onChange={l => set({ link: l })} hint="Paste the product link" />
      <T dim size={13} style={{ marginTop: 6, marginHorizontal: 4 }}>
        {!link
          ? 'Copy it from any shop app or website.'
          : goodLink(link)
            ? 'The product will open this page.'
            : 'This does not look like a full link yet.'}
      </T>
      <Field label="Type, optional" value={p.type} onChange={type => set({ type })} hint="For your own groups, such as Face" />
      {types.length > 0 && (
        <View style={{ marginTop: 10 }}>
          <Chips items={types.map(t => [t, t])} value={p.type} onChange={type => set({ type })} />
        </View>
      )}
      <Label>One pack lasts</Label>
      <Chips
        items={LASTS.some(l => l[0] === p.days) ? LASTS : [[p.days, `${p.days} days`], ...LASTS]}
        value={p.days}
        onChange={days => set({ days, ...(old?.finish ? {} : { finish: (p.open ?? now) + days }) })}
      />
      <Card pad={0} style={{ paddingHorizontal: 16, paddingVertical: 4, marginTop: 18 }}>
        <SwitchRow
          title="I have it now"
          sub="Off puts it on your buying list"
          on={p.have}
          onChange={have => set({ have, ...(have && p.finish === undefined && p.days ? { finish: now + p.days } : {}) })}
        />
        <SwitchRow title="Remind me" sub="On the day it should finish" on={p.remind} onChange={remind => set({ remind })} />
        {p.remind && p.days > 0 && (
          <SwitchRow title="Also 3 days before" sub="For things you order online" on={p.early} onChange={early => set({ early })} />
        )}
        {old && <SwitchRow title="I use this" sub="Off hides it but keeps its history" on={p.on} onChange={on => set({ on })} />}
      </Card>
      {p.have ? (
        p.days > 0 && (
          <View style={{ marginTop: 12 }}>
            <DateRow title="Should finish on" value={p.finish} onChange={finish => set({ finish })} none />
          </View>
        )
      ) : (
        <>
          <Label>Buy it in</Label>
          <Chips
            items={[0, 1, 2, 3, 4, 5].map(k => [m + k, monthName(m + k)] as [number, string])}
            value={Math.max(m, p.buy ?? m)}
            onChange={b => set({ buy: b })}
          />
        </>
      )}
      <Err text={err} />
      {old && (
        <View style={{ marginTop: 14 }}>
          <Sure
            text="Delete product"
            onPress={() => {
              act(`${old.name} deleted`, t => dropProduct(t, old.id));
              goBack();
            }}
          />
        </View>
      )}
    </Page>
  );
}
