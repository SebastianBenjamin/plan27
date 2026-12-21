// Reads the Reminders tab and pushes anything due now. Safe to run often: each reminder fires once per day.
import { env, requireEnv } from "./env.mjs";
import { gapi, SHEETS } from "./google.mjs";
import { toRows, dueNow, nowIn, iso } from "./rem.mjs";
import { store, sendAll } from "./push.mjs";
export async function run(at = new Date()) {
  requireEnv(["SHEET_ID", "GOOGLE_SA_EMAIL", "GOOGLE_SA_KEY", "VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY"]);
  const tz = env("TIME_ZONE", "Asia/Kolkata");
  const url = "https://sheets.googleapis.com/v4/spreadsheets/" + env("SHEET_ID") + "/values/" + encodeURIComponent("Reminders!A1:O500") + "?valueRenderOption=FORMATTED_VALUE";
  const data = await gapi(SHEETS, url);
  const rows = toRows(data.values || []);
  const due = dueNow(rows, tz, at, +env("CATCHUP_MINUTES", "90"));
  const sent = store("sent");
  const results = [];
  for (const d of due) {
    if (await sent.get(d.key)) continue;
    const r = d.r;
    const body = [d.state === "overdue" ? "Overdue" : (r["Time"] ? "Now, " + r["Time"] : "Today"), r["Notes"]].filter(Boolean).join(" · ");
    const res = await sendAll({ title: r["Title"], body, url: "/?r=" + encodeURIComponent(r["ID"]) + "#today", tag: r["ID"] });
    if (res.sent > 0 || res.devices === 0) await sent.set(d.key, new Date().toISOString());
    results.push({ id: r["ID"], ...res });
  }
  // Tidy: forget "sent" markers older than 3 days.
  const today = nowIn(tz, at).date;
  try {
    const { blobs } = await sent.list();
    for (const b of blobs) { const m = /_(\d{4}-\d{2}-\d{2})$/.exec(b.key); if (m && (today - new Date(m[1])) / 864e5 > 3) await sent.delete(b.key); }
  } catch {}
  return { checked: rows.length, due: due.length, results, today: iso(today) };
}
