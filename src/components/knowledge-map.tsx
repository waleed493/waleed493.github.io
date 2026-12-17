"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  MAP_W,
  MAP_H,
  buildMapData,
  backgroundStars,
  decorativeConstellation,
  shouldAutoSelectPopup,
  type MapArticleInput,
  type MapCategoryInput,
  type ArticleStar,
} from "@/lib/knowledge-map";

const ICONS: Record<string, React.ReactNode> = {
  tech: (
    <>
      <rect x="-11" y="-11" width="22" height="22" rx="4" />
      <rect x="-4" y="-4" width="8" height="8" fill="currentColor" stroke="none" />
      <path d="M-6-11v-6M0-11v-6M6-11v-6M-6 17v-6M0 17v-6M6 17v-6M-11-6h-6M-11 0h-6M-11 6h-6M17-6h-6M17 0h-6M17 6h-6" />
    </>
  ),
  culture: (
    <>
      <path d="M0-13C-5-17-12-17-16-15v26c4-2 11-2 16 2 5-4 12-4 16-2v-26c-4-2-11-2-16 2Z" />
      <path d="M0-13v26" />
    </>
  ),
  career: (
    <>
      <path d="M-15 13h30" />
      <path d="M-12 8l8-9 6 5 10-12" />
      <path d="M4-8h8v8" />
    </>
  ),
  security: (
    <>
      <path d="M0-16l13 4.5V0c0 8.5-5.5 14.5-13 17C-7.5 14.5-13 8.5-13 0v-11.5Z" />
      <rect x="-5" y="-2" width="10" height="9" rx="2" />
      <path d="M-3-2v-3a3 3 0 0 1 6 0v3" />
    </>
  ),
  discover: (
    <>
      <circle r="16" />
      <path d="M7-7l-3.5 10.5L-7 7l3.5-10.5Z" />
      <circle r="1.6" fill="currentColor" stroke="none" />
    </>
  ),
};

