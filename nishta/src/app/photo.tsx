// One photo, as large as the screen. Two fingers make it larger, two quick taps too.
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, View } from 'react-native';
import { touch, useBook } from '../book';
import { useSecret } from '../ui/Gate';
import { Btn, goBack, Page } from '../ui/kit';
import { Photo } from '../ui/Pages';
const MOST = 5;
export default function PhotoPage() {
  const { b } = useLocalSearchParams<{ b: string }>(),
    { doc } = useBook(),
    x = doc?.blocks.find(k => k.id === b),
    [box, setBox] = useState({ w: 0, h: 0 }),
    p = x?.k === 'photo' ? x : undefined,
    ratio = p ? (p.f.h ?? 3) / (p.f.w ?? 4) : 1,
    w = Math.min(box.w, box.h / ratio),
    size = useRef({ w: 0, h: 0 });
  size.current = { w: box.w, h: box.h };
  useSecret(!!doc?.lock);
  // The journal locked itself, or the photo is gone
  useEffect(() => {
    if (!p) goBack();
  }, [!p]);
  const v = useRef({ z: new Animated.Value(1), x: new Animated.Value(0), y: new Animated.Value(0) }).current,
    at = useRef({ z: 1, x: 0, y: 0, far: 0, z0: 1, x0: 0, y0: 0, dx: 0, dy: 0, tap: 0 }).current;
  const show = (z: number, dx: number, dy: number, soft = false) => {
    // Never further than its own edge
    const mx = (size.current.w * (z - 1)) / 2,
      my = (size.current.h * (z - 1)) / 2;
    at.z = z;
    at.x = Math.max(-mx, Math.min(mx, dx));
    at.y = Math.max(-my, Math.min(my, dy));
    if (soft)
      Animated.parallel([
        Animated.timing(v.z, { toValue: at.z, duration: 180, useNativeDriver: false }),
        Animated.timing(v.x, { toValue: at.x, duration: 180, useNativeDriver: false }),
        Animated.timing(v.y, { toValue: at.y, duration: 180, useNativeDriver: false }),
      ]).start();
    else (v.z.setValue(at.z), v.x.setValue(at.x), v.y.setValue(at.y));
  };
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          touch();
          Object.assign(at, { far: 0, x0: at.x, y0: at.y, dx: 0, dy: 0 });
        },
        onPanResponderMove: (e, g) => {
          const t = e.nativeEvent.touches;
          if (t.length >= 2) {
            const far = Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY);
            if (!at.far) Object.assign(at, { far, z0: at.z });
            return show(Math.max(1, Math.min(MOST, (at.z0 * far) / at.far)), at.x, at.y);
          }
          // One finger left after two: go on from here, without a jump
          if (at.far) Object.assign(at, { far: 0, x0: at.x, y0: at.y, dx: g.dx, dy: g.dy });
          show(at.z, at.x0 + g.dx - at.dx, at.y0 + g.dy - at.dy);
        },
        onPanResponderRelease: (_, g) => {
          if (Math.abs(g.dx) + Math.abs(g.dy) > 8) return;
          const now = Date.now();
          if (now - at.tap < 300) show(at.z > 1.2 ? 1 : 2.5, 0, 0, true);
          at.tap = now;
        },
      }),
    [],
  );
  return (
    <Page
      back
      fixed
      title="Photo"
      sub="Two fingers make it larger"
      right={
        p && (
          <Btn
            small
            text="Draw on it"
            onPress={() => router.replace({ pathname: '/draw', params: { b: p.id } })}
            style={{ minHeight: 44 }}
          />
        )
      }
    >
      <View
        {...pan.panHandlers}
        accessible
        accessibilityLabel="Photo"
        style={{ flex: 1, marginHorizontal: -20, marginTop: 6, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}
        onLayout={e => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      >
        {p && doc && w > 0 && (
          <Animated.View pointerEvents="none" style={{ transform: [{ translateX: v.x }, { translateY: v.y }, { scale: v.z }] }}>
            <Photo f={p.f} s={p.s} owner={doc.owner} w={w} r={0} />
          </Animated.View>
        )}
      </View>
    </Page>
  );
}
