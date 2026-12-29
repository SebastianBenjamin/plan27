// The moving parts. Each look has its own way to move (theme/motion.ts). With "remove animations" on the phone, or off in Appearance, everything stands still.
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { hero } from '../theme/hero';
import { Move, moveOf } from '../theme/motion';
import { useApp } from './use';
export const NATIVE = Platform.OS !== 'web';
let phoneStill = false;
const heard = new Set<(b: boolean) => void>(),
  tell = (b: boolean) => {
    phoneStill = b;
    heard.forEach(f => f(b));
  };
void AccessibilityInfo.isReduceMotionEnabled()
  .then(tell)
  .catch(() => {});
AccessibilityInfo.addEventListener('reduceMotionChanged', tell);
export function useStill() {
  const [b, setB] = useState(phoneStill),
    { s } = useApp();
  useEffect(() => {
    heard.add(setB);
    setB(phoneStill);
    return () => void heard.delete(setB);
  }, []);
  return b || !!s.set.still;
}
export const useMove = () => moveOf(useApp().look.name);
const EASE = {
  soft: Easing.out(Easing.cubic),
  sharp: Easing.out(Easing.exp),
  bounce: Easing.out(Easing.bounce),
  spring: Easing.out(Easing.back(1.5)),
};
export const run = (v: Animated.Value, to: number, ms: number, ease: Move['ease'] = 'soft', delay = 0) =>
  Animated.timing(v, { toValue: to, duration: ms, delay, easing: EASE[ease], useNativeDriver: NATIVE });
