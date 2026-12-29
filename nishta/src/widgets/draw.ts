// What each widget shows, for any size. Pure, so the app's previews, the tests and Android all use the same.
import { Day, full, short, WEEKDAY, weekday } from '../core/dates';
import { State, WHYS } from '../core/model';
import { dayList, Due, isMust, productWords, queue, shownAt, shownName, stat } from '../core/rules';
import { hero, middle } from '../theme/hero';
import { Colors, Look, lookOf } from '../theme/looks';
import type { WidgetId } from './list';
import { col, Node, row, stack, Style, svg, Tap, text } from './node';
export type Ask = '' | 'late' | 'skip';
export type Box = { id: string; w: number; h: number };
export const lookFor = (s: State, id: string): Look => lookOf(s.set.same ? s.set.theme : (s.set.widgets[id] ?? s.set.theme));
const pic = (l: Look, c: Colors, w: number, h: number, n: number, of: number): Node => ({
  k: 'svg',
  w,
  h,
  svg: hero(l.name, c, w, h, n, of),
});
export function draw(s: State, box: Box, dark: boolean, now: Day, minute: number, ask: Ask): Node {
  const l = lookFor(s, box.id),
    c = dark ? l.dark : l.light,
    { w, h } = box,
    r = l.r ? Math.min(l.r + 2, 28) : 0,
    pill = l.r ? Math.min(l.r, 22) : 0,
    tiny = w < 100 || h < 70,
    pad = tiny ? 8 : h < 110 ? 12 : 16,
    // The lime card keeps its own colours on the Now widget.
    lime = l.name === 'Stack' && box.id === 'Now',
    bg = lime ? c.acc : c.bg,
    ink = lime ? c.on : c.ink,
    st = stat(s, now, now),
    of = st.must.length || 5,
    k = st.must.length ? st.ok.length : Math.round((5 * st.done) / Math.max(1, st.all)),
    z = (n: number) => Math.round(n * l.scale * 10) / 10,
    open = (path: string): Tap => ({ do: 'open', path }),
    base: Style = { w: 'fill', h: 'fill', bg, r, p: pad },
    say = (a: string, b: string, path: string) =>
      col(
        { ...base, align: 'center', justify: 'center' },
        [
          text(a, z(tiny ? 12 : 16), ink, { bold: true, lines: 2, align: 'center' }),
          !tiny && h > 90 && text(b, z(13), lime ? c.on : c.mut, { lines: 2, align: 'center' }),
        ],
        open(path),
        a,
      );
  const button = (t: string, tap: Tap, main = false): Node =>
    row(
      { flex: 1, h: 44, bg: main ? (lime ? c.on : c.acc) : lime ? '#9ed563' : c.card, r: pill, align: 'center', justify: 'center' },
      [text(t, z(14), main ? (lime ? '#ffffff' : c.on) : ink, { bold: true })],
      tap,
      t,
    );
  if (!s.ready && box.id !== 'QuickAdd') return say('Open Nishta to start', 'It is empty until you add something', '');
  const q = queue(s, now, now, minute),
    x = q[0];
  const line = (y: Due, i: number): Node => {
    const did = y.mark?.s === 'done';
    return row({ w: 'fill', h: 44, align: 'center', gap: w < 170 ? 0 : 6, mt: i ? 2 : 0 }, [
      row(
        { w: 34, h: 44, align: 'center' },
        [
          row(
            { w: 24, h: 24, r: l.r ? Math.min(l.r, 12) : 0, border: c.tint, bg: did ? c.acc : c.bg, align: 'center', justify: 'center' },
            [
              did &&
                svg(
                  14,
                  14,
                  `<path d="M2 7.500l3.300 3.300L12 4" fill="none" stroke="${c.on}" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"/>`,
                ),
            ],
          ),
        ],
        { do: 'tick', id: y.item.id, day: now },
        `${did ? 'Open again' : 'Done'}: ${shownName(s, y.item)}`,
      ),
      text(shownName(s, y.item), z(w < 170 ? 13.5 : 15), did ? c.mut : c.ink, { bold: true, s: { flex: 1 } }),
      w > 170 && text(y.mark?.s === 'skip' ? 'Skipped' : shownAt(s, y, now), z(13), c.mut),
    ]);
  };
  switch (box.id as WidgetId) {
    case 'Now': {
      if (!x)
        return st.all
          ? say(
              st.done === st.all ? (st.all > 1 ? `All ${st.all} done` : 'Done for today') : "That's the day",
              st.must.length ? `${st.ok.length} of ${st.must.length} must-dos` : `${st.done} of ${st.all} done`,
              '',
            )
          : say('Nothing planned today', 'Tap to add something', 'item');
      const id = x.item.id,
        name = shownName(s, x.item),
        at = shownAt(s, x, now);
      if (ask && w >= 170 && h >= 100) {
        const list: [string, Tap][] =
          ask === 'late'
            ? [15, 30, 60].map(m => [m === 60 ? '1 hour' : `${m} min`, { do: 'late', min: m }])
            : WHYS.slice(0, h < 150 && w < 260 ? 1 : 3).map(y => [y, { do: 'skip', id, day: now, why: y }]);
        const b: [string, Tap][] = [...list, [w < 260 ? 'Back' : 'Go back', { do: 'ask', what: '' }]];
        const two = h >= 140;
        return col({ ...base, justify: 'between' }, [
          text(ask === 'late' ? 'How late are you?' : 'Why skip it?', z(h < 170 ? 14 : 19), ink, { bold: true }),
          two
            ? col({ w: 'fill' }, [
                row(
                  { w: 'fill', gap: 8 },
                  b.slice(0, 2).map(y => button(y[0], y[1])),
                ),
                row(
                  { w: 'fill', gap: 8, mt: 8 },
                  b.slice(2).map(y => button(y[0], y[1])),
                ),
              ])
            : row(
                { w: 'fill', gap: 6 },
                b.filter((_, i) => w >= 300 || i !== 2 || b.length < 4).map(y => button(y[0], y[1])),
              ),
        ]);
      }
      const art = !lime && w >= 250 && h >= 130,
        aw = Math.min(136, Math.round(w * 0.38)),
        ah = Math.min(92, h - 2 * pad - 60),
        // Kalam and Anton have taller lines than the other fonts.
        tall = (l.name === 'Chalk' ? 1.62 : l.name === 'Poster' ? 1.52 : 1.32) * l.scale,
        buttons = w >= 170 && h >= 100,
        room = h - 2 * pad - (buttons ? 50 : 0),
        when = !tiny && h >= 90 && room >= 44,
        left = room - (when ? 14.5 * tall : 0),
        // The largest name that fits: one line if it is short, else two, else a smaller line.
        wide = w - 2 * pad - (art ? aw + 10 : 0),
        fits = (n: number, lines: number) =>
          n * tall * lines <= left && name.length * n * l.scale * 0.6 <= wide * lines * (lines > 1 ? 0.85 : 1),
        [size, lines] = (
          [
            [30, 1],
            [30, 2],
            [24, 1],
            [24, 2],
            [20, 1],
            [20, 2],
            [17, 1],
            [17, 2],
            [14, 2],
          ] as const
        ).find(y => fits(y[0], y[1])) ?? [Math.min(20, Math.max(13, Math.floor(left / tall))), 1],
        next = left - size * tall * lines >= 14.5 * tall,
        head = col({ flex: 1 }, [
          when &&
            text([at, isMust(x, now) ? 'must-do' : ''].filter(Boolean).join(', ') || 'Any time', z(13.5), lime ? c.on : c.tint, {
              bold: true,
            }),
          text(name, z(size), ink, { bold: true, big: true, lines }),
          next &&
            !tiny &&
            !!q[1] &&
            text(`Next: ${shownName(s, q[1].item)}${q[1].at !== null ? `, ${shownAt(s, q[1], now)}` : ''}`, z(13), ink),
        ]);
      return col({ ...base, justify: buttons ? 'between' : 'center' }, [
        row({ w: 'fill', align: 'start', gap: 10 }, [head, art && pic(l, c, aw, ah, k, of)], open(''), `Now: ${name}`),
        buttons &&
          row({ w: 'fill', gap: 8 }, [
            button('Done', { do: 'tick', id, day: now }, true),
            button('Late', { do: 'ask', what: 'late' }),
            button('Skip', { do: 'ask', what: 'skip' }),
          ]),
      ]);
    }
    case 'NextUp': {
      if (!q.length)
        return st.all
          ? say(st.done === st.all ? (st.all > 1 ? `All ${st.all} done` : 'Done for today') : "That's the day", 'See you tomorrow', '')
          : say('Nothing planned today', 'Tap to add something', 'item');
      const n = Math.max(1, Math.floor((h - 2 * pad + 2) / 46));
      return col({ ...base, justify: 'center' }, q.slice(0, n).map(line));
    }
    case 'WholeDay': {
      const all = dayList(s, now, now);
      if (!all.length) return say('Nothing planned today', 'Tap to add something', 'item');
      const n = Math.max(1, Math.floor((h - 2 * pad - 24) / 46)),
        // When not all fit, start where the day is now.
        from = Math.max(0, Math.min(all.length - n, all.findIndex(y => !y.mark) - 1)),
        more = all.length - n;
      return col(base, [
        row(
          { w: 'fill', align: 'center', justify: 'between', h: 26 },
          [
            text(`${w > 230 ? WEEKDAY[weekday(now)] + ', ' : ''}${w > 230 ? full(now) : short(now)}`, z(15.5), c.ink, { bold: true }),
            text(st.must.length ? `${st.ok.length} of ${st.must.length}` : more > 0 ? `${st.done} of ${all.length}` : '', z(13.5), c.tint, {
              bold: true,
            }),
          ],
          open(''),
        ),
        ...all.slice(from, from + n).map(line),
      ]);
    }
    case 'DayRing': {
      const pw = w - 2 * pad,
        ph = h - 2 * pad,
        a = middle(l.name) && l.name !== 'Track' ? Math.min(pw, ph) : 0,
        words = `${st.ok.length}/${st.must.length}`,
        art = pic(l, c, Math.max(20, Math.round(a || pw)), Math.max(20, Math.round(a || Math.min(ph, pw * 1.1))), k, of);
      return stack(
        { ...base },
        [art, a > 60 && st.must.length > 0 && text(words, z(a * 0.23), c.ink, { bold: true, align: 'center' })],
        open(''),
        st.must.length ? `${st.ok.length} of ${st.must.length} must-dos done` : `${st.done} of ${st.all} done`,
      );
    }
    case 'QuickAdd': {
      const add = open('add');
      if (w < 150)
        return stack(
          { ...base, bg: c.acc },
          [svg(30, 30, `<path d="M15 4v22M4 15h22" stroke="${c.on}" stroke-width="4" stroke-linecap="round"/>`)],
          add,
          'Add a task',
        );
      const often = usual(s),
        chips = h >= 112 && often.length > 0;
      return col({ ...base, p: undefined, px: pad, py: h < 70 ? 6 : pad, justify: 'center' }, [
        row(
          { w: 'fill', h: h < 70 ? 44 : 48, bg: c.card, r: pill, px: 16, align: 'center', justify: 'between' },
          [text('Type a task', z(15), c.mut), text('+', z(22), c.tint, { bold: true })],
          add,
          'Type a task',
        ),
        chips &&
          row(
            { w: 'fill', gap: 8, mt: 8 },
            often.slice(0, w > 280 ? 3 : 2).map(n => button(n, { do: 'add', name: n })),
          ),
      ]);
    }
    case 'RunningOut': {
      const list = s.products
        .filter(p => p.on && ((p.have && p.days > 0 && p.finish !== undefined) || !p.have))
        .sort((a, b) => Number(a.have) - Number(b.have) || (a.finish ?? 0) - (b.finish ?? 0));
      const p = list.sort((a, b) => (a.have ? a.finish! : (a.ask ?? now)) - (b.have ? b.finish! : (b.ask ?? now)))[0];
      if (!p) return say('No products yet', 'Tap to add one', 'product');
      const hot = p.have ? p.finish! <= now : (p.ask ?? now) <= now;
      if (hot && h >= 100 && w >= 170)
        return col({ ...base, justify: 'between' }, [
          col(
            { w: 'fill' },
            [text(p.name, z(h < 140 ? 17 : 21), c.ink, { bold: true }), h >= 130 && text(productWords(p, now), z(13.5), c.tint)],
            open(`finish?id=${p.id}`),
          ),
          row({ w: 'fill', gap: 8 }, [
            button('Bought', { do: 'buy', id: p.id }, true),
            p.have && button(w < 340 ? '+1 week' : '1 more week', { do: 'left', id: p.id }),
            (w > 250 || !p.have) && button('Buy later', { do: 'wait', id: p.id }),
          ]),
        ]);
      const n = Math.max(1, Math.floor((h - 2 * pad + 6) / 40));
      return col(
        { ...base, justify: 'center' },
        list
          .slice(0, n)
          .map((y, i) =>
            row(
              { w: 'fill', h: 36, mt: i ? 4 : 0, align: 'center', gap: 8 },
              [
                text(y.name, z(15), c.ink, { bold: true, s: { flex: 1 } }),
                w > 170 && text(y.have ? short(y.finish!) : 'To buy', z(13), y.have ? c.mut : c.tint),
              ],
              open(`finish?id=${y.id}`),
            ),
          ),
      );
    }
  }
  return say('Nishta', '', '');
}
// The tasks added most, once something was added at least twice. Nothing is suggested before that.
export function usual(s: State): string[] {
  const n = new Map<string, [string, number]>();
  for (const i of s.items)
    if (i.rep.type === 'once' && i.name.length <= 16 && !i.hidden) {
      const k = i.name.toLowerCase();
      n.set(k, [i.name, (n.get(k)?.[1] ?? 0) + 1]);
    }
  return [...n.values()]
    .filter(x => x[1] > 1)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(x => x[0]);
}
