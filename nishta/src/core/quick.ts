// Understands what is typed in quick add: "call the bank tomorrow 5 pm", "gym friday 18:30", "pay rent 5 jan".
import { addMonths, clock, Day, daysIn, dayOf, MON, short, utc, WEEKDAY, weekday } from './dates';
export type Typed = { name: string; day: Day; time?: string };
export function quick(text: string, now: Day): Typed {
  let t = ` ${text.replace(/\s+/g, ' ').trim()} `,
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
  const mon = MON.map(m => m.slice(0, 3)).join('|');
  cut(new RegExp(` (?:on )?(\\d{1,2})(?:st|nd|rd|th)? (${mon})[a-z]*(?= )`, 'i'), m =>
    date(
      +m[1],
      MON.findIndex(x => x.toLowerCase().startsWith(m[2].toLowerCase())),
    ),
  );
  if (!set)
    cut(/ (today|tonight|tomorrow)(?= )/i, m => {
      day = m[1].toLowerCase() === 'tomorrow' ? now + 1 : now;
      return (set = true);
    });
  if (!set)
    cut(new RegExp(` (?:on |next )?(${WEEKDAY.join('|')})(?= )`, 'i'), m => {
      const k = WEEKDAY.findIndex(x => x.toLowerCase() === m[1].toLowerCase());
      day = now + ((k - weekday(now) + 7) % 7 || 7);
      return (set = true);
    });
  const name = t.trim().replace(/\s+/g, ' ');
  return { name: name ? name[0].toUpperCase() + name.slice(1) : '', day, time };
}
export const whenWords = (q: { day: Day; time?: string }, now: Day) =>
  [q.day === now ? 'today' : q.day === now + 1 ? 'tomorrow' : short(q.day), q.time].filter(Boolean).join(', ');
