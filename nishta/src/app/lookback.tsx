// A month of moods, and what goes together with the good days.
import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { touch, useBook } from '../book';
import { monthDays } from '../core/cal';
import { Day, full, monthName, monthOf, monthStart, plural, utc, WEEK, WEEKDAY, weekday } from '../core/dates';
import { entryWords, goodWith, MOODS } from '../core/pages';
import { moodSvg } from '../theme/mood';
import { Gate } from '../ui/Gate';
import { Card, Dates, H, Icon, Page, T, Tap } from '../ui/kit';
import { Bar } from '../ui/motion';
import { useApp } from '../ui/use';
export default function LookBack() {
  return (
    <Page back title="Look back" sub="Your moods, day by day">
      <Gate what="Your journal">
        <Month />
      </Gate>
    </Page>
  );
}
function Month() {
  const { s, now, c, look, r } = useApp(),
    { index } = useBook(),
    [m, setM] = useState(monthOf(now)),
    from = monthStart(m),
    to = monthStart(m + 1) - 1,
    here = Object.keys(index)
      .map(Number)
      .filter(d => d >= from && d <= to)
      .sort((a, b) => b - a),
    [pick, setPick] = useState<Day>(),
    day = pick !== undefined && index[pick] && monthOf(pick) === m ? pick : here[0],
    why = goodWith(s, index, now - 180, now),
    left = 14 - Object.values(index).filter(e => e.m !== undefined).length,
    count = MOODS.map((n, i) => [n, here.filter(d => index[d].m === i).length] as const).filter(x => x[1]);
  const days = monthDays(m);
  return (
    <>
      <Dates text={monthName(m, true)} what="month" onMove={by => (touch(), setM(m + by))} />
      <View style={{ flexDirection: 'row', marginTop: 10 }}>
        {WEEK.map(w => (
          <T key={w} dim size={12.5} style={{ flex: 1, textAlign: 'center' }}>
            {w}
          </T>
        ))}
      </View>
      <View>
        {Array.from({ length: days.length / 7 }, (_, i) => (
          <View key={i} style={{ flexDirection: 'row' }}>
            {days.slice(i * 7, i * 7 + 7).map(d => {
              const e = index[d],
                inside = monthOf(d) === m;
              if (!inside) return <View key={d} style={{ flex: 1 }} />;
              return (
                <Tap
                  key={d}
                  label={`${full(d)}${e ? `, ${e.m === undefined ? 'a page without a mood' : MOODS[e.m]}` : ', no page'}`}
                  on={d === day}
                  disabled={d > now && !e}
                  onPress={() => (touch(), e ? setPick(d) : router.push({ pathname: '/page', params: { day: String(d) } }))}
                  style={{
                    flex: 1,
                    minHeight: 60,
                    alignItems: 'center',
                    borderRadius: Math.min(r, 14),
                    backgroundColor: d === day ? c.card : 'transparent',
                    borderWidth: d === now ? 1.5 : 0,
                    borderColor: c.tint,
                  }}
                >
                  {e?.m !== undefined ? (
                    <SvgXml xml={moodSvg(look.name, c, e.m)} width={32} height={32} />
                  ) : (
                    <View style={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }}>
                      {e || d > now ? (
                        <View style={{ width: e ? 9 : 5, height: e ? 9 : 5, borderRadius: 5, backgroundColor: e ? c.tint : c.line }} />
                      ) : (
                        <Icon name="plus" size={15} color={c.mut} />
                      )}
                    </View>
                  )}
                  <T b={!!e} size={12} dim={!e}>
                    {utc(d).getUTCDate()}
                  </T>
                </Tap>
              );
            })}
          </View>
        ))}
      </View>
      {day !== undefined ? (
        <Tap
          label={`Open ${full(day)}`}
          onPress={() => (touch(), router.push({ pathname: '/page', params: { day: String(day) } }))}
          style={{ backgroundColor: c.card, borderRadius: r, padding: 16, marginTop: 12 }}
        >
          <T b>
            {WEEKDAY[weekday(day)]} {full(day)}
            {index[day].m === undefined ? '' : `, ${MOODS[index[day].m!].toLowerCase()}`}
          </T>
          <T dim lines={3}>
            {entryWords(index[day])}
          </T>
        </Tap>
      ) : (
        <Card style={{ marginTop: 12 }}>
          <T dim>No pages in this month. Tap a day to write about it.</T>
        </Card>
      )}
      {count.length > 0 && (
        <T dim size={14} style={{ marginTop: 10, marginHorizontal: 4 }}>
          {plural(here.length, 'page')}: {count.map(([n, k]) => `${k} ${n.toLowerCase()}`).join(', ')}
        </T>
      )}
      <H>What goes with a good day</H>
      {why.length ? (
        <Card style={{ gap: 14 }}>
          {why.map(y => (
            <View key={y.id}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10, marginBottom: 6 }}>
                <T b style={{ flex: 1 }}>
                  {y.name}
                </T>
                <T dim size={14}>
                  {y.good} of {plural(y.of, 'day')}, else {Math.round(y.other * 100)}%
                </T>
              </View>
              <Bar part={y.good / y.of} color={c.tint} back={c.line} height={8} r={look.r ? 4 : 0} />
            </View>
          ))}
          <T dim size={13.5}>
            How often you felt good or great on days you did it, and on the days you did not, in the last six months. It shows what goes
            together, not what causes it.
          </T>
        </Card>
      ) : (
        <Card>
          <T dim>
            {left > 0
              ? `Choose a mood on ${plural(left, 'more day')} and you can see here which habits go with your good ones.`
              : 'No habit stands out yet. One shows up here when your days are clearly better with it than without it.'}
          </T>
        </Card>
      )}
    </>
  );
}
