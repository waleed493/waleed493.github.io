import type { MetadataRoute } from "next";
import { getCategories, getPages, getPublishedArticles } from "@/lib/store";

export const dynamic = "force-static";


export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://waleed493.github.io").replace(/\/$/, "");
  const [articles, categories, pages] = await Promise.all([
    getPublishedArticles(),
    getCategories(),
    getPages(),
  ]);
  return [
    { url: `${base}/`, changeFrequency: "daily", priority: 1 },
    { url: `${base}/articles/`, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/map/`, changeFrequency: "weekly", priority: 0.85 },
    { url: `${base}/about/`, changeFrequency: "yearly", priority: 0.5 },
    { url: `${base}/contact/`, changeFrequency: "yearly", priority: 0.5 },
    { url: `${base}/privacy/`, changeFrequency: "yearly", priority: 0.3 },
    ...categories.map((c) => ({
      url: `${base}/categories/${c.slug}/`,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...articles.map((a) => ({
      url: `${base}/articles/${a.slug}/`,
      lastModified: new Date(a.updatedAt || a.publishedAt),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    ...pages.map((p) => ({
      url: `${base}/pages/${p.slug}/`,
      changeFrequency: "yearly" as const,
      priority: 0.4,
    })),
  ];
}
