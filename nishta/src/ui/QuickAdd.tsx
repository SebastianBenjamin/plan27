// "Call the bank tomorrow 5 pm" in one line. Used in the small window that a widget opens over the home screen.
import React, { useState } from 'react';
import { View } from 'react-native';
import { saveItem } from '../core/actions';
import { newItem, Sound } from '../core/model';
import { quick, whenWords } from '../core/quick';
import { quiet } from '../store';
import { Btn, Err, Field, T } from './kit';
import { PushPick } from './PushPick';
import { useApp } from './use';
export function QuickAdd({ onDone, onClose }: { onDone: () => void; onClose: () => void }) {
  const { now, c } = useApp(),
    [text, setText] = useState(''),
    [err, setErr] = useState(''),
    [push, setPush] = useState<{ full: boolean; sound: Sound }>({ full: false, sound: 'both' }),
    q = quick(text, now);
  const add = () => {
    if (!q.name) return setErr('Type what you need to do first.');
    quiet(s =>
      saveItem(
        s,
        newItem(q.day, { kind: 'task', name: q.name, rep: { type: 'once' }, time: q.time, remind: !!q.time, ...push, made: now }),
      ),
    );
    onDone();
  };
  return (
    <>
      <Field label="Task" auto value={text} onChange={t => (setText(t), setErr(''))} hint="Call the bank tomorrow 5 pm" onDone={add} />
      <View style={{ minHeight: 30, justifyContent: 'center', marginHorizontal: 4, marginTop: 6 }}>
        <T b live color={c.tint}>
          {q.name ? `${q.name}, ${whenWords(q, now)}` : ' '}
        </T>
      </View>
      {!!q.time && !!q.name && (
        <PushPick
          small
          value={{ push: 'once', ...push }}
          onChange={p => setPush(o => ({ full: p.full ?? o.full, sound: p.sound ?? o.sound }))}
        />
      )}
      <Err text={err} />
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
        <Btn small kind="soft" text="Cancel" onPress={onClose} />
        <Btn small text="Add" onPress={add} style={{ flex: 1 }} />
      </View>
    </>
  );
}
