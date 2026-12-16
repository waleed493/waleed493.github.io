/** @type {import('next').NextConfig} */
// GitHub Pages static export: no server, no API routes.
// trailingSlash makes every route a folder with index.html, which static
// file hosting (GitHub Pages) serves reliably.
const nextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
};
export default nextConfig;
