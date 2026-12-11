/**
 * Central site identity and canonical URL configuration.
 *
 * The canonical deployment URL is NOT hardcoded and NOT assumed to be the
 * original reference domain. It comes from `NEXT_PUBLIC_SITE_URL`.
 *
 * Resolution order:
 *   1. NEXT_PUBLIC_SITE_URL           — production / staging canonical URL
 *   2. VERCEL_PROJECT_PRODUCTION_URL  — Vercel-provided production host
 *   3. VERCEL_URL                     — Vercel-provided preview host
 *   4. http://localhost:3000          — last-resort build/preview fallback
 *
 * When no deployment URL is configured, `isLocalhostFallback` lets routes
 * omit the robots sitemap reference and emit a warning. `SITE_URL` still uses
 * the local fallback for build-time metadata and sitemap generation, so every
 * deployment must set a real canonical origin.
 */

export const SITE_NAME = "Arc ©'26";

export const DEFAULT_DESCRIPTION =
  "Arc: a multi-disciplinary designer and Awwwards Juror with over 7 years of experience crafting digital products for agencies, studios and startups.";

export const OG_ALT =
  "The Arc site on an old white CRT monitor: the home page's VHS tapes, RemyShoots in the middle.";

export const OG_IMAGE = {
  url: "/og.jpg",
  width: 1200,
  height: 630,
  alt: OG_ALT,
} as const;

/** Contact address shown in the footer / social list. */
export const CONTACT_EMAIL = "hello@arcmarumo.com";

const DEV_FALLBACK_ORIGIN = "http://localhost:3000";

function normalizeOrigin(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    // Reject anything that is not an absolute http(s) URL.
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    // Drop any trailing slash so callers can concatenate paths safely.
    return url.origin;
  } catch {
    return null;
  }
}

/** The configured canonical origin, or null when nothing usable was set. */
function resolveConfiguredOrigin(): string | null {
  const candidates = [
    process.env.NEXT_PUBLIC_SITE_URL,
    // Vercel supplies bare hosts (no scheme) for these.
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : undefined,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined,
  ];

  for (const candidate of candidates) {
    if (!candidate) continue;
    const origin = normalizeOrigin(candidate);
    if (origin) return origin;
  }
  return null;
}

const configuredOrigin = resolveConfiguredOrigin();

/**
 * True when no deployment URL is configured and we fell back to localhost.
 * Callers must not emit this as a production canonical.
 */
export const isLocalhostFallback = configuredOrigin === null;

/** Absolute base URL used by `metadataBase`, robots and sitemap. */
export const SITE_URL = new URL(configuredOrigin ?? DEV_FALLBACK_ORIGIN);

export const SITE_ORIGIN = SITE_URL.origin;

/** Build an absolute URL for a site-relative path. */
export function absoluteUrl(path = "/"): string {
  return new URL(path, SITE_URL).toString();
}

/**
 * Guard used by the sitemap and robots routes.
 *
 * In production, a missing NEXT_PUBLIC_SITE_URL is a configuration error:
 * silently publishing `http://localhost:3000` as the canonical domain would
 * be worse than not publishing at all.
 */
export function isProductionDeployment(): boolean {
  return process.env.NODE_ENV === "production";
}

/**
 * Human-readable warning describing the fallback, used in build logs and
 * exposed by the robots/sitemap routes when acting as a local preview.
 */
export const SITE_URL_WARNING = isLocalhostFallback
  ? "NEXT_PUBLIC_SITE_URL is not set: falling back to " +
    DEV_FALLBACK_ORIGIN +
    " (fallback only). Set NEXT_PUBLIC_SITE_URL before deploying."
  : null;
