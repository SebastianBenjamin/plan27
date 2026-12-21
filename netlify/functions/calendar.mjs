// POST /api/calendar {tool, input} -> Google Calendar on CALENDAR_ID (shared with the service account).
import { env, requireEnv } from "./lib/env.mjs";
import { json, fail, guard, body } from "./lib/http.mjs";
import { gapi, CALENDAR } from "./lib/google.mjs";
const TZ = () => env("TIME_ZONE", "Asia/Kolkata");
const idOk = (id) => typeof id === "string" && /^[a-v0-9_]{5,1024}$/i.test(id);
function when(t, allDay) {
  if (allDay) return { date: String(t).slice(0, 10) };
  return { dateTime: String(t).slice(0, 19), timeZone: TZ() };
}
function toEvent(i) {
  const ev = {
    summary: String(i.summary || "Reminder").slice(0, 300),
    description: String(i.description || "").slice(0, 2000),
    start: when(i.startTime, i.allDay),
    end: when(i.endTime, i.allDay),
    transparency: i.availability === "AVAILABILITY_FREE" ? "transparent" : "opaque",
  };
  if (Array.isArray(i.recurrenceData)) ev.recurrence = i.recurrenceData.filter((x) => /^RRULE:[A-Z0-9=;,\-]+$/.test(x)).slice(0, 3);
  if (Array.isArray(i.overrideReminders)) ev.reminders = { useDefault: false, overrides: i.overrideReminders.slice(0, 5).map((r) => ({ method: r.method === "email" ? "email" : "popup", minutes: Math.max(0, Math.min(40320, +r.minutes || 0)) })) };
  return ev;
}
const dateOk = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(s);
export default async (req) => {
  const g = await guard(req); if (g.res) return g.res;
  try { requireEnv(["CALENDAR_ID", "GOOGLE_SA_EMAIL", "GOOGLE_SA_KEY"]); } catch (e) { return fail(500, "config", e.message); }
  const b = await body(req); if (!b || !b.input) return fail(400, "bad_request", "Bad request");
  const base = "https://www.googleapis.com/calendar/v3/calendars/" + encodeURIComponent(env("CALENDAR_ID")) + "/events";
  const { tool, input } = b;
  try {
    if (tool === "create_event") {
      if (!dateOk(input.startTime) || !dateOk(input.endTime)) return fail(400, "bad_request", "Bad times");
      const r = await gapi(CALENDAR, base + "?sendUpdates=none", { method: "POST", body: toEvent(input) });
      return json({ id: r.id, htmlLink: r.htmlLink });
    }
    if (tool === "update_event") {
      if (!idOk(input.eventId)) return fail(400, "bad_request", "Bad event id");
      const patch = {};
      if (input.summary) patch.summary = String(input.summary).slice(0, 300);
      if (input.startTime) { if (!dateOk(input.startTime)) return fail(400, "bad_request", "Bad time"); patch.start = when(input.startTime, input.allDay); }
      if (input.endTime) { if (!dateOk(input.endTime)) return fail(400, "bad_request", "Bad time"); patch.end = when(input.endTime, input.allDay); }
      const r = await gapi(CALENDAR, base + "/" + encodeURIComponent(input.eventId) + "?sendUpdates=none", { method: "PATCH", body: patch });
      return json({ id: r.id });
    }
    if (tool === "delete_event") {
      if (!idOk(input.eventId)) return fail(400, "bad_request", "Bad event id");
      await gapi(CALENDAR, base + "/" + encodeURIComponent(input.eventId) + "?sendUpdates=none", { method: "DELETE" });
      return json({ ok: true });
    }
    return fail(400, "bad_request", "Unknown tool");
  } catch (e) {
    return fail(e.status && e.status >= 400 && e.status < 600 ? e.status : 502, e.code || "upstream_error", e.message);
  }
};
export const config = { path: "/api/calendar" };
