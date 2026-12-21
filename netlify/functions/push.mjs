// POST /api/push {action: "subscribe"|"unsubscribe"|"test"|"status", subscription?}
import { json, fail, guard, body } from "./lib/http.mjs";
import { env, requireEnv } from "./lib/env.mjs";
import { store, subKey, validSub, sendAll } from "./lib/push.mjs";
export default async (req) => {
  const g = await guard(req); if (g.res) return g.res;
  const b = await body(req); if (!b) return fail(400, "bad_request", "Bad request");
  const subs = store("push");
  try {
    if (b.action === "subscribe") {
      if (!validSub(b.subscription)) return fail(400, "bad_request", "Bad subscription");
      await subs.setJSON(subKey(b.subscription.endpoint), { endpoint: b.subscription.endpoint, keys: { p256dh: b.subscription.keys.p256dh, auth: b.subscription.keys.auth }, added: new Date().toISOString(), device: String(b.device || "").slice(0, 80) });
      return json({ ok: true });
    }
    if (b.action === "unsubscribe") {
      if (!b.subscription || typeof b.subscription.endpoint !== "string") return fail(400, "bad_request", "Bad subscription");
      await subs.delete(subKey(b.subscription.endpoint));
      return json({ ok: true });
    }
    if (b.action === "status") {
      const { blobs } = await subs.list();
      const mine = b.subscription && b.subscription.endpoint ? blobs.some((x) => x.key === subKey(b.subscription.endpoint)) : false;
      return json({ devices: blobs.length, thisDevice: mine });
    }
    if (b.action === "test") {
      requireEnv(["VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY"]);
      const r = await sendAll({ title: "2027 Plan", body: "Notifications are working on this device.", url: "/#today", tag: "test" });
      return json(r);
    }
    return fail(400, "bad_request", "Unknown action");
  } catch (e) { return fail(e.status || 500, e.code || "server_error", e.message); }
};
export const config = { path: "/api/push" };
