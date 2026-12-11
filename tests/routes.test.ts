/**
 * Route smoke tests — runs against the REAL production server.
 *
 * Requires a completed `next build` (`.next/BUILD_ID` must exist). The suite
 * starts `next start` on an ephemeral port, runs every assertion, and always
 * shuts the server down again.
 *
 * Asserted: status codes, redirect behaviour, 404 handling, on-page content,
 * and the absence of unexpected server errors.
 */
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import {
  REPO_ROOT, NEXT_DIR, loadSiteData, waitForServer,
} from "./helpers.ts";
import {
  allVisitorRoutes, workRoutes, workSlugs, REDIRECTS, NOT_FOUND_PATHS,
} from "./routes.fixture.ts";

let server: ChildProcess | undefined;
let BASE = "";
let serverLog = "";

/** Ask the OS for a free port so parallel runs don't collide. */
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
    throw new Error(
      "No production build found. Run `npm run build` before `npm test`.",
    );
  }
  const port = await freePort();
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(
    process.execPath,
    [join(REPO_ROOT, "node_modules", "next", "dist", "bin", "next"), "start", "-p", String(port), "-H", "127.0.0.1"],
    { cwd: REPO_ROOT, stdio: ["ignore", "pipe", "pipe"] },
  );
  server.stdout?.on("data", (d) => { serverLog += d.toString(); });
  server.stderr?.on("data", (d) => { serverLog += d.toString(); });
  await waitForServer(BASE + "/", 90000);
}, { timeout: 120_000 });

after(() => {
  server?.kill("SIGTERM");
});

const get = (path: string, init?: RequestInit) =>
  fetch(BASE + path, { redirect: "manual", ...init });

// ---------------------------------------------------------------------------
// 1. Build inventory matches the content model
// ---------------------------------------------------------------------------

test("build output exists and is a production build", () => {
  assert.ok(existsSync(join(NEXT_DIR, "BUILD_ID")), "BUILD_ID present");
  const id = readFileSync(join(NEXT_DIR, "BUILD_ID"), "utf8").trim();
  assert.match(id, /^[\w-]+$/, "BUILD_ID looks like a Next build id");
});

test("every work slug in content was prerendered", () => {
  const manifestPath = join(NEXT_DIR, "prerender-manifest.json");
  assert.ok(existsSync(manifestPath), "prerender-manifest.json present");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const built = new Set(Object.keys(manifest.routes));
  const missing = workSlugs().filter((s) => !built.has(`/work/${s}`));
  assert.deepEqual(missing, [], "work slug(s) declared in content but not built");
});

// ---------------------------------------------------------------------------
// 2. Status codes for every visitor route
// ---------------------------------------------------------------------------

test("every visitor route returns 200", async () => {
  const failures: string[] = [];
  for (const route of allVisitorRoutes()) {
    const res = await get(route);
    if (res.status !== 200) failures.push(`${route} -> ${res.status}`);
  }
  assert.deepEqual(failures, [], "non-200 visitor route(s)");
});

test("all 7 work routes are covered by the inventory", () => {
  assert.equal(workRoutes().length, workSlugs().length);
  assert.deepEqual(
    workRoutes().sort(),
    ["/work/depthfirst", "/work/makereign-academy", "/work/pollen",
     "/work/refresh", "/work/remyshoots", "/work/rumor", "/work/scza"],
  );
});

// ---------------------------------------------------------------------------
// 3. Redirects
// ---------------------------------------------------------------------------

for (const r of REDIRECTS) {
  test(`${r.from} redirects (${r.status}) to ${r.to}`, async () => {
    const res = await get(r.from);
    assert.equal(res.status, r.status, "redirect status");
    const location = res.headers.get("location");
    assert.ok(location, "Location header must be present");
    assert.ok(
      location.endsWith(r.to),
      `Location should point to ${r.to}, got ${location}`,
    );
  });
}

// ---------------------------------------------------------------------------
// 4. Unknown routes -> 404 with the custom page
// ---------------------------------------------------------------------------

test("unknown / missing routes return 404", async () => {
  const failures: string[] = [];
  for (const path of NOT_FOUND_PATHS) {
    const res = await get(path);
    if (res.status !== 404) failures.push(`${path} -> ${res.status} (expected 404)`);
  }
  assert.deepEqual(failures, [], "route(s) did not 404");
});

