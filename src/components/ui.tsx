import Link from "next/link";
import type { Article, Category, SiteSettings } from "@/lib/types";

export function Header({
  settings,
  categories,
}: {
  settings: SiteSettings;
  categories: Category[];
}) {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link href="/" className="logo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={settings.logoUrl || "/logo.svg"} alt={settings.siteName} />
          <span>
            {settings.siteName}
            <small>{settings.tagline}</small>
          </span>
        </Link>
        <nav className="main-nav" aria-label="التنقل الرئيسي">
          <Link href="/">الرئيسية</Link>
          {categories.map((c) => (
            <Link key={c.id} href={`/categories/${c.slug}`}>
              {c.name}
            </Link>
          ))}
          <Link href="/articles">جميع المقالات</Link>
          <Link href="/about">من نحن</Link>
        </nav>
      </div>
    </header>
  );
}

export function Footer({
  settings,
  categories,
}: {
  settings: SiteSettings;
  categories: Category[];
}) {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <h3>{settings.siteName}</h3>
            <p>{settings.description || settings.tagline}</p>
          </div>
          <div>
            <h3>الأقسام</h3>
            {categories.map((c) => (
              <Link key={c.id} href={`/categories/${c.slug}`}>
                {c.name}
              </Link>
            ))}
          </div>
          <div>
            <h3>روابط</h3>
            <Link href="/about">من نحن</Link>
            <Link href="/contact">تواصل معنا</Link>
            <Link href="/privacy">سياسة الخصوصية</Link>
            <Link href="/articles">جميع المقالات</Link>
          </div>
          <div>
            <h3>تواصل</h3>
            {settings.contactEmail && (
              <a href={`mailto:${settings.contactEmail}`}>
                {settings.contactEmail}
              </a>
            )}
            {settings.contactPhone && <span>{settings.contactPhone}</span>}
            {settings.social.twitter && (
              <a href={settings.social.twitter} target="_blank" rel="noreferrer">
                منصة إكس
              </a>
            )}
            {settings.social.linkedin && (
              <a href={settings.social.linkedin} target="_blank" rel="noreferrer">
                لينكدإن
              </a>
            )}
            {settings.social.youtube && (
              <a href={settings.social.youtube} target="_blank" rel="noreferrer">
                يوتيوب
              </a>
            )}
          </div>
        </div>
        <div className="copyright">
          © {new Date().getFullYear()} {settings.siteName} — {settings.tagline}
        </div>
      </div>
    </footer>
  );
}

export function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("ar", {
      year: "numeric",
      month: "long",
      day: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function ArticleCard({
  article,
  category,
  views,
}: {
  article: Article;
  category?: Category;
  views?: number | null;
}) {
  return (
    <article className="card">
      <Link href={`/articles/${article.slug}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="cover" src={article.image} alt={article.title} loading="lazy" />
      </Link>
      <div className="card-body">
        {category && (
          <Link className="badge" href={`/categories/${category.slug}`}>
            {category.name}
          </Link>
        )}
        <h3>
          <Link href={`/articles/${article.slug}`}>{article.title}</Link>
        </h3>
        <p>{article.excerpt}</p>
        <div className="meta">
          <time dateTime={article.publishedAt}>
            {formatDate(article.publishedAt)}
          </time>
          {typeof views === "number" && <span>👁 {views} مشاهدة</span>}
        </div>
      </div>
    </article>
  );
}
