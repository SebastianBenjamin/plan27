// The journal and the notes.
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Keyboard, View } from 'react-native';
import { lockBook, setMood, touch, useBook } from '../../book';
import { Day, full, fullYear, WEEKDAY, weekday } from '../../core/dates';
import {
  byNew,
  entryWords,
  firstWords,
  flip,
  found,
  Note,
  onThisDay,
  pinned,
  saveNote,
  searchDays,
  ticks,
  titleOf,
  whenWords,
} from '../../core/pages';
import { quiet } from '../../store';
import { Gate, useSecret } from '../../ui/Gate';
import { Btn, Card, Field, H, Icon, Nothing, Page, Seg, T, Tap } from '../../ui/kit';
import { Mood, MoodPick } from '../../ui/Pages';
import { useApp } from '../../ui/use';
type V = 'journal' | 'notes';
let last: V = 'journal';
const toDay = (d: Day) => (touch(), router.push({ pathname: '/page', params: { day: String(d) } }));
export default function Write() {
  const q = useLocalSearchParams<{ v?: V }>(),
    [v, setV] = useState<V>(q.v ?? last);
  useEffect(() => {
    if (q.v) setV(q.v);
  }, [q.v]);
  useEffect(() => void (last = v), [v]);
  return (
    <Page
      tabs
      title="Write"
      sub="Journal and notes"
      add={
        v === 'journal'
          ? { label: "Write today's page", go: () => router.push('/page') }
          : { label: 'New note', go: () => router.push('/ready') }
      }
    >
      <Seg
        items={[
          ['journal', 'Journal'],
          ['notes', 'Notes'],
        ]}
        value={v}
        onChange={setV}
      />
      {v === 'journal' ? (
        <Gate key="j" what="Your journal">
          <Journal />
        </Gate>
      ) : (
        <Notes key="n" />
      )}
    </Page>
  );
}
function Journal() {
  const { s, now, c, r } = useApp(),
    { index } = useBook(),
    [q, setQ] = useState(''),
    [most, setMost] = useState(12),
    [seek, setSeek] = useState(false),
    today = index[now],
    days = searchDays(index, q),
    older = days.filter(d => q || d !== now),
    old = s.set.ago && !q ? onThisDay(index, now)[0] : undefined;
  const row = (d: Day, i: number, words?: string) => (
    <Tap
      key={d}
      label={`${WEEKDAY[weekday(d)]} ${full(d)}`}
      onPress={() => toDay(d)}
      style={{ paddingVertical: 11, borderTopWidth: i ? 1 : 0, borderColor: c.line }}
    >
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {index[d].m === undefined ? (
          <View style={{ width: 38, alignItems: 'center', paddingTop: 6 }}>
            <Icon name="write" size={24} color={c.mut} />
          </View>
        ) : (
          <Mood level={index[d].m!} />
        )}
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
            <T b lines={1} style={{ flexShrink: 1 }}>
              {words ?? `${WEEKDAY[weekday(d)]} ${full(d)}`}
            </T>
            <T dim size={13.5}>
              {words ? fullYear(d) : now - d > 330 ? fullYear(d).slice(-4) : d === now - 1 ? 'Yesterday' : ''}
            </T>
          </View>
          <T dim size={14.5} lines={2}>
            {entryWords(index[d])}
          </T>
        </View>
      </View>
    </Tap>
  );
  return (
    <>
      {!seek && (
        <>
          <Card style={{ marginTop: 14 }}>
            <T b size={13.5} color={c.tint}>
              {WEEKDAY[weekday(now)]} {full(now)}
            </T>
            <T b size={24} style={{ marginBottom: 6 }}>
              {today ? 'Your day so far' : 'How was today?'}
            </T>
            <TodayMood />
            {!!today && (
              <T dim lines={3} style={{ marginTop: 8 }}>
                {entryWords(today)}
              </T>
            )}
            <Btn text={today ? 'Go on writing' : 'Write about it'} onPress={() => toDay(now)} style={{ marginTop: 12, minHeight: 50 }} />
          </Card>
          {old && (
            <Tap
              label={`${old.words}. Open it`}
              onPress={() => (touch(), router.push('/onday'))}
              style={{ marginTop: 10, backgroundColor: c.card, borderRadius: r, padding: 14 }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                {index[old.day].m === undefined ? <Icon name="book" size={28} color={c.tint} /> : <Mood level={index[old.day].m!} />}
                <View style={{ flex: 1 }}>
                  <T b color={c.tint} size={14}>
                    {old.words}
                  </T>
                  <T lines={1}>{entryWords(index[old.day])}</T>
                </View>
                <Icon name="right" size={20} color={c.mut} />
              </View>
            </Tap>
          )}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
            <Btn small kind="soft" text="Look back" onPress={() => (touch(), router.push('/lookback'))} style={{ flex: 1 }} />
            <Btn small kind="soft" text="Lock it now" onPress={lockBook} style={{ flex: 1 }} />
          </View>
        </>
      )}
      {Object.keys(index).length > 3 && (
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Field
              label="Search your journal"
              value={q}
              onFocus={() => setSeek(true)}
              onChange={t => (touch(), setQ(t))}
              hint="A word, or a mood"
            />
          </View>
          {seek && (
            <Btn small kind="soft" text="Close" onPress={() => (Keyboard.dismiss(), setSeek(false), setQ(''))} style={{ minHeight: 54 }} />
          )}
        </View>
      )}
      {!q && !index[now - 1] && days.length > 0 && !seek && (
        <>
          <H>Earlier</H>
          <Tap label="Yesterday, nothing written. Write about it" onPress={() => toDay(now - 1)} style={{ paddingVertical: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 38, alignItems: 'center' }}>
                <Icon name="plus" size={24} color={c.tint} />
              </View>
              <View style={{ flex: 1 }}>
                <T b>Yesterday</T>
                <T dim size={14.5}>
                  Nothing written. Tap to add it.
                </T>
              </View>
            </View>
          </Tap>
        </>
      )}
      {older.length > 0 && (q || seek || !!index[now - 1]) && (
        <H right={q ? `${older.length} found` : undefined}>{q ? 'Pages' : 'Earlier'}</H>
      )}
      <View>{older.slice(0, most).map((d, i) => row(d, i))}</View>
      {older.length > most && (
        <Btn small kind="soft" text="Show more" onPress={() => (touch(), setMost(most + 30))} style={{ marginTop: 8 }} />
      )}
      {!!q && !older.length && (
        <T dim style={{ marginTop: 14 }}>
          Nothing found.
        </T>
      )}
      {!s.set.evening.on && days.length > 0 && !q && (
        <Tap
          label="Remind me in the evening"
          onPress={() => router.push('/alerts')}
          style={{ marginTop: 16, backgroundColor: c.card, borderRadius: r, paddingHorizontal: 16, paddingVertical: 12 }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Icon name="bell" color={c.tint} />
            <View style={{ flex: 1 }}>
              <T b>Remind me in the evening</T>
              <T dim size={13.5}>
                Only on days you have not written
              </T>
            </View>
            <Icon name="right" size={20} color={c.mut} />
          </View>
        </Tap>
      )}
    </>
  );
}
// One tap here is already a page
function TodayMood() {
  const { now } = useApp(),
    { index } = useBook();
  return <MoodPick value={index[now]?.m} onChange={m => setMood(now, m)} />;
}
function Notes() {
  const { s, now, c, r } = useApp(),
    { titles, open: unlocked } = useBook(),
    name = (n: Note) => (n.lock ? (titles[n.id] ?? 'Locked note') : titleOf(n)),
    [q, setQ] = useState(''),
    list = s.notes.filter(n => found(n, q)).sort(byNew),
    top = q ? [] : pinned(s),
    first = top[0],
    rest = list.filter(n => n.id !== first?.id);
  // The names of locked notes are private too
  useSecret(unlocked && s.notes.some(n => n.lock));
  const open = (n: Note) => router.push({ pathname: '/page', params: { id: n.id } });
  const f = first && ticks(first.blocks),
    lines = first ? first.blocks.flatMap(b => (b.k === 'list' ? b.items.filter(i => i.t.trim()) : [])) : [];
  if (!s.notes.length)
    return (
      <Nothing
        title="No notes yet"
        text="Write something down, tick off a list, or add photos, drawings and files."
        act="Write a note"
        onPress={() => router.push('/ready')}
      />
    );
  return (
    <>
      {s.notes.length > 4 && <Field label="Search your notes" value={q} onChange={setQ} />}
      {first && (
        <Card main style={{ marginTop: 14 }}>
          <Tap label={`${titleOf(first)}. Open it`} onPress={() => open(first)}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T b size={13.5} color={c.on}>
                Pinned
              </T>
              {!!f?.of && (
                <T b size={13.5} color={c.on}>
                  {f.on} of {f.of}
                </T>
              )}
            </View>
            <T b size={23} color={c.on} lines={2}>
              {titleOf(first)}
            </T>
            {!lines.length && !!first.title && (
              <T color={c.on} lines={3} style={{ marginTop: 4 }}>
                {firstWords(first)}
              </T>
            )}
          </Tap>
          {lines.slice(0, 6).map(i => (
            <Tap
              key={i.id}
              role="checkbox"
              on={i.on}
              label={i.t}
              onPress={() => quiet(t => saveNote(t, { ...first, blocks: flip(first.blocks, i.id), at: Date.now() }))}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: r ? 11 : 0,
                    borderWidth: 2,
                    borderColor: c.on,
                    backgroundColor: i.on ? c.on : 'transparent',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {i.on && <Icon name="check" size={15} color={c.acc} />}
                </View>
                <T color={c.on} lines={2} style={{ flex: 1, textDecorationLine: i.on ? 'line-through' : 'none' }}>
                  {i.t}
                </T>
              </View>
            </Tap>
          ))}
          {lines.length > 6 && (
            <T color={c.on} size={14}>
              and {lines.length - 6} more
            </T>
          )}
        </Card>
      )}
      <View style={{ marginTop: 10 }}>
        {rest.map((n, i) => (
          <Tap
            key={n.id}
            label={`${name(n)}${n.lock && titles[n.id] ? ', locked' : ''}. Open it`}
            onPress={() => open(n)}
            style={{ paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderColor: c.line, minHeight: 60 }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              {n.lock && <Icon name="vault" size={20} color={c.tint} />}
              {!!n.pin && <Icon name="tack" size={18} color={c.tint} />}
              <T b size={16} lines={1} style={{ flex: 1 }}>
                {name(n)}
              </T>
              <T dim size={13.5}>
                {whenWords(n.at, now, n.lock)}
              </T>
            </View>
            {!n.lock && !!n.title && !!firstWords(n) && (
              <T dim size={14.5} lines={1}>
                {firstWords(n)}
              </T>
            )}
          </Tap>
        ))}
        {!!q && !list.length && <T dim>Nothing found. Words in locked notes are not searched.</T>}
      </View>
      {!q && <Btn small kind="soft" text="New note" onPress={() => router.push('/ready')} style={{ marginTop: 14 }} />}
    </>
  );
}
