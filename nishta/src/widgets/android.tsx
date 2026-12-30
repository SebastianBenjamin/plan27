// Draws a widget with the parts Android gives home screen widgets, and answers taps on it.
import React from 'react';
import {
  FlexWidget,
  OverlapWidget,
  requestWidgetUpdate,
  SvgWidget,
  TextWidget,
  WidgetInfo,
  WidgetTaskHandlerProps,
} from 'react-native-android-widget';
import { buy, finished, late, moreLeft, saveItem, saveProduct, skip, tick } from '../core/actions';
import { minutesNow, today, weekday } from '../core/dates';
import { newItem, State } from '../core/model';
import { setNow } from '../core/nudge';
import { flip, saveNote } from '../core/pages';
import { load, quiet, refresh as catchUp } from '../store';
import { Ask, draw as plan, lookFor } from './draw';
import { WIDGETS } from './list';
import type { Node, Size, Style, Tap } from './node';
type Fonts = { regular: string; bold: string; big?: string };
const size = (n?: Size): 'match_parent' | number | undefined => (n === 'fill' ? 'match_parent' : n),
  place = { start: 'flex-start', center: 'center', end: 'flex-end', between: 'space-between' } as const,
  clean = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;
const common = (s: Style = {}) =>
  clean({
    width: size(s.w),
    height: size(s.h),
    flex: s.flex,
    backgroundColor: s.bg as `#${string}` | undefined,
    borderRadius: s.r,
    borderWidth: s.border ? 1.5 : undefined,
    borderColor: s.border as `#${string}` | undefined,
    marginTop: s.mt,
    paddingTop: s.pt ?? s.py ?? s.p,
    paddingBottom: s.pb ?? s.py ?? s.p,
    paddingLeft: s.pl ?? s.px ?? s.p,
    paddingRight: s.pr ?? s.px ?? s.p,
  });
// "add" opens the small quick add window. It has its own address, so the full app does not come up.
const click = (t?: Tap): object =>
  !t
    ? {}
    : t.do === 'open'
      ? { clickAction: 'OPEN_URI', clickActionData: { uri: t.path === 'add' ? 'nishta-quick://add' : `nishta://${t.path}` } }
      : { clickAction: t.do.toUpperCase(), clickActionData: { ...t } };
