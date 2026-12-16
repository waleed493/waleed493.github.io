import type { Metadata } from "next";
import { getCategories, getPublishedArticles } from "@/lib/store";
import SearchClient from "@/components/search-client";

export const metadata: Metadata = { title: "البحث في المقالات" };

export default async function SearchPage() {
  const [categories, articles] = await Promise.all([
    getCategories(),
    getPublishedArticles(),
  ]);
  return <SearchClient articles={articles} categories={categories} />;
}
