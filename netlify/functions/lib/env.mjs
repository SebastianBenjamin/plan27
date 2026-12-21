// Reads configuration from Netlify environment variables.
export function env(name, fallback = "") {
  const v = (globalThis.Netlify && globalThis.Netlify.env && globalThis.Netlify.env.get(name)) ?? process.env[name];
  return v == null || v === "" ? fallback : v;
}
export function requireEnv(names) {
  const missing = names.filter((n) => !env(n));
  if (missing.length) throw Object.assign(new Error("Missing environment variables: " + missing.join(", ")), { status: 500 });
}
