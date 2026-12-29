import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, Linking, PanResponder, ScrollView, View } from 'react-native';
import { blocks, calList, monthDays, move, Show, special, View as Kind, weekOf } from '../../core/cal';
import { clock, Day, full, monday, monthName, monthOf, plural, short, today, utc, WEEK, WEEKDAY, weekday } from '../../core/dates';
import { Due, isMust, shownAt } from '../../core/rules';
import { Ask, DueSheets } from '../../ui/DueSheets';
import { Btn, Chips, Page, Round, Seg, T, Tap } from '../../ui/kit';
import { Slide } from '../../ui/motion';
import { useApp } from '../../ui/use';
const LEFT = 42, // room for the hours
  TALL = { day: 58, week: 50 };
export default function Calendar() {
  const q = useLocalSearchParams<{ day?: string; view?: Kind }>(),
    { now } = useApp(),
    [view, setView] = useState<Kind>(q.view ?? 'day'),
    [day, setDay] = useState<Day>(q.day ? Number(q.day) : now),
    [show, setShow] = useState<Show>('all'),
    [dir, setDir] = useState(0),
    [ask, setAsk] = useState<Ask>(null);
  // A widget can ask for a day while the page is already open, even for the one it asked for before.
  useEffect(() => {
    const l = Linking.addEventListener('url', ({ url }) => {
      if (!/^nishta:\/\/\/?calendar/.test(url)) return;
      const get = (k: string) => new RegExp(`[?&]${k}=([^&]*)`).exec(url)?.[1],
        v = get('view') as Kind | undefined;
      setDir(0);
      setDay(Number(get('day')) || today());
      setView(v && ['day', 'week', 'month'].includes(v) ? v : 'day');
    });
    return () => l.remove();
  }, []);
  const go = (by: number) => {
      setDir(by);
      setDay(d => move(view, d, by));
    },
    latest = useRef(go);
  latest.current = go;
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > 24 && Math.abs(g.dx) > 2 * Math.abs(g.dy),
        onPanResponderRelease: (_, g) => {
          if (Math.abs(g.dx) > 50) latest.current(g.dx < 0 ? 1 : -1);
        },
      }),
    [],
  );
  const a = monday(day),
    title = view === 'day' ? full(day) : monthName(monthOf(view === 'week' ? a + 3 : day)),
    sub =
      view === 'day'
        ? `${WEEKDAY[weekday(day)]}${day === now ? ', today' : ''}`
        : view === 'week'
          ? `${short(a)} to ${short(a + 6)}`
          : String(utc(day).getUTCFullYear()),
    here = view === 'day' ? day === now : view === 'week' ? a === monday(now) : monthOf(day) === monthOf(now),
    open = (d: Day) => {
      setDir(0);
      setDay(d);
      setView('day');
    },
    what = view === 'day' ? 'day' : view;
  return (
    <Page
      tabs
      fixed
      title={title}
      sub={sub || undefined}
      right={
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Round name="left" label={`The ${what} before`} size={44} onPress={() => go(-1)} />
          <Round name="right" label={`The next ${what}`} size={44} onPress={() => go(1)} />
          <Round
            name="plus"
            main
            label="Add a habit or task"
            size={44}
            onPress={() => router.push({ pathname: '/item', params: { day: String(Math.max(day, now)) } })}
          />
        </View>
      }
    >
      <Seg
        style={{ marginTop: 12 }}
        items={[
          ['day', 'Day'],
          ['week', 'Week'],
          ['month', 'Month'],
        ]}
        value={view}
        onChange={v => {
          setDir(0);
          // From a month, open the present day if it is in it
          if (view === 'month' && monthOf(day) === monthOf(now)) setDay(now);
          setView(v);
        }}
      />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, minHeight: 44 }}>
        <Chips
          items={[
            ['all', 'All'],
            ['must', 'Must-dos'],
            ['task', 'Tasks'],
          ]}
          value={show}
          onChange={setShow}
        />
        {!here && (
          <Btn small kind="plain" text="Today" onPress={() => (setDir(day > now ? -1 : 1), setDay(now))} style={{ paddingHorizontal: 8 }} />
        )}
      </View>
      <View style={{ flex: 1, marginTop: 8 }} {...pan.panHandlers}>
        <Slide key={`${view}${view === 'month' ? monthOf(day) : view === 'week' ? a : day}`} dir={dir}>
          {view === 'month' ? (
            <Month m={monthOf(day)} show={show} onDay={open} />
          ) : (
            <Hours
              key={view}
              days={view === 'day' ? [day] : weekOf(day)}
              show={show}
              onDay={open}
              onOpen={(x, d) => setAsk({ kind: 'more', x, d })}
            />
          )}
        </Slide>
      </View>
      <DueSheets ask={ask} setAsk={setAsk} />
    </Page>
  );
}
// Colours say what something is: must-dos are strong, others quiet, done ones pale.
function useTone() {
  const { c } = useApp();
  return (x: Due, d: Day) => {
    const did = x.mark?.s === 'done',
      must = isMust(x, d);
    return did || x.mark?.s === 'skip'
      ? { bg: c.card, ink: c.mut, line: did ? c.acc : c.line, did }
      : must
        ? { bg: c.acc, ink: c.on, line: c.acc, did }
        : { bg: c.line, ink: c.ink, line: c.two, did };
  };
}
function Head({ d, onDay, wide }: { d: Day; onDay: (d: Day) => void; wide: boolean }) {
  const { now, c, r } = useApp(),
    on = d === now;
  return (
    <Tap
      label={`${WEEKDAY[weekday(d)]} ${full(d)}${on ? ', today' : ''}`}
      onPress={() => onDay(d)}
      style={{ flex: 1, alignItems: 'center', minHeight: 54, gap: 2 }}
    >
      <T size={12} b={on} color={on ? c.tint : c.mut}>
        {wide ? WEEKDAY[weekday(d)] : WEEK[weekday(d)]}
      </T>
      <View
        style={{
          width: 30,
          height: 30,
          borderRadius: r ? 15 : 0,
          backgroundColor: on ? c.acc : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <T b size={15} color={on ? c.on : c.ink}>
          {utc(d).getUTCDate()}
        </T>
      </View>
    </Tap>
  );
}
function Hours({ days, show, onDay, onOpen }: { days: Day[]; show: Show; onDay: (d: Day) => void; onOpen: (x: Due, d: Day) => void }) {
  const { s, now, minute, c, r } = useApp(),
    tone = useTone(),
    one = days.length === 1,
    H = one ? TALL.day : TALL.week,
    lists = days.map(d => calList(s, d, now, show)),
    any = lists.map(l => special(l.filter(x => x.at === null))),
    most = Math.max(...any.map(l => l.length)),
    [w, setW] = useState(0),
    [all, setAll] = useState(false),
    room = one ? (all ? 99 : 4) : all ? 99 : 2,
    col = w / days.length,
    box = useRef<React.ComponentRef<typeof ScrollView>>(null),
    first = Math.min(...lists.flatMap(l => l.filter(x => x.at !== null).map(x => x.at!)), 24 * 60);
  // Open where the day is now, or at the first thing of another day
  useEffect(() => {
    const m = days.includes(now) ? Math.min(minute, Math.max(first, minute - 90)) : first === 1440 ? 8 * 60 : first;
    box.current?.scrollTo({ y: Math.max(0, (m / 60 - 1) * H), animated: false });
  }, [w > 0]);
  const chip = (x: Due, d: Day) => {
    const t = tone(x, d);
    return (
      <Tap
        key={x.item.id}
        label={`${x.item.name}, any time${t.did ? ', done' : ''}`}
        onPress={() => onOpen(x, d)}
        style={{
          minHeight: one ? 36 : 24,
          borderRadius: r ? 8 : 0,
          backgroundColor: t.bg,
          borderLeftWidth: 3,
          borderColor: t.line,
          paddingHorizontal: one ? 10 : 3,
          marginTop: 3,
        }}
      >
        <T b size={one ? 14 : 10.5} color={t.ink} lines={1} style={{ textDecorationLine: t.did ? 'line-through' : 'none' }}>
          {x.item.name}
        </T>
      </Tap>
    );
  };
  return (
    <View style={{ flex: 1 }}>
      {!one && (
        <View style={{ flexDirection: 'row', marginLeft: LEFT }}>
          {days.map(d => (
            <Head key={d} d={d} onDay={onDay} wide={false} />
          ))}
        </View>
      )}
      {most > 0 && (
        <View style={{ flexDirection: 'row', paddingBottom: 6 }}>
          <View style={{ width: LEFT, paddingTop: 4 }}>
            {all ? (
              <Tap label="Show less" onPress={() => setAll(false)}>
                <T size={11} b color={c.tint}>
                  Less
                </T>
              </Tap>
            ) : (
              <T size={11} dim>
                {'Any\ntime'}
              </T>
            )}
          </View>
          <ScrollView style={{ flex: 1, maxHeight: all ? 220 : undefined }} scrollEnabled={all} nestedScrollEnabled>
            <View style={{ flexDirection: 'row' }}>
              {any.map((l, i) => (
                <View key={days[i]} style={{ flex: 1, paddingRight: 3 }}>
                  {l.slice(0, room).map(x => chip(x, days[i]))}
                  {l.length > room && (
                    <Tap label={`${l.length - room} more without a time`} onPress={() => setAll(true)} style={{ minHeight: one ? 34 : 24 }}>
                      <T size={one ? 13 : 10.5} dim>
                        +{l.length - room}
                        {one ? ' more' : ''}
                      </T>
                    </Tap>
                  )}
                </View>
              ))}
            </View>
          </ScrollView>
        </View>
      )}
      <ScrollView ref={box} style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
        <View style={{ height: 24 * H, marginTop: 8 }}>
          {Array.from({ length: 24 }, (_, h) => (
            <View
              key={h}
              pointerEvents="none"
              style={{ position: 'absolute', top: h * H, left: 0, right: 0, height: H, flexDirection: 'row' }}
            >
              <T size={11.5} dim style={{ width: LEFT, marginTop: -8 }}>
                {h ? clock(h * 60) : ''}
              </T>
              <View style={{ flex: 1, borderTopWidth: 1, borderColor: c.line }} />
            </View>
          ))}
          <View
            style={{ position: 'absolute', left: LEFT, right: 0, top: 0, bottom: 0 }}
            onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}
          >
            {w > 0 &&
              days.map((d, i) => (
                <View
                  key={d}
                  style={{
                    position: 'absolute',
                    left: i * col,
                    width: col,
                    top: 0,
                    bottom: 0,
                    borderLeftWidth: one ? 0 : 1,
                    borderColor: c.line,
                  }}
                >
                  {/* Tap an empty hour to add something there */}
                  {Array.from({ length: 24 }, (_, h) => (
                    <Tap
                      key={h}
                      label={`Add at ${clock(h * 60)}, ${full(d)}`}
                      onPress={() => router.push({ pathname: '/item', params: { day: String(d), time: clock(h * 60), kind: 'task' } })}
                      style={{ height: H, minHeight: 0 }}
                    />
                  ))}
                  {blocks(s, lists[i], d).map((b, _, bl) => {
                    const t = tone(b.x, d),
                      h = Math.max(one ? 26 : 18, ((b.to - b.from) / 60) * H - 2),
                      full1 = col - (one ? 0 : 3),
                      // In a narrow column later ones lie over earlier ones, unless they start together
                      over = !one && b.lanes > 1 && !bl.some(o => o !== b && Math.abs(o.from - b.from) < 15),
                      bw = over ? full1 * (1 - 0.22 * b.lane) : full1 / b.lanes,
                      left = over ? full1 * 0.22 * b.lane : b.lane * bw;
                    return (
                      <Tap
                        key={b.x.item.id}
                        label={`${b.x.item.name}, ${shownAt(s, b.x, d)}${t.did ? ', done' : ''}`}
                        onPress={() => onOpen(b.x, d)}
                        style={{
                          position: 'absolute',
                          top: (b.from / 60) * H + 1,
                          left: left + (one ? 2 : 1),
                          width: bw - 2,
                          height: h,
                          minHeight: 0,
                          justifyContent: 'flex-start',
                          overflow: 'hidden',
                          backgroundColor: t.bg,
                          ...(over && b.lane ? { borderWidth: 1, borderColor: c.bg } : {}),
                          borderRadius: r ? 8 : 0,
                          borderLeftWidth: 3,
                          borderColor: t.line,
                          paddingHorizontal: one ? 10 : 2,
                          paddingTop: h > 32 && one ? 5 : one ? 3 : 1,
                        }}
                      >
                        <T
                          b
                          size={one ? 14 : 10.5}
                          color={t.ink}
                          lines={one ? (h > 60 ? 2 : 1) : b.x.item.name.includes(' ') && bw > 34 ? Math.max(1, Math.floor(h / 15)) : 1}
                          style={{ textDecorationLine: t.did ? 'line-through' : 'none', lineHeight: one ? 19 : 14 }}
                        >
                          {b.x.item.name}
                          {one && h <= 44 ? `, ${shownAt(s, b.x, d)}` : ''}
                        </T>
                        {one && h > 44 && (
                          <T size={12.5} color={t.ink} lines={1}>
                            {clock(b.from)} to {b.to === 1440 ? '24:00' : clock(b.to)}
                          </T>
                        )}
                      </Tap>
                    );
                  })}
                  {d === now && (
                    <View
                      pointerEvents="none"
                      style={{ position: 'absolute', left: 0, right: 0, top: (minute / 60) * H - 1, height: 2, backgroundColor: c.tint }}
                    >
                      <View
                        style={{ position: 'absolute', left: -5, top: -4, width: 10, height: 10, borderRadius: 5, backgroundColor: c.tint }}
                      />
                    </View>
                  )}
                </View>
              ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
function Month({ m, show, onDay }: { m: number; show: Show; onDay: (d: Day) => void }) {
  const { s, now, c, r } = useApp(),
    tone = useTone(),
    days = monthDays(m),
    rows = days.length / 7,
    [h, setH] = useState(0),
    room = Math.max(0, Math.floor((h / rows - 34) / 17));
  return (
    <View style={{ flex: 1, paddingBottom: 10 }}>
      <View style={{ flexDirection: 'row' }}>
        {WEEK.map(k => (
          <T key={k} size={12} dim style={{ flex: 1, textAlign: 'center' }}>
            {k}
          </T>
        ))}
      </View>
      <View style={{ flex: 1, marginTop: 4 }} onLayout={e => setH(e.nativeEvent.layout.height)}>
        {h > 0 &&
          Array.from({ length: rows }, (_, i) => (
            <View key={i} style={{ flex: 1, flexDirection: 'row', borderTopWidth: 1, borderColor: c.line }}>
              {days.slice(i * 7, i * 7 + 7).map(d => {
                const l = special(calList(s, d, now, show)),
                  did = l.filter(x => x.mark?.s === 'done').length,
                  inside = monthOf(d) === m,
                  fit = l.length > room ? Math.max(0, room - 1) : room;
                return (
                  <Tap
                    key={d}
                    label={`${full(d)}, ${plural(l.length, 'thing')}${did ? `, ${did} done` : ''}`}
                    onPress={() => onDay(d)}
                    style={{ flex: 1, minHeight: 0, justifyContent: 'flex-start', paddingHorizontal: 1, paddingTop: 3, overflow: 'hidden' }}
                  >
                    <View
                      style={{
                        alignSelf: 'center',
                        width: 26,
                        height: 26,
                        borderRadius: r ? 13 : 0,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: d === now ? c.acc : 'transparent',
                      }}
                    >
                      <T b={d === now} size={13} color={d === now ? c.on : inside ? c.ink : c.mut}>
                        {utc(d).getUTCDate()}
                      </T>
                    </View>
                    {l.slice(0, fit).map(x => {
                      const t = tone(x, d);
                      return (
                        <View
                          key={x.item.id}
                          style={{
                            height: 15,
                            marginTop: 2,
                            borderRadius: r ? 4 : 0,
                            backgroundColor: t.bg,
                            borderLeftWidth: 2,
                            borderColor: t.line,
                            paddingLeft: 2,
                            justifyContent: 'center',
                          }}
                        >
                          <T
                            size={9.5}
                            b
                            color={t.ink}
                            lines={1}
                            style={{ lineHeight: 13, textDecorationLine: t.did ? 'line-through' : 'none' }}
                          >
                            {x.item.name}
                          </T>
                        </View>
                      );
                    })}
                    {l.length > fit && (
                      <T size={10} dim style={{ textAlign: 'center' }}>
                        +{l.length - fit}
                      </T>
                    )}
                  </Tap>
                );
              })}
            </View>
          ))}
      </View>
    </View>
  );
}
