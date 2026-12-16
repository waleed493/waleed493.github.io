import { notFound } from "next/navigation";
import { getPages, getSettings } from "@/lib/store";
import { renderMarkdown } from "@/lib/markdown";

export async function StaticPage({ slug }: { slug: string }) {
  const [pages, settings] = await Promise.all([getPages(), getSettings()]);
  const page = pages.find((p) => p.slug === slug);
  if (!page) notFound();
  const hasContact =
    slug === "contact" &&
    (settings.contactEmail ||
      settings.contactPhone ||
      settings.social.linkedin ||
      settings.social.twitter ||
      settings.social.youtube);
  return (
    <div className="container">
      <div className="page-head">
        <h1>{page!.title}</h1>
      </div>
      <div
        className="prose"
        style={{ paddingTop: 22 }}
        dangerouslySetInnerHTML={{ __html: renderMarkdown(page!.content) }}
      />
      {hasContact && (
        <div className="contact-card">
          <h2>بيانات التواصل</h2>
          {settings.contactEmail && (
            <p>
              البريد الإلكتروني:{" "}
              <a
                href={`mailto:${settings.contactEmail}`}
                style={{ color: "var(--brand2)", fontWeight: 700 }}
              >
                {settings.contactEmail}
              </a>
            </p>
          )}
          {settings.contactPhone && <p>الهاتف: {settings.contactPhone}</p>}
          <div className="contact-links">
            {settings.social.linkedin && (
              <a
                className="btn"
                href={settings.social.linkedin}
                target="_blank"
                rel="noopener noreferrer"
              >
                لينكدإن
              </a>
            )}
            {settings.social.twitter && (
              <a
                className="btn ghost"
                href={settings.social.twitter}
                target="_blank"
                rel="noopener noreferrer"
              >
                منصة إكس
              </a>
            )}
            {settings.social.youtube && (
              <a
                className="btn ghost"
                href={settings.social.youtube}
                target="_blank"
                rel="noopener noreferrer"
              >
                يوتيوب
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export async function staticPageTitle(slug: string) {
  const page = (await getPages()).find((p) => p.slug === slug);
  return page?.title || "أفق المعرفة";
}
