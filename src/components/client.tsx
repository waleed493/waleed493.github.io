"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Category, SiteSettings } from "@/lib/types";
import { BookMark } from "@/components/bookmark";

export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    setDark(document.documentElement.dataset.theme === "dark");
  }, []);
  const toggle = () => {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("ofoq-theme", next);
    } catch {
      /* private mode */
    }
    setDark(!dark);
  };
  return (
    <button
      className="icon-btn"
      onClick={toggle}
      aria-label={dark ? "الوضع النهاري" : "الوضع الليلي"}
      title={dark ? "الوضع النهاري" : "الوضع الليلي"}
    >
      {dark ? "☀️" : "🌙"}
    </button>
  );
}

export function HeaderClient({
  settings,
  categories,
}: {
  settings: SiteSettings;
  categories: Category[];
}) {
  const [open, setOpen] = useState(false);
  const links = [
    { href: "/", label: "الرئيسية" },
    { href: "/articles", label: "المقالات" },
    { href: "/map", label: "خريطة المعرفة", highlight: true },
    { href: "/#categories", label: "الأقسام" },
    { href: "/about", label: "من نحن" },
    { href: "/contact", label: "تواصل معنا" },
  ];
  const mobileLinks = [
    ...links,
    ...categories.map((c) => ({ href: `/categories/${c.slug}`, label: c.name })),
  ];
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link href="/" className="logo" aria-label={settings.siteName}>
          <span className="logo-mark">
            <BookMark />
          </span>
          <span>
            <span className="logo-name">{settings.siteName}</span>
            <span className="logo-tag">منصة عربية للقراءة والتعلم</span>
          </span>
        </Link>
        <nav className="main-nav" aria-label="التنقل الرئيسي">
          {links.map((l) => (
            <Link key={l.href + l.label} href={l.href} className={l.highlight ? "nav-highlight" : undefined}>
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="header-actions">
          <Link href="/articles" className="btn gold header-cta">ابدأ القراءة ←</Link>
          <Link href="/search" className="icon-btn" aria-label="بحث" title="بحث">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          </Link>
          <button
            className="icon-btn hamburger"
            onClick={() => setOpen(!open)}
            aria-label="القائمة"
            aria-expanded={open}
          >
            {open ? "✕" : "☰"}
          </button>
        </div>
      </div>
      {open && (
        <nav className="mobile-nav" aria-label="قائمة الجوال">
          {mobileLinks.map((l) => (
            <Link key={l.href + l.label} href={l.href} onClick={() => setOpen(false)}>
              {l.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}

const IDEAS = [
  "تعلّم مهارة جديدة لا يحتاج ساعات طويلة؛ عشرون دقيقة مركّزة كل يوم تصنع فرقًا حقيقيًا خلال أشهر.",
  "كلمة مرور قوية ومختلفة لكل حساب، مع تفعيل المصادقة الثنائية، تحميك من أغلب محاولات الاختراق.",
  "قبل أن تشارك أي خبر، توقّف دقيقة وتحقق من مصدره؛ المعلومة الصحيحة تنتشر أبطأ من الشائعة، لكنها تبقى.",
  "سيرتك الذاتية الجيدة لا تسرد مهامك فقط، بل تروي أثرك: ماذا أنجزت، وكيف تغيّر العمل بوجودك؟",
  "النسخ الاحتياطي قاعدة ذهبية: نسختان من ملفاتك المهمة، في مكانين مختلفين، إحداهما خارج جهازك.",
  "القراءة اليومية ولو صفحات قليلة تبني حصيلة معرفية تتراكم بهدوء، كما يتراكم الماء قطرة بعد قطرة.",
  "إذا بدا لك عرض ما أفضل من أن يكون حقيقيًا، فغالبًا هو كذلك؛ تريّث قبل أن تضغط أي رابط.",
  "إدارة الوقت تبدأ من معرفة أين يذهب وقتك فعلًا؛ راقب يومك أسبوعًا واحدًا وستندهش من النتيجة.",
];

export function IdeaBanner() {
  const [index, setIndex] = useState(() => {
    const day = Math.floor(Date.now() / 86400000);
    return day % IDEAS.length;
  });
  return (
    <section className="idea-banner" aria-label="فكرة اليوم">
      <div className="idea-kicker">✦ إلهام يومي</div>
      <h2>فكرة اليوم</h2>
      <p className="idea-text">{IDEAS[index]}</p>
      <button
        className="btn gold"
        onClick={() => setIndex((i) => (i + 1) % IDEAS.length)}
      >
        فكرة أخرى
      </button>
    </section>
  );
}

export function ShareButtons({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  const [url, setUrl] = useState("");
  useEffect(() => {
    setUrl(window.location.href);
  }, []);
  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        /* user cancelled */
      }
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className="share-row">
      <button className="btn" onClick={share}>
        {copied ? "تم نسخ الرابط ✓" : "مشاركة المقال"}
      </button>
      <a
        className="btn ghost"
        target="_blank"
        rel="noopener noreferrer"
        href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`}
      >
        مشاركة على إكس
      </a>
      <a
        className="btn ghost"
        target="_blank"
        rel="noopener noreferrer"
        href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`}
      >
        مشاركة على لينكدإن
      </a>
      <a
        className="btn ghost"
        target="_blank"
        rel="noopener noreferrer"
        href={`https://wa.me/?text=${encodeURIComponent(`${title}\n${url}`)}`}
      >
        مشاركة عبر واتساب
      </a>
    </div>
  );
}
