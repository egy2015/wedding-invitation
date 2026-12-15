import assert from "node:assert/strict";
import { test } from "node:test";
import { verifiedGoogleEmail } from "./google.ts";

const token = (claims: Record<string, unknown>) => `x.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.sig`;
const good = { aud: "client-1", iss: "https://accounts.google.com", exp: 2_000_000_000, email: " Admin@Gmail.com ", email_verified: true };

test("login Google: hanya email terverifikasi untuk client ini yang diterima", () => {
  const now = 1_900_000_000_000;
  assert.equal(verifiedGoogleEmail(token(good), "client-1", now), "admin@gmail.com");
  assert.equal(verifiedGoogleEmail(token({ ...good, iss: "accounts.google.com" }), "client-1", now), "admin@gmail.com");
  for (const bad of [
    { ...good, aud: "client-lain" }, { ...good, iss: "https://evil.example" }, { ...good, exp: 1_800_000_000 },
    { ...good, email_verified: false }, { ...good, email_verified: "true" }, { ...good, email: undefined },
  ]) assert.equal(verifiedGoogleEmail(token(bad), "client-1", now), null, JSON.stringify(bad));
  assert.equal(verifiedGoogleEmail("bukan-jwt", "client-1", now), null);
  assert.equal(verifiedGoogleEmail(undefined, "client-1", now), null);
});
