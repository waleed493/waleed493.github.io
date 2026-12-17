import Link from "next/link";
import type { Article, Category, SiteSettings } from "@/lib/types";
import { HeaderClient } from "@/components/client";
import { BookMark } from "@/components/bookmark";

/** Per-category visual identity (color + icon) matching the first design. */
export const CATEGORY_STYLE: Record<
  string,
  { color: string; soft: string; icon: React.ReactNode }
> = {
  tech: {
    color: "linear-gradient(145deg,#0369a1,#38bdf8)",
    soft: "rgba(56,189,248,.16)",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <rect x="7" y="7" width="10" height="10" rx="2" />
        <rect x="10.5" y="10.5" width="3" height="3" fill="currentColor" stroke="none" />
        <path d="M9 7V4M12 7V4M15 7V4M9 20v-3M12 20v-3M15 20v-3M7 9H4M7 12H4M7 15H4M20 9h-3M20 12h-3M20 15h-3" />
      </svg>
    ),
  },
  culture: {
    color: "linear-gradient(145deg,#7e22ce,#a855f7)",
    soft: "rgba(168,85,247,.16)",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 4 22 9 12 14 2 9Z" />
        <path d="M6 11.5V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.5" />
        <path d="M22 9v5" />
      </svg>
    ),
  },
  career: {
    color: "linear-gradient(145deg,#047857,#2ee6a8)",
    soft: "rgba(46,230,168,.14)",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <rect x="3" y="8" width="18" height="12" rx="2.5" />
        <path d="M9 8V6a3 3 0 0 1 3-3 3 3 0 0 1 3 3v2M3 13.5h18" />
        <rect x="10.5" y="12.2" width="3" height="2.6" rx=".6" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  security: {
    color: "linear-gradient(145deg,#b91c1c,#fb5e4b)",
    soft: "rgba(251,94,75,.15)",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3l7 2.6V11c0 4.6-3 7.9-7 9.5C8 18.9 5 15.6 5 11V5.6Z" />
        <path d="m9 11.6 2.2 2.2L15.4 9.4" />
      </svg>
    ),
  },
  discover: {
    color: "linear-gradient(145deg,#b45309,#f5bc63)",
    soft: "rgba(245,188,99,.16)",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="9" />
        <path d="m15.5 8.5-2 5-5 2 2-5Z" />
        <circle cx="12" cy="12" r=".8" fill="currentColor" />
      </svg>
    ),
  },
};

export function categoryStyle(id?: string) {
  return (id && CATEGORY_STYLE[id]) || CATEGORY_STYLE.tech;
}

export function Header({
  settings,
  categories,
}: {
  settings: SiteSettings;
  categories: Category[];
}) {
  return <HeaderClient settings={settings} categories={categories} />;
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
            <div className="footer-brand">
              <span className="logo-mark">
                <BookMark />
              </span>
              <span>
                <span className="logo-name">{settings.siteName}</span>
                <span className="logo-tag">{settings.tagline}</span>
              </span>
            </div>
            <p>{settings.description || settings.tagline}</p>
          </div>
          <div>
            <h3>الأقسام</h3>
            {categories.map((c) => (
              <Link key={c.id} href={`/categories/${c.slug}`}>
                {c.name}
              </Link>
            ))}
            <Link href="/map">خريطة المعرفة</Link>
          </div>
          <div>
            <h3>تواصل</h3>
            <Link href="/about">من نحن</Link>
            <Link href="/contact">تواصل معنا</Link>
            <Link href="/privacy">سياسة الخصوصية</Link>
            {settings.contactEmail && (
              <a href={`mailto:${settings.contactEmail}`}>{settings.contactEmail}</a>
            )}
            {settings.contactPhone && <span>{settings.contactPhone}</span>}
            {settings.social.linkedin && (
              <a href={settings.social.linkedin} target="_blank" rel="noopener noreferrer">
                لينكدإن
              </a>
            )}
            {settings.social.twitter && (
              <a href={settings.social.twitter} target="_blank" rel="noopener noreferrer">
                منصة إكس
              </a>
            )}
            {settings.social.youtube && (
              <a href={settings.social.youtube} target="_blank" rel="noopener noreferrer">
                يوتيوب
              </a>
            )}
          </div>
        </div>
        <div className="copyright">© 2026 وليد الحربي – المعرفة تبدأ بفكرة</div>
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
  variant,
}: {
  article: Article;
  category?: Category;
  variant?: "main" | "horizontal";
}) {
  const style = categoryStyle(category?.id);
  return (
    <article
      className={`card${variant === "main" ? " featured-main" : ""}${
        variant === "horizontal" ? " horizontal" : ""
      }`}
    >
      <Link href={`/articles/${article.slug}`} className="cover-wrap">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="cover" src={article.image} alt={article.title} loading="lazy" />
      </Link>
      <div className="card-body">
        {category && (
          <Link
            className="badge"
            href={`/categories/${category.slug}`}
            style={{ background: style.soft }}
          >
            {category.name}
          </Link>
        )}
        <h3>
          <Link href={`/articles/${article.slug}`}>{article.title}</Link>
        </h3>
        <p>{article.excerpt}</p>
        <div className="meta">
          <span>فريق أفق المعرفة</span>
          <time dateTime={article.publishedAt}>{formatDate(article.publishedAt)}</time>
        </div>
      </div>
    </article>
  );
}
