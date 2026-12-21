// Stateless signed session cookie: base64url(payload).base64url(HMAC-SHA256).
import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "./env.mjs";
export const COOKIE = "p27s";
const MAX_AGE = 60 * 60 * 24 * 180; // 180 days
const b64u = (b) => Buffer.from(b).toString("base64url");
function sign(data) {
  const secret = env("SESSION_SECRET");
  if (!secret || secret.length < 32) throw Object.assign(new Error("SESSION_SECRET must be at least 32 characters"), { status: 500 });
  return createHmac("sha256", secret).update(data).digest("base64url");
}
export function makeSession(email, now = Date.now()) {
  const payload = b64u(JSON.stringify({ e: email, x: Math.floor(now / 1000) + MAX_AGE }));
  return payload + "." + sign(payload);
}
export function cookieHeader(value, maxAge = MAX_AGE) {
  return `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
}
export function readCookie(req, name = COOKIE) {
  const raw = req.headers.get("cookie") || "";
  for (const part of raw.split(/;\s*/)) { const i = part.indexOf("="); if (i > 0 && part.slice(0, i) === name) return part.slice(i + 1); }
  return "";
}
export async function readSession(req, now = Date.now()) {
  const v = readCookie(req);
  const [payload, mac] = v.split(".");
  if (!payload || !mac) return null;
  let expected;
  try { expected = sign(payload); } catch { return null; }
  const a = Buffer.from(mac), b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  let p; try { p = JSON.parse(Buffer.from(payload, "base64url").toString()); } catch { return null; }
  if (!p || !p.e || !p.x || p.x * 1000 < now) return null;
  const allowed = env("ALLOWED_EMAIL").toLowerCase();
  if (!allowed || p.e.toLowerCase() !== allowed) return null; // changing ALLOWED_EMAIL logs everyone out
  return { email: p.e };
}
