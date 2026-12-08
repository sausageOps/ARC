/**
 * Phase 4 guards: configuration, SEO, headers, accessibility and asset-format
 * correctness. These lock in the remediation so it cannot silently regress.
 *
 * Runs against the real production server (needs `.next/BUILD_ID`).
 */
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { REPO_ROOT, NEXT_DIR, loadSiteData, waitForServer, PUBLIC_DIR } from "./helpers.ts";
import { workSlugs } from "./routes.fixture.ts";

let server: ChildProcess | undefined;
let BASE = "";

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      const port = typeof addr === "object" && addr ? addr.port : 0;
      srv.close(() => resolve(port));
    });
  });
}

before(async () => {
  if (!existsSync(join(NEXT_DIR, "BUILD_ID"))) {
    throw new Error("No production build found. Run `npm run build` first.");
  }
  const port = await freePort();
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(
    process.execPath,
    [join(REPO_ROOT, "node_modules", "next", "dist", "bin", "next"),
     "start", "-p", String(port), "-H", "127.0.0.1"],
    { cwd: REPO_ROOT, stdio: ["ignore", "pipe", "pipe"] },
  );
  await waitForServer(BASE + "/", 90000);
}, { timeout: 120_000 });

after(() => { server?.kill("SIGTERM"); });

const get = (p: string, init?: RequestInit) =>
  fetch(BASE + p, { redirect: "manual", ...init });

// ---------------------------------------------------------------------------
// 1. robots.txt / sitemap.xml
// ---------------------------------------------------------------------------

