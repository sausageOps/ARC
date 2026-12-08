/**
 * Content-Security-Policy.
 *
 * Derived from what the application ACTUALLY does (see Phase 4 report §6):
 *   - Next.js App Router ships inline bootstrap/flight scripts and sets
 *     inline styles (styled-jsx / R3F canvas sizing) -> 'unsafe-inline'.
 *   - No `eval` / `new Function` anywhere in src/ -> NO 'unsafe-eval'.
 *   - three.js / @react-three/fiber render WebGL into <canvas>.
 *   - `canvas.toDataURL()` in src/lib/bend.ts feeds a generated texture, so
 *     `data:` must be allowed for img and style.
 *   - Media is same-origin <video>/<source> over range requests.
 *   - Fonts are same-origin woff2 preloaded from /fonts.
 *   - No analytics, no third-party scripts, no remote images
 *     (next.config `remotePatterns: []`).
 *
 * Delivered as Content-Security-Policy-Report-Only: without a browser in this
 * environment the policy cannot be confirmed against real WebGL/shader usage,
 * so it observes rather than enforces. Promote to the enforcing header in
 * Phase 7 after browser verification.
 */
const CSP_REPORT_ONLY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "media-src 'self'",
  "worker-src 'self' blob:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

/** Applied to every response. */
const BASE_SECURITY_HEADERS = [
  // Stop MIME sniffing (matters here because 65 legacy assets are JPEG bytes
  // served with a .webp name; the optimiser re-encodes them, but direct
  // fetches should never be reinterpreted).
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Send the origin on same-origin requests, path on cross-origin https.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Deny powerful APIs this site never uses.
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  },
  // Legacy clickjacking protection to complement CSP frame-ancestors.
  // SAMEORIGIN (not DENY) so the site can still be embedded by itself.
  //
  // PREVIEW_EMBED exists only for the sandbox live preview, which renders the
  // app inside a cross-origin iframe and is therefore refused by this header.
  // It is opt-in and must be set at BUILD time, since `headers()` is evaluated
  // into routes-manifest.json during `next build` — setting it at `next start`
  // alone has no effect. Unset (the default, and every real deployment) keeps
  // SAMEORIGIN exactly as before.
  ...(process.env.PREVIEW_EMBED === "1"
    ? []
    : [{ key: "X-Frame-Options", value: "SAMEORIGIN" }]),
  { key: "X-DNS-Prefetch-Control", value: "on" },
  // NOTE: Strict-Transport-Security is deliberately NOT set here. HSTS is
  // host-scoped and irreversible for its max-age; it must only be enabled
  // once an HTTPS deployment domain is known. See Phase 4 report §6.
  { key: "Content-Security-Policy-Report-Only", value: CSP_REPORT_ONLY },
];

/**
 * Cache policy.
 *
 * Three distinct classes, per the Phase 4 brief:
 *   1. Fingerprinted build output (/_next/static/*) — Next already serves
 *      `public, max-age=31536000, immutable`. Left untouched here.
 *   2. Stable, non-versioned files in /public (brand marks, fonts, media,
 *      icons). Long cache is safe ONLY because the names are stable and the
 *      ETag still validates; 1 day + stale-while-revalidate keeps deploys
 *      from serving stale brand assets indefinitely.
 *   3. /_next/image optimiser output — content-addressed by query, cacheable.
 */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Allow E2B preview proxy origins as well as localhost without warnings
  allowedDevOrigins: ["*.e2b.app", "localhost", "127.0.0.1"],
  images: {
    // All images are served from local /public; zero remotePatterns allowed
    remotePatterns: [],
    formats: ["image/avif", "image/webp"],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    // Stable filenames that are never content-addressed: allow a long-ish
    // browser cache but keep it revalidatable so a redeploy is picked up.
    minimumCacheTTL: 86400,
  },
  async redirects() {
    return [
      {
        source: "/gallery",
        destination: "/news-watch",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        // Everything gets the security headers.
        source: "/:path*",
        headers: BASE_SECURITY_HEADERS,
      },
      {
        // Class 2: stable-name static files. One day, revalidate in the
        // background. Deliberately NOT `immutable` — these filenames do not
        // change when their contents change.
        source: "/:path(brand|fonts|about|certificates|media|work)/:file*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
      {
        // Root-level stable assets (favicon, icon.svg, og.jpg, ...).
        source: "/:file(favicon.ico|icon.svg|icon1.png|apple-icon.png|og.jpg)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
      {
        // Class 3: optimiser output is derived from an immutable source and a
        // fixed query, so it is safe to cache for longer.
        source: "/_next/image",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      {
        // HTML / RSC responses: always revalidate so a new deployment's
        // metadata and build id are not masked by a stale cache.
        source: "/:path*",
        has: [{ type: "header", key: "accept", value: ".*text/html.*" }],
        headers: [
          { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
        ],
      },
    ];
  },
};

export default nextConfig;