// One part of a page coming in. i is its turn.
export function Enter({ i = 0, children, style }: { i?: number; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const m = useMove(),
    still = useStill(),
    v = useRef(new Animated.Value(still ? 1 : 0)).current,
    show = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    if (still) {
      v.setValue(1);
      show.setValue(1);
      return;
    }
    const wait = Math.min(i, 7) * m.gap,
      a = Animated.parallel([run(v, 1, m.ms, m.ease, wait), run(show, 1, Math.min(260, m.ms), 'soft', wait)]);
    a.start();
    return () => a.stop();
    // Only when it first appears
  }, [still]);
  const { x = 0, y = 0, turn = 0, size = 1, tip = 0, alt } = m.from,
    side = alt && i % 2 ? -1 : 1,
    to = (a: number, b = 0) => v.interpolate({ inputRange: [0, 1], outputRange: [a, b] }),
    deg = (a: number) => v.interpolate({ inputRange: [0, 1], outputRange: [`${a}deg`, '0deg'] });
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: show,
          transform: [
            ...(tip ? [{ perspective: 900 }, { rotateX: deg(-tip) }] : []),
            ...(x ? [{ translateX: to(x * side) }] : []),
            ...(y ? [{ translateY: to(y) }] : []),
            ...(turn ? [{ rotate: deg(turn) }] : []),
            ...(size !== 1 ? [{ scale: to(size, 1) }] : []),
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}
// Gives every part of a page its turn. Keys stay, so a part that is already there does not come in again.
export function enterAll(children: React.ReactNode, from = 0): React.ReactNode[] {
  const all: [string, React.ReactNode][] = [];
  const add = (kids: React.ReactNode, key: string) =>
    React.Children.toArray(kids).forEach((k, i) => {
      const id = `${key}/${React.isValidElement(k) ? k.key : i}`;
      if (React.isValidElement<{ children?: React.ReactNode }>(k) && k.type === React.Fragment) add(k.props.children, id);
      else all.push([id, k]);
    });
  add(children, '');
  return all.map(([id, k], i) => {
    const s =
      React.isValidElement<{ style?: StyleProp<ViewStyle> }>(k) && typeof k.props.style !== 'function'
        ? StyleSheet.flatten(k.props.style)
        : undefined;
    return (
      <Enter key={id} i={i + from} style={s?.flex ? { flex: s.flex, minHeight: s.minHeight } : undefined}>
        {k}
      </Enter>
    );
  });
}
const Press = Animated.createAnimatedComponent(Pressable);
// A button that gives way under the finger
export function Pushed({ style, disabled, ...p }: React.ComponentProps<typeof Pressable> & { style?: StyleProp<ViewStyle> }) {
  const m = useMove(),
    still = useStill(),
    v = useRef(new Animated.Value(0)).current,
    go = (to: number) =>
      Animated.timing(v, {
        toValue: to,
        duration: still ? 0 : to ? 70 : 170,
        easing: Easing.out(Easing.quad),
        useNativeDriver: NATIVE,
      }).start();
  return (
    <Press
      {...p}
      disabled={disabled}
      onPressIn={() => go(1)}
      onPressOut={() => go(0)}
      style={[
        style as object,
        {
          opacity: disabled ? 0.45 : v.interpolate({ inputRange: [0, 1], outputRange: [1, 0.78] }),
          transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, still ? 1 : m.press] }) }],
        },
      ]}
    />
  );
}
// The progress picture. It draws itself on opening, and moves when one more must-do is done.
export function Hero({ w, h, n, of, label }: { w: number; h: number; n: number; of: number; label?: string }) {
  const { look, c } = useApp(),
    m = moveOf(look.name),
    still = useStill(),
    at = useRef(still ? n : 0),
    [k, setK] = useState(at.current);
  useEffect(() => {
    if (still || at.current === n) {
      at.current = n;
      setK(n);
      return;
    }
    let id = 0,
      last = 0;
    const from = at.current,
      far = Math.abs(n - from),
      ms = m.tick * (far > 1 ? 1 + 0.25 * (far - 1) : 1),
      // The needle and the sun swing a little past their place
      over = ['Dial', 'Sunrise'].includes(look.name) && n < of && n > from ? 0.12 : 0,
      t0 = Date.now() + 120;
    const step = () => {
      const t = Math.min(1, Math.max(0, (Date.now() - t0) / ms)),
        e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      at.current = t === 1 ? n : from + (n - from) * e + (t > 0.6 ? over * Math.sin(((t - 0.6) / 0.4) * Math.PI) : 0);
      // 40 pictures a second are enough and leave time for the rest
      if (t === 1 || Date.now() - last > 24) {
        last = Date.now();
        setK(at.current);
      }
      if (t < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [n, still, look.name]);
  return (
    <View accessible={!!label} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label}>
      <SvgXml xml={hero(look.name, c, w, h, Math.min(k, of), of)} width={w} height={h} />
    </View>
  );
}
// Something small that appears with a pop: a tick, a punched hole
export function Pop({ children, style }: { children?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const still = useStill(),
    m = useMove(),
    v = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    if (still) v.setValue(1);
    else run(v, 1, 280, m.ease === 'bounce' ? 'bounce' : 'spring').start();
  }, [still]);
  return <Animated.View style={[style, { transform: [{ scale: v }] }]}>{children}</Animated.View>;
}
// A bar that grows to its length. part is 0 to 1.
export function Bar({
  part,
  color,
  back,
  height = 10,
  r = 0,
  up,
}: {
  part: number;
  color: string;
  back?: string;
  height?: number;
  r?: number;
  up?: boolean;
}) {
  const still = useStill(),
    m = useMove(),
    v = useRef(new Animated.Value(still ? part : 0)).current;
  useEffect(() => {
    if (still) v.setValue(part);
    else
      Animated.timing(v, {
        toValue: part,
        duration: 450 + m.tick / 3,
        delay: 150,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start();
  }, [part, still]);
  const size = v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'], extrapolate: 'clamp' });
  return (
    <View style={{ height, borderRadius: r, backgroundColor: back, overflow: 'hidden', justifyContent: 'flex-end' }}>
      {up ? (
        <Animated.View style={{ height: size, backgroundColor: color, borderRadius: r }} />
      ) : (
        <Animated.View style={{ width: size, height, backgroundColor: color, borderRadius: r }} />
      )}
    </View>
  );
}
// Opens from the left to its full width
export function Wipe({ children }: { children: React.ReactNode }) {
  const still = useStill(),
    m = useMove(),
    v = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    if (still) v.setValue(1);
    else
      Animated.timing(v, {
        toValue: 1,
        duration: 450 + m.tick / 3,
        delay: 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start();
  }, [still]);
  return (
    <Animated.View style={{ overflow: 'hidden', width: v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }}>
      {children}
    </Animated.View>
  );
}
// The card that was just answered, on its way off the table
export function Gone({ children, onEnd }: { children: React.ReactNode; onEnd: () => void }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.timing(v, { toValue: 1, duration: 380, easing: Easing.in(Easing.quad), useNativeDriver: NATIVE });
    a.start(x => x.finished && onEnd());
    return () => a.stop();
  }, []);
  const to = (a: number) => v.interpolate({ inputRange: [0, 1], outputRange: [0, a] });
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      style={[
        StyleSheet.absoluteFill,
        {
          opacity: v.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
          transform: [
            { translateX: to(420) },
            { translateY: to(-50) },
            { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '16deg'] }) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}
// A value that glides to its new place: switches, the marker behind a choice
export function useGlide(to: number, ms = 220) {
  const still = useStill(),
    v = useRef(new Animated.Value(to)).current;
  useEffect(() => {
    if (still) v.setValue(to);
    else run(v, to, ms, 'soft').start();
  }, [to, still]);
  return v;
}
// Rises into view: the sheet and the message at the bottom
export function Rise({ children, style, from = 70 }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; from?: number }) {
  const still = useStill(),
    m = useMove(),
    v = useRef(new Animated.Value(still ? 0 : from)).current;
  useEffect(() => {
    if (still) v.setValue(0);
    else run(v, 0, Math.max(240, m.ms * 0.8), m.ease === 'bounce' ? 'soft' : m.ease).start();
  }, [still]);
  return <Animated.View style={[style, { transform: [{ translateY: v }] }]}>{children}</Animated.View>;
}
// When everything is done, small pieces in the colours of the look fly out once.
const STAR = 'M10 0L12.4 7.600L20 10L12.400 12.400L10 20L7.600 12.400L0 10L7.600 7.600Z';
export function Cheer({ wait = 500 }: { wait?: number }) {
  const { c } = useApp(),
    m = useMove(),
    still = useStill(),
    v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!still)
      Animated.timing(v, { toValue: 1, duration: 1500, delay: wait, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start();
  }, [still]);
  if (still) return null;
  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}
    >
      {Array.from({ length: 18 }, (_, i) => {
        const a = (i / 18) * 2 * Math.PI + (i % 3) * 0.12,
          far = 105 + (i % 4) * 24,
          z = 8 + (i % 3) * 4,
          col = [c.acc, c.two, c.tint][i % 3];
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              opacity: v.interpolate({ inputRange: [0, 0.05, 0.6, 1], outputRange: [0, 1, 1, 0] }),
              transform: [
                { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(a) * far] }) },
                {
                  translateY: v.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, Math.sin(a) * far * 0.9, Math.sin(a) * far + 26] }),
                },
                { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${i % 2 ? 200 : -160}deg`] }) },
              ],
            }}
          >
            {m.bit === 'star' ? (
              <SvgXml
                xml={`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="${STAR}" fill="${col}"/></svg>`}
                width={z * 1.8}
                height={z * 1.8}
              />
            ) : (
              <View
                style={{
                  width: m.bit === 'line' ? z * 1.8 : z,
                  height: m.bit === 'line' ? 4 : z,
                  borderRadius: m.bit === 'dot' ? z / 2 : m.bit === 'line' ? 2 : 1,
                  backgroundColor: col,
                }}
              />
            )}
          </Animated.View>
        );
      })}
    </View>
  );
}
// The next day, week or month slides in from its side
export function Slide({ dir, children }: { dir: number; children: React.ReactNode }) {
  const still = useStill(),
    m = useMove(),
    v = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    if (still) v.setValue(1);
    else run(v, 1, Math.min(380, m.ms), 'soft').start();
  }, [still]);
  return (
    <Animated.View
      style={{
        flex: 1,
        opacity: v.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 1, 1] }),
        transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [dir * 60, 0] }) }],
      }}
    >
      {children}
    </Animated.View>
  );
}
