// A new note: empty, or with something in it already.
import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { startNote } from '../book';
import { Block, fresh, KINDS, saidOf } from '../core/pages';
import { act } from '../store';
import type { IconName } from '../ui/icons';
import { Btn, Card, H, Icon, Page, T, Tap, TickBox } from '../ui/kit';
import { useApp } from '../ui/use';
type One = { id: string; name: string; title: string; icon: IconName; says: string[]; list: boolean; make: () => Block[] };
export default function ReadyPage() {
  const { s, c, r } = useApp(),
    all: One[] = [
      ...s.mine.map(m => ({
        id: m.id,
        name: m.name,
        title: m.name,
        icon: 'list' as IconName,
        says: m.blocks.flatMap(b => (b.k === 'list' ? b.items.map(i => i.t) : [saidOf(b)])),
        list: m.blocks.some(b => b.k === 'list'),
        make: () => fresh(m.blocks),
      })),
      ...KINDS.map(k => ({ ...k, id: k.name })),
    ],
    [on, setOn] = useState(''),
    x = all.find(k => k.id === on);
  const begin = (title = '', blocks: Block[] = []) =>
    router.replace({ pathname: '/page', params: { id: startNote({ title, blocks }), from: 'new' } });
  return (
    <Page
      back
      title="New note"
      sub="Start empty, or from a ready-made one"
      foot={x ? <Btn text={`Use ${x.name}`} onPress={() => begin(x.title, x.make())} /> : undefined}
    >
      <Tap
        label="Empty note"
        onPress={() => begin()}
        style={{ minHeight: 64, backgroundColor: c.acc, borderRadius: r, paddingHorizontal: 18, marginTop: 12 }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Icon name="plus" size={24} color={c.on} />
          <T b size={16.5} color={c.on}>
            Empty note
          </T>
        </View>
      </Tap>
      <H>Ready-made</H>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {all.map(k => (
          <Tap
            key={k.id}
            label={k.name}
            on={k.id === on}
            onPress={() => setOn(k.id === on ? '' : k.id)}
            style={{
              width: '31.5%',
              flexGrow: 1,
              minHeight: 84,
              borderRadius: Math.min(r, 18),
              backgroundColor: k.id === on ? c.ink : c.card,
              padding: 12,
              justifyContent: 'space-between',
            }}
          >
            <Icon name={k.icon} size={24} color={k.id === on ? c.bg : c.tint} />
            <T b size={14.5} lines={2} color={k.id === on ? c.bg : c.ink} style={{ marginTop: 8 }}>
              {k.name}
            </T>
          </Tap>
        ))}
      </View>
      {x && (
        <Card key={x.id} style={{ marginTop: 14 }}>
          <T b size={20} style={{ marginBottom: 6 }}>
            {x.title}
          </T>
          {x.says.slice(0, 12).map((t, i) => (
            <View
              key={i}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 38, borderTopWidth: 1, borderColor: c.line }}
            >
              {x.list ? (
                <TickBox on={false} size={20} />
              ) : (
                <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: c.tint }} />
              )}
              <T style={{ flex: 1 }}>{t}</T>
            </View>
          ))}
          {s.mine.some(m => m.id === x.id) && (
            <Btn
              small
              kind="warn"
              text="Delete this ready-made note"
              onPress={() => {
                const m = s.mine.find(y => y.id === x.id)!;
                setOn('');
                act(
                  `${m.name} deleted`,
                  t => ({ ...t, mine: t.mine.filter(y => y.id !== m.id) }),
                  t => ({ ...t, mine: [...t.mine, m] }),
                );
              }}
            />
          )}
        </Card>
      )}
      <T dim size={13.5} style={{ textAlign: 'center', marginTop: 16 }}>
        Any note of yours can become a ready-made one: open it and tap "Keep as ready-made".
      </T>
    </Page>
  );
}
