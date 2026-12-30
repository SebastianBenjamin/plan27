import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import { clock, Day, dayOf, fullYear, mins, utc } from '../core/dates';
import { hideToast, takeBack, useToast } from '../store';
import { icon, IconName } from './icons';
import { enterAll, Pop, Pushed, Rise, useGlide } from './motion';
import { useApp } from './use';
void DateTimePicker;
export type Kids = { children?: React.ReactNode };
export function T({
  size = 15,
  b,
  dim,
  color,
  style,
  children,
  lines,
  big,
  live,
  head,
}: Kids & {
  size?: number;
  b?: boolean;
  dim?: boolean;
  color?: string;
  style?: StyleProp<TextStyle>;
  lines?: number;
  big?: boolean;
  live?: boolean;
  head?: boolean;
}) {
  const { c, look } = useApp(),
    z = size * look.scale;
  return (
    <Text
      numberOfLines={lines}
      accessibilityLiveRegion={live ? 'polite' : undefined}
      accessibilityRole={head ? 'header' : undefined}
      maxFontSizeMultiplier={1.4}
      style={[
        {
          fontFamily: big && look.big ? look.big : b ? look.font.bold : look.font.regular,
          fontSize: z,
          lineHeight: z * (z > 27 ? 1.2 : 1.42),
          color: color ?? (dim ? c.mut : c.ink),
          fontVariant: ['tabular-nums'],
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
export const Icon = ({ name, size = 22, color }: { name: IconName; size?: number; color?: string }) => {
  const { c } = useApp();
  return <SvgXml xml={icon(name, color ?? c.ink)} width={size} height={size} />;
};
export const Svg = ({ xml, w, h, label }: { xml: string; w: number; h: number; label?: string }) => (
  <View accessible={!!label} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label}>
    <SvgXml xml={xml} width={w} height={h} />
  </View>
);
export function Tap({
  onPress,
  onLong,
  style,
  label,
  on,
  disabled,
  role = 'button',
  children,
  hint,
}: Kids & {
  onPress?: () => void;
  onLong?: () => void;
  style?: StyleProp<ViewStyle>;
  label?: string;
  on?: boolean;
  disabled?: boolean;
  role?: 'button' | 'switch' | 'checkbox' | 'link';
  hint?: string;
}) {
  return (
    <Pushed
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={role === 'switch' || role === 'checkbox' ? { checked: on, disabled } : { selected: on, disabled }}
      disabled={disabled}
      onPress={onPress}
      onLongPress={onLong}
      style={[{ minHeight: 44, justifyContent: 'center' }, style]}
    >
      {children}
    </Pushed>
  );
}
export function Btn({
  text,
  onPress,
  kind = 'main',
  style,
  disabled,
  small,
}: {
  text: string;
  onPress: () => void;
  kind?: 'main' | 'soft' | 'plain' | 'warn';
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  small?: boolean;
}) {
  const { c, pill } = useApp();
  return (
    <Tap
      onPress={onPress}
      disabled={disabled}
      style={[
        {
          minHeight: small ? 46 : 56,
          borderRadius: pill,
          paddingHorizontal: small ? 16 : 20,
          alignItems: 'center',
          backgroundColor: kind === 'main' ? c.acc : kind === 'soft' ? c.card : 'transparent',
        },
        style,
      ]}
    >
      <T b size={small ? 14.5 : 16.5} color={kind === 'main' ? c.on : kind === 'warn' ? c.tint : c.ink} lines={1}>
        {text}
      </T>
    </Tap>
  );
}
export function Round({
  name,
  label,
  onPress,
  main,
  size = 48,
}: {
  name: IconName;
  label: string;
  onPress: () => void;
  main?: boolean;
  size?: number;
}) {
  const { c, r } = useApp();
  return (
    <Tap
      label={label}
      onPress={onPress}
      style={{ width: size, height: size, borderRadius: r ? size / 2 : 0, backgroundColor: main ? c.acc : c.card, alignItems: 'center' }}
    >
      <Icon name={name} color={main ? c.on : c.ink} />
    </Tap>
  );
}
export function Chips<K extends string | number>({
  items,
  value,
  onChange,
  many,
}: {
  items: [K, string][];
  value: K | K[] | undefined;
  onChange: (k: K) => void;
  many?: boolean;
}) {
  const { c, pill } = useApp();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {items.map(([k, n]) => {
        const on = Array.isArray(value) ? value.includes(k) : value === k;
        return (
          <Tap
            key={k}
            role={many ? 'checkbox' : 'button'}
            on={on}
            onPress={() => onChange(k)}
            style={{ minHeight: 44, borderRadius: pill, paddingHorizontal: 15, backgroundColor: on ? c.ink : c.card }}
          >
            <T b size={14} color={on ? c.bg : c.ink}>
              {n}
            </T>
          </Tap>
        );
      })}
    </View>
  );
}
export function Seg<K extends string>({
  items,
  value,
  onChange,
  style,
}: {
  items: [K, string][];
  value: K;
  onChange: (k: K) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { c, pill } = useApp(),
    [w, setW] = useState(0),
    at = useGlide(
      Math.max(
        0,
        items.findIndex(x => x[0] === value),
      ) * w,
    ),
    r = Math.max(0, pill - 4);
  return (
    <View style={[{ backgroundColor: c.card, borderRadius: pill, padding: 4 }, style]}>
      <View style={{ flexDirection: 'row' }} onLayout={e => setW(e.nativeEvent.layout.width / items.length)}>
        {w > 0 && (
          <Animated.View
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: 0,
              width: w,
              borderRadius: r,
              backgroundColor: c.ink,
              transform: [{ translateX: at }],
            }}
          />
        )}
        {items.map(([k, n]) => (
          <Tap
            key={k}
            on={k === value}
            onPress={() => onChange(k)}
            style={{ flex: 1, alignItems: 'center', borderRadius: r, backgroundColor: !w && k === value ? c.ink : 'transparent' }}
          >
            <T b size={14.5} color={k === value ? c.bg : c.ink} lines={1}>
              {n}
            </T>
          </Tap>
        ))}
      </View>
    </View>
  );
}
const WD = ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
  WN = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export function Days({ value, onChange }: { value: number[]; onChange: (d: number[]) => void }) {
  const { c, r } = useApp();
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {WD.map((n, d) => {
        const on = value.includes(d);
        return (
          <Tap
            key={d}
            role="checkbox"
            on={on}
            label={WN[d]}
            onPress={() => onChange(on ? value.filter(x => x !== d) : [...value, d].sort())}
            style={{ flex: 1, height: 44, borderRadius: r ? 22 : 0, alignItems: 'center', backgroundColor: on ? c.acc : c.line }}
          >
            <T b size={14} color={on ? c.on : c.ink}>
              {n}
            </T>
          </Tap>
        );
      })}
    </View>
  );
}
export function Card({ children, style, main, pad = 16 }: Kids & { style?: StyleProp<ViewStyle>; main?: boolean; pad?: number }) {
  const { c, r } = useApp();
  return <View style={[{ backgroundColor: main ? c.acc : c.card, borderRadius: r, padding: pad }, style]}>{children}</View>;
}
export function H({ children, right }: Kids & { right?: string }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'baseline',
        marginTop: 22,
        marginBottom: 10,
        marginHorizontal: 4,
      }}
    >
      <T b size={16} head>
        {children}
      </T>
      {!!right && (
        <T dim size={14}>
          {right}
        </T>
      )}
    </View>
  );
}
export const Label = ({ children }: Kids) => (
  <T dim size={14} style={{ marginTop: 18, marginBottom: 8, marginHorizontal: 4 }}>
    {children}
  </T>
);
export function Field({
  label,
  value,
  onChange,
  hint,
  kind,
  lines,
  err,
  secure,
  auto,
  onDone,
  onFocus,
}: {
  label: string;
  value: string;
  onChange: (t: string) => void;
  hint?: string;
  kind?: 'number' | 'url' | 'pin';
  lines?: number;
  err?: string;
  secure?: boolean;
  auto?: boolean;
  onDone?: () => void;
  onFocus?: () => void;
}) {
  const { c, r, look } = useApp();
  return (
    <View style={{ flex: undefined }}>
      <Label>{label}</Label>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        placeholder={hint}
        placeholderTextColor={c.mut}
        secureTextEntry={secure}
        autoFocus={auto}
        multiline={!!lines}
        maxLength={kind === 'url' ? 2000 : kind === 'pin' ? 8 : lines ? 1000 : 120}
        keyboardType={kind === 'number' ? 'decimal-pad' : kind === 'pin' ? 'number-pad' : kind === 'url' ? 'url' : 'default'}
        autoCapitalize={kind || secure ? 'none' : 'sentences'}
        autoCorrect={!kind && !secure}
        onFocus={onFocus}
        onSubmitEditing={onDone}
        returnKeyType={onDone ? 'done' : undefined}
        style={{
          backgroundColor: c.card,
          color: c.ink,
          borderRadius: Math.min(r, 20),
          paddingHorizontal: 16,
          paddingVertical: 14,
          minHeight: lines ? 24 * lines + 28 : 54,
          textAlignVertical: lines ? 'top' : 'center',
          fontFamily: look.font.bold,
          fontSize: 16 * look.scale,
        }}
      />
      {!!err && <Err text={err} />}
    </View>
  );
}
export const Err = ({ text }: { text: string }) => {
  const { c, r, dark } = useApp();
  return text ? (
    <View
      style={{
        backgroundColor: dark ? '#3b2c19' : '#ffe9cf',
        borderRadius: Math.min(r, 16),
        paddingHorizontal: 14,
        paddingVertical: 10,
        marginTop: 10,
      }}
    >
      <T live size={14} color={dark ? '#ffd9a8' : '#5c3000'}>
        {text}
      </T>
    </View>
  ) : (
    <View style={{ backgroundColor: c.bg }} />
  );
};
export function Row({
  title,
  sub,
  right,
  onPress,
  onLong,
  tone,
  left,
}: {
  title: string;
  sub?: string;
  right?: React.ReactNode;
  onPress?: () => void;
  onLong?: () => void;
  tone?: string;
  left?: React.ReactNode;
}) {
  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8 }}>
      {left}
      <View style={{ flex: 1 }}>
        <T b>{title}</T>
        {!!sub && (
          <T size={13} color={tone} dim={!tone}>
            {sub}
          </T>
        )}
      </View>
      {typeof right === 'string' ? <T b>{right}</T> : right}
    </View>
  );
  return onPress ? (
    <Tap onPress={onPress} onLong={onLong}>
      {body}
    </Tap>
  ) : (
    body
  );
}
export function Switch({ on, onChange, label }: { on: boolean; onChange: (b: boolean) => void; label: string }) {
  const { c, r } = useApp(),
    x = useGlide(on ? 22 : 0, 180);
  return (
    <Tap role="switch" on={on} label={label} onPress={() => onChange(!on)} style={{ width: 56, height: 44, alignItems: 'flex-end' }}>
      <View style={{ width: 52, height: 30, borderRadius: r ? 15 : 0, padding: 3, backgroundColor: on ? c.acc : c.line }}>
        <Animated.View
          style={{ width: 24, height: 24, borderRadius: r ? 12 : 0, backgroundColor: on ? c.on : c.mut, transform: [{ translateX: x }] }}
        />
      </View>
    </Tap>
  );
}
export const SwitchRow = ({
  title,
  sub,
  on,
  onChange,
  onOpen,
}: {
  title: string;
  sub?: string;
  on: boolean;
  onChange: (b: boolean) => void;
  onOpen?: () => void;
}) => (
  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
    <View style={{ flex: 1 }}>
      <Row title={title} sub={sub} onPress={onOpen} />
    </View>
    <Switch label={title} on={on} onChange={onChange} />
  </View>
);
export function Stepper({ text, less, more }: { text: string; less: () => void; more: () => void }) {
  const { c, r } = useApp(),
    b = { width: 44, height: 44, borderRadius: r ? 22 : 0, backgroundColor: c.line, alignItems: 'center' as const };
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: c.card,
        borderRadius: Math.min(r, 22),
        padding: 6,
        paddingLeft: 16,
        gap: 6,
      }}
    >
      <T style={{ flex: 1 }} live>
        {text}
      </T>
      <Tap label="Less" onPress={less} style={b}>
        <Icon name="minus" size={20} />
      </Tap>
      <Tap label="More" onPress={more} style={b}>
        <Icon name="plus" size={20} />
      </Tap>
    </View>
  );
}
// ---------- Date and time. Android's own pickers; a plain field when developing in a browser.
const web = Platform.OS === 'web',
  iso = (d: Day) => utc(d).toISOString().slice(0, 10);
