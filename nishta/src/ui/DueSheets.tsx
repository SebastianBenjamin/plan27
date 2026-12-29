// What opens for one habit or task: a note, done, skip, move or change. Today and the calendar use the same.
import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { putOff, setMark, skip } from '../core/actions';
import { Day, full, WEEKDAY, weekday } from '../core/dates';
import { WHYS } from '../core/model';
import { Due } from '../core/rules';
import { act } from '../store';
import { Btn, Chips, Field, Sheet } from './kit';
import { useApp } from './use';
export type Ask = { kind: 'skip' | 'late' | 'more'; x: Due; d: Day } | null;
export function DueSheets({ ask, setAsk }: { ask: Ask; setAsk: (a: Ask) => void }) {
  const { now } = useApp(),
    m = ask?.x,
    d = ask?.d ?? now,
    close = () => setAsk(null);
  return (
    <>
      <Sheet open={ask?.kind === 'skip'} onClose={close} title="Why are you skipping?" sub="Your Sunday reset uses this to fix the plan.">
        <Chips
          items={WHYS.map(w => [w, w])}
          value={undefined}
          onChange={w => {
            act(`Skipped: ${w.toLowerCase()}`, t => skip(t, d, m!.item.id, w, now));
            close();
          }}
        />
        <Btn
          small
          kind="soft"
          text={d === now ? 'Do it tomorrow instead' : 'Do it the day after instead'}
          style={{ marginTop: 14 }}
          onPress={() => {
            act(`${m!.item.name} moved to ${d === now ? 'tomorrow' : WEEKDAY[weekday(d + 1)]}`, t => putOff(t, d, m!.item.id));
            close();
          }}
        />
      </Sheet>
      <Sheet
        open={ask?.kind === 'more'}
        onClose={close}
        title={m?.item.name ?? ''}
        sub={m ? [d === now ? '' : `${WEEKDAY[weekday(d)]} ${full(d)}`, m.item.time ?? '', m.item.note].filter(Boolean).join(', ') : ''}
      >
        {m && <More key={m.item.id + d} x={m} d={d} close={close} onSkip={() => setAsk({ kind: 'skip', x: m, d })} />}
      </Sheet>
    </>
  );
}
function More({ x, d, close, onSkip }: { x: Due; d: Day; close: () => void; onSkip: () => void }) {
  const { s, now } = useApp(),
    mk = s.log[d]?.[x.item.id],
    [note, setNote] = useState(mk?.note ?? '');
  return (
    <>
      {d <= now && <Field label="Note for this day" value={note} onChange={setNote} lines={2} hint="How did it go?" />}
      <View style={{ gap: 10, marginTop: 14 }}>
        {d <= now && (
          <Btn
            small
            text={mk?.s === 'done' ? 'Save the note' : 'Mark done'}
            onPress={() => {
              act(mk?.s === 'done' ? 'Note saved' : `${x.item.name} done`, t =>
                setMark(t, d, x.item.id, { s: 'done', note: note.trim() || undefined }, now),
              );
              close();
            }}
          />
        )}
        {mk && (
          <Btn
            small
            kind="soft"
            text="Open it again"
            onPress={() => {
              act(`${x.item.name} is open again`, t => setMark(t, d, x.item.id, null, now));
              close();
            }}
          />
        )}
        {!mk && <Btn small kind="soft" text="Skip or move" onPress={onSkip} />}
        <Btn
          small
          kind="soft"
          text="Change it"
          onPress={() => {
            close();
            router.push({ pathname: '/item', params: { id: x.item.id } });
          }}
        />
      </View>
    </>
  );
}
