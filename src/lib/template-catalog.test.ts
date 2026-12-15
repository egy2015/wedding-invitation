import assert from "node:assert/strict";
import test from "node:test";
import { buildCatalog } from "../templates/catalog.ts";
import { themes } from "../templates/themes.ts";

test("katalog: 7 template, default kode saat CMS kosong", () => {
  const catalog = buildCatalog([]);
  assert.equal(catalog.length, 7);
  assert.deepEqual(catalog.map((e) => e.id), Object.keys(themes));
  assert.ok(catalog.every((e) => e.active));
  assert.equal(catalog[0].theme.colors.dark, "#914b29");
});

test("katalog: override CMS divalidasi, id asing diabaikan", () => {
  const catalog = buildCatalog([
    { id: "elegan", name: "  Emas Mewah ", active: false, sort: -1, colors: { dark: "#000000", accent: "red", soft: "#ABCDEF", evil: "#123456" } },
    { id: "tidak-ada", name: "x" },
    { id: "modern", name: "", description: 5 },
  ]);
  assert.equal(catalog.length, 7);
  const elegan = catalog[0];
  assert.equal(elegan.id, "elegan");
  assert.equal(elegan.name, "Emas Mewah");
  assert.equal(elegan.theme.name, "Emas Mewah");
  assert.equal(elegan.active, false);
  assert.equal(elegan.theme.colors.dark, "#000000");
  assert.equal(elegan.theme.colors.accent, themes.elegan.colors.accent, "warna tidak valid diabaikan");
  assert.equal(elegan.theme.colors.soft, "#abcdef");
  assert.equal(catalog.find((e) => e.id === "modern")!.name, themes.modern.name);
});