function Web({ type, value, onChange }: { type: string; value: string; onChange: (v: string) => void }) {
  return React.createElement('input', {
    type,
    value,
    'aria-label': type,
    onChange: (e: { target: { value: string } }) => onChange(e.target.value),
    style: { height: 44, border: 0, borderRadius: 12, padding: '0 10px', fontSize: 15 },
  });
}
const local = (d: Day) => new Date(utc(d).getUTCFullYear(), utc(d).getUTCMonth(), utc(d).getUTCDate());
const pickDate = (value: Day | undefined, onChange: (d: Day) => void, min?: Day) =>
  DateTimePickerAndroid.open({
    value: value === undefined ? new Date() : local(value),
    mode: 'date',
    minimumDate: min === undefined ? undefined : local(min),
    onChange: (e, d) => {
      if (e.type === 'set' && d) onChange(dayOf(d.getFullYear(), d.getMonth(), d.getDate()));
    },
  });
export const pickTime = (value: string | undefined, onChange: (t: string) => void) => {
  if (Platform.OS === 'web') return;
  const d = new Date(),
    m = mins(value) ?? Math.ceil((d.getHours() * 60 + d.getMinutes() + 1) / 30) * 30;
  d.setHours(Math.floor((m % 1440) / 60), m % 60, 0, 0);
  DateTimePickerAndroid.open({
    value: d,
    mode: 'time',
    is24Hour: true,
    onChange: (e, t) => e.type === 'set' && t && onChange(clock(t.getHours() * 60 + t.getMinutes())),
  });
};
// The day and the time as two buttons next to each other
export function WhenPick({
  day,
  time,
  dayText,
  min,
  onDay,
  onTime,
}: {
  day: Day;
  time?: string;
  dayText: string;
  min: Day;
  onDay: (d: Day) => void;
  onTime: (t: string | undefined) => void;
}) {
  const { c, r } = useApp(),
    box = {
      flex: 1,
      minHeight: 50,
      borderRadius: Math.min(r, 20),
      backgroundColor: c.card,
      paddingHorizontal: 14,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    } as const;
  return (
    <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
      {web ? (
        <Web type="date" value={iso(day)} onChange={v => v && onDay(Math.floor(Date.parse(v + 'T00:00:00Z') / 864e5))} />
      ) : (
        <Tap label={`Day, ${dayText}`} onPress={() => pickDate(day, onDay, min)} style={{ ...box, justifyContent: 'flex-start' }}>
          <Icon name="calendar" size={20} color={c.tint} />
          <T b size={14.5} lines={1} style={{ flexShrink: 1 }}>
            {dayText}
          </T>
        </Tap>
      )}
      {web ? (
        <Web type="time" value={time ?? ''} onChange={v => onTime(v || undefined)} />
      ) : (
        <View style={{ ...box, paddingHorizontal: 0, gap: 0 }}>
          <Tap
            label={time ? `Time, ${time}` : 'Add a time'}
            onPress={() => pickTime(time, onTime)}
            style={{
              flex: 1,
              minHeight: 50,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'flex-start',
              gap: 8,
              paddingLeft: 14,
            }}
          >
            <Icon name="today" size={20} color={c.tint} />
            <T b size={14.5} lines={1} style={{ flexShrink: 1 }}>
              {time ?? 'Add a time'}
            </T>
          </Tap>
          {!!time && (
            <Tap label="Clear the time" onPress={() => onTime(undefined)} style={{ width: 44, alignItems: 'center' }}>
              <Icon name="x" size={16} color={c.mut} />
            </Tap>
          )}
        </View>
      )}
    </View>
  );
}
export function DateRow({
  title,
  value,
  onChange,
  min,
  none,
}: {
  title: string;
  value?: Day;
  onChange: (d: Day | undefined) => void;
  min?: Day;
  none?: boolean;
}) {
  const { c, r } = useApp();
  const open = () => pickDate(value, onChange, min);
  return (
    <Pick
      title={title}
      text={value === undefined ? 'Pick a date' : fullYear(value)}
      onPress={open}
      clear={none && value !== undefined ? () => onChange(undefined) : undefined}
      r={r}
      bg={c.card}
    >
      {web && (
        <Web
          type="date"
          value={value === undefined ? '' : iso(value)}
          onChange={v => onChange(v ? Math.floor(Date.parse(v + 'T00:00:00Z') / 864e5) : undefined)}
        />
      )}
    </Pick>
  );
}
export function TimeRow({
  title,
  value,
  onChange,
  none,
  bare,
}: {
  title: string;
  value?: string;
  onChange: (t: string | undefined) => void;
  none?: boolean;
  bare?: boolean;
}) {
  const { c, r } = useApp();
  const open = () => pickTime(value, onChange);
  return (
    <Pick
      title={title}
      text={value ?? 'Any time'}
      onPress={open}
      clear={none && value ? () => onChange(undefined) : undefined}
      r={r}
      bg={bare ? 'transparent' : c.card}
      bare={bare}
    >
      {web && <Web type="time" value={value ?? ''} onChange={v => onChange(v || undefined)} />}
    </Pick>
  );
}
function Pick({
  title,
  text,
  onPress,
  clear,
  r,
  bg,
  children,
  bare,
}: Kids & { title: string; text: string; onPress: () => void; clear?: () => void; r: number; bg: string; bare?: boolean }) {
  const { c } = useApp();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: bg,
        borderRadius: Math.min(r, 20),
        minHeight: 56,
        paddingLeft: bare ? 0 : 16,
        paddingRight: bare ? 0 : 8,
        gap: 4,
      }}
    >
      <T b style={{ flex: 1 }}>
        {title}
      </T>
      {web ? (
        children
      ) : (
        <Tap
          label={`${title}, ${text}`}
          onPress={onPress}
          style={{ backgroundColor: c.line, borderRadius: r ? 16 : 0, paddingHorizontal: 14 }}
        >
          <T b size={14.5}>
            {text}
          </T>
        </Tap>
      )}
      {clear && (
        <Tap label={`Clear ${title}`} onPress={clear} style={{ width: 44, alignItems: 'center' }}>
          <Icon name="x" size={18} color={c.mut} />
        </Tap>
      )}
    </View>
  );
}
// ---------- Pages
const BAR = 44;
// The day, week or month that is shown, with an arrow on each side
export function Dates({ text, what, onMove }: { text: string; what: string; onMove: (by: number) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}>
      <Round name="left" label={`The ${what} before`} size={BAR} onPress={() => onMove(-1)} />
      <T b size={16} lines={1} live style={{ flex: 1, textAlign: 'center' }}>
        {text}
      </T>
      <Round name="right" label={`The next ${what}`} size={BAR} onPress={() => onMove(1)} />
    </View>
  );
}
export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));
export function Page({
  title,
  sub,
  back,
  right,
  children,
  foot,
  tabs,
  onBack,
  plain,
  fixed,
  add,
}: Kids & {
  title?: string;
  sub?: string;
  back?: boolean;
  right?: React.ReactNode;
  foot?: React.ReactNode;
  tabs?: boolean;
  onBack?: () => void;
  plain?: boolean;
  fixed?: boolean; // no scrolling of its own
  add?: { label: string; go: () => void }; // what the plus does here
}) {
  const { c } = useApp();
  const inner = back || onBack;
  // The same bar on every page: a title, then add, reminders and settings on the main pages, or back on the ones inside them.
  const top = !plain && (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        height: 64,
        paddingHorizontal: 20,
        width: '100%',
        maxWidth: 620,
        alignSelf: 'center',
      }}
    >
      {inner && <Round name="left" label="Back" size={BAR} onPress={onBack ?? goBack} />}
      <View style={{ flex: 1, marginLeft: inner ? 4 : 0 }}>
        <T b size={22} head lines={1}>
          {title}
        </T>
        {!!sub && (
          <T dim size={13} lines={1}>
            {sub}
          </T>
        )}
      </View>
      {right}
      {!inner && (
        <>
          {add && <Round name="plus" main label={add.label} size={BAR} onPress={add.go} />}
          <Round name="bell" label="Reminders" size={BAR} onPress={() => router.push('/alerts')} />
          <Round name="gear" label="Settings" size={BAR} onPress={() => router.push('/settings')} />
        </>
      )}
    </View>
  );
  return (
    <SafeAreaView edges={tabs ? ['top'] : ['top', 'bottom']} style={{ flex: 1, backgroundColor: c.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        {top}
        {fixed && <View style={{ flex: 1, paddingHorizontal: 20, width: '100%', maxWidth: 620, alignSelf: 'center' }}>{children}</View>}
        {!fixed && (
          <ScrollView
            contentContainerStyle={{
              paddingHorizontal: 20,
              paddingTop: plain ? 16 : 0,
              paddingBottom: 28,
              flexGrow: 1,
              width: '100%',
              maxWidth: 620,
              alignSelf: 'center',
            }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {enterAll(children)}
          </ScrollView>
        )}
        {foot && (
          <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 14, width: '100%', maxWidth: 620, alignSelf: 'center' }}>
            {foot}
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
export function Sheet({ open, onClose, title, sub, children }: Kids & { open: boolean; onClose: () => void; title: string; sub?: string }) {
  const { c, r } = useApp(),
    e = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable
          accessibilityLabel="Close"
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(5,8,9,0.65)' }]}
        />
        <Rise style={{ backgroundColor: c.bg, borderTopLeftRadius: r ? r + 6 : 0, borderTopRightRadius: r ? r + 6 : 0, maxHeight: '88%' }}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 20, paddingTop: 24, paddingBottom: 20 + e.bottom }}
          >
            <T b size={21} head>
              {title}
            </T>
            {!!sub && (
              <T dim style={{ marginTop: 4 }}>
                {sub}
              </T>
            )}
            <View style={{ height: 16 }} />
            {children}
          </ScrollView>
        </Rise>
      </KeyboardAvoidingView>
    </Modal>
  );
}
export function Toast({ bottom }: { bottom: number }) {
  const t = useToast(),
    { c, pill } = useApp();
  useEffect(() => {
    if (!t) return;
    const i = setTimeout(() => hideToast(t.id), 6000);
    return () => clearTimeout(i);
  }, [t]);
  if (!t) return null;
  return (
    <Rise
      key={t.id}
      from={90}
      style={{
        position: 'absolute',
        left: 16,
        right: 16,
        bottom,
        backgroundColor: c.ink,
        borderRadius: pill,
        minHeight: 52,
        paddingLeft: 18,
        paddingRight: 6,
        flexDirection: 'row',
        alignItems: 'center',
      }}
    >
      <T color={c.bg} style={{ flex: 1 }} lines={2} live>
        {t.text}
      </T>
      {t.undo && (
        <Tap onPress={takeBack} style={{ paddingHorizontal: 14 }}>
          <T b color={c.bg}>
            Undo
          </T>
        </Tap>
      )}
    </Rise>
  );
}
// "Tap again to delete"
export function Sure({ text, again = 'Tap again to delete', onPress }: { text: string; again?: string; onPress: () => void }) {
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return;
    const i = setTimeout(() => setSure(false), 4000);
    return () => clearTimeout(i);
  }, [sure]);
  return <Btn kind="warn" small text={sure ? again : text} onPress={() => (sure ? onPress() : setSure(true))} />;
}
export function Nothing({ title, text, act, onPress }: { title: string; text: string; act?: string; onPress?: () => void }) {
  const { c, r } = useApp();
  return (
    <View style={{ borderWidth: 2, borderStyle: 'dashed', borderColor: c.line, borderRadius: r, padding: 24, marginTop: 20 }}>
      <T b size={24}>
        {title}
      </T>
      <T dim style={{ marginTop: 8 }}>
        {text}
      </T>
      {act && <Btn text={act} onPress={onPress!} style={{ marginTop: 20 }} />}
    </View>
  );
}
export function TickBox({ on, size = 24 }: { on: boolean; size?: number }) {
  const { c, r } = useApp();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: r ? size / 2 : 0,
        borderWidth: 2,
        borderColor: c.tint,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {on && (
        <Pop
          style={{
            width: size,
            height: size,
            borderRadius: r ? size / 2 : 0,
            backgroundColor: c.acc,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name="check" size={size * 0.62} color={c.on} />
        </Pop>
      )}
    </View>
  );
}
