import assert from "node:assert/strict";
import { test } from "node:test";
import { canEditMomentLink, momentLinkForSave } from "./moment-access.ts";

test("Full enables Moment, while existing legacy links remain usable and basic cannot add links", () => {
  assert.equal(canEditMomentLink("full", ""), true);
  assert.equal(canEditMomentLink(null, "https://moment.riburupa.com/old"), true);
  assert.equal(canEditMomentLink(null, ""), false);
  assert.equal(momentLinkForSave("basic", "", "https://moment.riburupa.com/new"), null);
  assert.equal(momentLinkForSave("basic", "https://moment.riburupa.com/old", undefined), "https://moment.riburupa.com/old");
});
