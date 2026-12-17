import fs from "fs/promises";
import path from "path";
import type { Article, Category, PageDoc, SiteSettings } from "./types";

/**
 * Content storage for the GitHub Pages static build: organized files in the
 * repo (content/), read at build time only. There is no server and no
 * database. To publish or edit content, edit these files in GitHub and
 * commit; GitHub Actions rebuilds and redeploys the site automatically.
 */

const ROOT = process.cwd();
const CONTENT = path.join(ROOT, "content");

/**
 * Photographic category covers. Articles/categories whose image is the
 * default `/covers/<category>.svg` (including ones created later from the
 * admin dashboard, which defaults to that path) resolve to the photo here
 * at build time, so no content files need rewriting. Custom image URLs
 * set in the admin are preserved untouched. `discover` has no photo yet
 * and keeps its gold SVG; to add one later, drop `public/covers/discover.webp`
 * in place and add one line below.
 */
const PHOTO_COVERS: Record<string, string> = {
  tech: "/covers/tech.svg",
  culture: "/covers/culture.svg",
  career: "/covers/career.svg",
  security: "/covers/security.svg",
};

export function resolveCover(image: string, categoryId?: string): string {
  const match = /^\/covers\/([a-z0-9-]+)\.svg$/i.exec((image || "").trim());
  if (match && PHOTO_COVERS[match[1]]) return PHOTO_COVERS[match[1]];
  if (!image && categoryId) {
    return PHOTO_COVERS[categoryId] || `/covers/${categoryId}.svg`;
  }
  return image;
}

async function readJson<T>(rel: string, fallback: T): Promise<T> {
  try {
    const raw = await fs.readFile(path.join(CONTENT, rel), "utf8");
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function getCategories(): Promise<Category[]> {
  const categories = await readJson<Category[]>("categories.json", []);
  return categories.map((c) => ({ ...c, image: resolveCover(c.image, c.id) }));
}

export async function getPages(): Promise<PageDoc[]> {
  return readJson<PageDoc[]>("pages.json", []);
}

export async function getSettings(): Promise<SiteSettings> {
  return readJson<SiteSettings>("settings.json", {
    siteName: "أفق المعرفة",
    tagline: "المعرفة تبدأ بفكرة",
    description: "",
    logoUrl: "",
    faviconUrl: "/favicon.svg",
    contactEmail: "",
    contactPhone: "",
    social: { twitter: "", linkedin: "", youtube: "" },
    siteVisible: true,
  });
}

export async function getArticles(): Promise<Article[]> {
  const dir = path.join(CONTENT, "articles");
  let files: string[] = [];
  try {
    files = (await fs.readdir(dir)).filter((f) => f.endsWith(".json"));
  } catch {
    return [];
  }
  const articles: Article[] = [];
  for (const f of files) {
    try {
      const article = JSON.parse(
        await fs.readFile(path.join(dir, f), "utf8"),
      ) as Article;
      article.image = resolveCover(article.image, article.categoryId);
      articles.push(article);
    } catch {
      /* skip malformed file */
    }
  }
  return articles.sort(
    (a, b) => +new Date(b.publishedAt) - +new Date(a.publishedAt),
  );
}

export async function getPublishedArticles(): Promise<Article[]> {
  const now = Date.now();
  return (await getArticles()).filter(
    (a) => a.status === "published" && +new Date(a.publishedAt) <= now,
  );
}

export async function getArticleBySlug(slug: string) {
  return (await getArticles()).find((a) => a.slug === slug) ?? null;
}

