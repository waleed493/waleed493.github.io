import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCategories, getPublishedArticles } from "@/lib/store";
import { ArticleCard, categoryStyle } from "@/components/ui";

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
  const style = categoryStyle(category!.id);
  return (
    <div className="container">
      <div className="page-head">
        <span className="cat-icon" style={{ background: style.color, marginBottom: 18 }}>
          {style.icon}
        </span>
        <h1>{category!.name}</h1>
        <p>{category!.description}</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="cat-hero" src={category!.image} alt={category!.name} />
      </div>
      <section className="section" style={{ paddingTop: 30 }}>
        <div className="grid">
          {articles.map((a) => (
            <ArticleCard key={a.id} article={a} category={category} />
          ))}
        </div>
        {articles.length === 0 && (
          <p className="empty-note">لا توجد مقالات في هذا القسم بعد.</p>
        )}
      </section>
    </div>
  );
}
