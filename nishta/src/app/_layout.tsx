import { loadAsync } from 'expo-font';
import { Redirect, SplashScreen, Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import React, { useEffect, useState } from 'react';
import { AppState, View } from 'react-native';
import { schedule, vault } from '../core/nudge';
import { keepAll, mayBeAway, sweepAll, touch, whatDid } from '../book';
import { load, onSave } from '../store';
import { FILES } from '../theme/fonts';
import { Toast } from '../ui/kit';
import { Locked } from '../ui/Lock';
import { useStill } from '../ui/motion';
import { moveOf } from '../theme/motion';
import { didOn } from './page';
import { AppProvider, useApp } from '../ui/use';
import { refreshWidgets } from '../widgets/bridge';
void SplashScreen.preventAutoHideAsync();
export default function Root() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
function Shell() {
  const { s, c, dark, look } = useApp(),
    still = useStill(),
    [ready, setReady] = useState(false),
    [locked, setLocked] = useState(() => s.set.lock && vault.state().made),
    path = usePathname();
  useEffect(() => {
    void loadAsync(FILES)
      .catch(() => {})
      .then(() => {
        setReady(true);
        void SplashScreen.hideAsync();
      });
    sweepAll();
    whatDid(didOn);
    schedule(load());
    refreshWidgets();
    return onSave(x => {
      schedule(x);
      refreshWidgets();
    });
  }, []);
  useEffect(() => {
    let left = 0,
      limit = 0;
    const l = AppState.addEventListener('change', x => {
      // A minute, but longer while the camera or a picker is in front
      if (x === 'background') ((left = Date.now()), (limit = mayBeAway()));
      if (x === 'active') {
        if (left && Date.now() - left > limit && load().set.lock && vault.state().made) {
          // A recording goes onto its page first
          const w = keepAll();
          if (w) void w.then(() => setLocked(true));
          else setLocked(true);
        }
        left = 0;
        schedule(load());
      }
    });
    return () => l.remove();
  }, []);
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(c.bg).catch(() => {});
  }, [c.bg]);
  if (!ready) return null;
  return (
    // Reading and scrolling keep the journal open too
    <View style={{ flex: 1, backgroundColor: c.bg }} onTouchStart={touch}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      {locked ? (
        <Locked onOpen={() => setLocked(false)} />
      ) : (
        <>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: c.bg },
              animation: still ? 'none' : moveOf(look.name).screen,
            }}
          />
          {!s.ready && path === '/' && <Redirect href="/welcome" />}
          <Toast bottom={92} />
        </>
      )}
    </View>
  );
}
