// Scheduled every 5 minutes (UTC cron). If your plan only allows hourly, use notify-cron with an external cron.
import { run } from "./lib/notify-run.mjs";
export default async () => {
  try { const r = await run(); console.log("notify", JSON.stringify(r)); }
  catch (e) { console.error("notify failed", e.message); }
};
export const config = { schedule: "*/5 * * * *" };
