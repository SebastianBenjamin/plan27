// Understands what is typed in quick add: "call the bank tomorrow 5 pm", "gym friday 18:30", "pay rent 5 jan".
import { addMonths, clock, Day, daysIn, dayOf, MON, short, utc, WEEKDAY, weekday } from './dates';
// dated: a day was typed, not just taken as today
export type Typed = { name: string; day: Day; time?: string; dated: boolean };
export function quick(text: string, now: Day): Typed {
  let t = ` ${text
      .replace(/,(?=\s|$)/g, ' , ')
      .replace(/\s+/g, ' ')
      .trim()} `,
    day = now,
    time: string | undefined,
    set = false;
  const cut = (re: RegExp, f: (m: RegExpExecArray) => boolean) => {
    const m = re.exec(t);
    if (m && f(m)) t = t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length).trimStart();
  };
  const at = (h: number, m: number, p?: string) => {
    if (h > (p ? 12 : 23) || m > 59 || (p && !h)) return false;
    time = clock(((p ? (h % 12) + (p.toLowerCase().startsWith('p') ? 12 : 0) : h) * 60 + m) % 1440);
    return true;
  };
  cut(/ (?:at )?(\d{1,2})(?:[:.](\d{2}))? ?([ap])\.?m\.?(?= )/i, m => at(+m[1], +(m[2] ?? 0), m[3]));
  if (!time) cut(/ (?:at )?(\d{1,2}):(\d{2})(?= )/, m => at(+m[1], +m[2]));
  const date = (d: number, mo: number) => {
    const y = utc(now).getUTCFullYear();
    if (!d || d > daysIn(y, mo)) return false;
    day = dayOf(y, mo, d);
    if (day < now) day = addMonths(day, 12);
    return (set = true);
  };
  const mon = MON.map(m => m.slice(0, 3)).join('|'),
    monthNo = (m: string) => MON.findIndex(x => x.toLowerCase().startsWith(m.toLowerCase()));
  // "4 jan", "4th of January", "january 4th", "jan 4"
  cut(new RegExp(` (?:on )?(?:the )?(\\d{1,2})(?:st|nd|rd|th)? (?:of )?(${mon})[a-z]*(?= )`, 'i'), m => date(+m[1], monthNo(m[2])));
  if (!set)
    cut(
      new RegExp(
        ` (?:on )?(${mon})[a-z]* (\\d{1,2})(?:st|nd|rd|th)?(?= )(?! (?:km|kg|k|g|ml|l|litres?|min|minutes?|times?|pages?)\\b)`,
        'i',
      ),
      m => date(+m[2], monthNo(m[1])),
    );
  // "4/1" is 4 January, when it stands at the end
  if (!set) cut(/ (?:on )?(\d{1,2})\/(\d{1,2})(?= (?:,|$))/, m => +m[2] > 0 && +m[2] <= 12 && date(+m[1], +m[2] - 1));
  const on = (d: Day) => {
    day = d;
    return (set = true);
  };
  if (!set) cut(/ (?:the )?day after tomorrow(?= )/i, () => on(now + 2));
  if (!set) cut(/ (today|tonight|tomorrow)(?= )/i, m => on(m[1].toLowerCase() === 'tomorrow' ? now + 1 : now));
  if (!set)
    cut(/ in (\d{1,3}) (day|week|month)s?(?= )/i, m =>
      on(m[2].toLowerCase() === 'month' ? addMonths(now, +m[1]) : now + +m[1] * (m[2].toLowerCase() === 'week' ? 7 : 1)),
    );
  const wday = (name: string) =>
    on(now + ((WEEKDAY.findIndex(x => x.toLowerCase().startsWith(name.toLowerCase())) - weekday(now) + 7) % 7 || 7));
  if (!set) cut(new RegExp(` (?:on |next |this )?(${WEEKDAY.join('|')})(?= )`, 'i'), m => wday(m[1]));
  // Short names only where they cannot be a word: "on sat", or at the end
  if (!set) cut(/ (?:on |next |this )(mon|tue|wed|thu|fri|sat|sun)[a-z]*(?= )/i, m => wday(m[1]));
  if (!set) cut(/ (mon|tue|wed|thu|fri|sat|sun)(?= (?:,|$))/i, m => wday(m[1]));
  const name = t
    .replace(/\s+/g, ' ')
    .replace(/( ,)+/g, ',')
    .replace(/^[\s,]+|[\s,]+$/g, '');
  return { name: name ? name[0].toUpperCase() + name.slice(1) : '', day, time, dated: set };
}
export const whenWords = (q: { day: Day; time?: string }, now: Day) =>
  [q.day === now ? 'today' : q.day === now + 1 ? 'tomorrow' : short(q.day), q.time].filter(Boolean).join(', ');
