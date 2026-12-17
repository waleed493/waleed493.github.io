/**
 * Pure layout/data logic for «خريطة المعرفة» (knowledge map).
 * Deterministic: positions derive from seeded hashes of slugs, so stars
 * stay put between builds and only move when content itself changes.
 */

export const MAP_W = 1200;
export const MAP_H = 720;

export interface MapCategoryInput {
  id: string;
  slug: string;
  name: string;
}

export interface MapArticleInput {
  slug: string;
  title: string;
  excerpt: string;
  categoryId: string;
  keywords: string[];
  featured: boolean;
  publishedAt: string;
}

export interface CategoryNode extends MapCategoryInput {
  x: number;
  y: number;
  count: number;
  color: string;
}

export interface ArticleStar extends MapArticleInput {
  x: number;
  y: number;
  r: number;
  color: string;
  categoryName: string;
  categorySlug: string;
}

export interface MapLink {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  cross: boolean;
  key: string;
}

/** Mockup colors: tech blue, culture purple, career green, security red, discover gold. */
export const MAP_CATEGORY_COLORS: Record<string, string> = {
  tech: "#38bdf8",
  culture: "#a855f7",
  career: "#2ee6a8",
  security: "#fb5e4b",
  discover: "#f5bc63",
};

const FALLBACK_COLORS = ["#38bdf8", "#a855f7", "#2ee6a8", "#fb5e4b", "#f5bc63", "#f472b6", "#94a3b8"];

