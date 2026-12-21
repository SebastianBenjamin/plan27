// GET /api/notify-cron?key=CRON_SECRET  (for cron-job.org or any external cron, if Netlify limits the schedule)
import { env } from "./lib/env.mjs";
import { json, fail } from "./lib/http.mjs";
import { timingSafeEqual } from "node:crypto";
import { run } from "./lib/notify-run.mjs";
export default async (req) => {
  const secret = env("CRON_SECRET");
  const key = new URL(req.url).searchParams.get("key") || "";
  const a = Buffer.from(key), b = Buffer.from(secret);
  if (!secret || secret.length < 24 || a.length !== b.length || !timingSafeEqual(a, b)) return fail(403, "forbidden", "Bad key");
  try { return json(await run()); } catch (e) { return fail(500, "server_error", e.message); }
};
export const config = { path: "/api/notify-cron" };
