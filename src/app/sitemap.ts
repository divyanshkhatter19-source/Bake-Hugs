import type { MetadataRoute } from "next";
import { products, categories } from "@/lib/menu";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: SITE_URL, lastModified: now, priority: 1 },
    { url: `${SITE_URL}/shop`, lastModified: now, priority: 0.9 },
    ...categories.map((c) => ({ url: `${SITE_URL}/shop/${c.slug}`, lastModified: now, priority: 0.7 })),
    ...products.map((p) => ({ url: `${SITE_URL}/product/${p.slug}`, lastModified: now, priority: 0.8 })),
    { url: `${SITE_URL}/track`, lastModified: now, priority: 0.3 },
  ];
}
