// Tests for «خريطة المعرفة» layout/data logic.
// Run: node tests/knowledge-map.test.mjs  (Node >= 22 strips TS types)
import assert from "node:assert";
import { readFileSync, readdirSync } from "node:fs";
import { buildMapData, decorativeConstellation, shouldAutoSelectPopup, MAP_W, MAP_H } from "../src/lib/knowledge-map.ts";

let passed = 0;
const ok = (name) => { passed++; console.log(`ok - ${name}`); };

const categories = JSON.parse(readFileSync("content/categories.json", "utf8"));
const articles = readdirSync("content/articles")
  .filter((f) => f.endsWith(".json"))
  .map((f) => JSON.parse(readFileSync(`content/articles/${f}`, "utf8")))
  .filter((a) => a.status === "published");

const { nodes, stars, links } = buildMapData(categories, articles);
assert.strictEqual(nodes.length, 5);
assert.strictEqual(stars.length, articles.length, "every published article is a star");
assert.strictEqual(nodes.reduce((s, n) => s + n.count, 0), articles.length, "real counts sum");
for (const n of nodes) {
  assert.strictEqual(n.count, articles.filter((a) => a.categoryId === n.id).length, n.id);
}
ok("5 category nodes, all published articles, real per-category counts");

for (const s of stars) {
  assert.ok(s.x >= 0 && s.x <= MAP_W && s.y >= 0 && s.y <= MAP_H, `in bounds ${s.slug}`);
  if (s.featured) assert.ok(s.r > 6.5, "featured stars bigger");
}
ok("stars in bounds, featured bigger/brighter");

const again = buildMapData(categories, articles);
assert.deepStrictEqual(
  stars.map((s) => [s.slug, s.x, s.y]),
  again.stars.map((s) => [s.slug, s.x, s.y]),
  "deterministic layout",
);
ok("deterministic seeded layout across builds");

assert.ok(links.some((l) => !l.cross), "category links exist");
assert.ok(links.filter((l) => l.cross).length <= 40, "cross links capped");
ok("category + capped cross-category keyword links");

// Scales: 200 synthetic articles stay in bounds.
const many = Array.from({ length: 200 }, (_, i) => ({
  slug: `a-${i}`, title: `t${i}`, excerpt: "", categoryId: categories[i % 5].id,
  keywords: [], featured: i % 17 === 0, publishedAt: "2026-01-01",
}));
const big = buildMapData(categories, many);
assert.strictEqual(big.stars.length, 200);
assert.ok(big.stars.every((s) => s.x >= 0 && s.x <= MAP_W && s.y >= 0 && s.y <= MAP_H));
ok("layout scales to 200 articles in bounds");

// Decorative constellation: dense, deterministic, in bounds, faint lines.
const deco = decorativeConstellation();
assert.ok(deco.points.length >= 120, "at least 120 decorative stars");
assert.ok(deco.points.every((pt) => pt.x >= 0 && pt.x <= MAP_W && pt.y >= 0 && pt.y <= MAP_H));
assert.ok(deco.lines.length > 40, "background constellation lines exist");
assert.ok(deco.lines.every((l) => l.o <= 0.3), "decorative lines stay faint");
assert.deepStrictEqual(deco.points, decorativeConstellation().points, "decorative layout deterministic");
ok("decorative constellation dense, faint, deterministic");

// Popup auto-open: desktop/tablet yes, phone no.
assert.strictEqual(shouldAutoSelectPopup(1440), true);
assert.strictEqual(shouldAutoSelectPopup(820), true);
assert.strictEqual(shouldAutoSelectPopup(390), false);
ok("auto-open popup on desktop/tablet only, not phone");

console.log(`\n${passed}/7 knowledge-map tests passed`);
