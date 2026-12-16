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
      images: ["/hero.svg"],
    },
  };
}

const themeScript = `(function(){try{var t=localStorage.getItem('ofoq-theme');if(!t){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}document.documentElement.dataset.theme=t;}catch(e){}})();`;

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
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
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
