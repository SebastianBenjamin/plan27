// /api/login: turns a Google ID token into a session cookie, only for ALLOWED_EMAIL.
// Two ways in:
//  - JSON POST from the app ({credential}), with the X-Plan27 header (pop-up sign-in).
//  - Form POST from Google itself (full-page "redirect" sign-in): credential + g_csrf_token.
//    Answers with a tiny page that moves on to the app, so the SameSite=Strict cookie is sent.
import { env, requireEnv } from "./lib/env.mjs";
import { json, fail, body } from "./lib/http.mjs";
import { makeSession, cookieHeader, readCookie } from "./lib/session.mjs";
let fetchImpl = (...a) => fetch(...a);
export const _setFetch = (f) => (fetchImpl = f);

async function verify(cred) {
  if (!cred || typeof cred !== "string" || cred.length > 5000) return { status: 400, code: "bad_request", message: "No Google credential" };
  const r = await fetchImpl("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(cred));
  const t = await r.json().catch(() => ({}));
  if (!r.ok) return { status: 401, code: "needs_reauth", message: "Google sign-in could not be verified" };
  const okAud = t.aud === env("GOOGLE_CLIENT_ID");
  const okIss = t.iss === "accounts.google.com" || t.iss === "https://accounts.google.com";
  const okEmail = String(t.email || "").toLowerCase() === env("ALLOWED_EMAIL").toLowerCase() && (t.email_verified === true || t.email_verified === "true");
  const okExp = +t.exp * 1000 > Date.now();
  if (!okAud || !okIss || !okExp) return { status: 401, code: "needs_reauth", message: "Google sign-in could not be verified" };
  if (!okEmail) return { status: 403, code: "forbidden", message: "This Google account isn't allowed to use this app" };
  return { email: t.email };
}

const page = (status, target, headers = {}) =>
  new Response(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>2027 Plan</title>` +
      `<p style="font:16px system-ui;padding:24px">Signing in… <a href="${target}">Continue</a></p>` +
      `<script>location.replace(${JSON.stringify(target)})</script>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", ...headers } }
  );

export default async (req) => {
  if (req.method !== "POST") return fail(405, "bad_request", "Method not allowed");
  try { requireEnv(["GOOGLE_CLIENT_ID", "ALLOWED_EMAIL", "SESSION_SECRET"]); } catch (e) { return fail(500, "config", e.message); }
  const type = (req.headers.get("content-type") || "").toLowerCase();

  if (type.startsWith("application/x-www-form-urlencoded")) {
    // Google's own form post. Only accept it from Google's sign-in page.
    const origin = req.headers.get("origin") || "";
    if (origin && origin !== "https://accounts.google.com" && origin !== "null") return page(403, "/?signin=error");
    let form;
    try { form = new URLSearchParams(await req.text()); } catch { return page(400, "/?signin=error"); }
    const csrfField = form.get("g_csrf_token") || "";
    const csrfCookie = readCookie(req, "g_csrf_token");
    if (csrfCookie && csrfField !== csrfCookie) return page(403, "/?signin=error");
    const v = await verify(form.get("credential") || "");
    if (!v.email) return page(v.status, v.code === "forbidden" ? "/?signin=forbidden" : "/?signin=error");
    return page(200, "/#today", { "Set-Cookie": cookieHeader(makeSession(v.email)) });
  }

  if (req.headers.get("x-plan27") !== "1") return fail(403, "forbidden", "Missing app header");
  const b = await body(req);
  const v = await verify(b && b.credential);
  if (!v.email) return fail(v.status, v.code, v.message);
  return json({ email: v.email }, 200, { "Set-Cookie": cookieHeader(makeSession(v.email)) });
};
export const config = { path: "/api/login" };
