// POST /api/login {credential: Google ID token} -> session cookie, only for ALLOWED_EMAIL.
import { env, requireEnv } from "./lib/env.mjs";
import { json, fail, body } from "./lib/http.mjs";
import { makeSession, cookieHeader } from "./lib/session.mjs";
let fetchImpl = (...a) => fetch(...a);
export const _setFetch = (f) => (fetchImpl = f);
export default async (req) => {
  if (req.method !== "POST") return fail(405, "bad_request", "Method not allowed");
  if (req.headers.get("x-plan27") !== "1") return fail(403, "forbidden", "Missing app header");
  try { requireEnv(["GOOGLE_CLIENT_ID", "ALLOWED_EMAIL", "SESSION_SECRET"]); } catch (e) { return fail(500, "config", e.message); }
  const b = await body(req);
  const cred = b && typeof b.credential === "string" ? b.credential : "";
  if (!cred || cred.length > 5000) return fail(400, "bad_request", "No Google credential");
  const r = await fetchImpl("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(cred));
  const t = await r.json().catch(() => ({}));
  if (!r.ok) return fail(401, "needs_reauth", "Google sign-in could not be verified");
  const okAud = t.aud === env("GOOGLE_CLIENT_ID");
  const okIss = t.iss === "accounts.google.com" || t.iss === "https://accounts.google.com";
  const okEmail = String(t.email || "").toLowerCase() === env("ALLOWED_EMAIL").toLowerCase() && (t.email_verified === true || t.email_verified === "true");
  const okExp = +t.exp * 1000 > Date.now();
  if (!okAud || !okIss || !okExp) return fail(401, "needs_reauth", "Google sign-in could not be verified");
  if (!okEmail) return fail(403, "forbidden", "This Google account isn't allowed to use this app");
  return json({ email: t.email }, 200, { "Set-Cookie": cookieHeader(makeSession(t.email)) });
};
export const config = { path: "/api/login" };
