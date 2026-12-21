// POST /api/sheets {tool, input} -> Google Sheets, limited to SHEET_ID and the app's tabs.
import { env, requireEnv } from "./lib/env.mjs";
import { json, fail, guard, body } from "./lib/http.mjs";
import { gapi, SHEETS } from "./lib/google.mjs";
const TABS = new Set(["Items", "Habits", "Routine", "Budget", "Purchases", "Log", "One-offs", "Month plans", "Reminders"]);
const tabOf = (range) => { const m = /^'?([^'!]+)'?!/.exec(String(range || "")); return m ? m[1] : ""; };
const okRange = (range) => typeof range === "string" && range.length < 80 && TABS.has(tabOf(range)) && /^'?[^'!]+'?![A-Z]{1,3}\d*(:[A-Z]{1,3}\d*)?$/.test(range);
const okValues = (v) => Array.isArray(v) && v.length <= 500 && v.every((row) => Array.isArray(row) && row.length <= 30 && row.every((c) => c === null || ["string", "number", "boolean"].includes(typeof c) && String(c).length <= 2000));
export default async (req) => {
  const g = await guard(req); if (g.res) return g.res;
  try { requireEnv(["SHEET_ID", "GOOGLE_SA_EMAIL", "GOOGLE_SA_KEY"]); } catch (e) { return fail(500, "config", e.message); }
  const b = await body(req); if (!b || !b.input) return fail(400, "bad_request", "Bad request");
  const base = "https://sheets.googleapis.com/v4/spreadsheets/" + env("SHEET_ID");
  const { tool, input } = b;
  try {
    if (tool === "get_values") {
      if (!okRange(input.range)) return fail(400, "bad_request", "Range not allowed");
      return json(await gapi(SHEETS, base + "/values/" + encodeURIComponent(input.range) + "?valueRenderOption=FORMATTED_VALUE"));
    }
    if (tool === "update_values") {
      if (!okRange(input.range) || !okValues(input.values)) return fail(400, "bad_request", "Range or values not allowed");
      return json(await gapi(SHEETS, base + "/values/" + encodeURIComponent(input.range) + "?valueInputOption=USER_ENTERED", { method: "PUT", body: { range: input.range, majorDimension: "ROWS", values: input.values } }));
    }
    if (tool === "append_values") {
      if (!okRange(input.range) || !okValues(input.values)) return fail(400, "bad_request", "Range or values not allowed");
      return json(await gapi(SHEETS, base + "/values/" + encodeURIComponent(input.range) + ":append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS", { method: "POST", body: { range: input.range, majorDimension: "ROWS", values: input.values } }));
    }
    if (tool === "batch_clear_values") {
      if (!Array.isArray(input.ranges) || !input.ranges.length || input.ranges.length > 50 || !input.ranges.every(okRange)) return fail(400, "bad_request", "Ranges not allowed");
      return json(await gapi(SHEETS, base + "/values:batchClear", { method: "POST", body: { ranges: input.ranges } }));
    }
    return fail(400, "bad_request", "Unknown tool");
  } catch (e) {
    return fail(e.status && e.status >= 400 && e.status < 600 ? e.status : 502, e.code || "upstream_error", e.message);
  }
};
export const config = { path: "/api/sheets" };
