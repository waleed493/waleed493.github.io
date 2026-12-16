import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCategories, getPublishedArticles } from "@/lib/store";
import { ArticleCard } from "@/components/ui";


export const dynamicParams = false;

export async function generateStaticParams() {
  const categories = await getCategories();
  return categories.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const category = (await getCategories()).find((c) => c.slug === slug);
  if (!category) return { title: "القسم غير موجود" };
  return { title: category.name, description: category.description };
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const categories = await getCategories();
  const category = categories.find((c) => c.slug === slug);
  if (!category) notFound();
  const articles = (await getPublishedArticles()).filter(
    (a) => a.categoryId === category!.id,
  );
  return (
    <div className="container section">
      <h1 style={{ fontSize: "2.2rem", margin: "0 0 6px" }}>{category!.name}</h1>
      <p style={{ color: "var(--muted)", maxWidth: 720 }}>{category!.description}</p>
      <div className="grid" style={{ marginTop: 28 }}>
        {articles.map((a) => (
          <ArticleCard key={a.id} article={a} category={category} />
        ))}
      </div>
      {articles.length === 0 && <p>لا توجد مقالات في هذا القسم بعد.</p>}
    </div>
  );
}
