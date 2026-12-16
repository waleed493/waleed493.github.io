import type { Metadata } from "next";
import { StaticPage, staticPageTitle } from "@/components/static-page";
import { getPages } from "@/lib/store";


export const dynamicParams = false;

export async function generateStaticParams() {
  const pages = await getPages();
  return pages.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  return { title: await staticPageTitle(decodeURIComponent(slug)) };
}

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <StaticPage slug={decodeURIComponent(slug)} />;
}
