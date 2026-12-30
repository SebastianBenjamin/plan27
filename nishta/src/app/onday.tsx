// Older pages of the same day.
import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { touch, useBook } from '../book';
import { full, fullYear, WEEKDAY, weekday } from '../core/dates';
import { entryWords, onThisDay } from '../core/pages';
import { quiet } from '../store';
import { Gate } from '../ui/Gate';
import { Card, Nothing, Page, SwitchRow, T, Tap } from '../ui/kit';
import { Mood } from '../ui/Pages';
import { useApp } from '../ui/use';
export default function OnDay() {
  const { now } = useApp();
  return (
    <Page back title="On this day" sub={`${WEEKDAY[weekday(now)]} ${fullYear(now)}`}>
      <Gate what="Your journal">
        <Days />
      </Gate>
    </Page>
  );
}
function Days() {
  const { s, now, c, r } = useApp(),
    { index } = useBook(),
    l = onThisDay(index, now);
  return (
    <>
      {!l.length && <Nothing title="Nothing yet" text="Pages from a week, a month or a year ago show up here on their day." />}
      <View style={{ gap: 12, marginTop: 14 }}>
        {l.map(({ day, words }, i) => (
          <Tap
            key={day}
            label={`${words}, ${full(day)}. Open the page`}
            onPress={() => (touch(), router.push({ pathname: '/page', params: { day: String(day) } }))}
            style={{ backgroundColor: c.card, borderRadius: r, padding: 18 }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              {index[day].m !== undefined && <Mood level={index[day].m!} size={i ? 38 : 50} />}
              <View style={{ flex: 1 }}>
                <T b size={13.5} color={c.tint}>
                  {WEEKDAY[weekday(day)]} {fullYear(day)}
                </T>
                <T b size={i ? 18 : 23}>
                  {words}
                </T>
              </View>
            </View>
            <T size={i ? 15 : 17} lines={i ? 3 : 8} style={{ marginTop: 10 }}>
              {entryWords(index[day])}
            </T>
          </Tap>
        ))}
      </View>
      <Card pad={0} style={{ paddingHorizontal: 16, marginTop: 14 }}>
        <SwitchRow
          title="Show it on the Journal page"
          sub="Only on days that have an older page"
          on={s.set.ago}
          onChange={ago => quiet(t => ({ ...t, set: { ...t.set, ago } }))}
        />
      </Card>
    </>
  );
}
