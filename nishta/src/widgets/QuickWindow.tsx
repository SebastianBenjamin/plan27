// What a widget opens for typing: a small window over the home screen, with the keyboard up. It closes itself after Add.
import { loadAsync } from 'expo-font';
import React, { useEffect, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { setNow } from '../core/nudge';
import { load } from '../store';
import { FILES } from '../theme/fonts';
import { T } from '../ui/kit';
import { QuickAdd } from '../ui/QuickAdd';
import { AppProvider, useApp } from '../ui/use';
import { redraw } from './android';
const close = () => BackHandler.exitApp();
export function QuickWindow() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <Window />
      </AppProvider>
    </SafeAreaProvider>
  );
}
function Window() {
  const { c, look, r } = useApp(),
    [ready, setReady] = useState(false);
  useEffect(() => {
    void loadAsync({ [look.font.regular]: FILES[look.font.regular], [look.font.bold]: FILES[look.font.bold] })
      .catch(() => {})
      .then(() => setReady(true));
  }, []);
  if (!ready) return null;
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end' }}>
      <Pressable accessibilityLabel="Close" style={StyleSheet.absoluteFill} onPress={close} />
      <SafeAreaView edges={['bottom']} style={{ margin: 12, backgroundColor: c.bg, borderRadius: r, maxWidth: 520 }}>
        <View style={{ padding: 18 }}>
          <T b size={20} head>
            Add a task
          </T>
          <QuickAdd
            onClose={close}
            onDone={() => {
              setNow(load());
              void redraw().finally(close);
            }}
          />
        </View>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}
