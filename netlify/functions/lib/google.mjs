// Google APIs through a service account (no user OAuth needed for data).
import { createSign } from "node:crypto";
import { env } from "./env.mjs";
const cache = new Map(); // scope -> {token, exp}
let fetchImpl = (...a) => fetch(...a);
export function _setFetch(f) { fetchImpl = f; cache.clear(); } // tests

function privateKey() {
  // Netlify UI stores newlines as literal \n; accept both.
  return env("GOOGLE_SA_KEY").replace(/\\n/g, "\n");
}
export async function saToken(scope) {
  const hit = cache.get(scope);
  const now = Math.floor(Date.now() / 1000);
  if (hit && hit.exp - 60 > now) return hit.token;
  const header = { alg: "RS256", typ: "JWT" };
  const claim = { iss: env("GOOGLE_SA_EMAIL"), scope, aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 };
  const enc = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const unsigned = enc(header) + "." + enc(claim);
  const sig = createSign("RSA-SHA256").update(unsigned).sign(privateKey(), "base64url");
  const r = await fetchImpl("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: unsigned + "." + sig }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw Object.assign(new Error("Service account sign-in failed: " + (j.error_description || j.error || r.status)), { status: 502, code: "upstream_error" });
  cache.set(scope, { token: j.access_token, exp: now + (j.expires_in || 3600) });
  return j.access_token;
}
export async function gapi(scope, url, { method = "GET", body } = {}) {
  const token = await saToken(scope);
  const r = await fetchImpl(url, {
    method,
    headers: { Authorization: "Bearer " + token, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 204) return {};
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = (j.error && (j.error.message || j.error.status)) || "Google API error " + r.status;
    throw Object.assign(new Error(r.status === 404 || r.status === 410 ? "404 Not Found: " + msg : msg), { status: r.status, code: r.status === 404 || r.status === 410 ? "tool_error" : r.status === 429 ? "rate_limited" : "upstream_error" });
  }
  return j;
}
export const SHEETS = "https://www.googleapis.com/auth/spreadsheets";
export const CALENDAR = "https://www.googleapis.com/auth/calendar.events";
