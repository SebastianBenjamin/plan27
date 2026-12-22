// Backend tests: run with `node tests/backend.test.mjs`
import { generateKeyPairSync } from "node:crypto";
let pass = 0, fails = 0; const log = [];
const ok = (c, m) => { if (c) pass++; else { fails++; log.push("FAIL: " + m); } };
const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
Object.assign(process.env, {
  GOOGLE_CLIENT_ID: "cid.apps.googleusercontent.com", ALLOWED_EMAIL: "ben@example.com", SESSION_SECRET: "x".repeat(40),
  SHEET_ID: "SHEET123", CALENDAR_ID: "ben@example.com", GOOGLE_SA_EMAIL: "sa@proj.iam.gserviceaccount.com",
  GOOGLE_SA_KEY: privateKey.export({ type: "pkcs8", format: "pem" }).replace(/\n/g, "\\n"),
  VAPID_PUBLIC_KEY: "pub", VAPID_PRIVATE_KEY: "priv", CRON_SECRET: "c".repeat(30), TIME_ZONE: "Asia/Kolkata",
});
const calls = [];
let sheetValues = { "Reminders!A1:O500": [] };
const fakeFetch = async (url, opts = {}) => {
  url = String(url); calls.push([url, opts]);
  const res = (status, body) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  if (url === "https://oauth2.googleapis.com/token") return res(200, { access_token: "satok", expires_in: 3600 });
  if (url.startsWith("https://oauth2.googleapis.com/tokeninfo")) {
    const t = decodeURIComponent(url.split("id_token=")[1]);
    const base = { aud: process.env.GOOGLE_CLIENT_ID, iss: "https://accounts.google.com", email: "ben@example.com", email_verified: "true", exp: String(Math.floor(Date.now() / 1000) + 600) };
    if (t === "good") return res(200, base);
    if (t === "otheraud") return res(200, { ...base, aud: "x" });
    if (t === "otheremail") return res(200, { ...base, email: "eve@example.com" });
    if (t === "expired") return res(200, { ...base, exp: "1" });
    return res(400, { error: "invalid_token" });
  }
  if (url.includes("sheets.googleapis.com")) {
    if (opts.headers && opts.headers.Authorization !== "Bearer satok") return res(401, {});
    if (url.includes(":batchClear")) return res(200, { clearedRanges: JSON.parse(opts.body).ranges });
    if (url.includes(":append")) return res(200, { updates: { updatedRange: "Log!A5:F5" } });
    if ((opts.method || "GET") === "PUT") return res(200, { updatedRange: JSON.parse(opts.body).range });
    const m = /values\/([^?]+)/.exec(url); const r = decodeURIComponent(m[1]);
    return res(200, { range: r, values: sheetValues[r] || [["H"]] });
  }
  if (url.includes("www.googleapis.com/calendar")) {
    if (opts.method === "DELETE") return url.includes("gone") ? res(410, { error: { message: "Resource has been deleted" } }) : new Response(null, { status: 204 });
    if (opts.method === "PATCH") return res(200, { id: url.split("/events/")[1].split("?")[0] });
    return res(200, { id: "newev123", htmlLink: "https://cal" });
  }
  return res(404, {});
};
const google = await import("../netlify/functions/lib/google.mjs"); google._setFetch(fakeFetch);
const login = await import("../netlify/functions/login.mjs"); login._setFetch(fakeFetch);
const me = (await import("../netlify/functions/me.mjs")).default;
const sheets = (await import("../netlify/functions/sheets.mjs")).default;
const calendar = (await import("../netlify/functions/calendar.mjs")).default;
const push = (await import("../netlify/functions/push.mjs")).default;
const pushLib = await import("../netlify/functions/lib/push.mjs");
const notifyRun = await import("../netlify/functions/lib/notify-run.mjs");
const notifyCron = (await import("../netlify/functions/notify-cron.mjs")).default;
const sess = await import("../netlify/functions/lib/session.mjs");
// memory blobs + fake sender
const stores = {}; const mem = (name) => (stores[name] = stores[name] || (() => { const m = new Map(); return { async get(k, o) { const v = m.get(k); return v == null ? null : o && o.type === "json" ? JSON.parse(v) : v; }, async set(k, v) { m.set(k, String(v)); }, async setJSON(k, v) { m.set(k, JSON.stringify(v)); }, async delete(k) { m.delete(k); }, async list() { return { blobs: [...m.keys()].map((key) => ({ key })) }; }, _m: m }; })());
const sent = []; let sendFail = null;
pushLib._inject({ store: mem, send: async (sub, payload) => { if (sendFail && sub.endpoint.includes(sendFail.on)) throw { statusCode: sendFail.code }; sent.push([sub.endpoint, JSON.parse(payload)]); } });

