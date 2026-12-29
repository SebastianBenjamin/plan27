import { router } from 'expo-router';
import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { buy, unbuy } from '../core/actions';
import { monthName, monthOf, plural } from '../core/dates';
import { goodLink, lastsFor, productWords, spanWords, toBuy } from '../core/rules';
import { act, say } from '../store';
import { Btn, Card, Chips, Icon, Nothing, T, Tap } from './kit';
import { useApp } from './use';
export const rs = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
export const openLink = (l: string) => void Linking.openURL(l.trim()).catch(() => say('This link could not be opened'));
export function Products() {
  const { s, now, c, r } = useApp(),
    [type, setType] = useState(''),
    [open, setOpen] = useState(''),
    m = monthOf(now),
    need = toBuy(s, m),
    types = [...new Set(s.products.map(p => p.type).filter(Boolean))].sort(),
    list = s.products
      .filter(p => !type || !types.includes(type) || p.type === type)
      .sort(
        (a, b) =>
          Number(b.on) - Number(a.on) ||
          Number(a.have) - Number(b.have) ||
          (a.finish ?? 9e9) - (b.finish ?? 9e9) ||
          a.name.localeCompare(b.name),
      );
  if (!s.products.length)
    return (
      <Nothing
        title="No products yet"
        text="Add creams, shampoo or anything that runs out. You get a reminder on the day it should finish."
        act="Add a product"
        onPress={() => router.push('/product')}
      />
    );
  return (
    <>
      {need.length > 0 && (
        <Card main style={{ marginTop: 16, flexDirection: 'row', alignItems: 'flex-end' }}>
          <View style={{ flex: 1 }}>
            <T size={14} color={c.on}>
              To buy in {monthName(m)}
            </T>
            <T b size={30} color={c.on}>
              {rs(need.reduce((a, p) => a + p.price, 0))}
            </T>
          </View>
          <T b color={c.on} style={{ paddingBottom: 6 }}>
            {plural(need.length, 'item')}
          </T>
        </Card>
      )}
      {types.length > 1 && (
        <View style={{ marginTop: 14 }}>
          <Chips
            items={[['', 'All'], ...types.map(t => [t, t] as [string, string])]}
            value={types.includes(type) ? type : ''}
            onChange={setType}
          />
        </View>
      )}
      <Card pad={0} style={{ marginTop: 14, overflow: 'hidden' }}>
        {list.map(p => {
          const on = open === p.id;
          return (
            <View
              key={p.id}
              style={{ paddingLeft: 16, paddingRight: 6, backgroundColor: on ? c.line : undefined, opacity: p.on ? 1 : 0.6 }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Tap
                  label={`${p.name}, ${productWords(p, now)}`}
                  on={on}
                  onPress={() => setOpen(on ? '' : p.id)}
                  style={{ flex: 1, minHeight: 64 }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <T b>{p.name}</T>
                      <T size={13} color={p.on && !p.have ? c.tint : c.mut}>
                        {p.on ? productWords(p, now) : 'Not used now'}
                      </T>
                    </View>
                    {p.price > 0 && <T b>{rs(p.price)}</T>}
                  </View>
                </Tap>
                <Tap
                  label={`Edit ${p.name}`}
                  onPress={() => router.push({ pathname: '/product', params: { id: p.id } })}
                  style={{ width: 44, alignItems: 'center' }}
                >
                  <Icon name="pen" size={19} color={c.mut} />
                </Tap>
              </View>
              {on && (
                <View style={{ paddingBottom: 14, paddingRight: 8 }}>
                  {!!p.brand && <T size={14}>{p.brand}</T>}
                  <T size={14} dim>
                    {p.days
                      ? `One pack lasts about ${spanWords(lastsFor(p))}${p.uses.length ? ', from what you used' : ''}`
                      : 'One-time buy'}
                  </T>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
                    {p.have && p.days > 0 && (
                      <Btn small text="Finished?" onPress={() => router.push({ pathname: '/finish', params: { id: p.id } })} />
                    )}
                    <Btn
                      small
                      kind={p.have ? 'soft' : 'main'}
                      text={p.have ? (p.days ? 'Bought early' : 'Bought again') : 'Bought'}
                      onPress={() => act(p.have ? `Spare ${p.name} saved` : `${p.name} bought`, t => buy(t, p.id, now))}
                    />
                    {p.spare > 0 && (
                      <Btn small kind="soft" text="Remove the spare" onPress={() => act('Spare removed', t => unbuy(t, p.id))} />
                    )}
                    {goodLink(p.link) ? (
                      <Btn small kind="soft" text={`Open ${p.store || 'link'}`} onPress={() => openLink(p.link)} />
                    ) : (
                      <Btn
                        small
                        kind="soft"
                        text="Add a link"
                        onPress={() => router.push({ pathname: '/product', params: { id: p.id } })}
                      />
                    )}
                  </View>
                </View>
              )}
            </View>
          );
        })}
      </Card>
      <View style={{ height: r ? 0 : 1 }} />
    </>
  );
}
