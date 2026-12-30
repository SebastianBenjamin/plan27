// One page of the journal, or one note. It saves by itself.
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';
import { change, closeDoc, deleteDoc, enter, flush, lockNote, openDay, openNote, peek, startNote, useBook } from '../book';
import { Day, full, utc, WEEK, WEEKDAY, weekday } from '../core/dates';
import { newId } from '../core/model';
import { vault } from '../core/nudge';
import { Block, Did, didOf, fresh, isEmpty, linesOf, taskName } from '../core/pages';
import { quick } from '../core/quick';
import { dayList, shownAt } from '../core/rules';
import { act, load, quiet, say } from '../store';
import { AddBar, useAdder } from '../ui/AddTo';
import { Gate, useSecret } from '../ui/Gate';
import { MakeVault, Unlock } from '../ui/Lock';
import { Btn, Card, Field, goBack, Icon, Nothing, Page, Sheet, T, Tap } from '../ui/kit';
import { BlockMenu, BlockView, MoodPick } from '../ui/Pages';
import type { IconName } from '../ui/icons';
import { useApp } from '../ui/use';
export const didOn = (day: Day): Did[] => {
  const s = load();
  return dayList(s, day, day)
    .filter(x => x.mark)
    .map(x => ({
      id: x.item.id,
      ...(x.item.hidden ? { own: true } : {}),
      name: x.item.name,
      at: shownAt(s, x, day),
      done: x.mark!.s === 'done',
      why: x.mark!.why,
    }));
};
type Q = { day?: string; id?: string; from?: string };
// A widget can ask for today while another day is open
export default function PageOf() {
  const q = useLocalSearchParams<Q>();
  return <PagePage key={`${q.day}/${q.id}/${q.from}`} q={q} />;
}
function PagePage({ q }: { q: Q }) {
  const { s, now } = useApp(),
    { open, doc } = useBook(),
    // The day it was opened for, also after midnight
    [day] = useState<Day | undefined>(() => (q.id || q.from === 'new' ? undefined : q.day ? Number(q.day) : now)),
    [id, setId] = useState(q.id ?? ''),
    note = s.notes.find(n => n.id === id),
    shut = day !== undefined || !!note?.lock,
    ok = !shut || open;
  useSecret(shut);
  useEffect(() => {
    if (!ok) return;
    if (day !== undefined) openDay(day);
    else if (id) openNote(id);
    else setId(startNote());
  }, [ok, id]);
  const key = day !== undefined ? `j-${day}` : id;
  useEffect(() => () => closeDoc(key), [key]);
  useFocusEffect(
    useCallback(() => {
      // Another page was opened on top of this one
      const d = peek().doc;
      if (ok && d && d.key !== key) day !== undefined ? openDay(day) : id && openNote(id);
      return flush;
    }, [ok, key]),
  );
  if (day !== undefined && (day > now || !Number.isFinite(day)) && !(open && doc?.day === day && !doc.fresh))
    return (
      <Page back title="Journal">
        <Nothing
          title="Not yet"
          text="You can write about a day once it is there."
          act="Write about today"
          onPress={() => router.replace('/page')}
        />
      </Page>
    );
  if (!ok)
    return (
      <Page back title={day === undefined ? 'Note' : `${WEEKDAY[weekday(day)]} ${full(day)}`}>
        <Gate what={day === undefined ? 'This note' : 'Your journal'}>{null}</Gate>
      </Page>
    );
  if (!doc || doc.key !== key)
    return (
      <Page back title="Note">
        {!!id && !note && <T style={{ marginTop: 20 }}>This note is not there any more.</T>}
      </Page>
    );
  return <Editor key={key} day={day} pin={!!note?.pin} />;
}
function Editor({ day, pin }: { day?: Day; pin: boolean }) {
  const { s, c, look, now } = useApp(),
    { doc: d0, open } = useBook(),
    doc = d0!,
    a = useAdder(day !== undefined),
    [menu, setMenu] = useState<Block | null>(null),
    [sheet, setSheet] = useState<'' | 'task' | 'mine'>(''),
    [name, setName] = useState(''),
    [key, setKey] = useState(false),
    did = day === undefined ? [] : didOf(doc.did, didOn(day), k => s.items.some(i => i.id === k)),
    lines = linesOf(doc),
    empty = doc.blocks.every(isEmpty),
    solo = doc.blocks.length === 1;
  const keep = () => {
    flush();
    if (!load().notes.some(n => n.id === doc.id)) return void say('Write something first');
    const on = !pin;
    quiet(t => ({ ...t, notes: t.notes.map(n => (n.id === doc.id ? { ...n, pin: on ? Date.now() : undefined } : n)) }));
    say(on ? 'Pinned. It is on top of your notes and on the Note widget.' : 'Not pinned any more');
  };
  const lock = async () => {
    // Locking needs the key, so the PIN comes first
    if (!open) return setKey(true);
    return lockNow();
  };
  const lockNow = async () => {
    const was = pin,
      bad = await lockNote(!doc.lock);
    say(
      bad ||
        (doc.lock
          ? 'The note is open for everyone who has your phone'
          : was
            ? 'Locked. It is not pinned any more.'
            : 'Locked with your vault PIN'),
    );
  };
  return (
    <Page
      back
      title={day !== undefined ? `${WEEK[weekday(day)]} ${full(day)}` : 'Note'}
      sub={`${day !== undefined && utc(day).getUTCFullYear() !== utc(now).getUTCFullYear() ? utc(day).getUTCFullYear() + ', s' : doc.lock && day === undefined ? 'Locked, s' : 'S'}aves by itself`}
      right={
        <>
          <Btn small text="Done" onPress={goBack} style={{ minHeight: 44 }} />
        </>
      }
      foot={<AddBar a={a} />}
    >
      {day !== undefined ? (
        <View style={{ marginTop: 6, marginBottom: 6 }}>
          <MoodPick value={doc.mood} onChange={mood => change(d => ({ ...d, mood }))} />
        </View>
      ) : (
        <TextInput
          accessibilityLabel="Title"
          value={doc.title}
          onChangeText={title => change(d => ({ ...d, title }))}
          placeholder="Title"
          placeholderTextColor={c.mut}
          multiline
          submitBehavior="blurAndSubmit"
          autoFocus={doc.fresh && !doc.title}
          maxFontSizeMultiplier={1.3}
          style={{
            color: c.ink,
            fontFamily: look.font.bold,
            fontSize: 28 * look.scale,
            lineHeight: 36 * look.scale,
            padding: 0,
            marginTop: 8,
            minHeight: 48,
          }}
        />
      )}
      <View>
        {doc.blocks.map((b, i) => (
          <BlockView
            key={b.id}
            b={b}
            all={doc.blocks}
            owner={doc.owner}
            onMenu={setMenu}
            hint={
              solo
                ? day === undefined
                  ? 'Write here'
                  : 'How was it? One line is enough.'
                : i === doc.blocks.length - 1
                  ? 'Go on writing'
                  : undefined
            }
          />
        ))}
      </View>
      {did.length > 0 && (
        <Card style={{ marginTop: 18 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
            <T b size={16}>
              What you did
            </T>
            <T b color={c.tint}>
              {did.filter(x => x.done).length} of {did.length}
            </T>
          </View>
          {did.map((x, i) => (
            <View
              key={x.name + i}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 38, borderTopWidth: i ? 1 : 0, borderColor: c.line }}
            >
              <Icon name={x.done ? 'check' : 'minus'} size={19} color={x.done ? c.tint : c.mut} />
              <T style={{ flex: 1 }}>{x.name}</T>
              <T dim size={13.5}>
                {x.done ? x.at : `Skipped${x.why ? `, ${x.why.toLowerCase()}` : ''}`}
              </T>
            </View>
          ))}
        </Card>
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 20 }}>
        {day === undefined && !doc.lock && (
          <Do icon="tack" text={pin ? 'Pinned' : 'Pin it'} on={pin} label={pin ? 'Take the pin off' : 'Pin it'} onPress={keep} />
        )}
        {day === undefined && (
          <Do
            icon={doc.lock ? 'vault' : 'open'}
            text={doc.lock ? 'Locked' : 'Lock this note'}
            on={doc.lock}
            label={doc.lock ? 'Take the lock off' : 'Lock this note'}
            onPress={() => void lock()}
          />
        )}
        <Btn small kind="soft" text="Turn a line into a task" disabled={!lines.length} onPress={() => setSheet('task')} />
        <Btn small kind="soft" text="Send or save" disabled={empty} onPress={() => (flush(), router.push('/send'))} />
        {day === undefined && !doc.lock && (
          <Btn
            small
            kind="soft"
            text="Keep as ready-made"
            disabled={empty || !fresh(doc.blocks).some(b => !isEmpty(b))}
            onPress={() => (setName(doc.title), setSheet('mine'))}
          />
        )}
      </View>
      {!doc.fresh && (
        <View style={{ marginTop: 8 }}>
          <Btn
            small
            kind="warn"
            text={day === undefined ? 'Delete this note' : 'Delete this page'}
            onPress={() => {
              goBack();
              deleteDoc();
            }}
          />
        </View>
      )}
      {a.sheets}
      <BlockMenu b={menu} all={doc.blocks} onClose={() => setMenu(null)} />
      <Sheet
        open={sheet === 'task'}
        onClose={() => setSheet('')}
        title="Which line?"
        sub="You choose the day and the time next. The line stays here."
      >
        <View style={{ gap: 8 }}>
          {lines.slice(0, 200).map(t => (
            <Tap
              key={t}
              onPress={() => {
                setSheet('');
                flush();
                // "Tomorrow: run" is a task for the day after this page, called "Run"
                const q = quick(
                    taskName(t).replace(/^((?:on |next )?[a-z]+):(?=\s)/i, (x, w) => (quick(w, now).dated ? w : x)),
                    day ?? now,
                  ),
                  said = q.name.replace(/^[\s:,.;-]+/, '');
                router.push({
                  pathname: '/item',
                  params: {
                    kind: 'task',
                    name: said ? said[0].toUpperCase() + said.slice(1) : taskName(t),
                    day: String(Math.max(now, q.dated ? q.day : now)),
                    ...(q.time ? { time: q.time } : {}),
                    ...(doc.lock ? { hidden: '1' } : {}),
                  },
                });
              }}
              style={{
                minHeight: 50,
                backgroundColor: c.card,
                borderRadius: Math.min(look.r, 20),
                paddingHorizontal: 16,
                paddingVertical: 10,
              }}
            >
              <T lines={2}>{t}</T>
            </Tap>
          ))}
        </View>
      </Sheet>
      <Sheet open={key} onClose={() => setKey(false)} title="Lock this note">
        {vault.state().made ? (
          <Unlock title="Your PIN" text="The same as for your vault and journal." onOpen={() => (enter(), setKey(false), void lockNow())} />
        ) : (
          <MakeVault
            text="Choose a PIN. It opens your locked notes, your journal and your vault."
            onDone={() => (enter(), setKey(false), void lockNow())}
          />
        )}
      </Sheet>
      <Sheet
        open={sheet === 'mine'}
        onClose={() => setSheet('')}
        title="Keep as ready-made"
        sub="Its words and lists wait under New note, with nothing ticked."
      >
        <Field label="Name" value={name} onChange={setName} />
        <Btn
          text="Keep it"
          disabled={!name.trim()}
          style={{ marginTop: 14 }}
          onPress={() => {
            const m = { id: newId(), name: name.trim(), blocks: fresh(doc.blocks) };
            act(
              `${m.name} is under New note now`,
              t => ({ ...t, mine: [...t.mine, m] }),
              t => ({ ...t, mine: t.mine.filter(x => x.id !== m.id) }),
            );
            setSheet('');
          }}
        />
      </Sheet>
    </Page>
  );
}

// A button with a picture and a word, which also shows that it is on
function Do({ icon, text, on, label, onPress }: { icon: IconName; text: string; on: boolean; label: string; onPress: () => void }) {
  const { c, pill } = useApp();
  return (
    <Tap
      label={label}
      on={on}
      onPress={onPress}
      style={{ minHeight: 46, borderRadius: pill, paddingHorizontal: 16, backgroundColor: on ? c.ink : c.card }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name={icon} size={19} color={on ? c.bg : c.tint} />
        <T b size={14.5} color={on ? c.bg : c.ink}>
          {text}
        </T>
      </View>
    </Tap>
  );
}