const req = (method, path, { body, cookie, header = true } = {}) => new Request("https://app.test" + path, { method, headers: { ...(header ? { "X-Plan27": "1" } : {}), ...(cookie ? { cookie } : {}), "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
const J = async (r) => ({ status: r.status, body: await r.json().catch(() => ({})), headers: r.headers });

// --- login ---
let r = await J(await login.default(req("POST", "/api/login", { body: { credential: "good" } })));
ok(r.status === 200 && r.body.email === "ben@example.com", "login ok for allowed account");
const setCookie = r.headers.get("set-cookie") || ""; ok(/HttpOnly/.test(setCookie) && /Secure/.test(setCookie) && /SameSite=Strict/.test(setCookie), "cookie is HttpOnly, Secure, SameSite=Strict");
const cookie = setCookie.split(";")[0];
ok((await J(await login.default(req("POST", "/api/login", { body: { credential: "otheraud" } })))).status === 401, "wrong audience rejected");
ok((await J(await login.default(req("POST", "/api/login", { body: { credential: "otheremail" } })))).status === 403, "other Google account rejected");
ok((await J(await login.default(req("POST", "/api/login", { body: { credential: "expired" } })))).status === 401, "expired token rejected");
ok((await J(await login.default(req("POST", "/api/login", { body: { credential: "garbage" } })))).status === 401, "invalid token rejected");
ok((await J(await login.default(req("POST", "/api/login", { body: { credential: "good" }, header: false })))).status === 403, "login needs app header");
ok((await J(await login.default(req("GET", "/api/login")))).status === 405, "login GET refused");
const form = (fields, { origin = "https://accounts.google.com", cookie } = {}) => new Request("https://app.test/api/login", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", ...(origin ? { origin } : {}), ...(cookie ? { cookie } : {}) }, body: new URLSearchParams(fields).toString() });
{ const fr = await login.default(form({ credential: "good", g_csrf_token: "t1" }, { cookie: "g_csrf_token=t1" })); const html = await fr.text();
  ok(fr.status === 200 && /SameSite=Strict/.test(fr.headers.get("set-cookie") || "") && /location\.replace\("\/#today"\)/.test(html), "full-page Google sign-in sets session and returns to app"); }
ok((await login.default(form({ credential: "good", g_csrf_token: "t1" }, { cookie: "g_csrf_token=other" }))).status === 403, "form sign-in with mismatched CSRF refused");
ok((await login.default(form({ credential: "good" }, { origin: "https://evil.test" }))).status === 403, "form sign-in from another site refused");
{ const fr = await login.default(form({ credential: "otheremail" })); ok(fr.status === 403 && /signin=forbidden/.test(await fr.text()) && !fr.headers.get("set-cookie"), "form sign-in with other account refused, no cookie"); }
{ const fr = await login.default(form({ credential: "garbage" })); ok(fr.status === 401 && /signin=error/.test(await fr.text()), "form sign-in with bad token refused"); }

// --- session ---
ok((await J(await me(req("GET", "/api/me", { cookie })))).body.email === "ben@example.com", "me returns email with cookie");
ok((await J(await me(req("GET", "/api/me")))).status === 401, "me 401 without cookie");
const [pl, mac] = cookie.split("=")[1].split(".");
const forged = Buffer.from(JSON.stringify({ e: "ben@example.com", x: 9999999999 })).toString("base64url");
ok((await J(await me(req("GET", "/api/me", { cookie: "p27s=" + forged + "." + mac })))).status === 401, "tampered cookie rejected");
ok((await sess.readSession(req("GET", "/", { cookie }), Date.now() + 200 * 864e5)) === null, "session expires after 180 days");
process.env.ALLOWED_EMAIL = "new@example.com"; ok((await J(await me(req("GET", "/api/me", { cookie })))).status === 401, "changing ALLOWED_EMAIL signs out"); process.env.ALLOWED_EMAIL = "ben@example.com";
r = await J(await me(req("POST", "/api/me", { cookie, body: { logout: true } }))); ok(/Max-Age=0/.test(r.headers.get("set-cookie")), "logout clears cookie");

// --- sheets ---
ok((await J(await sheets(req("POST", "/api/sheets", { body: { tool: "get_values", input: { range: "Items!A1:Q400" } } })))).status === 401, "sheets needs session");
ok((await J(await sheets(req("POST", "/api/sheets", { cookie, header: false, body: { tool: "get_values", input: { range: "Items!A1:Q400" } } })))).status === 403, "sheets needs app header");
r = await J(await sheets(req("POST", "/api/sheets", { cookie, body: { tool: "get_values", input: { range: "Items!A1:Q400", spreadsheetId: "EVIL" } } })));
ok(r.status === 200 && r.body.range === "Items!A1:Q400", "get_values works");
ok(calls.some(([u]) => u.includes("/spreadsheets/SHEET123/") && !u.includes("EVIL")), "client spreadsheetId ignored; server SHEET_ID used");
ok((await J(await sheets(req("POST", "/api/sheets", { cookie, body: { tool: "get_values", input: { range: "Secrets!A1:B2" } } })))).status === 400, "unknown tab refused");
ok((await J(await sheets(req("POST", "/api/sheets", { cookie, body: { tool: "get_values", input: { range: "Items!A1;DROP" } } })))).status === 400, "malformed range refused");
r = await J(await sheets(req("POST", "/api/sheets", { cookie, body: { tool: "update_values", input: { range: "Log!A2:F2", values: [["2027-01-01", "Routine", "x", "Done", null, 3]] } } })));
ok(r.status === 200 && r.body.updatedRange === "Log!A2:F2", "update_values works with null cells");
ok(calls.some(([u, o]) => u.includes("valueInputOption=USER_ENTERED") && o.method === "PUT"), "update uses USER_ENTERED");
r = await J(await sheets(req("POST", "/api/sheets", { cookie, body: { tool: "append_values", input: { range: "Log!A1", values: [["a"]] } } })));
ok(r.body.updates && r.body.updates.updatedRange === "Log!A5:F5", "append returns updatedRange");
ok((await J(await sheets(req("POST", "/api/sheets", { cookie, body: { tool: "append_values", input: { range: "Log!A1", values: [[{ x: 1 }]] } } })))).status === 400, "object values refused");
r = await J(await sheets(req("POST", "/api/sheets", { cookie, body: { tool: "batch_clear_values", input: { ranges: ["Purchases!A3:H3"] } } })));
ok(r.status === 200, "batch clear works");
ok((await J(await sheets(req("POST", "/api/sheets", { cookie, body: { tool: "delete_sheet", input: {} } })))).status === 400, "unknown tool refused");
delete process.env.SHEET_ID; ok((await J(await sheets(req("POST", "/api/sheets", { cookie, body: { tool: "get_values", input: { range: "Items!A1" } } })))).body.error.code === "config", "missing env reported as config"); process.env.SHEET_ID = "SHEET123";

// --- calendar ---
calls.length = 0;
r = await J(await calendar(req("POST", "/api/calendar", { cookie, body: { tool: "create_event", input: { summary: "Gym", description: "d", startTime: "2027-01-30T18:00:00", endTime: "2027-01-30T18:15:00", recurrenceData: ["RRULE:FREQ=WEEKLY;INTERVAL=1;BYDAY=MO,TU,TH,SA", "bad rule"], overrideReminders: [{ method: "popup", minutes: 0 }], availability: "AVAILABILITY_FREE" } } })));
ok(r.status === 200 && r.body.id === "newev123", "create_event returns id");
const sentEv = JSON.parse(calls.find(([u]) => u.includes("/calendar/")).at(1).body);
ok(sentEv.start.dateTime === "2027-01-30T18:00:00" && sentEv.start.timeZone === "Asia/Kolkata", "timed event in configured time zone");
ok(sentEv.recurrence.length === 1 && sentEv.transparency === "transparent" && sentEv.reminders.overrides[0].minutes === 0, "rrule filtered, free time, popup at time");
ok(calls.some(([u]) => u.includes("/calendars/ben%40example.com/events")), "uses CALENDAR_ID");
calls.length = 0;
await calendar(req("POST", "/api/calendar", { cookie, body: { tool: "create_event", input: { summary: "Review", startTime: "2027-01-31T00:00:00", endTime: "2027-02-01T00:00:00", allDay: true } } }));
const ad = JSON.parse(calls.find(([u]) => u.includes("/calendar/")).at(1).body); ok(ad.start.date === "2027-01-31" && ad.end.date === "2027-02-01", "all-day uses dates");
r = await J(await calendar(req("POST", "/api/calendar", { cookie, body: { tool: "update_event", input: { eventId: "abc12345", startTime: "2027-01-16T21:30:00", endTime: "2027-01-16T21:45:00" } } })));
ok(r.status === 200 && r.body.id === "abc12345", "update_event patches");
r = await J(await calendar(req("POST", "/api/calendar", { cookie, body: { tool: "delete_event", input: { eventId: "gone12345" } } })));
ok(r.status === 410 && /404 Not Found/.test(r.body.error.message), "deleted event reported as not found (app ignores it)");
ok((await J(await calendar(req("POST", "/api/calendar", { cookie, body: { tool: "delete_event", input: { eventId: "../x" } } })))).status === 400, "bad event id refused");
ok((await J(await calendar(req("POST", "/api/calendar", { cookie, body: { tool: "create_event", input: { summary: "x", startTime: "tomorrow", endTime: "x" } } })))).status === 400, "bad times refused");

// --- push ---
const sub = { endpoint: "https://push.example/abc", keys: { p256dh: "k", auth: "a" } };
ok((await J(await push(req("POST", "/api/push", { body: { action: "subscribe", subscription: sub } })))).status === 401, "push needs session");
r = await J(await push(req("POST", "/api/push", { cookie, body: { action: "subscribe", subscription: sub } }))); ok(r.status === 200, "subscribe ok");
ok((await J(await push(req("POST", "/api/push", { cookie, body: { action: "subscribe", subscription: { endpoint: "http://x" } } })))).status === 400, "bad subscription refused");
r = await J(await push(req("POST", "/api/push", { cookie, body: { action: "status", subscription: sub } }))); ok(r.body.devices === 1 && r.body.thisDevice, "status shows this device");
r = await J(await push(req("POST", "/api/push", { cookie, body: { action: "test" } }))); ok(r.body.sent === 1 && sent.at(-1)[1].tag === "test", "test push sent");
await push(req("POST", "/api/push", { cookie, body: { action: "subscribe", subscription: { ...sub, endpoint: "https://push.example/dead" } } }));
sendFail = { on: "dead", code: 410 }; r = await J(await push(req("POST", "/api/push", { cookie, body: { action: "test" } })));
ok(r.body.sent === 1 && r.body.removed === 1, "expired device removed on 410"); sendFail = null;

// --- notify ---
const H = ["ID", "Title", "Type", "Linked to", "Repeat", "Every", "Days", "Month day", "Time", "Starts", "After done", "On", "Last done", "Calendar event", "Notes"];
sheetValues["Reminders!A1:O500"] = [H,
  ["R01", "Beard trim", "Job", "", "Daily", "4", "", "", "21:30", "2027-01-01", "TRUE", "TRUE", "2027-01-08", "", ""],
  ["R13", "Gym", "Habit", "", "Weekly", "1", "Mon, Tue, Thu, Sat", "", "18:00", "2027-01-29", "FALSE", "TRUE", "", "", "Leave office by 18:00"],
  ["R15", "Lights out", "Habit", "", "Daily", "1", "", "", "22:40", "2027-01-15", "FALSE", "FALSE", "", "", ""],
  ["R30", "No time", "Custom", "", "Daily", "1", "", "", "", "2027-01-01", "FALSE", "TRUE", "", "", ""]];
const at = (s) => new Date(s); // UTC instants; IST = UTC+5:30
sent.length = 0;
r = await notifyRun.run(at("2027-02-01T12:35:00Z")); // 18:05 IST Monday
ok(r.results.some((x) => x.id === "R13") && sent.some(([, p]) => p.title === "Gym" && /18:00/.test(p.body)), "gym pushes at 18:05 IST on Monday");
const n1 = sent.length; await notifyRun.run(at("2027-02-01T12:40:00Z")); ok(sent.length === n1, "same reminder not sent twice in a day");
sent.length = 0; await notifyRun.run(at("2027-02-01T12:20:00Z")); ok(!sent.some(([, p]) => p.title === "Gym"), "not before its time");
sent.length = 0; await notifyRun.run(at("2027-02-03T12:35:00Z")); ok(!sent.some(([, p]) => p.title === "Gym"), "no gym push on Wednesday");
sent.length = 0; await notifyRun.run(at("2027-01-12T16:05:00Z")); ok(sent.some(([, p]) => p.title === "Beard trim"), "after-done beard due 12 Jan 21:35 IST");
sent.length = 0; await notifyRun.run(at("2027-01-13T16:05:00Z")); ok(sent.some(([, p]) => p.title === "Beard trim" && /Overdue/.test(p.body)), "overdue nags next day");
sent.length = 0; await notifyRun.run(at("2027-01-20T17:15:00Z")); ok(!sent.some(([, p]) => p.title === "Lights out"), "switched-off reminder never sent");
sent.length = 0; await notifyRun.run(at("2027-01-05T02:35:00Z")); ok(sent.some(([, p]) => p.title === "No time"), "no-time reminder sent at 08:00 IST");
sent.length = 0; await notifyRun.run(at("2027-02-01T15:00:00Z")); ok(!sent.some(([, p]) => p.title === "Gym"), "outside 90-min catch-up window not sent");
ok(sent.every(([, p]) => p.url && p.url.startsWith("/?r=")), "push opens the app on the reminder");

// --- cron endpoint ---
ok((await J(await notifyCron(new Request("https://app.test/api/notify-cron?key=wrong")))).status === 403, "cron wrong key refused");
ok((await J(await notifyCron(new Request("https://app.test/api/notify-cron?key=" + "c".repeat(30))))).status === 200, "cron right key runs");

console.log(log.join("\n")); console.log(`\nbackend: ${pass} passed, ${fails} failed`); process.exit(fails ? 1 : 0);
