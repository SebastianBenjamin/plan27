import Constants from 'expo-constants';
import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { eraseBook } from '../book';
import { fullYear, today } from '../core/dates';
import { vault } from '../core/nudge';
import { eraseAll, say } from '../store';
import { Card, H, Icon, Page, Row, Sure, T } from '../ui/kit';
import { useApp } from '../ui/use';
export default function Settings() {
  const { s, look } = useApp(),
    go = <Icon name="right" size={20} />;
  return (
    <Page back title="Settings" sub="Look, widgets, reminders and vault">
      <Card pad={0} style={{ paddingHorizontal: 16, paddingVertical: 4, marginTop: 14 }}>
        <Row
          title="Appearance"
          sub={`${look.name}${s.set.palette !== 'own' ? ' in ' + s.set.palette : ''}, ${{ phone: 'same as the phone', light: 'light', dark: 'dark' }[s.set.mode]}`}
          right={go}
          onPress={() => router.push('/look')}
        />
        <Row title="Import a plan" sub="From a file, or written by Claude or Gemini" right={go} onPress={() => router.push('/import')} />
        <Row title="Widgets" sub="Put Nishta on your home screen" right={go} onPress={() => router.push('/widgets')} />
        <Row title="Reminders" sub="What reminds you, and quiet hours" right={go} onPress={() => router.push('/alerts')} />
        <Row
          title="Vault and app lock"
          sub={s.set.lock ? 'The app is locked with your PIN' : 'Passwords, PIN, fingerprint and your question'}
          right={go}
          onPress={() => router.push('/vault')}
        />
      </Card>
      <H>Your data</H>
      <Card pad={0} style={{ paddingHorizontal: 16, paddingVertical: 4, marginBottom: 10 }}>
        <Row
          title="Keep a copy"
          sub={s.copied ? `Last one: ${fullYear(today(new Date(s.copied)))}` : 'Never saved yet. Also brings a copy back.'}
          right={go}
          onPress={() => router.push('/copy')}
        />
      </Card>
      <Card>
        <T>
          Everything stays on this phone, and there is no account. Deleting the app deletes your plans, journal, notes and passwords, so
          save a copy now and then. Installing an update over it is safe.
        </T>
      </Card>
      <View style={{ marginTop: 12 }}>
        <Sure
          text="Delete everything and start again"
          again="Tap again. Your journal, locked notes and passwords go too."
          onPress={() => {
            eraseBook(true);
            vault.erase();
            eraseAll();
            router.dismissAll?.();
            router.replace('/welcome');
            say('Everything was deleted');
          }}
        />
      </View>
      <T dim size={13} style={{ textAlign: 'center', marginTop: 16 }}>
        Nishta {Constants.expoConfig?.version}
      </T>
    </Page>
  );
}