function formatDate(iso: string) {
  try {
    return new Intl.DateTimeFormat("ar", { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export default function KnowledgeMap({
  categories,
  articles,
  variant = "full",
}: {
  categories: MapCategoryInput[];
  articles: MapArticleInput[];
  /** "home" embeds the same interactive map on the home page, compactly:
      no stats/search toolbar (the hero already has both), responsive sizing. */
  variant?: "full" | "home";
}) {
  const home = variant === "home";
  const idPrefix = home ? "kmap-home" : "kmap";
  const { nodes, stars, links } = useMemo(
    () => buildMapData(categories, articles),
    [categories, articles],
  );
  const bg = useMemo(() => backgroundStars(), []);
  const deco = useMemo(() => decorativeConstellation(), []);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<string>("all");
  const [selected, setSelected] = useState<ArticleStar | null>(null);
  const [legendOpen, setLegendOpen] = useState(false);
  const dismissed = useRef(false);
  // Like the mockup, a featured article card is open by default on
  // desktop/tablet. On phones it would cover the screen, so tap-only.
  useEffect(() => {
    if (dismissed.current) return;
    if (typeof window !== "undefined" && shouldAutoSelectPopup(window.innerWidth)) {
      const first = stars.find((st) => st.featured) || stars[0];
      if (first) setSelected((cur) => cur ?? first);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [view, setView] = useState({ k: 1, x: 0, y: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{ moved: boolean; pinch?: number } | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const q = query.trim();
  const matches = (s: ArticleStar) =>
    !q ||
    s.title.includes(q) ||
    s.excerpt.includes(q) ||
    s.keywords.some((k) => k.includes(q)) ||
    s.categoryName.includes(q);
  const dimmed = (s: ArticleStar) =>
    (filter !== "all" && s.categoryId !== filter) || !matches(s);
  const matchCount = q ? stars.filter(matches).length : null;

  const clampView = (v: { k: number; x: number; y: number }) => {
    const k = Math.min(2.6, Math.max(1, v.k));
    const maxX = (MAP_W * (k - 1)) / 2 + 60;
    const maxY = (MAP_H * (k - 1)) / 2 + 60;
    return {
      k,
      x: Math.min(maxX, Math.max(-maxX, v.x)),
      y: Math.min(maxY, Math.max(-maxY, v.y)),
    };
  };
  const zoomBy = (f: number) => setView((v) => clampView({ ...v, k: v.k * f }));
  const resetView = () => setView({ k: 1, x: 0, y: 0 });

  const onPointerDown = (e: React.PointerEvent) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    drag.current = { moved: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const rect = wrapRef.current?.getBoundingClientRect();
    const scale = rect ? MAP_W / rect.width : 1;
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (drag.current?.pinch) {
        const f = dist / drag.current.pinch;
        setView((v) => clampView({ ...v, k: v.k * f }));
      }
      if (drag.current) {
        drag.current.pinch = dist;
        drag.current.moved = true;
      }
      return;
    }
    if (Math.abs(dx) + Math.abs(dy) > 3 && drag.current) drag.current.moved = true;
    // Horizontal drag pans; vertical page scroll stays native (touch-action: pan-y).
    if (e.pointerType === "mouse" || Math.abs(dx) > Math.abs(dy)) {
      setView((v) =>
        clampView({ ...v, x: v.x + dx * scale, y: v.y + (e.pointerType === "mouse" ? dy * scale : 0) }),
      );
    }
  };
  const endPointer = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) {
      setTimeout(() => (drag.current = null), 50);
    }
  };
  const wasDrag = () => !!drag.current?.moved;

  const popupStyle: React.CSSProperties | undefined = selected
    ? {
        left: `${Math.min(66, Math.max(3, (selected.x / MAP_W) * 100 - 10))}%`,
        top: `${Math.min(42, Math.max(4, (selected.y / MAP_H) * 100 - 30))}%`,
      }
    : undefined;

  return (
    <div className={`kmap kmap-${variant}${selected ? " has-selected" : ""}`}>
      <div className="kmap-toolbar">
        <div className="kmap-stats" aria-label="إحصائيات المدونة">
          <div><b>▤ {articles.length}</b><span>مقال منشور</span></div>
          <div><b>▦ {categories.length}</b><span>أقسام رئيسية</span></div>
          <div><b>★ {articles.filter((a) => a.featured).length}</b><span>مقالات مميزة</span></div>
        </div>
        <form
          className="kmap-search"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            const first = stars.find(matches);
            if (first) setSelected(first);
          }}
        >
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث عن مقال، موضوع، أو مهارة…"
            aria-label="بحث في خريطة المعرفة"
          />
          <button type="submit">بحث</button>
        </form>
      </div>
      {matchCount !== null && (
        <p className="kmap-match" role="status">
          {matchCount === 0
            ? "لا توجد نجوم مطابقة لبحثك، جرّب كلمة أخرى."
            : `وجدنا ${matchCount} ${matchCount === 1 ? "نجمة مطابقة" : "نجوم مطابقة"} مضيئة في الخريطة.`}
        </p>
      )}

      <div className="kmap-stage" ref={wrapRef}>
        <svg
          className="kmap-svg"
          viewBox={`0 0 ${MAP_W} ${MAP_H}`}
          role="img"
          aria-label="خريطة تفاعلية لأقسام ومقالات أفق المعرفة"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endPointer}
          onPointerCancel={endPointer}
          onWheel={(e) => {
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault();
              zoomBy(e.deltaY < 0 ? 1.12 : 0.9);
            }
          }}
        >
          <defs>
            <radialGradient id={`${idPrefix}-sky`} cx="50%" cy="38%" r="85%">
              <stop offset="0%" stopColor="#10394f" />
              <stop offset="55%" stopColor="#0a2a3d" />
              <stop offset="100%" stopColor="#061a28" />
            </radialGradient>
            {nodes.map((n) => (
              <radialGradient key={n.id} id={`${idPrefix}-glow-${n.id}`}>
                <stop offset="0%" stopColor={n.color} stopOpacity="0.75" />
                <stop offset="45%" stopColor={n.color} stopOpacity="0.34" />
                <stop offset="100%" stopColor={n.color} stopOpacity="0" />
              </radialGradient>
            ))}
            <filter id={`${idPrefix}-nebula-blur`} x="-60%" y="-60%" width="220%" height="220%">
              <feGaussianBlur stdDeviation="34" />
            </filter>
          </defs>
          <rect width={MAP_W} height={MAP_H} fill={`url(#${idPrefix}-sky)`} />
          {bg.map((s, i) => (
            <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#cfe8f2" opacity={s.o} className="kmap-bgstar" style={{ animationDelay: `${(i % 7) * 0.6}s` }} />
          ))}
          <g transform={`translate(${MAP_W / 2 + view.x} ${MAP_H / 2 + view.y}) scale(${view.k}) translate(${-MAP_W / 2} ${-MAP_H / 2})`}>
            {/* Nebula clouds behind each category cluster, like the mockup */}
            <g filter={`url(#${idPrefix}-nebula-blur)`} aria-hidden="true">
              {nodes.map((n) => (
                <g key={`neb-${n.id}`}>
                  <ellipse cx={n.x} cy={n.y} rx={235} ry={150} fill={n.color} opacity={0.3} />
                  <ellipse cx={n.x - 95} cy={n.y + 55} rx={150} ry={95} fill={n.color} opacity={0.2} />
                  <ellipse cx={n.x + 105} cy={n.y - 60} rx={135} ry={85} fill={n.color} opacity={0.18} />
                </g>
              ))}
              <ellipse cx={120} cy={640} rx={230} ry={120} fill="#2563eb" opacity={0.16} />
              <ellipse cx={1100} cy={90} rx={210} ry={110} fill="#0ea5b7" opacity={0.14} />
            </g>
            {/* Decorative background constellation (not articles) */}
            <g aria-hidden="true">
              {deco.lines.map((l, i) => (
                <line key={`dl-${i}`} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke={l.color} strokeWidth={0.8} opacity={l.o} />
              ))}
              {deco.points.map((pt, i) => (
                <circle key={`dp-${i}`} cx={pt.x} cy={pt.y} r={pt.r} fill={pt.color} opacity={pt.o} className="kmap-decostar" style={{ animationDelay: `${(i % 9) * 0.45}s` }} />
              ))}
            </g>
            {links.map((l) => {
              const star = stars.find((s) => `cat-${s.slug}` === l.key);
              const off = star ? dimmed(star) : filter !== "all";
              return (
                <line
                  key={l.key}
                  x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2}
                  stroke={l.color}
                  strokeWidth={l.cross ? 1 : 1.1}
                  strokeDasharray={l.cross ? "4 6" : undefined}
                  opacity={off ? 0.05 : l.cross ? 0.4 : 0.34}
                />
              );
            })}

            {stars.map((s) => {
              const off = dimmed(s);
              const isSel = selected?.slug === s.slug;
              return (
                <g
                  key={s.slug}
                  className="kmap-star"
                  style={{ transformOrigin: `${s.x}px ${s.y}px` }}
                  opacity={off ? 0.14 : 1}
                  onClick={() => !wasDrag() && setSelected(s)}
                  role="button"
                  aria-label={s.title}
                  tabIndex={0}
                  onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setSelected(s)}
                >
                  <circle className="kmap-hit" cx={s.x} cy={s.y} r={26} fill="transparent" />
                  <circle cx={s.x} cy={s.y} r={s.r * 4.2} fill={s.color} opacity={isSel ? 0.42 : 0.2} />
                  <circle cx={s.x} cy={s.y} r={s.r * 2.1} fill={s.color} opacity={isSel ? 0.55 : 0.34} />
                  {isSel && <circle cx={s.x} cy={s.y} r={s.r + 9} fill="none" stroke="#fff" strokeWidth="1.6" strokeDasharray="4 5" className="kmap-selring" />}
                  <circle cx={s.x} cy={s.y} r={s.r} fill={s.color} stroke="#eaf6ff" strokeWidth={s.featured ? 2.2 : 1.4} className="kmap-starcore" style={{ filter: `drop-shadow(0 0 7px ${s.color})` }} />
                  <circle cx={s.x} cy={s.y} r={s.r * 0.38} fill="#ffffff" />
                </g>
              );
            })}

            {nodes.map((n) => {
              const off = filter !== "all" && filter !== n.id;
              return (
                <g
                  key={n.id}
                  className="kmap-node"
                  style={{ transformOrigin: `${n.x}px ${n.y + 34}px` }}
                  opacity={off ? 0.3 : 1}
                  onClick={() => {
                    if (wasDrag()) return;
                    setFilter(filter === n.id ? "all" : n.id);
                    setSelected(null);
                  }}
                  role="button"
                  aria-label={`${n.name}، ${n.count} مقالات`}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      setFilter(filter === n.id ? "all" : n.id);
                    }
                  }}
                >
                  <circle cx={n.x} cy={n.y} r={118} fill={`url(#${idPrefix}-glow-${n.id})`} />
                  <circle cx={n.x} cy={n.y} r={56} fill="none" stroke={n.color} strokeWidth="1" strokeDasharray="3 7" opacity="0.5" className="kmap-orbit" style={{ transformOrigin: `${n.x}px ${n.y}px` }} />
                  <circle cx={n.x} cy={n.y} r={42} fill="rgba(6,26,40,.82)" stroke={n.color} strokeWidth="2.6" style={{ filter: `drop-shadow(0 0 14px ${n.color})` }} />
                  <circle cx={n.x} cy={n.y} r={35} fill="none" stroke={n.color} strokeWidth="1" opacity="0.55" />
                  <g transform={`translate(${n.x} ${n.y})`} color={n.color} fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                    {ICONS[n.id] || ICONS.discover}
                  </g>
                  <g transform={`translate(${n.x} ${n.y + 58})`}>
                    <rect x="-78" y="0" width="156" height="52" rx="13" fill="rgba(6,26,40,.88)" stroke={n.color} strokeWidth="1.3" />
                    <text y="23" textAnchor="middle" fill="#ffffff" fontSize="19" fontWeight="700">{n.name}</text>
                    <text y="43" textAnchor="middle" fill="#c9dde6" fontSize="14">
                      {n.count} {n.count === 1 ? "مقال" : "مقالات"}
                    </text>
                  </g>
                </g>
              );
            })}
          </g>
        </svg>

        <div className={`kmap-legend${legendOpen ? " open" : ""}`}>
          <button
            className="kmap-legend-head"
            onClick={() => setLegendOpen(!legendOpen)}
            aria-expanded={legendOpen}
          >
            🗺️ مفتاح الخريطة
          </button>
          <div className="kmap-legend-body">
            {nodes.map((n) => (
              <div key={n.id} className="kmap-legend-row">
                <span className="kmap-dot" style={{ background: n.color }} />
                {n.name}
              </div>
            ))}
            <hr />
            <div className="kmap-legend-row"><span className="kmap-dot white" /> مقال</div>
            <div className="kmap-legend-row"><span className="kmap-ring" /> مقال محدد</div>
            <div className="kmap-legend-row"><span className="kmap-dash" /> رابط بين مقالات</div>
            <p>الخطوط المتقطعة تربط المقالات ذات الصلة عبر الأقسام.</p>
          </div>
        </div>

        <div className="kmap-zoom" aria-label="أدوات التكبير">
          <button onClick={() => zoomBy(1.25)} aria-label="تكبير">+</button>
          <button onClick={() => zoomBy(0.8)} aria-label="تصغير">−</button>
          <button onClick={resetView} aria-label="إعادة ضبط العرض">◎</button>
        </div>

        <p className="kmap-hint">👆 اسحب للاستكشاف • انقر على أي نجمة لقراءة المقال</p>

        {selected && (
          <article className="kmap-popup" style={popupStyle} aria-live="polite">
            <button className="kmap-popup-close" onClick={() => { dismissed.current = true; setSelected(null); }} aria-label="إغلاق">
              ✕
            </button>
            <span
              className="kmap-popup-badge"
              style={{ background: `${selected.color}26`, color: "#7a5410" }}
            >
              ● {selected.categoryName}
            </span>
            <h3>{selected.title}</h3>
            <p>{selected.excerpt}</p>
            <div className="kmap-popup-meta">
              <time dateTime={selected.publishedAt}>📅 {formatDate(selected.publishedAt)}</time>
              {selected.featured && <span>⭐ مقال مميز</span>}
            </div>
            <Link className="kmap-popup-btn" href={`/articles/${selected.slug}`}>
              اقرأ المقال ←
            </Link>
          </article>
        )}
      </div>

      <div className="kmap-chips" role="tablist" aria-label="تصفية حسب القسم">
        <button
          className={filter === "all" ? "active gold" : ""}
          onClick={() => setFilter("all")}
          role="tab"
          aria-selected={filter === "all"}
        >
          الكل
        </button>
        {nodes.map((n) => (
          <button
            key={n.id}
            className={filter === n.id ? "active" : ""}
            style={filter === n.id ? { borderColor: n.color, color: "#fff", background: `${n.color}33` } : undefined}
            onClick={() => setFilter(filter === n.id ? "all" : n.id)}
            role="tab"
            aria-selected={filter === n.id}
          >
            <span className="kmap-dot" style={{ background: n.color }} />
            {n.name}
          </button>
        ))}
      </div>

      {filter !== "all" && (
        <p className="kmap-filter-note">
          تعرض الخريطة نجوم «{nodes.find((n) => n.id === filter)?.name}» مضيئة،{" "}
          <Link href={`/categories/${nodes.find((n) => n.id === filter)?.slug}`}>
            أو تصفح القسم كاملًا ←
          </Link>
        </p>
      )}
    </div>
  );
}
