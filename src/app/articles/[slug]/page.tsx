import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getArticleBySlug,
  getCategories,
  getPublishedArticles,
} from "@/lib/store";
import { renderMarkdown } from "@/lib/markdown";
import { ArticleCard, categoryStyle, formatDate } from "@/components/ui";
import { ShareButtons } from "@/components/client";
import { BookMark } from "@/components/bookmark";

export const dynamicParams = false;

export async function generateStaticParams() {
  const articles = await getPublishedArticles();
  return articles.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticleBySlug(decodeURIComponent(slug));
  if (!article) return { title: "المقال غير موجود" };
  return {
    title: article.title,
    description: article.excerpt,
    keywords: article.keywords,
    openGraph: {
      title: article.title,
      description: article.excerpt,
      type: "article",
      locale: "ar_SA",
      publishedTime: article.publishedAt,
      images: article.image ? [article.image] : undefined,
    },
  };
}

export default async function ArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = await getArticleBySlug(decodeURIComponent(slug));
  if (
    !article ||
    article.status !== "published" ||
    +new Date(article.publishedAt) > Date.now()
  ) {
    notFound();
  }
  const [categories, all] = await Promise.all([
    getCategories(),
    getPublishedArticles(),
  ]);
  const category = categories.find((c) => c.id === article!.categoryId);
  const related = all
    .filter((a) => a.categoryId === article!.categoryId && a.id !== article!.id)
    .slice(0, 3);
  const catById = new Map(categories.map((c) => [c.id, c]));
  const style = categoryStyle(category?.id);

  return (
    <div className="article-wrap">
      <nav className="breadcrumb" aria-label="مسار التنقل">
        <Link href="/">الرئيسية</Link>
        {" ← "}
        <Link href="/articles">المقالات</Link>
        {category && (
          <>
            {" ← "}
            <Link href={`/categories/${category.slug}`}>{category.name}</Link>
          </>
        )}
      </nav>
      {category && (
        <Link
          className="badge"
          href={`/categories/${category.slug}`}
          style={{ background: style.soft }}
        >
          {category.name}
        </Link>
      )}
      <h1 className="article-title">{article!.title}</h1>
      <p className="article-lead">{article!.excerpt}</p>
      <div className="author-line">
        <span className="author-avatar">
          <BookMark />
        </span>
        <span>
          <b>فريق أفق المعرفة</b>
          <span className="meta">
            <time dateTime={article!.publishedAt}>
              {formatDate(article!.publishedAt)}
            </time>
          </span>
        </span>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="article-hero" src={article!.image} alt={article!.title} />
      <article
        className="prose"
        dangerouslySetInnerHTML={{ __html: renderMarkdown(article!.content) }}
      />
      {article!.keywords.length > 0 && (
        <div className="tags-row">
          {article!.keywords.map((k) => (
            <span className="tag" key={k}>
              #{k}
            </span>
          ))}
        </div>
      )}
      <ShareButtons title={article!.title} />
      {related.length > 0 && (
        <section className="section">
          <div className="section-head">
            <h2>مقالات ذات صلة</h2>
          </div>
          <div className="grid">
            {related.map((a) => (
              <ArticleCard key={a.id} article={a} category={catById.get(a.categoryId)} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
