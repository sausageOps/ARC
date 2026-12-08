import type { MetadataRoute } from "next";
import { getWorkSlugs } from "@/data/content";
import { SITE_ORIGIN, isLocalhostFallback } from "@/lib/site";

/**
 * /sitemap.xml — generated from the real route inventory.
 *
 * Included: "/", "/profile", "/news-watch" and every work slug that
 * `generateStaticParams()` actually prerenders (derived from the same
 * content source, so it cannot drift).
 *
 * Excluded on purpose:
 *   - "/gallery" — a 308 redirect, not a page. Listing it would advertise a
 *     URL that never returns 200.
 *   - unknown/unbuilt paths and the 404 route.
 *
 * The origin comes from NEXT_PUBLIC_SITE_URL. When it is not configured the
 * sitemap still builds (local build compatibility) and is served at the
 * development origin, but no deployment is expected to publish it.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${SITE_ORIGIN}/`, lastModified, changeFrequency: "monthly", priority: 1 },
    { url: `${SITE_ORIGIN}/profile`, lastModified, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_ORIGIN}/news-watch`, lastModified, changeFrequency: "weekly", priority: 0.8 },
  ];

  const workRoutes: MetadataRoute.Sitemap = getWorkSlugs().map((slug) => ({
    url: `${SITE_ORIGIN}/work/${slug}`,
    lastModified,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  return [...staticRoutes, ...workRoutes];
}

if (isLocalhostFallback) {
  console.warn(
    "[sitemap] NEXT_PUBLIC_SITE_URL is not set — sitemap will use the " +
      "development origin. Set it before deploying.",
  );
}
