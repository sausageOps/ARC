import type { MetadataRoute } from "next";
import { SITE_ORIGIN, isLocalhostFallback } from "@/lib/site";

/**
 * /robots.txt — Next.js metadata route.
 *
 * Allows the whole public site. There are no non-public or authoring
 * endpoints to exclude: every route is either a visitor page, a redirect,
 * or a 404, and all static assets under /public must stay crawlable so that
 * CSS, JS, fonts and media are not blocked.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // The image optimiser is a query-string service on /_next/image; no
        // exclusions are needed, but listing it documents the intent if a
        // future policy needs to be tightened.
      },
    ],
    // Only advertise a sitemap when a real origin is configured. Publishing
    // `http://localhost:3000/sitemap.xml` from a deployment would be wrong.
    sitemap: isLocalhostFallback ? undefined : `${SITE_ORIGIN}/sitemap.xml`,
    host: isLocalhostFallback ? undefined : SITE_ORIGIN,
  };
}
