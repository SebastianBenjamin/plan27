import { spawnSync } from "node:child_process";
let bad = 0;
for (const f of ["tests/backend.test.mjs", "tests/app.test.cjs"]) {
  console.log("\n== " + f);
  const r = spawnSync(process.execPath, [f], { stdio: "inherit" });
  if (r.status !== 0) bad++;
}
process.exit(bad ? 1 : 0);
