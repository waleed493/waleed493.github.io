import type { Metadata } from "next";
import Link from "next/link";
import { getCategories, getPublishedArticles } from "@/lib/store";
import KnowledgeMap from "@/components/knowledge-map";
import { ArticleCard } from "@/components/ui";

export const metadata: Metadata = {
  title: "خريطة المعرفة",
  description:
    "استكشف مقالات «أفق المعرفة» عبر خريطة نجوم تفاعلية: كل قسم نجمة كبيرة، وكل مقال نجمة مضيئة متصلة بمواضيعها ذات الصلة.",
  openGraph: {
    title: "خريطة المعرفة | أفق المعرفة",
    description:
      "خريطة تفاعلية لأقسام ومقالات أفق المعرفة، انقر على أي نجمة لقراءة المقال.",
    type: "website",
  },
};

export default async function MapPage() {
  const [categories, articles] = await Promise.all([
    getCategories(),
    getPublishedArticles(),
  ]);
  return (
    <section className="kmap-page">
      <div className="container">
        <nav className="kmap-crumbs" aria-label="مسار التنقل">
          <Link href="/">الرئيسية</Link> / <span>خريطة المعرفة</span>
        </nav>
        <span className="kmap-badge">✦ تصفح تفاعلي للمحتوى</span>
        <h1 className="kmap-title">
          خريطة <span className="gold">المعرفة</span>
        </h1>
        <p className="kmap-subtitle">
          استكشف مقالاتنا عبر نجوم متصلة من المعرفة، كل نجمة مقال ينتظرك، وكل
          خطوة مسار جديد للتعلم.
        </p>
        <KnowledgeMap
          categories={categories.map((c) => ({ id: c.id, slug: c.slug, name: c.name }))}
          articles={articles.map((a) => ({
            slug: a.slug,
            title: a.title,
            excerpt: a.excerpt,
            categoryId: a.categoryId,
            keywords: a.keywords,
            featured: a.featured,
            publishedAt: a.publishedAt,
          }))}
        />
        <section className="kmap-latest" aria-label="أحدث المقالات">
          <div className="grid">
            {articles.slice(0, 3).map((a) => (
              <ArticleCard
                key={a.id}
                article={a}
                category={categories.find((c) => c.id === a.categoryId)}
                variant="horizontal"
              />
            ))}
          </div>
        </section>
      </div>
    </section>
  );
}
