"use client";

import { usePathname } from "next/navigation";
import UpdateWatcher from "@/components/update-watcher";

/**
 * Public header/footer wrapper. The private /admin dashboard renders
 * without the public chrome and is not linked from anywhere on the site.
 */
export default function Chrome({
  header,
  footer,
  children,
}: {
  header: React.ReactNode;
  footer: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  if (pathname?.startsWith("/admin")) {
    return <main>{children}</main>;
  }
  return (
    <>
      {header}
      <main>{children}</main>
      {footer}
      <UpdateWatcher />
    </>
  );
}
