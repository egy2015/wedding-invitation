import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

const code = `const {env}=await import('./src/env.ts'); process.stdout.write(JSON.stringify({origin:env.SITE_URL,callback:env.SITE_URL+'/auth/callback',assets:env.ASSETS_DIR}));`;
const run = (overrides: Record<string, string | undefined>) => spawnSync(process.execPath, ["--input-type=module", "-e", code], {
  env: { ...process.env, SQLITE_PATH: undefined, ASSETS_DIR: undefined, ...overrides }, encoding: "utf8",
});

test("SITE_URL dinormalisasi menjadi origin; kredensial, path, query, fragment, skema lain ditolak", () => {
  const result = run({ SITE_URL: "https://INVITATION.riburupa.com/" });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), {
    origin: "https://invitation.riburupa.com",
    callback: "https://invitation.riburupa.com/auth/callback",
    assets: "./data/assets",
  });
  for (const value of ["https://user:pass@invitation.riburupa.com", "https://invitation.riburupa.com/login",
    "https://invitation.riburupa.com/?to=secret", "https://invitation.riburupa.com/#section",
    "ftp://invitation.riburupa.com", "", undefined]) assert.notEqual(run({ SITE_URL: value }).status, 0, String(value));
  assert.equal(JSON.parse(run({ SITE_URL: "http://localhost:3000/" }).stdout).origin, "http://localhost:3000");
});
