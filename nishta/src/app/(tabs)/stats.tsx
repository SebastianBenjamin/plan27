import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { full, monday, monthOf, monthName, monthStart, plural, range, short, WEEK } from '../../core/dates';
import { kept, missed, stat, streaks, firstDay } from '../../core/rules';
import { Btn, Card, H, Nothing, Page, Round, Seg, T } from '../../ui/kit';
import { Bar, Enter } from '../../ui/motion';
import { useApp } from '../../ui/use';
type V = 'week' | 'month' | 'year';
export default function Stats() {
  const { s, now, c, r } = useApp(),
    [v, setV] = useState<V>('week'),
    [k, setK] = useState(0),
    st = streaks(s, now),
    first = firstDay(s, now),
    m = monthOf(now) + (v === 'month' ? k : 0),
    y = Math.floor(monthOf(now) / 12) + (v === 'year' ? k : 0),
    [a, z] =
      v === 'week'
        ? [monday(now) + 7 * k, monday(now) + 7 * k + 6]
        : v === 'month'
          ? [monthStart(m), monthStart(m + 1) - 1]
          : [monthStart(y * 12), monthStart(y * 12 + 12) - 1],
    days = range(Math.max(a, first), Math.min(z, now)),
    all = days.map(d => ({ d, p: stat(s, d, now) })),
    // Today counts only once it is complete.
    score = all.filter(x => x.p.must.length && (x.d < now || kept(x.p))),
    good = score.filter(x => kept(x.p)).length,
    pts = all.reduce((t, x) => t + x.p.pts, 0),
    did = all.reduce((t, x) => t + x.p.done, 0),
    name = v === 'week' ? (k === 0 ? 'This week' : `${short(a)} to ${short(z)}`) : v === 'month' ? monthName(m, true) : String(y),
    ids = [...new Set(score.flatMap(x => x.p.must))].filter(id => s.items.some(i => i.id === id)),
    miss = missed(s, now).filter(
      id => s.items.some(i => i.id === id) && stat(s, now, now).must.includes(id) && !stat(s, now, now).ok.includes(id),
    ),
    shade = (d: number) => {
      const p = d >= first && d <= now ? stat(s, d, now) : null;
      if (!p || !p.must.length) return { bg: c.card, o: 1 };
      const q = p.ok.length / p.must.length;
      return q ? { bg: c.acc, o: 0.25 + 0.75 * q * q } : { bg: c.line, o: 1 };
    };
  if (!s.items.length)
    return (
      <Page tabs onBack={() => router.navigate('/')} title="Stats">
        <Nothing
          title="No streak yet"
          text="Finish your must-dos for one day to start it."
          act="Create a plan"
          onPress={() => router.push('/newplan')}
        />
      </Page>
    );
  const box = (d: number, h: number) => {
    const x = shade(d);
    return (
      <View
        key={d}
        accessible
        accessibilityLabel={`${full(d)}, ${d >= first && d <= now ? `${stat(s, d, now).ok.length} of ${stat(s, d, now).must.length}` : 'nothing'}`}
        style={{
          flex: 1,
          height: h,
          borderRadius: r ? 8 : 0,
          backgroundColor: x.bg,
          opacity: x.o,
          borderWidth: d === now ? 2 : 0,
          borderColor: c.tint,
        }}
      />
    );
  };
  return (
    <Page
      tabs
      onBack={() => router.navigate('/')}
      title="Stats"
      right={<Round name="gear" label="Settings" onPress={() => router.push('/settings')} />}
    >
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
        <Card main style={{ flex: 1 }}>
          <T size={14} color={c.on}>
            Streak
          </T>
          <T b size={28} color={c.on}>
            {plural(st.now, 'day')}
          </T>
        </Card>
        <Card style={{ flex: 1 }}>
          <T size={14} dim>
            Longest
          </T>
          <T b size={28}>
            {plural(st.best, 'day')}
          </T>
        </Card>
      </View>
      {miss.length > 0 && st.now > 0 && (
        <Card style={{ marginTop: 10, borderWidth: 2, borderColor: c.tint }}>
          <T>You missed {s.items.find(i => i.id === miss[0])!.name.toLowerCase()} yesterday. Do it today and your streak stays.</T>
        </Card>
      )}
      <Seg
        style={{ marginTop: 16 }}
        items={[
          ['week', 'Week'],
          ['month', 'Month'],
          ['year', 'Year'],
        ]}
        value={v}
        onChange={x => (setV(x), setK(0))}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10 }}>
        <Round name="left" label="Before" onPress={() => setK(k - 1)} />
        <T b size={17} style={{ flex: 1, textAlign: 'center' }}>
          {name}
        </T>
        <Round name="right" label="After" onPress={() => setK(Math.min(0, k + 1))} />
      </View>
      <Card style={{ marginTop: 10 }}>
        {v === 'year' ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 }}>
            {range(0, 11).map(q => {
              const l = range(Math.max(monthStart(y * 12 + q), first), Math.min(monthStart(y * 12 + q + 1) - 1, now))
                  .map(d => stat(s, d, now))
                  .filter(p => p.must.length),
                g = l.filter(kept).length,
                w = l.length ? g / l.length : 0;
              return (
                <View
                  key={q}
                  accessible
                  accessibilityLabel={`${monthName(y * 12 + q)}, ${g} of ${l.length} days`}
                  style={{ width: '16.66%', alignItems: 'center' }}
                >
                  <View style={{ width: 24 }}>
                    <Bar up part={w} height={70} color={c.acc} back={c.line} r={r ? 6 : 0} />
                  </View>
                  <T size={12} dim style={{ marginTop: 4 }}>
                    {monthName(y * 12 + q).slice(0, 3)}
                  </T>
                </View>
              );
            })}
          </View>
        ) : (
          <>
            <View style={{ flexDirection: 'row', gap: 6, marginBottom: 6 }}>
              {WEEK.map(w => (
                <T key={w} size={12} dim style={{ flex: 1, textAlign: 'center' }}>
                  {w}
                </T>
              ))}
            </View>
            {Array.from({ length: v === 'week' ? 1 : Math.ceil((z - monday(a) + 1) / 7) }, (_, i) => (
              <Enter key={`${v}${k}${i}`} i={i + 2} style={{ flexDirection: 'row', gap: 6, marginBottom: 6 }}>
                {range(monday(a) + 7 * i, monday(a) + 7 * i + 6).map(d =>
                  d >= a && d <= z ? box(d, v === 'week' ? 48 : 32) : <View key={d} style={{ flex: 1 }} />,
                )}
              </Enter>
            ))}
            <T size={13} dim>
              Stronger colour: more must-dos kept
            </T>
          </>
        )}
      </Card>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
        {(
          [
            [`${good} of ${score.length}`, 'Full days'],
            [String(did), 'Things done'],
            [String(pts), 'Points'],
          ] as [string, string][]
        ).map(([n, t]) => (
          <Card key={t} pad={14} style={{ flex: 1 }}>
            <T b size={20} lines={1}>
              {n}
            </T>
            <T dim size={13}>
              {t}
            </T>
          </Card>
        ))}
      </View>
      {ids.length > 0 && (
        <>
          <H>By must-do</H>
          <Card>
            {ids.map(id => {
              const l = score.filter(x => x.p.must.includes(id)),
                q = Math.round((100 * l.filter(x => x.p.ok.includes(id)).length) / l.length);
              return (
                <View
                  key={id}
                  accessible
                  accessibilityLabel={`${s.items.find(i => i.id === id)!.name}, ${q} percent`}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 36 }}
                >
                  <T size={14} lines={1} style={{ width: 120 }}>
                    {s.items.find(i => i.id === id)!.name}
                  </T>
                  <View style={{ flex: 1 }}>
                    <Bar part={q / 100} color={c.acc} back={c.line} r={r ? 5 : 0} />
                  </View>
                  <T b size={14} style={{ width: 46, textAlign: 'right' }}>
                    {q}%
                  </T>
                </View>
              );
            })}
          </Card>
        </>
      )}
      <Btn small kind="soft" text="Sunday reset" onPress={() => router.push('/reset')} style={{ marginTop: 14 }} />
    </Page>
  );
}
