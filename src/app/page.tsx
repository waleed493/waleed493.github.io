import Link from "next/link";
import {
  getCategories,
  getPublishedArticles,
  getSettings,
} from "@/lib/store";
import { ArticleCard, categoryStyle, formatDate } from "@/components/ui";
import { IdeaBanner } from "@/components/client";
import KnowledgeMap from "@/components/knowledge-map";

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
  const featured = articles.filter((a) => a.featured);
  const featuredMain = featured[0];
  const featuredSide = featured.slice(1, 3);
  const latest = articles.slice(0, 6);
  const picks = (featured.length >= 5 ? featured : articles).slice(0, 5);
  const countByCat = new Map<string, number>();
  for (const a of articles) {
    countByCat.set(a.categoryId, (countByCat.get(a.categoryId) || 0) + 1);
  }

  return (
    <>
      <section className="hero">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="hero-bg" src="/hero.svg" alt="" aria-hidden="true" />
        <div className="container hero-inner">
          <span className="hero-badge">مدونة معرفية وثقافية عربية</span>
          <h1>
            المعرفة تبدأ <span className="gold">بفكرة</span>
          </h1>
          <p className="lead">
            {settings.description ||
              "منصة معرفية وثقافية تقدّم محتوى مفيدًا ومبسطًا في التقنية والثقافة والتطوير المهني والأمن الرقمي."}
          </p>
          <form className="search-box" action="/search" method="get" role="search">
            <input name="q" placeholder="ابحث عن مقال، موضوع، أو مهارة…" aria-label="بحث" />
            <button type="submit">بحث</button>
          </form>
          <div className="hero-stats">
            <div className="stat">
              <b>{articles.length}</b>
              <span>مقالًا منشورًا</span>
            </div>
            <div className="stat">
              <b>{categories.length}</b>
              <span>أقسام معرفية</span>
            </div>
            <div className="stat">
              <b>{featured.length}</b>
              <span>مقالات مميزة</span>
            </div>
          </div>
        </div>
      </section>

      <div className="container">
        <section className="section" id="categories">
          <div className="section-head">
            <h2>تصفح حسب <span className="gold-word">القسم</span></h2>
          </div>
          <div className="cat-grid">
            {categories.map((c) => {
              const style = categoryStyle(c.id);
              const n = countByCat.get(c.id) || 0;
              return (
                <Link key={c.id} href={`/categories/${c.slug}`} className="cat-card">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="cat-cover" src={c.image} alt={c.name} loading="lazy" />
                  <span className="cat-icon" style={{ background: style.color }}>
                    {style.icon}
                  </span>
                  <h3>{c.name}</h3>
                  <p>{c.description}</p>
                  <span className="cat-count">
                    {n} {n === 1 ? "مقال" : "مقالات"} ←
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="kmap-home-section" aria-label="خريطة المعرفة">
          <div className="kmap-home-head">
            <nav className="kmap-crumbs" aria-label="مسار التنقل">
              <span>الرئيسية</span> / <span>خريطة المعرفة</span>
            </nav>
            <span className="kmap-badge">✦ تصفح تفاعلي للمحتوى</span>
            <h2>
              خريطة <span className="gold">المعرفة</span>
            </h2>
            <p>
              استكشف مقالاتنا عبر نجوم متصلة من المعرفة، كل نجمة مقال
              ينتظرك، وكل خطوة مسار جديد للتعلم.
            </p>
            <Link className="btn gold kmap-home-full-link" href="/map">
              افتح الخريطة كاملة ←
            </Link>
          </div>
          <KnowledgeMap
            variant="home"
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
                  category={catById.get(a.categoryId)}
                  variant="horizontal"
                />
              ))}
            </div>
          </section>
        </section>

        {featuredMain && (
          <section className="section">
            <div className="section-head">
              <h2>مقالات <span className="gold-word">مميزة</span></h2>
              <Link className="more" href="/articles">
                جميع المقالات ←
              </Link>
            </div>
            <div className="featured-layout">
              <ArticleCard
                article={featuredMain}
                category={catById.get(featuredMain.categoryId)}
                variant="main"
              />
              <div className="featured-side">
                {featuredSide.map((a) => (
                  <ArticleCard
                    key={a.id}
                    article={a}
                    category={catById.get(a.categoryId)}
                    variant="horizontal"
                  />
                ))}
              </div>
            </div>
          </section>
        )}

        <section className="section">
          <div className="section-head">
            <h2>أحدث <span className="gold-word">المقالات</span></h2>
            <Link className="more" href="/articles">
              عرض الكل ←
            </Link>
          </div>
          <div className="latest-layout">
            <div className="latest-grid">
              {latest.map((a) => (
                <ArticleCard key={a.id} article={a} category={catById.get(a.categoryId)} />
              ))}
            </div>
            <aside className="sidebar-card" aria-label="مختارات للقراءة">
              <h3>مختارات للقراءة</h3>
              {picks.map((a, i) => (
                <div className="pick-item" key={a.id}>
                  <span className="pick-num">{i + 1}</span>
                  <div>
                    <h4>
                      <Link href={`/articles/${a.slug}`}>{a.title}</Link>
                    </h4>
                    <div className="meta">
                      <span>{catById.get(a.categoryId)?.name}</span>
                      <time dateTime={a.publishedAt}>{formatDate(a.publishedAt)}</time>
                    </div>
                  </div>
                </div>
              ))}
            </aside>
          </div>
        </section>

        <IdeaBanner />

        <section className="about-strip">
          <h2>عن {settings.siteName}</h2>
          <p>
            {settings.description ||
              "«أفق المعرفة» منصة عربية تهدف إلى نشر المعرفة وتقديم محتوى مفيد ومبسط لجميع فئات المجتمع، في التقنية والثقافة والتطوير المهني والأمن الرقمي واكتشاف مصادر التعلم."}
          </p>
          <p style={{ marginTop: 22 }}>
            <Link className="btn" href="/about">
              تعرّف علينا أكثر
            </Link>
          </p>
        </section>
      </div>
    </>
  );
}
