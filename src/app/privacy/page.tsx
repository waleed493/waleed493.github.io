import type { Metadata } from "next";
import { StaticPage, staticPageTitle } from "@/components/static-page";

export async function generateMetadata(): Promise<Metadata> {
  return { title: await staticPageTitle("privacy") };
}
export default function Page() {
  return <StaticPage slug="privacy" />;
}
