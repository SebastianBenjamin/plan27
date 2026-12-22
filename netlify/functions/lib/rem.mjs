// Reminder schedule logic. Mirrors the app (public/index.html); tests/consistency.test.mjs keeps them identical.
export const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WD = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
const POS = { first: 1, second: 2, third: 3, fourth: 4, last: -1 };
export const pdate = (s) => { const t = String(s ?? "").trim(); const m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(t); if (m) return new Date(+m[1], +m[2] - 1, +m[3]); if (/^\d{5}(\.\d+)?$/.test(t)) { const n = Math.floor(+t); if (n > 20000 && n < 80000) { const d = new Date(1899, 11, 30); d.setDate(d.getDate() + n); return d; } } return null; };
export const iso = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const num = (s) => { const v = parseFloat(String(s ?? "").replace(/[^0-9.\-]/g, "")); return isNaN(v) ? null : v; };
export const isOn = (r) => !/^false$/i.test(String(r["On"] ?? "").trim());
const dimOf = (d) => new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
const remDays = (r) => String(r["Days"] || "").toLowerCase().split(/[^a-z]+/).filter(Boolean).map((x) => WD[x.slice(0, 3)]).filter((x) => x != null);
const remEvery = (r) => Math.max(1, Math.round(num(r["Every"]) || 1));
const remRep = (r) => String(r["Repeat"] || "Once").trim().toLowerCase();
const isTrue = (v) => /^true$/i.test(String(v || "").trim());
function monthDayMatch(r, d, s) {
  const spec = String(r["Month day"] || "").trim().toLowerCase();
  if (!spec || /^\d{1,2}$/.test(spec)) { const want = spec ? +spec : s.getDate(); return d.getDate() === Math.min(want, dimOf(d)); }
  const m = /^(first|second|third|fourth|last)\s+([a-z]+)$/.exec(spec); if (!m) return false;
  const wd = WD[m[2].slice(0, 3)]; if (d.getDay() !== wd) return false;
  const p = POS[m[1]]; return p === -1 ? d.getDate() + 7 > dimOf(d) : Math.ceil(d.getDate() / 7) === p;
}
export function occurs(r, d) {
  const s = pdate(r["Starts"]); if (!s || d < s) return false;
  const n = remEvery(r), rep = remRep(r), dd = Math.round((d - s) / 864e5);
  if (rep === "once") return dd === 0;
  if (rep === "daily") return dd % n === 0;
  if (rep === "weekly") { const days = remDays(r), list = days.length ? days : [s.getDay()]; if (!list.includes(d.getDay())) return false; const ws = addDays(s, -((s.getDay() + 6) % 7)); return Math.floor(Math.round((d - ws) / 864e5) / 7) % n === 0; }
  if (rep === "monthly") { const md = (d.getFullYear() - s.getFullYear()) * 12 + d.getMonth() - s.getMonth(); return md % n === 0 && monthDayMatch(r, d, s); }
  if (rep === "yearly") { const yd = d.getFullYear() - s.getFullYear(); return yd % n === 0 && d.getMonth() === s.getMonth() && d.getDate() === Math.min(s.getDate(), dimOf(d)); }
  return false;
}
export const afterDone = (r) => isTrue(r["After done"]) && remRep(r) !== "once";
function addPeriod(d, r) {
  const n = remEvery(r), rep = remRep(r);
  if (rep === "daily") return addDays(d, n);
  if (rep === "weekly") return addDays(d, 7 * n);
  if (rep === "monthly") { const t = new Date(d.getFullYear(), d.getMonth() + n, 1); return new Date(t.getFullYear(), t.getMonth(), Math.min(d.getDate(), dimOf(t))); }
  if (rep === "yearly") { const t = new Date(d.getFullYear() + n, d.getMonth(), 1); return new Date(t.getFullYear(), t.getMonth(), Math.min(d.getDate(), dimOf(t))); }
  return null;
}
export function remNext(r, from) {
  const last = pdate(r["Last done"]);
  if (afterDone(r)) return last ? addPeriod(last, r) : pdate(r["Starts"]);
  for (let i = 0; i < 800; i++) { const d = addDays(from, i); if (occurs(r, d) && !(last && +last === +d)) return d; }
  return null;
}
export function remDue(r, d) {
  if (!isOn(r)) return null; const last = pdate(r["Last done"]);
  if (afterDone(r)) { const nd = remNext(r, d); if (!nd || nd > d) return null; return { state: nd < d ? "overdue" : "due", date: nd }; }
  if (remRep(r) === "once") { const s = pdate(r["Starts"]); if (!s || last || s > d) return null; return { state: s < d ? "overdue" : "due", date: s }; }
  if (occurs(r, d) && !(last && +last === +d)) return { state: "due", date: d };
  return null;
}
// Rows from a Sheets values array (first row = headers).
export function toRows(values) {
  if (!values || !values.length) return [];
  const h = values[0].map((x) => String(x).trim());
  return values.slice(1).filter((r) => r.some((c) => String(c).trim() !== "")).map((r) => { const o = {}; h.forEach((k, j) => (o[k] = r[j] == null ? "" : String(r[j]).trim())); return o; });
}
// Local wall-clock date and minutes in a time zone (default Asia/Kolkata).
export function nowIn(tz, at = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(at).map((x) => [x.type, x.value]));
  return { date: new Date(+p.year, +p.month - 1, +p.day), minutes: +p.hour * 60 + +p.minute };
}
// Which reminders should fire now: due today, its time has passed, and within the catch-up window.
export function dueNow(rows, tz, at = new Date(), windowMin = 90, allDayAt = 8 * 60) {
  const { date, minutes } = nowIn(tz, at);
  const out = [];
  for (const r of rows) {
    if (!r["ID"] || !isOn(r)) continue;
    const u = remDue(r, date); if (!u) continue;
    const t = /^(\d{1,2}):(\d{2})/.exec(String(r["Time"] || ""));
    const at0 = t ? +t[1] * 60 + +t[2] : allDayAt;
    if (minutes >= at0 && minutes - at0 <= windowMin) out.push({ r, state: u.state, key: r["ID"] + "_" + iso(date) });
  }
  return out;
}
