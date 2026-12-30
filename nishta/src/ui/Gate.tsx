// Stands in front of the journal and of locked notes.
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { enter, useBook } from '../book';
import { vault } from '../core/nudge';
import { MakeVault, Unlock } from './Lock';
// While something private is on the screen, no screenshots and nothing in the list of recent apps. Two such pages can follow each other.
let n = 0;
export function useSecret(on: boolean) {
  useFocusEffect(
    useCallback(() => {
      if (!on) return;
      n++;
      vault.secret(true);
      return () => {
        n--;
        setTimeout(() => !n && vault.secret(false), 60);
      };
    }, [on]),
  );
}
export function Gate({ children, what }: { children: React.ReactNode; what: string }) {
  const { open } = useBook(),
    [made, setMade] = useState(() => vault.state().made);
  useFocusEffect(useCallback(() => setMade(vault.state().made), []));
  useSecret(true);
  if (open) return <>{children}</>;
  return (
    <View style={{ flex: 1 }}>
      {made ? (
        <Unlock
          title={`${what} is locked`}
          text="It opens with the same PIN as your vault, and closes by itself when you leave."
          onOpen={enter}
        />
      ) : (
        <MakeVault
          onDone={() => (setMade(true), enter())}
          text="Your journal is encrypted. Choose a PIN for it, which also opens your vault. If you lose the phone or delete the app, it is gone, unless you saved a copy in Settings."
        />
      )}
    </View>
  );
}
