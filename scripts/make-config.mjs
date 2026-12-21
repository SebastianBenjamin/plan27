// Writes public/config.js from Netlify environment variables at build time.
import { writeFileSync } from "node:fs";
const cfg = {
  googleClientId: process.env.GOOGLE_CLIENT_ID || "",
  vapidPublicKey: process.env.VAPID_PUBLIC_KEY || "",
  sheetUrl: process.env.SHEET_ID ? `https://docs.google.com/spreadsheets/d/${process.env.SHEET_ID}/edit` : "",
};
const missing = Object.entries({ GOOGLE_CLIENT_ID: cfg.googleClientId, VAPID_PUBLIC_KEY: cfg.vapidPublicKey }).filter(([, v]) => !v).map(([k]) => k);
if (missing.length) console.warn("make-config: missing env vars:", missing.join(", "));
writeFileSync(new URL("../public/config.js", import.meta.url), "window.PLAN27_CONFIG=" + JSON.stringify(cfg) + ";\n");
console.log("make-config: wrote public/config.js");
