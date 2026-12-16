export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string;
  image: string;
}

export interface Article {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  categoryId: string;
  image: string;
  keywords: string[];
  featured: boolean;
  status: "published" | "draft";
  publishedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface PageDoc {
  id: string;
  slug: string;
  title: string;
  content: string;
}

export interface SiteSettings {
  siteName: string;
  tagline: string;
  description: string;
  logoUrl: string;
  faviconUrl: string;
  contactEmail: string;
  contactPhone: string;
  social: { twitter: string; linkedin: string; youtube: string };
  siteVisible: boolean;
}
