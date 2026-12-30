// "Call the bank tomorrow 5 pm" in one line, or with the buttons for the day and the time. Used in the small window that a widget opens.
import React, { useState } from 'react';
import { Keyboard, ScrollView, useWindowDimensions, View } from 'react-native';
import { saveItem } from '../core/actions';
import { Day, mins, short, WEEK, weekday } from '../core/dates';
import { newItem, Sound } from '../core/model';
import { askNotes } from '../core/nudge';
import { quick, whenWords } from '../core/quick';
import { newNote, saveNote, textBlock } from '../core/pages';
import { quiet } from '../store';
import { Btn, Err, Field, Icon, Seg, T, Tap, WhenPick } from './kit';
import { PushPick, pushWords } from './PushPick';
import { useApp } from './use';
export function QuickAdd({ onDone, onClose }: { onDone: () => void; onClose: () => void }) {
  const { now, minute, c, r } = useApp(),
    tall = useWindowDimensions().height,
    [kind, setKind] = useState<'task' | 'reminder' | 'note'>('task'),
    [text, setText] = useState(''),
    [err, setErr] = useState(''),
    // What was picked with a button counts more than what was typed.
    [day, setDay] = useState<Day>(),
    [time, setTime] = useState<string | null>(),
    [ways, setWays] = useState(false),
    [push, setPush] = useState<{ full: boolean; sound: Sound }>({ full: false, sound: 'both' }),
    q = quick(text, now),
    d = day ?? q.day,
    t = time === undefined ? q.time : (time ?? undefined);
  const add = () => {
    if (kind === 'note') {
      // Exactly as it was typed: a time in a note is only a word
      if (!text.trim()) return setErr('Write something first.');
      quiet(s => saveNote(s, newNote({ blocks: [textBlock(text.trim())] })));
      return onDone();
    }
    if (!q.name) return setErr('Type what it is first.');
    if (kind === 'reminder' && !t) return setErr('Pick a time for the reminder.');
    if (t && d === now && mins(t)! <= minute) return setErr(`${t} is already over today. Pick another time or day.`);
    quiet(s => saveItem(s, newItem(d, { kind, name: q.name, rep: { type: 'once' }, time: t, remind: !!t, ...push, made: now })));
    if (t) void askNotes().finally(onDone);
    else onDone();
  };
  const clear = () => setErr('');
  return (
    <>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        style={{ maxHeight: tall * (ways ? 0.6 : 0.42), flexGrow: 0 }}
      >
        <Seg
          style={{ marginTop: 12 }}
          items={[
            ['task', 'Task'],
            ['reminder', 'Reminder'],
            ['note', 'Note'],
          ]}
          value={kind}
          onChange={k => (setKind(k), clear())}
        />
        <Field
          label={kind === 'task' ? 'Task' : kind === 'note' ? 'Note' : 'Remind me to'}
          lines={kind === 'note' ? 4 : undefined}
          auto
          value={text}
          onChange={x => (setText(x), clear())}
          hint={kind === 'note' ? 'It is kept under Write, Notes' : 'Call the bank tomorrow 5 pm'}
          onDone={add}
        />
        {kind !== 'note' && (
          <WhenPick
            day={d}
            time={t}
            min={now}
            dayText={d === now ? 'Today' : d === now + 1 ? 'Tomorrow' : `${WEEK[weekday(d)]}, ${short(d)}`}
            onDay={x => (setDay(x), clear())}
            onTime={x => (setTime(x ?? null), clear())}
          />
        )}
        {kind !== 'note' && !!q.name && (q.dated || !!q.time) && (
          <T dim live size={13.5} style={{ marginTop: 8, marginHorizontal: 4 }}>
            {q.name}, {whenWords({ day: d, time: t }, now)}
          </T>
        )}
        {kind !== 'note' &&
          !!t &&
          (ways ? (
            <PushPick
              small
              value={{ push: 'once', ...push }}
              onChange={p => setPush(o => ({ full: p.full ?? o.full, sound: p.sound ?? o.sound }))}
            />
          ) : (
            <Tap
              label={`How it reminds you: ${pushWords({ push: 'once', ...push })}. Change it`}
              onPress={() => (Keyboard.dismiss(), setWays(true))}
              style={{
                minHeight: 50,
                marginTop: 8,
                borderRadius: Math.min(r, 20),
                backgroundColor: c.card,
                paddingHorizontal: 14,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'flex-start',
                gap: 8,
              }}
            >
              <Icon name="bell" size={20} color={c.tint} />
              <T b size={14.5} style={{ flex: 1 }} lines={1}>
                {pushWords({ push: 'once', ...push }).replace(/^./, x => x.toUpperCase())}
              </T>
              <Icon name="down" size={18} color={c.mut} />
            </Tap>
          ))}
      </ScrollView>
      <Err text={err} />
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        <Btn small kind="soft" text="Cancel" onPress={onClose} />
        <Btn small text="Add" onPress={add} style={{ flex: 1 }} />
      </View>
    </>
  );
}
