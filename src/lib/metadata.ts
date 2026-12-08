/**
 * Helpers that keep per-route metadata consistent.
 *
 * Rationale: every route needs the same canonical/OpenGraph/Twitter shape.
 * Building it here avoids repeating `alternates.canonical` and `openGraph.url`
 * in six files, and guarantees they resolve against the same metadataBase
 * (see `src/lib/site.ts`).
 */
import type { Metadata } from "next";
import { SITE_NAME, OG_IMAGE } from "./site";

type PageMetaInput = {
  /** Route path, e.g. "/profile" or "/work/remy". */
  path: string;
  /** Page title WITHOUT the site-name suffix. */
  title: string;
  description: string;
};

/**
 * Canonical URL, Open Graph and Twitter metadata for a route.
 *
 * Titles are given as full strings (`"Profile — Arc ©'26"`) to match the
 * existing rendered output exactly; the layout's `title.template` is bypassed
 * where a page already composes its own title.
 */
export function pageMetadata({ path, title, description }: PageMetaInput): Metadata {
  const fullTitle = `${title} — ${SITE_NAME}`;
  return {
    title,
    description,
    alternates: {
      canonical: path,
    },
    // NOTE: a page-level `openGraph` REPLACES the parent layout's object
    // rather than merging into it, so every inherited field must be repeated
    // here. Omitting `images` silently dropped og:image from every page.
    openGraph: {
      title: fullTitle,
      description,
      url: path,
      siteName: SITE_NAME,
      type: "website",
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [OG_IMAGE],
    },
  };
}