// Android keeps the spoken name of the widget drawn before, unless each one says its own.
const words = (n: Node): string[] => (n.k === 'text' ? [n.t] : n.k === 'svg' ? [] : n.c.flatMap(words));
const named = (n: Node): Node => (n.k === 'text' || n.k === 'svg' || n.label ? n : { ...n, label: words(n).join(', ') });
function draw(n: Node, font: Fonts, key: number, inRow: boolean): React.JSX.Element {
  if (n.k === 'text' && n.s?.flex)
    return (
      <FlexWidget key={key} style={{ flex: n.s.flex, width: 0, flexDirection: 'column' }}>
        {draw({ ...n, s: { ...n.s, flex: undefined, w: 'fill' } }, font, 0, false)}
      </FlexWidget>
    );
  if (n.k === 'text')
    return (
      <TextWidget
        key={key}
        text={n.t}
        maxLines={n.lines ?? 1}
        truncate="END"
        allowFontScaling={false}
        {...click(n.tap)}
        style={{
          ...common(n.s),
          fontSize: n.size,
          color: n.color as `#${string}`,
          fontFamily: n.big && font.big ? font.big : n.bold ? font.bold : font.regular,
          textAlign: n.align ?? 'left',
        }}
      />
    );
  if (n.k === 'svg') return <SvgWidget key={key} svg={n.svg} style={{ width: n.w, height: n.h }} />;
  const kids = n.c.map((c, i) => draw(c, font, i, n.k === 'row')),
    base = common(n.s),
    label = n.label ? { accessibilityLabel: n.label } : {};
  if (n.k === 'stack')
    return (
      <OverlapWidget key={key} {...click(n.tap)} {...label} style={base}>
        {n.c.map((c, i) => (
          <FlexWidget key={i} style={{ width: 'match_parent', height: 'match_parent', alignItems: 'center', justifyContent: 'center' }}>
            {draw(c, font, 0, false)}
          </FlexWidget>
        ))}
      </OverlapWidget>
    );
  // Android needs the shared side of a flexible part spelled out.
  if (n.s.flex) {
    if (inRow) base.width ??= 0;
    else base.height ??= 0;
  }
  return (
    <FlexWidget
      key={key}
      {...click(n.tap)}
      {...label}
      style={{
        ...base,
        flexDirection: n.k === 'row' ? 'row' : 'column',
        overflow: 'hidden',
        ...(n.s.gap ? { flexGap: n.s.gap } : {}),
        ...(n.s.align ? { alignItems: place[n.s.align] } : {}),
        ...(n.s.justify ? { justifyContent: place[n.s.justify] } : {}),
      }}
    >
      {kids}
    </FlexWidget>
  );
}
// "Late" and "Skip" ask their question inside the widget. The question goes away by itself after a minute.
let ask: { what: Ask; at: number } = { what: '', at: 0 };
const asking = () => (Date.now() - ask.at < 60_000 ? ask.what : '');
// Another day, week or month stays on a calendar widget for ten minutes, then it is the present one again.
const paged: Record<string, { by: number; at: number }> = {};
const pageOf = (id: string) => (paged[id] && Date.now() - paged[id].at < 600_000 ? paged[id].by : 0);
export function widget(s: State, info: Pick<WidgetInfo, 'widgetName' | 'width' | 'height'>) {
  const l = lookFor(s, info.widgetName),
    font: Fonts = { ...l.font, big: l.big },
    one = (dark: boolean) =>
      draw(
        named(
          plan(s, { id: info.widgetName, w: info.width, h: info.height }, dark, today(), minutesNow(), asking(), pageOf(info.widgetName)),
        ),
        font,
        0,
        false,
      );
  return s.set.mode === 'phone' ? { light: one(false), dark: one(true) } : one(s.set.mode === 'dark');
}
function change(s: State, t: Tap): State {
  const now = today();
  switch (t.do) {
    case 'tick':
      return tick(s, t.day, t.id, now);
    case 'skip':
      return skip(s, t.day, t.id, t.why, now);
    case 'late':
      return late(s, now, t.min);
    case 'add':
      return saveItem(s, newItem(now, { kind: 'task', name: t.name, rep: { type: 'once' } }));
    case 'buy': {
      const p = s.products.find(x => x.id === t.id);
      return p ? buy(p.have ? finished(s, t.id, now) : s, t.id, now) : s;
    }
    case 'line': {
      const n = s.notes.find(x => x.id === t.note && !x.lock);
      return n ? saveNote(s, { ...n, blocks: flip(n.blocks, t.id), at: Date.now() }) : s;
    }
    case 'left':
      return moreLeft(s, t.id, now + 7);
    case 'wait': {
      const p = s.products.find(x => x.id === t.id),
        sat = now + ((5 - weekday(now) + 7) % 7 || 7);
      return p ? (p.have ? finished(s, t.id, now, sat) : saveProduct(s, { ...p, ask: sat })) : s;
    }
  }
  return s;
}
export async function onWidget({ widgetInfo, widgetAction, clickAction, clickActionData, renderWidget }: WidgetTaskHandlerProps) {
  if (widgetAction === 'WIDGET_DELETED') return;
  catchUp();
  const t = clickActionData as Tap | undefined;
  if (widgetAction === 'WIDGET_CLICK' && t && clickAction !== 'OPEN_URI') {
    if (t.do === 'page') paged[t.id] = { by: t.by, at: Date.now() };
    else ask = { what: t.do === 'ask' ? t.what : '', at: Date.now() };
    if (t.do !== 'ask' && t.do !== 'page') quiet(s => change(s, t));
  }
  renderWidget(widget(load(), widgetInfo));
  if (widgetAction === 'WIDGET_CLICK' && t?.do !== 'ask' && t?.do !== 'page') await redraw();
  setNow(load());
}
// Every widget shows the same day, so all of them are drawn again after a change.
export const redraw = async () => {
  for (const w of WIDGETS)
    await requestWidgetUpdate({ widgetName: w.id, renderWidget: info => widget(load(), info), widgetNotFound: () => {} }).catch(() => {});
};
// An answer given on a notification, with the app closed.
export async function onAnswer() {
  catchUp();
  setNow(load());
  await redraw();
}
