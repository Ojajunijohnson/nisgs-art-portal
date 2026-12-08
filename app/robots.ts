import type { MetadataRoute } from "next";

const SITE = "https://nisgs-art-portal.vercel.app";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/api/", "/account", "/auth/", "/reset-password"],
    },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
