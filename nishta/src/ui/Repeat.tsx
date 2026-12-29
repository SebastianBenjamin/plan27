import React from 'react';
import { View } from 'react-native';
import { Day, plural, utc } from '../core/dates';
import type { End, Repeat } from '../core/model';
import { Chips, DateRow, Days, Label, Stepper } from './kit';
const lim = (n: number, a: number, z: number) => Math.max(a, Math.min(z, n));
export function RepeatPick({ rep, start, onChange, bare }: { rep: Repeat; start: Day; onChange: (r: Repeat) => void; bare?: boolean }) {
  return (
    <>
      {bare ? <View style={{ height: 10 }} /> : <Label>Repeat</Label>}
      <Chips
        items={[
          ['once', 'Once'],
          ['daily', 'Every day'],
          ['days', 'Chosen days'],
          ['every', 'Every few days'],
          ['times', 'Times a week'],
          ['monthly', 'Every month'],
          ['yearly', 'Every year'],
        ]}
        value={rep.type}
        onChange={k => {
          if (k === rep.type) return;
          onChange(
            k === 'days'
              ? { type: k, days: [] }
              : k === 'every'
                ? { type: k, n: 3, unit: 'day' }
                : k === 'times'
                  ? { type: k, n: 3 }
                  : k === 'monthly'
                    ? { type: k, date: utc(start).getUTCDate() }
                    : { type: k },
          );
        }}
      />
      <View style={{ marginTop: ['once', 'daily', 'yearly'].includes(rep.type) ? 0 : 12, gap: 10 }}>
        {rep.type === 'days' && <Days value={rep.days} onChange={days => onChange({ type: 'days', days })} />}
        {rep.type === 'every' && (
          <>
            <Chips
              items={[
                ['day', 'Days'],
                ['week', 'Weeks'],
                ['month', 'Months'],
              ]}
              value={rep.unit}
              onChange={unit => onChange({ ...rep, unit, n: Math.min(rep.n, unit === 'day' ? 90 : 24) })}
            />
            <Stepper
              text={rep.n === 1 ? `Every ${rep.unit}` : `Every ${rep.n} ${rep.unit}s`}
              less={() => onChange({ ...rep, n: lim(rep.n - 1, 1, 90) })}
              more={() => onChange({ ...rep, n: lim(rep.n + 1, 1, rep.unit === 'day' ? 90 : 24) })}
            />
          </>
        )}
        {rep.type === 'times' && (
          <Stepper
            text={rep.n === 1 ? 'Once a week, any day' : `${rep.n} times a week, any day`}
            less={() => onChange({ ...rep, n: lim(rep.n - 1, 1, 6) })}
            more={() => onChange({ ...rep, n: lim(rep.n + 1, 1, 6) })}
          />
        )}
        {rep.type === 'monthly' && (
          <Stepper
            text={rep.date === 31 ? 'The last day of each month' : `Day ${rep.date} of each month`}
            less={() => onChange({ ...rep, date: lim(rep.date - 1, 1, 31) })}
            more={() => onChange({ ...rep, date: lim(rep.date + 1, 1, 31) })}
          />
        )}
      </View>
    </>
  );
}
export function EndPick({ end, start, onChange, never = 'Never' }: { end: End; start: Day; onChange: (e: End) => void; never?: string }) {
  return (
    <>
      <Label>Ends</Label>
      <Chips
        items={[
          ['never', never],
          ['date', 'On a date'],
          ['count', 'After some times'],
        ]}
        value={end.type}
        onChange={k =>
          k !== end.type && onChange(k === 'date' ? { type: k, day: start + 30 } : k === 'count' ? { type: k, n: 10 } : { type: k })
        }
      />
      <View style={{ marginTop: end.type === 'never' ? 0 : 12 }}>
        {end.type === 'date' && (
          <DateRow title="Last day" value={end.day} min={start} onChange={d => d !== undefined && onChange({ type: 'date', day: d })} />
        )}
        {end.type === 'count' && (
          <Stepper
            text={`After it is done ${plural(end.n, 'time')}`}
            less={() => onChange({ type: 'count', n: lim(end.n - 1, 1, 999) })}
            more={() => onChange({ type: 'count', n: lim(end.n + 1, 1, 999) })}
          />
        )}
      </View>
    </>
  );
}
