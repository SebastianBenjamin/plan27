// What each widget shows, for any size. Pure, so the app's previews, the tests and Android all use the same.
import { calList, monthDays, move, pick, special, weekOf } from '../core/cal';
import { clock, Day, full, monthName, monthOf, plural, short, utc, WEEK, WEEKDAY, weekday } from '../core/dates';
import { State, WHYS } from '../core/model';
import { firstWords, pinned, ticks, titleOf } from '../core/pages';
import { dayList, Due, isMust, lateBy, later, nextToday, parts, productWords, queue, shownAt, shownName, stat } from '../core/rules';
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
export function draw(s: State, box: Box, dark: boolean, now: Day, minute: number, ask: Ask, by = 0): Node {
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
    { n: k, of } = parts(st),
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
  const then = nextToday(s, now, minute),
    q = queue(s, now, now, minute),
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
        return then
          ? say('All done for now', `${shownName(s, then.x.item)} at ${then.at}`, '')
          : st.all
            ? say(
                st.done === st.all ? (st.all > 1 ? `All ${st.all} done` : 'Done for today') : "That's the day",
                st.must.length ? `${st.ok.length} of ${st.must.length} must-dos` : `${st.done} of ${st.all} done`,
                '',
              )
            : say('Nothing planned today', 'Tap to add something', 'item');
      const id = x.item.id,
        name = shownName(s, x.item),
        at = (later(s, x, now, minute) ? 'Next, ' : '') + shownAt(s, x, now);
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
        return then
          ? say('All done for now', `${shownName(s, then.x.item)} at ${then.at}`, '')
          : st.all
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
    case 'Write': {
      const pen = Math.min(44, h * 0.3),
        did = s.wrote === now;
      return col(
        { ...base, bg: c.acc, justify: w < 100 || h < 100 ? 'center' : 'between', align: w < 100 ? 'center' : 'start' },
        [
          svg(
            pen,
            pen,
            `<path transform="scale(${pen / 24})" d="M4 20h4L19.500 8.500a2.100 2.100 0 0 0-3-3L5 17zM13 20h7" fill="none" stroke="${c.on}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
          ),
          w >= 100 && h >= 100 && text(did ? 'Go on writing' : "Write today's page", z(w < 140 ? 15 : 18), c.on, { bold: true, lines: 2 }),
        ],
        open('page'),
        did ? 'Go on writing in your journal' : "Write today's page",
      );
    }
    case 'Note': {
      const all = pinned(s),
        n = all[((by % all.length) + all.length) % all.length];
      if (!n)
        return say(
          s.notes.length ? 'No pinned note' : 'No notes yet',
          s.notes.length ? 'Open a note and tap the pin' : 'Tap to write one',
          s.notes.length ? 'write?v=notes' : 'ready',
        );
      const k = ticks(n.blocks),
        lines = n.blocks.flatMap(b => (b.k === 'list' ? b.items.filter(i => i.t.trim()) : [])),
        go = open(`page?id=${n.id}`),
        arrow = (d: number, path: string, label: string) =>
          row(
            { w: 38, h: 34, align: 'center', justify: 'center' },
            [
              svg(
                18,
                18,
                `<path d="${path}" fill="none" stroke="${c.ink}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`,
              ),
            ],
            { do: 'page', id: box.id, by: d },
            label,
          ),
        many = all.length > 1 && w > 190,
        top = row({ w: 'fill', h: 34, align: 'center' }, [
          row({ flex: 1, h: 34, align: 'center' }, [text(titleOf(n), z(16.5), c.tint, { bold: true, s: { flex: 1 } })], go, titleOf(n)),
          !!k.of && w > 150 && text(`${k.on} of ${k.of}`, z(13), c.mut),
          many && arrow(by - 1, 'M11 4L6 9l5 5', 'The note before'),
          many && arrow(by + 1, 'M7 4l5 5-5 5', 'The next note'),
        ]),
        room = Math.max(1, Math.floor((h - 2 * pad - 34) / 40)),
        words = firstWords(n, 400);
      if (!lines.length)
        return col({ ...base }, [
          top,
          row(
            { w: 'fill', flex: 1, mt: 4 },
            [
              text(n.title.trim() ? words : words.slice(titleOf(n).length).trim(), z(15), c.ink, {
                lines: Math.max(1, Math.floor((h - 2 * pad - 40) / (15 * 1.5 * l.scale))),
                s: { flex: 1 },
              }),
            ],
            go,
            words || titleOf(n),
          ),
        ]);
      // Open lines first when not all of them fit
      const list = lines.length <= room ? lines : [...lines.filter(i => !i.on), ...lines.filter(i => i.on)].slice(0, Math.max(1, room - 1)),
        more = lines.length - list.length;
      return col(base, [
        top,
        ...list.map(i =>
          row(
            { w: 'fill', h: 40, align: 'center', gap: 10 },
            [
              row(
                {
                  w: 22,
                  h: 22,
                  r: l.r ? Math.min(l.r, 7) : 0,
                  border: c.tint,
                  bg: i.on ? c.acc : c.bg,
                  align: 'center',
                  justify: 'center',
                },
                [
                  i.on &&
                    svg(
                      14,
                      14,
                      `<path d="M2 7.500l3.300 3.300L12 4" fill="none" stroke="${c.on}" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"/>`,
                    ),
                ],
              ),
              text(i.t.trim(), z(15), i.on ? c.mut : c.ink, { bold: !i.on, s: { flex: 1 } }),
            ],
            { do: 'line', note: n.id, id: i.id },
            `${i.on ? 'Open again' : 'Tick'}: ${i.t.trim()}`,
          ),
        ),
        more > 0 &&
          room > 1 &&
          row({ w: 'fill', h: 30, align: 'center' }, [text(`and ${more} more`, z(13), c.mut)], go, `${more} more lines`),
      ]);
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
          [text(w < 200 ? 'Add' : 'Task or reminder', z(15), c.mut, { s: { flex: 1 } }), text('+', z(22), c.tint, { bold: true })],
          add,
          'Type a task or reminder',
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
    case 'CalDay':
    case 'CalWeek':
    case 'CalMonth': {
      const kind = box.id === 'CalDay' ? 'day' : box.id === 'CalWeek' ? 'week' : 'month',
        d = move(kind, now, by),
        page = (n: number, t: string, label: string): Node =>
          row(
            { w: 40, h: 36, align: 'center', justify: 'center' },
            [
              svg(
                18,
                18,
                `<path d="${t}" fill="none" stroke="${c.ink}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`,
              ),
            ],
            { do: 'page', id: box.id, by: n },
            label,
          ),
        go = (x: Day, view: string) => open(`calendar?view=${view}&day=${x}`),
        name =
          kind === 'day'
            ? `${w > 280 ? WEEKDAY[weekday(d)] : WEEK[weekday(d)]}, ${w > 280 ? full(d) : short(d)}`
            : monthName(monthOf(kind === 'week' ? weekOf(d)[3] : d), w > 250),
        P = Math.min(pad, 12),
        top = row({ w: 'fill', h: 36, align: 'center' }, [
          row({ flex: 1, h: 36, align: 'center', pl: 4 }, [text(name, z(16), by ? c.ink : c.tint, { bold: true })], go(d, kind), name),
          w > 170 && page(by - 1, 'M11 4L6 9l5 5', `The ${kind} before`),
          w > 170 && page(by + 1, 'M7 4l5 5-5 5', `The next ${kind}`),
        ]),
        tone = (y: Due, k: Day): [string, string] => (y.mark ? [c.card, c.mut] : isMust(y, k) ? [c.acc, c.on] : [c.line, c.ink]),
        small = (y: Due, k: Day, hh: number, size: number, lines = 1): Node => {
          const [b, i] = tone(y, k);
          return row({ w: 'fill', h: hh, bg: b, r: l.r ? 4 : 0, px: 3, mt: 2, align: 'center' }, [
            text(shownName(s, y.item), z(size), i, { bold: true, lines, s: { flex: 1 } }),
          ]);
        },
        num = (k: Day, dim: boolean, z0: number): Node =>
          row({ w: z0, h: z0, r: l.r ? z0 / 2 : 0, bg: k === now ? c.acc : c.bg, align: 'center', justify: 'center' }, [
            text(String(utc(k).getUTCDate()), z(z0 * 0.54), k === now ? c.on : dim ? c.mut : c.ink, { bold: true }),
          ]);
      if (kind === 'day') {
        const list = calList(s, d, now),
          any = special(list.filter(y => y.at === null)).sort((a, b) => Number(!!a.mark) - Number(!!b.mark)), // what is open first
          timed = list.filter(y => y.at !== null),
          tap = (y: Due): Tap => (d <= now ? { do: 'tick', id: y.item.id, day: d } : go(d, 'day')),
          chip = (y: Due): Node => {
            const [b, i] = tone(y, d),
              did = y.mark?.s === 'done';
            return row(
              { flex: 1, h: 38, bg: b, r: l.r ? Math.min(l.r, 12) : 0, px: 8, gap: 6, align: 'center' },
              [
                did &&
                  svg(
                    14,
                    14,
                    `<path d="M2 7.500l3.300 3.300L12 4" fill="none" stroke="${c.tint}" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"/>`,
                  ),
                text(shownName(s, y.item), z(13.5), i, { bold: true, s: { flex: 1 } }),
              ],
              tap(y),
              `${did ? 'Open again' : 'Done'}: ${shownName(s, y.item)}, ${shownAt(s, y, d) || 'any time'}`,
            );
          },
          across = w > 300 ? 3 : 2,
          line = (label: string, l2: Due[], hot: boolean): Node =>
            row({ w: 'fill', h: 44, align: 'center', gap: 4 }, [
              row({ w: 42, h: 44, align: 'center' }, [text(label, z(12), hot ? c.tint : c.mut, { bold: hot })]),
              ...l2.slice(0, l2.length > across ? across - 1 : across).map(chip),
              l2.length > across &&
                row(
                  { w: 34, h: 38, align: 'center', justify: 'center' },
                  [text(`+${l2.length - across + 1}`, z(12.5), c.mut, { bold: true })],
                  go(d, 'day'),
                  plural(l2.length - across + 1, 'more thing'),
                ),
              !l2.length && row({ flex: 1, h: 1, bg: c.line }, []),
            ]),
          n = Math.max(1, Math.floor((h - 2 * P - 36) / 44)),
          rows = n - (any.length ? 1 : 0),
          hourOf = (y: Due) => Math.floor(Math.min(1439, y.at! + (y.mark ? 0 : lateBy(s, d))) / 60),
          open1 = timed.filter(y => !y.mark).map(hourOf)[0],
          first = timed.length ? hourOf(timed[0]) : 8,
          start = Math.max(0, Math.min(24 - Math.max(1, rows), d === now ? Math.min(Math.floor(minute / 60), open1 ?? 24) : first)),
          // Hours without anything are left out when the rest would not fit
          used = [...new Set(timed.map(hourOf))].filter(k => k >= start).sort((a, b) => a - b),
          span = Array.from({ length: Math.max(0, rows) }, (_, i) => start + i),
          hours = used.some(k => k >= start + rows) ? used.slice(0, Math.max(0, rows)) : span;
        return col({ ...base, p: P }, [
          top,
          any.length > 0 && line('Any', any, false),
          ...hours.map(k =>
            line(
              clock(k * 60),
              timed.filter(y => hourOf(y) === k),
              d === now && k === Math.floor(minute / 60),
            ),
          ),
        ]);
      }
      if (kind === 'week') {
        const fit = Math.max(0, Math.floor((h - 2 * P - 36 - 46) / 19)),
          lh = Math.ceil(10 * l.scale * (l.name === 'Chalk' ? 1.62 : l.name === 'Poster' ? 1.52 : 1.32)),
          chars = Math.floor(((w - 2 * P - 18) / 7 - 7) / (10 * l.scale * 0.58)),
          // How many lines a name takes, up to three
          linesOf = (t: string) => {
            let n = 1,
              at = 0;
            for (const word of t.split(' ')) {
              if (at && at + 1 + word.length > chars) {
                n++;
                at = word.length;
              } else at += (at ? 1 : 0) + word.length;
            }
            return Math.min(3, n);
          };
        return col({ ...base, p: P }, [
          top,
          row(
            { w: 'fill', flex: 1, gap: 3 },
            weekOf(d).map(k => {
              const l2 = calList(s, k, now),
                m = l2.length > fit ? Math.max(Math.min(1, fit), fit - 1) : fit;
              // Room that is left over goes to names that need more than one line
              let free = l2.length > fit ? 0 : h - 2 * P - 36 - 46 - 19 * l2.length;
              const tall = (y: Due, d2: Day) => {
                const n = Math.max(1, Math.min(linesOf(shownName(s, y.item)), 1 + Math.floor(free / lh)));
                free -= (n - 1) * lh;
                return small(y, d2, 17 + (n - 1) * lh, 10, n);
              };
              return col(
                { flex: 1, h: 'fill', align: 'center' },
                [
                  text(w > 260 ? WEEK[weekday(k)] : WEEK[weekday(k)][0], z(11), k === now ? c.tint : c.mut, { bold: k === now }),
                  num(k, false, 26),
                  ...pick(l2, m).map(y => tall(y, k)),
                  fit !== 1 && l2.length > m && text(`+${l2.length - m}`, z(10.5), c.mut),
                ],
                go(k, 'day'),
                `${full(k)}, ${plural(l2.length, 'thing')}`,
              );
            }),
          ),
        ]);
      }
      const days = monthDays(monthOf(d)),
        weeks = days.length / 7,
        ch = (h - 2 * P - 36 - 16) / weeks,
        z0 = Math.max(14, Math.min(22, ch - 8)),
        fit = Math.max(0, Math.floor((ch - z0 - 2) / 15));
      return col({ ...base, p: P }, [
        top,
        row(
          { w: 'fill', h: 16 },
          WEEK.map(k => row({ flex: 1, justify: 'center' }, [text(k[0], z(11), c.mut)])),
        ),
        ...Array.from({ length: weeks }, (_, i) =>
          row(
            { w: 'fill', flex: 1, gap: 2 },
            days.slice(i * 7, i * 7 + 7).map(k => {
              const l2 = calList(s, k, now),
                left = l2.filter(y => !y.mark).length,
                m = l2.length > fit ? Math.max(Math.min(1, fit), fit - 1) : fit;
              return col(
                { flex: 1, h: 'fill', align: 'center' },
                [
                  num(k, monthOf(k) !== monthOf(d), z0),
                  // No room for names: a line that is strong while something is left
                  ...(fit
                    ? pick(l2, m).map(y => small(y, k, 13, 8.5))
                    : l2.length
                      ? [row({ w: 14, h: 4, r: l.r ? 2 : 0, bg: left ? c.acc : c.line, mt: 1 }, [])]
                      : []),
                  fit > 1 && l2.length > m && text(`+${l2.length - m}`, z(9), c.mut),
                ],
                go(k, 'day'),
                `${full(k)}, ${plural(l2.length, 'thing')}`,
              );
            }),
          ),
        ),
      ]);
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
