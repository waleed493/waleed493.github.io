import type { Metadata } from "next";
import { getCategories, getPublishedArticles } from "@/lib/store";
import { ArticleCard } from "@/components/ui";

export const metadata: Metadata = {
  title: "جميع المقالات",
  description:
    "تصفح جميع مقالات مدونة أفق المعرفة في التقنية والثقافة والتطوير المهني والأمن الرقمي.",
};

export default async function AllArticlesPage() {
  const [categories, articles] = await Promise.all([
    getCategories(),
    getPublishedArticles(),
  ]);
  const catById = new Map(categories.map((c) => [c.id, c]));
  return (
    <div className="container">
      <div className="page-head">
        <h1>جميع المقالات</h1>
        <p>
          {articles.length} مقالًا في {categories.length} أقسام معرفية، من التقنية
          والأمن الرقمي إلى الثقافة والتطوير المهني.
        </p>
      </div>
      <section className="section" style={{ paddingTop: 30 }}>
        <div className="grid">
          {articles.map((a) => (
            <ArticleCard key={a.id} article={a} category={catById.get(a.categoryId)} />
          ))}
        </div>
        {articles.length === 0 && (
          <p className="empty-note">لا توجد مقالات منشورة بعد.</p>
        )}
      </section>
    </div>
  );
}
