/**
 * Route inventory — the single source of truth for "all existing visitor routes".
 *
 * Derived from the built app, not hand-maintained guesswork:
 *   - static pages: src/app/{page,profile/page,news-watch/page}.tsx
 *   - dynamic work pages: src/app/work/[slug]/page.tsx with generateStaticParams()
 *     over every key of site-data.work
 *   - redirect: next.config.mjs `redirects()` -> /gallery -> /news-watch (308)
 *
 * Tests assert this inventory matches what Next actually built, so adding or
 * removing a route forces a deliberate update here.
 */
import { loadSiteData } from "./helpers.ts";

export const STATIC_ROUTES = ["/", "/profile", "/news-watch"] as const;

/** Every work slug defined in the content file. */
export function workSlugs(): string[] {
  return Object.keys(loadSiteData().work);
}

export function workRoutes(): string[] {
  return workSlugs().map((s) => `/work/${s}`);
}

/** All visitor routes expected to return 200. */
export function allVisitorRoutes(): string[] {
  return [...STATIC_ROUTES, ...workRoutes()];
}

/** Configured permanent redirects (source -> destination). */
export const REDIRECTS: { from: string; to: string; status: number }[] = [
  { from: "/gallery", to: "/news-watch", status: 308 },
];

/** Paths that must resolve to the custom 404 page. */
export const NOT_FOUND_PATHS = [
  "/work",            // parent of the dynamic segment, no index page
  "/work/does-not-exist",
  "/studio",          // known missing legacy route
  "/test-grid",       // retired experimental route
  "/nope",
  "/profile/nested-unknown",
];
