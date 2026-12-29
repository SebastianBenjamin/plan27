// A widget drawn inside the app, for the Widgets page.
import React from 'react';
import { DimensionValue, Text, View, ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import type { State } from '../core/model';
import type { Look } from '../theme/looks';
import { draw, lookFor } from '../widgets/draw';
import type { Node, Size, Style } from '../widgets/node';
import { useApp } from './use';
const z = (n?: Size): DimensionValue | undefined => (n === 'fill' ? '100%' : n),
  at = { start: 'flex-start', center: 'center', end: 'flex-end', between: 'space-between' } as const;
const css = (s: Style = {}): ViewStyle => ({
  width: z(s.w),
  height: z(s.h),
  flex: s.flex,
  backgroundColor: s.bg,
  borderRadius: s.r,
  borderWidth: s.border ? 1.5 : undefined,
  borderColor: s.border,
  marginTop: s.mt,
  paddingTop: s.pt ?? s.py ?? s.p,
  paddingBottom: s.pb ?? s.py ?? s.p,
  paddingLeft: s.pl ?? s.px ?? s.p,
  paddingRight: s.pr ?? s.px ?? s.p,
  gap: s.gap,
  alignItems: s.align && at[s.align],
  justifyContent: s.justify && at[s.justify],
});
function N({ n, l }: { n: Node; l: Look }): React.JSX.Element {
  if (n.k === 'svg') return <SvgXml xml={n.svg} width={n.w} height={n.h} />;
  if (n.k === 'text')
    return (
      <Text
        numberOfLines={n.lines ?? 1}
        allowFontScaling={false}
        style={[
          css(n.s) as object,
          {
            fontFamily: n.big && l.big ? l.big : n.bold ? l.font.bold : l.font.regular,
            fontSize: n.size,
            color: n.color,
            textAlign: n.align,
          },
        ]}
      >
        {n.t}
      </Text>
    );
  if (n.k === 'stack')
    return (
      <View style={[css(n.s), { overflow: 'hidden' }]}>
        {n.c.map((x, i) => (
          <View
            key={i}
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}
          >
            <N n={x} l={l} />
          </View>
        ))}
      </View>
    );
  return (
    <View style={[css(n.s), { flexDirection: n.k === 'row' ? 'row' : 'column', overflow: 'hidden' }]}>
      {n.c.map((x, i) => (
        <N key={i} n={x} l={l} />
      ))}
    </View>
  );
}
export function WidgetPic({ s, id, w, h }: { s: State; id: string; w: number; h: number }) {
  const { dark, now, minute } = useApp();
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={{ width: w, height: h }}>
      <N n={draw(s, { id, w, h }, dark, now, minute, '')} l={lookFor(s, id)} />
    </View>
  );
}
