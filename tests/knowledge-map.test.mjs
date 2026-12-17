// Tests for «خريطة المعرفة» layout/data logic.
// Run: node tests/knowledge-map.test.mjs  (Node >= 22 strips TS types)
import assert from "node:assert";
import { readFileSync, readdirSync } from "node:fs";
import { buildMapData, MAP_W, MAP_H } from "../src/lib/knowledge-map.ts";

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

console.log(`\n${passed}/5 knowledge-map tests passed`);