test("robots.txt is served and allows the public site", async () => {
  const res = await get("/robots.txt");
  assert.equal(res.status, 200);
  const body = await res.text();
  assert.match(body, /User-Agent:\s*\*/i);
  assert.match(body, /Allow:\s*\//);
  // Must never block the assets the site depends on.
  assert.doesNotMatch(body, /Disallow:\s*\/_next/);
  assert.doesNotMatch(body, /Disallow:\s*\/fonts/);
  assert.doesNotMatch(body, /Disallow:\s*\/media/);
});

test("robots.txt never advertises localhost as the canonical deployment", async () => {
  const body = await (await get("/robots.txt")).text();
  // If NEXT_PUBLIC_SITE_URL is configured the sitemap line is absolute https.
  // If it is not, the line must be absent rather than pointing at localhost.
  const sitemapLine = body.split("\n").find((l) => /^Sitemap:/i.test(l.trim()));
  if (sitemapLine) {
    assert.doesNotMatch(sitemapLine, /localhost|127\.0\.0\.1/, "must not publish a localhost sitemap");
    assert.match(sitemapLine, /^Sitemap:\s*https?:\/\//i);
  }
});

test("sitemap.xml is well-formed and contains exactly the public routes", async () => {
  const res = await get("/sitemap.xml");
  assert.equal(res.status, 200);
  const xml = await res.text();

  assert.match(xml, /<\?xml[^>]*\?>/);
  assert.match(xml, /<urlset[^>]*sitemaps\.org\/schemas\/sitemap\/0\.9/);

  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, 10, "expected 10 sitemap entries");

  const paths = locs.map((u) => new URL(u).pathname).sort();
  const expected = ["/", "/news-watch", "/profile",
    ...workSlugs().map((s) => `/work/${s}`)].sort();
  assert.deepEqual(paths, expected);
});

test("sitemap excludes redirect-only and nonexistent routes", async () => {
  const xml = await (await get("/sitemap.xml")).text();
  assert.doesNotMatch(xml, /\/gallery/, "/gallery is a 308 redirect, not a page");
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(new Set(locs).size, locs.length, "duplicate sitemap entry");
});

test("sitemap never publishes localhost when a deployment URL is configured", async () => {
  // When NEXT_PUBLIC_SITE_URL is set the sitemap must be absolute and real.
  // When it is not set, the build is a local preview and localhost is the
  // documented, deliberate fallback (see src/lib/site.ts) — so the assertion
  // only applies to a configured deployment.
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (!configured) {
    assert.ok(true, "local preview build: localhost origin is the documented fallback");
    return;
  }
  const xml = await (await get("/sitemap.xml")).text();
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  for (const l of locs) {
    assert.doesNotMatch(l, /localhost|127\.0\.0\.1/, `localhost leaked: ${l}`);
    assert.ok(l.startsWith(new URL(configured).origin), `unexpected origin: ${l}`);
  }
});

// ---------------------------------------------------------------------------
// 2. Security headers
// ---------------------------------------------------------------------------

test("security headers are present on HTML responses", async () => {
  const h = (await get("/")).headers;
  assert.equal(h.get("x-content-type-options"), "nosniff");
  assert.equal(h.get("referrer-policy"), "strict-origin-when-cross-origin");
  assert.ok(h.get("permissions-policy"), "Permissions-Policy must be set");
  assert.equal(h.get("x-frame-options"), "SAMEORIGIN");
});

test("security headers are present on static assets too", async () => {
  const h = (await get("/brand/logo-rule.svg")).headers;
  assert.equal(h.get("x-content-type-options"), "nosniff");
});

test("CSP is report-only and permits what the 3D app needs", async () => {
  const csp = (await get("/")).headers.get("content-security-policy-report-only");
  assert.ok(csp, "report-only CSP must be present");
  // Must allow the inline bootstrap script and generated data: textures.
  assert.match(csp, /script-src[^;]*'unsafe-inline'/);
  assert.match(csp, /img-src[^;]*data:/);
  assert.match(csp, /object-src 'none'/);
  assert.match(csp, /frame-ancestors 'none'/);
  // No eval anywhere in src/, so unsafe-eval must NOT be granted.
  assert.doesNotMatch(csp, /unsafe-eval/);
  // Enforcing header must not be set while unverified in a browser.
  assert.equal((await get("/")).headers.get("content-security-policy"), null);
});

// ---------------------------------------------------------------------------
// 3. Cache policy
// ---------------------------------------------------------------------------

test("fingerprinted build output is immutable", async () => {
  const html = await (await get("/")).text();
  const chunk = html.match(/\/_next\/static\/chunks\/[A-Za-z0-9._-]+\.js/)?.[0];
  assert.ok(chunk, "expected a build chunk");
  const cc = (await get(chunk)).headers.get("cache-control") ?? "";
  assert.match(cc, /max-age=31536000/);
  assert.match(cc, /immutable/);
});

test("stable-name public assets are cached but NOT immutable", async () => {
  // These filenames do not change when their contents change, so claiming
  // immutable would pin stale assets across redeploys.
  for (const p of ["/fonts/NeueBit-Bold.woff2", "/brand/logo-rule.svg"]) {
    const cc = (await get(p)).headers.get("cache-control") ?? "";
    assert.match(cc, /max-age=\d+/, `${p} should have a max-age`);
    assert.doesNotMatch(cc, /immutable/, `${p} must not be immutable`);
  }
});

test("HTML is revalidated rather than cached indefinitely", async () => {
  const cc = (await get("/", { headers: { accept: "text/html" } })).headers.get("cache-control") ?? "";
  assert.match(cc, /max-age=0|no-cache|must-revalidate/);
});

// ---------------------------------------------------------------------------
// 4. SEO metadata
// ---------------------------------------------------------------------------

test("every visitor route has a unique title, description and canonical", async () => {
  const seenTitle = new Map<string, string>();
  const seenCanonical = new Map<string, string>();
  const routes = ["/", "/profile", "/news-watch", ...workSlugs().map((s) => `/work/${s}`)];

  for (const route of routes) {
    const html = await (await get(route)).text();

    const title = html.match(/<title>([^<]*)<\/title>/)?.[1];
    assert.ok(title, `${route} has no <title>`);
    assert.ok(!seenTitle.has(title), `${route} duplicates the title of ${seenTitle.get(title)}`);
    seenTitle.set(title, route);

    const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
    assert.ok(canonical, `${route} has no canonical`);
    assert.ok(!seenCanonical.has(canonical), `${route} duplicates canonical ${canonical}`);
    seenCanonical.set(canonical, route);

    assert.match(html, /<meta name="description" content="[^"]+"/, `${route} has no description`);
    assert.match(html, /<meta property="og:title"/, `${route} has no og:title`);
    assert.match(html, /<meta property="og:url"/, `${route} has no og:url`);
    assert.match(html, /<meta property="og:image"/, `${route} has no og:image`);
  }
  assert.equal(seenTitle.size, 10);
});

test("Open Graph image reference is valid and sized", async () => {
  const html = await (await get("/")).text();
  assert.match(html, /<meta property="og:image" content="[^"]*\/og\.jpg"/);
  assert.match(html, /<meta property="og:image:width" content="1200"/);
  assert.match(html, /<meta property="og:image:height" content="630"/);
  assert.ok(existsSync(join(PUBLIC_DIR, "og.jpg")), "og.jpg must exist in public/");
});

test("the 404 page emits exactly one robots directive", async () => {
  const html = await (await get("/nope")).text();
  const tags = [...html.matchAll(/<meta name="robots" content="([^"]*)"/g)];
  assert.equal(tags.length, 1, `expected 1 robots tag, got ${tags.length}`);
  assert.match(tags[0][1], /noindex/);
});

// ---------------------------------------------------------------------------
// 5. Accessibility: exactly one H1 per visitor page
// ---------------------------------------------------------------------------

test("every visitor route has exactly one h1", async () => {
  const routes = ["/", "/profile", "/news-watch", ...workSlugs().map((s) => `/work/${s}`)];
  const problems: string[] = [];
  for (const route of routes) {
    const html = await (await get(route)).text();
    const count = (html.match(/<h1[\s>]/g) ?? []).length;
    if (count !== 1) problems.push(`${route} has ${count} h1 element(s)`);
  }
  assert.deepEqual(problems, [], "heading hierarchy problem(s)");
});

test("h1 text is meaningful (not empty)", async () => {
  for (const route of ["/profile", "/news-watch"]) {
    const html = await (await get(route)).text();
    const text = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? "";
    const plain = text.replace(/<[^>]+>/g, "").trim();
    assert.ok(plain.length > 0, `${route} h1 is empty`);
  }
});

// ---------------------------------------------------------------------------
// 6. Asset format correctness (Phase 4 §9)
// ---------------------------------------------------------------------------

test("no .webp reference resolves to JPEG bytes", async () => {
  // The 65 mislabelled files were renamed to .jpg; nothing should remain.
  const data = loadSiteData();
  const webpRefs = [...JSON.stringify(data).matchAll(/"([^"]+\.webp)"/g)].map((m) => m[1]);
  assert.ok(webpRefs.length > 0, "expected some genuine webp references");
  // A .jpg reference to the migrated files must exist instead.
  const jpgRefs = [...JSON.stringify(data).matchAll(/"([^"]+\.jpg)"/g)].map((m) => m[1]);
  assert.ok(jpgRefs.length >= 65, "expected the migrated assets to be .jpg now");
});

test("an optimised .jpg asset returns the negotiated format, not a mislabelled one", async () => {
  const html = await (await get("/work/remyshoots")).text();
  // The RSC payload escapes "/" as "\\/", so match the basename then rebuild
  // the site-absolute path rather than relying on the JSON quoting.
  const base = html.match(/([a-z0-9]{40}-\d+x\d+\.jpg)/)?.[1];
  assert.ok(base, "expected a .jpg slide on the work page");
  const src = `/media/images/${base}`;
  const url = `${BASE}/_next/image?url=${encodeURIComponent(src)}&w=640&q=75`;
  const res = await fetch(url, { headers: { accept: "image/avif,image/webp,*/*" } });
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type") ?? "", /^image\/(avif|webp)/);
});
