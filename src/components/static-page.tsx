import { notFound } from "next/navigation";
import { getPages, getSettings } from "@/lib/store";
import { renderMarkdown } from "@/lib/markdown";

export async function StaticPage({ slug }: { slug: string }) {
  const [pages, settings] = await Promise.all([getPages(), getSettings()]);
  const page = pages.find((p) => p.slug === slug);
  if (!page) notFound();
  return (
    <div className="container section">
      <h1 style={{ fontSize: "2.3rem", marginTop: 0 }}>{page!.title}</h1>
      <div
        className="prose"
        dangerouslySetInnerHTML={{ __html: renderMarkdown(page!.content) }}
      />
      {slug === "contact" && (settings.contactEmail || settings.contactPhone) && (
        <div className="about-strip">
          <h2>بيانات التواصل</h2>
          {settings.contactEmail && (
            <p>
              البريد الإلكتروني:{" "}
              <a href={`mailto:${settings.contactEmail}`} style={{ color: "var(--teal)", fontWeight: 800 }}>
                {settings.contactEmail}
              </a>
            </p>
          )}
          {settings.contactPhone && <p>الهاتف: {settings.contactPhone}</p>}
        </div>
      )}
    </div>
  );
}

export async function staticPageTitle(slug: string) {
  const page = (await getPages()).find((p) => p.slug === slug);
  return page?.title || "أفق المعرفة";
}
