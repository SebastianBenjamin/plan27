import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { AppState, View } from 'react-native';
import { full, fullYear, plural } from '../core/dates';
import type { Item } from '../core/model';
import { copyText, pasteText, pickText, takeShared } from '../core/nudge';
import { itemWords, phaseName } from '../core/rules';
import { addShared, howTo, Incoming, readShared, twins } from '../core/share';
import { act, load, say } from '../store';
import { Btn, Card, Err, H, Page, Row, T } from '../ui/kit';
import { startNote } from '../book';
import { textBlock } from '../core/pages';
import { pushWords } from '../ui/PushPick';
import { useApp } from '../ui/use';
export default function Import() {
  const { s, now, c } = useApp(),
    [x, setX] = useState<Incoming | null>(null),
    [err, setErr] = useState(''),
    // Text that is no plan can still be a note
    [text, setText] = useState('');
  const read = (t: string) => {
      const r = readShared(t, now);
      if (typeof r === 'string') {
        setX(null);
        setErr(r);
        setText(t.trim());
      } else {
        setX(r);
        setErr('');
        setText('');
      }
    },
    // Text that was shared to Nishta from another app
    look = useCallback(() => {
      const t = takeShared();
      if (t) read(t);
    }, [now]);
  useFocusEffect(look);
  useEffect(() => {
    const a = AppState.addEventListener('change', k => k === 'active' && look());
    return () => a.remove();
  }, [look]);
  const add = () => {
    if (!x) return;
    const r = addShared(load(), x, now);
    if (typeof r === 'string') return setErr(r);
    act(x.plan ? `${x.plan.name} added` : `${plural(x.items.length, 'item')} added`, () => r);
    router.dismissAll?.();
    router.replace(x.plan ? '/plan' : '/calendar');
  };
  const dup = x && twins(s, x),
    words = (i: Item) =>
      [
        i.rep.type === 'once' ? `${full(i.start)}${i.time ? `, ${i.time}` : ''}` : itemWords(i),
        i.must ? 'must-do' : '',
        x?.plan?.phases.length && i.plan ? `from ${phaseName(x.plan, i.phase)}` : '',
        i.remind ? pushWords(i) : 'no reminder',
      ]
        .filter(Boolean)
        .join(', ');
  return (
    <Page
      back
      title="Import a plan"
      sub={x ? 'Check it, then add it' : 'Also habits, tasks and reminders'}
      foot={
        x ? (
          <View style={{ gap: 10 }}>
            <Btn text={x.plan ? 'Add this plan' : `Add ${plural(x.items.length, 'item')}`} onPress={add} />
            <Btn small kind="soft" text="Not this" onPress={() => (setX(null), setErr(''))} />
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {!!text && (
              <Btn
                text="Keep it as a note"
                onPress={() => {
                  router.replace({ pathname: '/page', params: { id: startNote({ blocks: [textBlock(text)] }) } });
                  say(text.length >= 200_000 ? 'Kept as a note. It was very long, so the end was cut off.' : 'Kept as a note');
                }}
              />
            )}
            <Btn kind={text ? 'soft' : 'main'} text="Paste" onPress={() => read(pasteText())} />
            <Btn kind="soft" text="Choose a file" onPress={() => void pickText().then(t => t && read(t))} />
          </View>
        )
      }
    >
      <Err text={err} />
      {!x && (
        <>
          <T style={{ marginTop: 10 }}>
            Copy the text of a plan and tap Paste, or choose its file. You can also share it to Nishta from another app. You see everything
            before it is added.
          </T>
          <Card style={{ marginTop: 18 }}>
            <T b size={16}>
              Let an AI write it
            </T>
            <T dim style={{ marginTop: 6 }}>
              Copy these instructions and send them to the AI once, or save them in its settings. Then ask, for example, "Add gym on Monday
              and Thursday at 6:30 pm to Nishta".
            </T>
            <Btn
              small
              kind="soft"
              text="Copy the instructions"
              onPress={() => (copyText(howTo(now)), say('Copied. Paste it to your AI.'))}
              style={{ marginTop: 14, backgroundColor: c.line }}
            />
          </Card>
        </>
      )}
      {x && (
        <>
          {dup && (dup.plan || dup.items > 0) && (
            <Err
              text={
                dup.plan
                  ? `You already have a plan called ${x.plan!.name}. This adds a second one.`
                  : `You already have ${plural(dup.items, 'of these item').replace(/s$/, '')}. ${dup.items === 1 ? 'It' : 'They'} would be added again.`
              }
            />
          )}
          {x.plan && (
            <Card main style={{ marginTop: 14 }}>
              <T b size={22} color={c.on}>
                {x.plan.name}
              </T>
              {!!x.plan.why && (
                <T color={c.on} style={{ marginTop: 4 }}>
                  {x.plan.why}
                </T>
              )}
              <T color={c.on} style={{ marginTop: 8 }}>
                {fullYear(x.plan.start)}
                {x.plan.end === undefined ? ', no end date' : ` to ${fullYear(x.plan.end)}`}
              </T>
              {x.plan.phases.length > 0 && (
                <T color={c.on}>{x.plan.phases.map((p, i) => `${phaseName(x.plan!, i)}, ${plural(p.weeks, 'week')}`).join('; ')}</T>
              )}
            </Card>
          )}
          {x.notes.map(n => (
            <Err key={n} text={n} />
          ))}
          <H right={String(x.items.length)}>What it adds</H>
          <Card pad={0} style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
            {x.items.map(i => (
              <Row key={i.id} title={i.name} sub={words(i)} />
            ))}
          </Card>
        </>
      )}
    </Page>
  );
}
