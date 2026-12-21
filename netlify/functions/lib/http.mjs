import { readSession } from "./session.mjs";
export const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers } });
export const fail = (status, code, message) => json({ error: { code, message } }, status);

// Every data endpoint: POST only, our header present (blocks cross-site form posts), valid session cookie.
export async function guard(req, { method = "POST" } = {}) {
  if (req.method !== method) return { res: fail(405, "bad_request", "Method not allowed") };
  if (method === "POST" && req.headers.get("x-plan27") !== "1") return { res: fail(403, "forbidden", "Missing app header") };
  const s = await readSession(req);
  if (!s) return { res: fail(401, "needs_reauth", "Sign in again") };
  return { session: s };
}
export async function body(req) {
  try { return await req.json(); } catch { return null; }
}
