// How a reminder comes: the way it shows, the way it sounds, and whether it comes back.
import React from 'react';
import { View } from 'react-native';
import type { Item, Sound } from '../core/model';
import { askNotes, tryOut } from '../core/nudge';
import { say } from '../store';
import { Btn, Card, Chips, Label, SwitchRow, T } from './kit';
type P = Pick<Item, 'push' | 'full' | 'sound'>;
export const SOUNDS: [Sound, string][] = [
  ['both', 'Sound and vibration'],
  ['vib', 'Vibration only'],
  ['none', 'Silent'],
];
const words = (p: P) =>
  p.full
    ? p.sound === 'none'
      ? 'It fills the screen without a sound.'
      : `It fills the screen and ${p.sound === 'both' ? 'rings like an alarm' : 'keeps vibrating'} until you answer it.`
    : p.sound === 'none'
      ? 'It shows at the top of the screen, without sound or vibration.'
      : `It shows at the top of the screen and ${p.sound === 'both' ? 'makes a sound' : 'vibrates'} once.`;
export const pushWords = (p: P) =>
  [
    p.full ? 'full screen' : 'notification',
    p.sound === 'both' ? 'sound' : p.sound === 'vib' ? 'vibration' : 'silent',
    p.push === 'repeat' ? 'repeats' : '',
  ]
    .filter(Boolean)
    .join(', ');
export function PushPick({
  value,
  onChange,
  small,
  shown,
  many,
}: {
  value: P;
  onChange: (p: Partial<P>) => void;
  small?: boolean;
  shown?: boolean;
  many?: boolean;
}) {
  return (
    <>
      {/* The habit page asks this itself */}
      {!shown && (
        <>
          <Label>How it shows</Label>
          <Chips
            items={[
              [0, 'Notification'],
              [1, 'Full screen'],
            ]}
            value={value.full ? 1 : 0}
            onChange={k => onChange({ full: k === 1 })}
          />
        </>
      )}
      <Label>How it sounds</Label>
      <Chips items={SOUNDS} value={value.sound} onChange={sound => onChange({ sound })} />
      {!small && (
        <>
          <T dim size={13.5} live style={{ marginTop: 10, marginHorizontal: 4 }}>
            {words(value)}
          </T>
          {!many && (
            <Card pad={0} style={{ paddingHorizontal: 16, paddingVertical: 4, marginTop: 12 }}>
              <SwitchRow
                title="Repeat until I answer"
                sub="Every 10 minutes, for up to 2 hours"
                on={value.push === 'repeat'}
                onChange={k => onChange({ push: k ? 'repeat' : 'once' })}
              />
            </Card>
          )}
          <View style={{ marginTop: 10 }}>
            <Btn
              small
              kind="soft"
              text="Try it"
              onPress={() =>
                void askNotes().then(ok => {
                  if (!ok) return;
                  tryOut(value.full, value.sound);
                  say(value.full ? 'It comes in 5 seconds. Lock your phone now.' : 'It comes in 5 seconds');
                })
              }
            />
          </View>
        </>
      )}
    </>
  );
}
