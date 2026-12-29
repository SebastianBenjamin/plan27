import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { quiet } from '../store';
import { Btn, Page, T } from '../ui/kit';
import { useApp } from '../ui/use';
export const tally = (bg: string, ink: string, hi: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="24" fill="${bg}"/>${[29, 43, 57, 71].map(x => `<path d="M${x} 27V73" stroke="${ink}" stroke-width="8" stroke-linecap="round"/>`).join('')}<path d="M17 65L83 35" stroke="${hi}" stroke-width="8" stroke-linecap="round"/></svg>`;
export default function Welcome() {
  const { c } = useApp(),
    go = (to: string) => {
      router.replace('/');
      if (to) router.push(to as never);
    };
  return (
    <Page
      plain
      foot={
        <View style={{ gap: 10 }}>
          <Btn text="Create my first plan" onPress={() => router.push('/newplan')} />
          <Btn kind="soft" text="Add one habit" onPress={() => router.push('/item')} />
          <Btn kind="soft" text="Add a plan from an AI" onPress={() => router.push('/import')} />
          <Btn
            kind="soft"
            text="Look around first"
            onPress={() => {
              quiet(s => ({ ...s, ready: true }));
              go('');
            }}
          />
        </View>
      }
    >
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <SvgXml xml={tally(c.acc, c.on, c.on)} width={104} height={104} />
        <T b size={52} style={{ marginTop: 22, letterSpacing: -1.5 }}>
          Nishta
        </T>
        <T size={18} dim style={{ marginTop: 8, maxWidth: 320 }}>
          Your app is empty. Everything in it will be something you added.
        </T>
      </View>
    </Page>
  );
}
