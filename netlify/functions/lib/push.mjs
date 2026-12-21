// Push subscriptions in Netlify Blobs, sending with web-push (VAPID).
import webpush from "web-push";
import { getStore } from "@netlify/blobs";
import { createHash } from "node:crypto";
import { env } from "./env.mjs";
let storeImpl = (name) => getStore({ name, consistency: "strong" });
let sendImpl = (sub, payload, opts) => webpush.sendNotification(sub, payload, opts);
export function _inject({ store, send }) { if (store) storeImpl = store; if (send) sendImpl = send; }
export const store = (name) => storeImpl(name);
export const subKey = (endpoint) => createHash("sha256").update(String(endpoint)).digest("hex").slice(0, 40);
export function validSub(s) {
  return s && typeof s.endpoint === "string" && /^https:\/\//.test(s.endpoint) && s.endpoint.length < 1000 && s.keys && typeof s.keys.p256dh === "string" && typeof s.keys.auth === "string";
}
export async function sendAll(payload) {
  const subs = store("push");
  const { blobs } = await subs.list();
  const opts = { vapidDetails: { subject: env("VAPID_SUBJECT", "mailto:admin@example.com"), publicKey: env("VAPID_PUBLIC_KEY"), privateKey: env("VAPID_PRIVATE_KEY") }, TTL: 3600, urgency: "high" };
  let sent = 0, removed = 0, failed = 0;
  for (const b of blobs) {
    const sub = await subs.get(b.key, { type: "json" });
    if (!validSub(sub)) { await subs.delete(b.key); removed++; continue; }
    try { await sendImpl(sub, JSON.stringify(payload), opts); sent++; }
    catch (e) { if (e && (e.statusCode === 404 || e.statusCode === 410)) { await subs.delete(b.key); removed++; } else failed++; }
  }
  return { sent, removed, failed, devices: blobs.length };
}
