import Link from "next/link";
import {
  getCategories,
  getPublishedArticles,
  getSettings,
} from "@/lib/store";
import { ArticleCard } from "@/components/ui";


export default async function HomePage() {
  const [settings, categories, articles] = await Promise.all([
    getSettings(),
    getCategories(),
    getPublishedArticles(),
  ]);

  if (!settings.siteVisible) {
    return (
      <div className="container section" style={{ textAlign: "center", padding: "90px 20px" }}>
        <h1>{settings.siteName}</h1>
        <p>الموقع قيد التطوير حاليًا، نعود إليكم قريبًا بإذن الله.</p>
      </div>
    );
  }

  const catById = new Map(categories.map((c) => [c.id, c]));
  const featured = articles.filter((a) => a.featured).slice(0, 3);
  const latest = articles.slice(0, 6);

  return (
    <>
      <section className="hero">
        <div className="container">
          <h1>{settings.tagline}</h1>
          <p>
            {settings.description ||
              "منصة معرفية وثقافية تقدّم محتوى مفيدًا ومبسطًا في التقنية والثقافة والتطوير المهني والأمن الرقمي."}
          </p>
          <form className="search-box" action="/search" method="get" role="search">
            <input name="q" placeholder="ابحث عن مقال أو موضوع…" aria-label="بحث" />
            <button type="submit">بحث</button>
          </form>
        </div>
      </section>

      <div className="container">
        {featured.length > 0 && (
          <section className="section">
            <div className="section-head">
              <h2>مقالات مميزة</h2>
              <Link href="/articles">جميع المقالات ←</Link>
            </div>
            <div className="grid">
              {featured.map((a) => (
                <ArticleCard key={a.id} article={a} category={catById.get(a.categoryId)} />
              ))}
            </div>
          </section>
        )}

        <section className="section">
          <div className="section-head">
            <h2>أقسام المدونة</h2>
          </div>
          <div className="cat-grid">
            {categories.map((c) => (
              <Link key={c.id} href={`/categories/${c.slug}`} className="cat-card">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={c.image} alt={c.name} loading="lazy" />
                <div>
                  <h3>{c.name}</h3>
                  <p>{c.description}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section className="section">
          <div className="section-head">
            <h2>أحدث المقالات</h2>
            <Link href="/articles">عرض الكل ←</Link>
          </div>
          <div className="grid">
            {latest.map((a) => (
              <ArticleCard key={a.id} article={a} category={catById.get(a.categoryId)} />
            ))}
          </div>
        </section>


        <section className="about-strip">
          <h2>عن {settings.siteName}</h2>
          <p>
            {settings.description ||
              "«أفق المعرفة» منصة عربية تهدف إلى نشر المعرفة وتقديم محتوى مفيد ومبسط لجميع فئات المجتمع، في التقنية والثقافة والتطوير المهني والأمن الرقمي واكتشاف مصادر التعلم."}
          </p>
          <p style={{ marginTop: 20 }}>
            <Link className="btn" href="/about">تعرّف علينا أكثر</Link>
          </p>
        </section>
      </div>
    </>
  );
}
