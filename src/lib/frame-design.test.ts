import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyFrame, frameDesignSchema } from "./frame-design.ts";

test("frame designs accept editable layers but reject unsafe image URLs and invalid coordinates", () => {
  assert.equal(frameDesignSchema.safeParse(emptyFrame).success, true);
  const image = { id: "11111111-1111-4111-8111-111111111111", type: "image", x: 0, y: 0, width: 1, height: 1 };
  assert.equal(frameDesignSchema.safeParse({ ...emptyFrame, layers: [{ ...image, src: "https://other.test/image.png" }] }).success, false);
  assert.equal(frameDesignSchema.safeParse({ ...emptyFrame, hole: { ...emptyFrame.hole, x: -1 } }).success, false);
});
