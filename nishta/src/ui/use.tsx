import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { AppState, useColorScheme } from 'react-native';
import { Day, minutesNow, today } from '../core/dates';
import type { State } from '../core/model';
import { refresh, useStore } from '../store';
import { Colors, Look, lookOf } from '../theme/looks';
export type App = { s: State; now: Day; minute: number; look: Look; c: Colors; dark: boolean; r: number; pill: number };
const Ctx = createContext<App>(null as never);
export const useApp = () => useContext(Ctx);
const clock = () => ({ now: today(), minute: minutesNow() });
export function AppProvider({ children }: { children: React.ReactNode }) {
  const s = useStore(),
    phone = useColorScheme(),
    [t, setT] = useState(clock);
  useEffect(() => {
    const f = () =>
        setT(o => {
          const n = clock();
          if (n.now !== o.now) refresh();
          return n.now === o.now && n.minute === o.minute ? o : n;
        }),
      back = () => {
        refresh();
        f();
      },
      a = AppState.addEventListener('change', x => x === 'active' && back()),
      i = setInterval(f, 10000);
    back();
    return () => {
      a.remove();
      clearInterval(i);
    };
  }, []);
  const look = lookOf(s.set.theme, s.set.palette),
    dark = s.set.mode === 'dark' || (s.set.mode === 'phone' && phone === 'dark');
  const app = useMemo(
    () => ({ s, ...t, look, dark, c: dark ? look.dark : look.light, r: look.r, pill: look.r ? Math.min(look.r + 8, 28) : 0 }),
    [s, t, look, dark],
  );
  return <Ctx.Provider value={app}>{children}</Ctx.Provider>;
}
