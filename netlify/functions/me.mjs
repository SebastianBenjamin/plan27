// GET /api/me -> who is signed in. POST /api/me with {logout:true} signs out.
import { json, fail, body } from "./lib/http.mjs";
import { readSession, cookieHeader } from "./lib/session.mjs";
export default async (req) => {
  if (req.method === "POST") {
    if (req.headers.get("x-plan27") !== "1") return fail(403, "forbidden", "Missing app header");
    const b = await body(req);
    if (b && b.logout) return json({ ok: true }, 200, { "Set-Cookie": cookieHeader("", 0) });
    return fail(400, "bad_request", "Unknown action");
  }
  const s = await readSession(req);
  return s ? json({ email: s.email }) : fail(401, "needs_reauth", "Sign in");
};
export const config = { path: "/api/me" };
