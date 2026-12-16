"use client";

import { useEffect, useMemo, useState } from "react";
import type { Article, Category } from "@/lib/types";
import { ArticleCard } from "@/components/ui";

export default function SearchClient({
  articles,
  categories,
}: {
  articles: Article[];
  categories: Category[];
}) {
  const [query, setQuery] = useState("");
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    if (q) setQuery(q);
  }, []);
  const catById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );
  const q = query.trim();
  const results = useMemo(() => {
    if (!q) return [];
    const needle = q.toLowerCase();
    return articles.filter((a) =>
      [a.title, a.excerpt, a.content, ...a.keywords]
        .join(" ")
        .toLowerCase()
        .includes(needle),
    );
  }, [articles, q]);

  return (
    <div className="container section">
      <div className="section-head">
        <h2>نتائج البحث{q && <> عن «{q}»</>}</h2>
      </div>
      <form
        className="search-box"
        role="search"
        style={{ margin: "0 0 34px", border: "1px solid var(--line)" }}
        onSubmit={(e) => e.preventDefault()}
      >
        <input
          name="q"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ابحث عن مقال أو موضوع…"
          aria-label="بحث"
        />
        <button type="submit">بحث</button>
      </form>
      {!q && <p>اكتب كلمة للبحث في مقالات المدونة.</p>}
      {q && results.length === 0 && (
        <p>لم نجد مقالات مطابقة لبحثك، جرّب كلمات أخرى.</p>
      )}
      <div className="grid">
        {results.map((a) => (
          <ArticleCard key={a.id} article={a} category={catById.get(a.categoryId)} />
        ))}
      </div>
    </div>
  );
}
