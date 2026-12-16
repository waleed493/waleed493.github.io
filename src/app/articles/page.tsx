import type { Metadata } from "next";
import { getCategories, getPublishedArticles } from "@/lib/store";
import { ArticleCard } from "@/components/ui";

export const metadata: Metadata = {
  title: "جميع المقالات",
  description: "تصفح جميع مقالات مدونة أفق المعرفة في التقنية والثقافة والتطوير المهني والأمن الرقمي.",
};

export default async function AllArticlesPage() {
  const [categories, articles] = await Promise.all([
    getCategories(),
    getPublishedArticles(),
  ]);
  const catById = new Map(categories.map((c) => [c.id, c]));
  return (
    <div className="container section">
      <div className="section-head">
        <h2>جميع المقالات</h2>
      </div>
      <div className="grid">
        {articles.map((a) => (
          <ArticleCard key={a.id} article={a} category={catById.get(a.categoryId)} />
        ))}
      </div>
      {articles.length === 0 && <p>لا توجد مقالات منشورة بعد.</p>}
    </div>
  );
}