test("404 responses render the custom not-found page", async () => {
  const res = await get("/work/definitely-not-a-project");
  assert.equal(res.status, 404);
  const html = await res.text();
  assert.match(html, /404/, "404 page should mention 404");
  // The site's own title, proving it is the app's not-found, not a bare server error.
  assert.match(html, /Arc/i, "404 page should carry the site identity");
});

test("unknown work slug does not leak a 500", async () => {
  const res = await get("/work/does-not-exist");
  assert.notEqual(res.status, 500, "must not 500 on unknown slug");
  assert.equal(res.status, 404);
});

// ---------------------------------------------------------------------------
// 5. Important page content actually renders
// ---------------------------------------------------------------------------

/** Content assertions derived from the content model, not hardcoded strings. */
test("HOME no longer links to the retired TEST GRID route", async () => {
  const html = await (await get("/")).text();
  assert.doesNotMatch(html, /href="\/test-grid"/);
});

test("home page renders project titles from the content model", async () => {
  const html = await (await get("/")).text();
  const projects = loadSiteData().home.projects;
  const missing = projects
    .map((p: any) => p.title)
    .filter((t: string) => !html.includes(t));
  assert.deepEqual(missing, [], "project title(s) missing from rendered home page");
});

test("each work page renders its own title and client", async () => {
  const data = loadSiteData();
  const failures: string[] = [];
  for (const slug of workSlugs()) {
    const html = await (await get(`/work/${slug}`)).text();
    const w = data.work[slug];
    if (!html.includes(w.title)) failures.push(`${slug}: title "${w.title}" not rendered`);
    if (!html.includes(w.client)) failures.push(`${slug}: client "${w.client}" not rendered`);
  }
  assert.deepEqual(failures, [], "work page content missing");
});

test("profile page renders the intro and availability", async () => {
  const html = await (await get("/profile")).text();
  const about = loadSiteData().profile.about;
  assert.ok(html.includes(about.intro.slice(0, 60)), "profile intro not rendered");
  assert.ok(html.includes(about.availability), "availability string not rendered");
});

test("news-watch page renders headlines and picture references", async () => {
  const html = await (await get("/news-watch")).text();
  const nw = loadSiteData().newsWatch;

  const missingHeadlines = nw.headlines.filter((h: string) => !html.includes(h));
  assert.deepEqual(missingHeadlines, [], "headline(s) missing from news-watch");

  // The picture globe is a client-rendered 3D canvas, so the server HTML carries
  // the picture paths in the React Server Component payload rather than as
  // <img src> / /_next/image URLs. Assert the data actually ships to the client,
  // which is what the scene hydrates from.
  const missingPictures = nw.pictures
    .map((p: any) => p.src)
    .filter((src: string) => !html.includes(src));
  assert.deepEqual(
    missingPictures,
    [],
    "picture asset path(s) not present in the news-watch payload",
  );
  assert.match(html, /class="nw-screen"/, "news-watch globe mount point missing");
  assert.match(html, /class="nw-ticker"/, "news-watch headline ticker missing");
});

test("every page returns an HTML content type", async () => {
  for (const route of allVisitorRoutes()) {
    const res = await get(route);
    const ct = res.headers.get("content-type") ?? "";
    assert.match(ct, /text\/html/, `${route} should be text/html, got "${ct}"`);
  }
});

test("pages declare lang and a title (basic accessibility/SEO sanity)", async () => {
  for (const route of allVisitorRoutes()) {
    const html = await (await get(route)).text();
    assert.match(html, /<html[^>]+lang="/, `${route} missing lang attribute`);
    assert.match(html, /<title>/, `${route} missing <title>`);
  }
});

// ---------------------------------------------------------------------------
// 6. No unexpected server errors
// ---------------------------------------------------------------------------

test("server log contains no unexpected errors", async () => {
  // Trigger a few known paths first so any lazy error surfaces.
  await get("/");
  await get("/nope");
  const NOISE = [
    // Next.js internal control flow for dynamicParams=false routes; raised and
    // caught inside base-server.js, client still receives a correct 404.
    /NoFallbackError/,
    // Next prints its banner/version on stdout.
    /▲ Next\.js/,
  ];
  const lines = serverLog.split("\n").filter((l) => {
    if (!/error|exception|unhandled/i.test(l)) return false;
    return !NOISE.some((re) => re.test(l));
  });
  assert.deepEqual(
    lines,
    [],
    `unexpected server error line(s):\n${lines.join("\n")}`,
  );
});
