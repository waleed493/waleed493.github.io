"use client";

import { useState } from "react";

export function ShareButtons({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  const url = typeof window !== "undefined" ? window.location.href : "";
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
        rel="noreferrer"
        href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`}
      >
        مشاركة على إكس
      </a>
      <a
        className="btn ghost"
        target="_blank"
        rel="noreferrer"
        href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`}
      >
        مشاركة على لينكدإن
      </a>
      <a
        className="btn ghost"
        target="_blank"
        rel="noreferrer"
        href={`https://wa.me/?text=${encodeURIComponent(`${title}\n${url}`)}`}
      >
        مشاركة عبر واتساب
      </a>
    </div>
  );
}

