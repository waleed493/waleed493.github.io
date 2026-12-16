import type { Metadata } from "next";
import "./globals.css";
import { getCategories, getSettings } from "@/lib/store";
import { Footer, Header } from "@/components/ui";
import Chrome from "@/components/chrome";


export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://waleed493.github.io";
  return {
    metadataBase: new URL(base),
    title: { default: `${s.siteName} | ${s.tagline}`, template: `%s | ${s.siteName}` },
    description: s.description || s.tagline,
    icons: { icon: s.faviconUrl || "/favicon.svg" },
    openGraph: {
      title: s.siteName,
      description: s.description || s.tagline,
      type: "website",
      locale: "ar_SA",
      siteName: s.siteName,
    },
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [settings, categories] = await Promise.all([
    getSettings(),
    getCategories(),
  ]);
  return (
    <html lang="ar" dir="rtl">
      <body>
        <Chrome
          header={<Header settings={settings} categories={categories} />}
          footer={<Footer settings={settings} categories={categories} />}
        >
          {children}
        </Chrome>
      </body>
    </html>
  );
}
