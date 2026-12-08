import type { MetadataRoute } from "next";

const SITE = "https://nisgs-art-portal.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE}/download`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE}/signup`, changeFrequency: "yearly", priority: 0.6 },
    { url: `${SITE}/login`, changeFrequency: "yearly", priority: 0.5 },
    { url: `${SITE}/privacy`, changeFrequency: "yearly", priority: 0.3 },
  ];
}
