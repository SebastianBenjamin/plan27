// Reads habits, tasks and a plan that an AI has written. Nothing is added before the person has seen the list.
import { checkItem, savePlan, canStart } from './actions';
import { Day, dayOf, daysIn, monday, WEEKDAY, weekday } from './dates';
import { Item, Many, newId, newItem, Plan, Repeat, Sound, State } from './model';
import { itemWords, slots } from './rules';
export type Incoming = { plan: Plan | null; items: Item[]; notes: string[] };
type Raw = Record<string, unknown>;
const text = (x: unknown, max: number) =>
  typeof x === 'string' || typeof x === 'number' ? String(x).replace(/\s+/g, ' ').trim().slice(0, max) : '';
function date(x: unknown): Day | undefined {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text(x, 20));
  if (!m || +m[2] < 1 || +m[2] > 12 || +m[3] < 1 || +m[3] > daysIn(+m[1], +m[2] - 1)) return undefined;
  return dayOf(+m[1], +m[2] - 1, +m[3]);
}
function time(x: unknown): string | undefined {
  const m = /^(\d{1,2}):(\d{2})$/.exec(text(x, 10));
  return m && +m[1] < 24 && +m[2] < 60 ? `${m[1].padStart(2, '0')}:${m[2]}` : undefined;
}
function readMany(x: unknown): Many | undefined {
  if (!x || typeof x !== 'object') return undefined;
  const o = x as Raw,
    m = {
      every: Math.min(720, Math.max(5, Math.round(Number(o.minutes)) || 0)),
      from: time(o.from) ?? '09:00',
      to: time(o.to) ?? '21:00',
      goal: 0,
    };
  if (!Number(o.minutes) || m.to <= m.from) return undefined;
  return { ...m, goal: Math.min(200, Math.max(1, Math.round(Number(o.goal)) || slots(m).length)) };
}
const dayNo = (t: string) => (t.length < 2 ? -1 : WEEKDAY.findIndex(w => w.toLowerCase().startsWith(t.slice(0, 3))));
export function repeat(x: unknown): Repeat | null {
  const t = text(x, 80).toLowerCase();
  if (!t || t === 'daily' || t === 'every day') return { type: 'daily' };
  if (t === 'once') return { type: 'once' };
  if (t === 'yearly' || t === 'every year') return { type: 'yearly' };
  let m = /^(\d) (?:times )?a week$/.exec(t);
  if (m && +m[1] >= 1 && +m[1] <= 7) return { type: 'times', n: +m[1] };
  m = /^every (\d{1,3}) (day|week|month)s?$/.exec(t);
  if (m && +m[1] > 0) return { type: 'every', n: +m[1], unit: m[2] as 'day' };
  m = /^monthly(?: on(?: the)?)? (\d{1,2})$/.exec(t);
  if (m && +m[1] >= 1 && +m[1] <= 31) return { type: 'monthly', date: +m[1] };
  const days = new Set<number>();
  for (const p of t.split(/[,\s]+/).filter(p => p && p !== 'and')) {
    const [a, b] = p.split('-').map(dayNo);
    if (a < 0 || (p.includes('-') && !(b >= 0))) return null;
    if (b === undefined) days.add(a);
    else
      for (let k = a; ; k = (k + 1) % 7) {
        days.add(k);
        if (k === b) break;
      }
  }
  return days.size === 7 ? { type: 'daily' } : { type: 'days', days: [...days].sort() };
}
// The text may have words around it, a code fence, or the curly quotes that some keyboards make.
function find(t: string): Raw | null {
  const s = t.replace(/[\u201c\u201d]/g, '"').replace(/\u00a0/g, ' '),
    a = s.indexOf('{');
  // The end is where the first bracket closes, not counting brackets inside words
  let z = -1;
  for (let k = a, deep = 0, quoted = false; a >= 0 && k < s.length; k++) {
    if (quoted) {
      if (s[k] === '\\') k++;
      else if (s[k] === '"') quoted = false;
    } else if (s[k] === '"') quoted = true;
    else if (s[k] === '{') deep++;
    else if (s[k] === '}' && !--deep) {
      z = k;
      break;
    }
  }
  if (z < 0) return null;
  for (const x of [s.slice(a, z + 1), s.slice(a, z + 1).replace(/,\s*([}\]])/g, '$1')])
    try {
      const o = JSON.parse(x);
      if (o && typeof o === 'object' && !Array.isArray(o)) return o;
    } catch {
      // Try the next way
    }
  return null;
}
export function readShared(t: string, now: Day): Incoming | string {
  if (!t.trim()) return 'There is no text to read. Copy the plan first.';
  const o = find(t.slice(0, 200_000));
  if (!o) return 'This is not something Nishta can read. Give the AI the instructions below, then copy its whole answer.';
  const notes: string[] = [],
    list = Array.isArray(o.items) ? (o.items as Raw[]) : [];
  let plan: Plan | null = null;
  const p = o.plan as Raw | undefined;
  if (p && typeof p === 'object' && text(p.name, 120)) {
    const start = date(p.start) ?? now,
      end = date(p.end),
      phases = (Array.isArray(p.phases) ? (p.phases as unknown[]) : [])
        .slice(0, 12)
        .map(x => (Array.isArray(x) ? { name: text(x[0], 60), weeks: Math.min(52, Math.max(1, Math.round(Number(x[1])) || 4)) } : null))
        .filter((x): x is { name: string; weeks: number } => !!x);
    if (end !== undefined && end <= start) return 'The plan ends before it starts. Ask the AI to fix the dates.';
    plan = { id: newId(), name: text(p.name, 120), why: text(p.why, 1000), start, end, phases, began: [start], draft: false, pauses: [] };
  }
  const items: Item[] = [];
  for (const x of list.slice(0, 200)) {
    const name = x && typeof x === 'object' ? text(x.name, 120) : '',
      rep = name ? repeat(x.repeat) : null;
    if (!name || !rep) {
      notes.push(name ? `Left out: ${name}. Its repeat was not clear.` : 'One item had no name and was left out.');
      continue;
    }
    const kind = x.kind === 'task' || x.kind === 'reminder' ? x.kind : 'habit',
      inPlan = !!plan && x.plan !== false,
      start = date(x.start) ?? (inPlan ? plan!.start : now),
      end = date(x.end),
      many = readMany(x.every),
      at = many ? undefined : time(x.time),
      way = text(x.remind, 20).toLowerCase(),
      remind = way ? way !== 'none' && way !== 'no' && way !== 'false' : x.remind !== false && (!!at || !!many || kind === 'reminder');
    if (rep.type === 'once' && start < now) {
      notes.push(`Left out: ${name}. Its day is over.`);
      continue;
    }
    items.push(
      newItem(start, {
        kind,
        name,
        note: text(x.note, 1000),
        time: at,
        many,
        ahead:
          ['once', 'monthly', 'yearly'].includes(rep.type) && !many && [1, 3, 7].includes(Number(x.before)) ? Number(x.before) : undefined,
        rep,
        end: end !== undefined && end >= start && rep.type !== 'once' ? { type: 'date', day: end } : { type: 'never' },
        must: kind !== 'reminder' && x.must === true,
        remind,
        full: way === 'full',
        sound: (['both', 'vib', 'none'].includes(x.sound as string) ? x.sound : 'both') as Sound,
        push: x.again === true ? 'repeat' : 'once',
        long: Math.min(720, Math.max(15, Math.round(Number(x.minutes)) || 30)),
        plan: inPlan ? plan!.id : undefined,
        phase: inPlan && plan!.phases.length ? Math.min(plan!.phases.length, Math.max(1, Math.round(Number(x.phase)) || 1)) - 1 : 0,
        made: now,
      }),
    );
  }
  if (!plan && !items.length) return notes[0] ?? 'There are no habits or tasks in it.';
  return { plan, items, notes };
}
// Puts it all in, or says why not. The same checks as when it is typed by hand.
export function addShared(s: State, x: Incoming, now: Day): State | string {
  let t = s;
  if (x.plan) {
    const e = canStart(s, now);
    if (e) return e;
    t = savePlan(t, x.plan, []);
  }
  for (const i of x.items) {
    const e = i.must ? checkItem(t, i, now) : '';
    if (e) return `${i.name}: ${e}`;
    t = { ...t, items: [...t.items, i] };
  }
  return { ...t, ready: true };
}
export const twins = (s: State, x: Incoming) => {
  const has = new Set(s.items.map(i => `${i.name.toLowerCase()}|${itemWords(i)}`));
  return {
    plan: !!x.plan && s.plans.some(p => p.name.toLowerCase() === x.plan!.name.toLowerCase()),
    items: x.items.filter(i => has.has(`${i.name.toLowerCase()}|${itemWords(i)}`)).length,
  };
};
export const howTo = (now: Day) => {
  const iso = (d: Day) => new Date(d * 864e5).toISOString().slice(0, 10);
  return `I use an app called Nishta for my habits, tasks and plans. When I ask you to add something to it, first ask me what you need to know. Then answer with one code block that holds only this JSON, so I can copy it into the app:

{"plan":{"name":"Get fit","why":"My reason","start":"${iso(now)}","end":"${iso(now + 90)}","phases":[["Start",2],["Build",6]]},
"items":[{"name":"Gym","kind":"habit","repeat":"mon,tue,thu","time":"18:30","minutes":75,"phase":1,"must":true,"remind":"note","sound":"both","again":false,"note":""}]}

Rules:
- Leave out "plan" when I only want single habits, tasks or reminders. Phases are [name, weeks] and are optional.
- kind: habit, task or reminder.
- repeat: once, daily, mon,wed,fri, mon-sat, "4 a week", "every 3 days", "every 2 weeks", "monthly 7", or yearly. For once and yearly, give the day as "start":"YYYY-MM-DD".
- time is 24-hour HH:MM. Leave it out for any time of the day. An "end" date is optional.
- For something many times a day, such as water, leave out time and give "every":{"minutes":60,"from":"09:00","to":"21:00","goal":8}.
- "before": 1, 3 or 7 also reminds that many days earlier, for birthdays and bills.
- must: true only for the few that matter most. No day may have more than 5.
- remind: "full" fills the screen like an alarm, "note" is a normal notification, "none" is no reminder. sound: both, vib or none. again: true repeats every 10 minutes until I answer.
- Today is ${WEEKDAY[weekday(now)]}, ${iso(now)}. This week began on ${iso(monday(now))}.`;
};
