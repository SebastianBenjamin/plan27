import { router, Tabs } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, T, Tap } from '../../ui/kit';
import type { IconName } from '../../ui/icons';
import { Pop, useStill } from '../../ui/motion';
import { useApp } from '../../ui/use';
// Stats opens from the counter on Today, so the bar keeps five places.
const L: [string, string, IconName][] = [
  ['index', 'Today', 'today'],
  ['calendar', 'Calendar', 'calendar'],
  ['write', 'Write', 'write'],
  ['plan', 'Plan', 'plan'],
  ['vault', 'Vault', 'vault'],
];
export default function Layout() {
  const { c, look } = useApp(),
    still = useStill(),
    e = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: c.bg },
        animation: still
          ? 'none'
          : ['Track', 'Ticket', 'Weave', 'Poster', 'Domino', 'Bridge', 'Zip'].includes(look.name)
            ? 'shift'
            : 'fade',
      }}
      tabBar={({ state }: { state: { index: number; routes: { name: string }[] } }) => (
        <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: c.card, paddingBottom: e.bottom, paddingTop: 4 }}>
          {L.map(([k, n, i]) => {
            const on = state.routes[state.index].name === k,
              col = on ? c.tint : c.mut;
            return (
              <Tap
                key={k}
                label={n}
                on={on}
                onPress={() => router.navigate((k === 'index' ? '/' : `/${k}`) as never)}
                style={{ flex: 1, alignItems: 'center', gap: 3, minHeight: 60 }}
              >
                {on ? (
                  <Pop key="on">
                    <Icon name={i} size={22} color={col} />
                  </Pop>
                ) : (
                  <Icon name={i} size={22} color={col} />
                )}
                <T b size={12} color={col} lines={1}>
                  {n}
                </T>
              </Tap>
            );
          })}
        </View>
      )}
    >
      {[...L.map(x => x[0]), 'stats'].map(k => (
        <Tabs.Screen key={k} name={k} />
      ))}
    </Tabs>
  );
}