/** Category anchor points matching the approved mockup composition. */
const CATEGORY_POSITIONS: Record<string, { x: number; y: number }> = {
  tech: { x: 285, y: 205 },
  culture: { x: 615, y: 185 },
  career: { x: 1015, y: 330 },
  security: { x: 405, y: 505 },
  discover: { x: 765, y: 525 },
};

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministic pseudo-random in [0,1) from a seed string. */
export function seeded(seed: string): number {
  let h = hashString(seed);
  h ^= h << 13;
  h ^= h >>> 17;
  h ^= h << 5;
  return (h >>> 0) / 4294967296;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function buildMapData(
  categories: MapCategoryInput[],
  articles: MapArticleInput[],
): { nodes: CategoryNode[]; stars: ArticleStar[]; links: MapLink[] } {
  const countByCat = new Map<string, number>();
  for (const a of articles) countByCat.set(a.categoryId, (countByCat.get(a.categoryId) || 0) + 1);

  const nodes: CategoryNode[] = categories.map((c, i) => {
    const known = CATEGORY_POSITIONS[c.id];
    // Unknown/new categories (added later from the admin) get a ring slot.
    const angle = (i / Math.max(categories.length, 1)) * Math.PI * 2 - Math.PI / 2;
    const pos = known ?? {
      x: MAP_W / 2 + Math.cos(angle) * MAP_W * 0.32,
      y: MAP_H / 2 + Math.sin(angle) * MAP_H * 0.3,
    };
    return {
      ...c,
      x: pos.x,
      y: pos.y,
      count: countByCat.get(c.id) || 0,
      color: MAP_CATEGORY_COLORS[c.id] || FALLBACK_COLORS[i % FALLBACK_COLORS.length],
    };
  });
  const nodeById = new Map(nodes.map((n) => [n.id, n]));

  // Stars spiral around their category (golden angle), seeded jitter,
  // radius grows slowly so many articles still fit around the node.
  const indexInCat = new Map<string, number>();
  const stars: ArticleStar[] = [];
  for (const a of articles) {
    const node = nodeById.get(a.categoryId);
    if (!node) continue;
    const idx = indexInCat.get(a.categoryId) || 0;
    indexInCat.set(a.categoryId, idx + 1);
    const golden = 2.399963;
    const angle = idx * golden + seeded(a.slug + ":a") * 0.9;
    const radius = 78 + Math.sqrt(idx + 1) * 34 + seeded(a.slug + ":r") * 26;
    const x = clamp(node.x + Math.cos(angle) * radius * 1.18, 36, MAP_W - 36);
    const y = clamp(node.y + Math.sin(angle) * radius * 0.82, 40, MAP_H - 64);
    stars.push({
      ...a,
      x,
      y,
      r: a.featured ? 10 : 6.5,
      color: node.color,
      categoryName: node.name,
      categorySlug: node.slug,
    });
  }

  const links: MapLink[] = [];
  for (const s of stars) {
    const node = nodeById.get(s.categoryId)!;
    links.push({
      x1: node.x, y1: node.y, x2: s.x, y2: s.y,
      color: s.color, cross: false, key: `cat-${s.slug}`,
    });
  }
  // Cross-category links between articles sharing a keyword (capped).
  const norm = (k: string) => k.trim().toLowerCase();
  let crossCount = 0;
  for (let i = 0; i < stars.length && crossCount < 40; i++) {
    for (let j = i + 1; j < stars.length && crossCount < 40; j++) {
      const a = stars[i];
      const b = stars[j];
      if (a.categoryId === b.categoryId) continue;
      const shared = a.keywords.some((k) => b.keywords.map(norm).includes(norm(k)));
      if (!shared) continue;
      links.push({
        x1: a.x, y1: a.y, x2: b.x, y2: b.y,
        color: "#f5bc63", cross: true, key: `x-${a.slug}-${b.slug}`,
      });
      crossCount++;
    }
  }

  return { nodes, stars, links };
}

/** Background decorative stars, deterministic. */
export function backgroundStars(count = 240): { x: number; y: number; r: number; o: number }[] {
  return Array.from({ length: count }, (_, i) => ({
    x: seeded(`bg-x-${i}`) * MAP_W,
    y: seeded(`bg-y-${i}`) * MAP_H,
    r: 0.5 + seeded(`bg-r-${i}`) * 1.9,
    o: 0.2 + seeded(`bg-o-${i}`) * 0.75,
  }));
}

export interface DecorativePoint { x: number; y: number; r: number; color: string; o: number }
export interface DecorativeLine { x1: number; y1: number; x2: number; y2: number; color: string; o: number }

/**
 * Dense decorative constellation filling the map like the mockup, so the
 * sky looks rich even with few real articles. Purely decorative: tiny,
 * faint, unlabeled, non-interactive. Deterministic across builds.
 * ~60% of points cluster around the five category anchors (tinted with
 * the category color), the rest spread across the whole sky.
 */
export function decorativeConstellation(count = 140): {
  points: DecorativePoint[];
  lines: DecorativeLine[];
} {
  const anchors = Object.entries(CATEGORY_POSITIONS).map(([id, p]) => ({
    ...p,
    color: MAP_CATEGORY_COLORS[id],
  }));
  const points: DecorativePoint[] = Array.from({ length: count }, (_, i) => {
    const clustered = seeded(`dec-kind-${i}`) < 0.62;
    if (clustered) {
      const a = anchors[Math.floor(seeded(`dec-anchor-${i}`) * anchors.length) % anchors.length];
      const angle = seeded(`dec-ang-${i}`) * Math.PI * 2;
      const dist = 55 + Math.pow(seeded(`dec-dist-${i}`), 1.4) * 215;
      return {
        x: clamp(a.x + Math.cos(angle) * dist * 1.15, 14, MAP_W - 14),
        y: clamp(a.y + Math.sin(angle) * dist * 0.78, 14, MAP_H - 14),
        r: 1 + seeded(`dec-r-${i}`) * 2.6,
        color: a.color,
        o: 0.35 + seeded(`dec-o-${i}`) * 0.55,
      };
    }
    return {
      x: 14 + seeded(`dec-x-${i}`) * (MAP_W - 28),
      y: 14 + seeded(`dec-y-${i}`) * (MAP_H - 28),
      r: 0.8 + seeded(`dec-r-${i}`) * 1.9,
      color: seeded(`dec-c-${i}`) < 0.22 ? "#f5bc63" : "#bfe3f2",
      o: 0.25 + seeded(`dec-o-${i}`) * 0.5,
    };
  });
  // Faint lines joining near neighbours, like background constellations.
  const lines: DecorativeLine[] = [];
  for (let i = 0; i < points.length && lines.length < 150; i++) {
    let best = -1;
    let bestDist = 165;
    for (let j = 0; j < i; j++) {
      const d = Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y);
      if (d > 34 && d < bestDist) { bestDist = d; best = j; }
    }
    if (best >= 0) {
      lines.push({
        x1: points[i].x, y1: points[i].y,
        x2: points[best].x, y2: points[best].y,
        color: points[i].color,
        o: 0.1 + seeded(`dec-line-${i}`) * 0.16,
      });
    }
  }
  return { points, lines };
}

/** Auto-open a featured article popup on load, desktop/tablet only. */
export function shouldAutoSelectPopup(viewportWidth: number): boolean {
  return viewportWidth >= 641;
}
