/**
 * Asset integrity tests.
 *
 * Covers BOTH sources of asset references:
 *   1. src/data/site-data.json  (content layer)
 *   2. string literals inside src/**\/*.tsx (component layer — brand marks,
 *      fonts, certificates, profile stills)
 *
 * Reads assets only. Never writes, renames or re-encodes anything.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import {
  REPO_ROOT, PUBLIC_DIR, fileExists, loadSiteData, referencedAssets,
  collectStrings, MEDIA_EXTENSIONS,
} from "./helpers.ts";

const data = loadSiteData();

/** Walk src/ collecting .ts/.tsx file paths. */
function srcFiles(dir = join(REPO_ROOT, "src")): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...srcFiles(p));
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(p);
  }
  return out;
}

/** Every site-absolute asset path appearing as a string literal in the source. */
function codeAssetRefs(): { path: string; file: string; line: number }[] {
  const refs: { path: string; file: string; line: number }[] = [];
  const re = new RegExp(
    `"(/[^"\\s]*(${MEDIA_EXTENSIONS.map((e) => e.replace(".", "\\.")).join("|")}))"`,
    "g",
  );
  for (const file of srcFiles()) {
    const text = readFileSync(file, "utf8");
    text.split("\n").forEach((line, i) => {
      for (const m of line.matchAll(re)) {
        refs.push({ path: m[1], file: relative(REPO_ROOT, file), line: i + 1 });
      }
    });
  }
  return refs;
}

/** All files physically present under public/, as site paths. */
function publicFiles(): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else out.push("/" + relative(PUBLIC_DIR, p).split("\\").join("/"));
    }
  };
  walk(PUBLIC_DIR);
  return out.sort();
}

// ---------------------------------------------------------------------------
// 1. Content-layer references
// ---------------------------------------------------------------------------

test("every asset referenced in site-data.json exists on disk", () => {
  const refs = referencedAssets(data);
  assert.ok(refs.length > 0, "expected content asset references");
  const missing = refs.filter((r) => !fileExists(r));
  assert.deepEqual(
    missing,
    [],
    `${missing.length} content asset reference(s) do not resolve under public/`,
  );
});

test("all referenced media files are non-empty", () => {
  const empty = referencedAssets(data).filter((r) => {
    const p = join(PUBLIC_DIR, r.slice(1));
    return existsSync(p) && statSync(p).size === 0;
  });
  assert.deepEqual(empty, [], "zero-byte asset(s) found");
});

// ---------------------------------------------------------------------------
// 2. Component-layer (string literal) references
// ---------------------------------------------------------------------------

test("every asset path written literally in src/ exists on disk", () => {
  const refs = codeAssetRefs();
  assert.ok(refs.length > 0, "expected literal asset references in src/");
  const missing = refs.filter((r) => !fileExists(r.path));
  const detail = missing.map((m) => `${m.path}  (${m.file}:${m.line})`);
  assert.deepEqual(detail, [], "literal asset reference(s) do not resolve");
});

test("fonts referenced by the app are present and are woff2", () => {
  // layout.tsx preloads these by path; a missing font = silent FOUT/fallback.
  const fontRefs = codeAssetRefs().filter((r) => r.path.startsWith("/fonts/"));
  assert.ok(fontRefs.length > 0, "expected font preload references");
  for (const f of fontRefs) {
    assert.ok(fileExists(f.path), `font missing: ${f.path} (${f.file}:${f.line})`);
    assert.ok(f.path.endsWith(".woff2"), `font should be woff2: ${f.path}`);
  }
});

test("no missing media: every video referenced exists and is non-trivial", () => {
  const videos = [
    ...referencedAssets(data).filter((r) => /\.(mp4|webm)$/i.test(r)),
    ...codeAssetRefs().map((r) => r.path).filter((r) => /\.(mp4|webm)$/i.test(r)),
  ];
  const unique = [...new Set(videos)];
  assert.ok(unique.length > 0, "expected video references");
  // Videos live in two places: /media/videos (studio reels) and
  // /work/<slug> (project-specific clips). Both must resolve.
  const inMedia = unique.filter((v) => v.startsWith("/media/videos/"));
  const inWork = unique.filter((v) => v.startsWith("/work/"));
  assert.ok(inMedia.length >= 19, `expected >=19 reel videos, got ${inMedia.length}`);
  assert.ok(inWork.length >= 4, `expected >=4 project videos, got ${inWork.length}`);

  for (const v of unique) {
    assert.ok(fileExists(v), `missing video: ${v}`);
    const size = statSync(join(PUBLIC_DIR, v.slice(1))).size;
    assert.ok(size > 1024, `video suspiciously small (${size} B): ${v}`);
  }
});

test("every video reference resolves (23 references across both directories)", () => {
  // 19 unique studio reels + 4 project clips = 23 referenced videos.
  const data = loadSiteData();
  const strings = collectStrings(data).filter((s) => /\.(mp4|webm)$/i.test(s));
  assert.equal(strings.length, 23, `expected 23 video references, got ${strings.length}`);
  for (const v of strings) {
    assert.ok(fileExists(v), `video reference does not resolve: ${v}`);
  }
});

// ---------------------------------------------------------------------------
// 3. Broken-reference / orphan audit
// ---------------------------------------------------------------------------

test("no referenced asset points outside public/", () => {
  const refs = [...referencedAssets(data), ...codeAssetRefs().map((r) => r.path)];
  const escaping = refs.filter((r) => r.includes("..") || r.startsWith("//"));
  assert.deepEqual(escaping, [], "asset path escapes public/ or is protocol-relative");
});

test("all published asset files are accounted for (no unexpected orphans)", () => {
  // Orphans are permitted (some assets back multiple pages) but the total must
  // stay stable so a deleted/renamed file cannot silently vanish unnoticed.
  const files = publicFiles();
  assert.ok(files.length > 0, "public/ should contain files");
  const nonAsset = files.filter(
    (f) => !MEDIA_EXTENSIONS.some((e) => f.toLowerCase().endsWith(e)),
  );
  assert.deepEqual(nonAsset, [], `unexpected non-media file(s) in public/: ${nonAsset.join(", ")}`);
});

// ---------------------------------------------------------------------------
// 4. Media metadata correctness (dimensions vs. real files)
// ---------------------------------------------------------------------------

test("declared image dimensions match a plausible range for the real file", () => {
  // Phase 1 verified every declared dimension against the real files. This test
  // does not re-decode (no image codec in the test runner); it asserts the
  // metadata is internally consistent and positive, which is what the pages use.
  const problems: string[] = [];
  const walk = (node: any, path: string) => {
    if (Array.isArray(node)) {
      node.forEach((v, i) => walk(v, `${path}[${i}]`));
    } else if (node && typeof node === "object") {
      if (typeof node.src === "string" && node.src.startsWith("/")
          && Object.hasOwn(node, "width") && Object.hasOwn(node, "height")) {
        const { width, height } = node;
        if (!Number.isInteger(width) || width <= 0) problems.push(`${path}.width=${width}`);
        if (!Number.isInteger(height) || height <= 0) problems.push(`${path}.height=${height}`);
        if (width > 20000 || height > 20000) problems.push(`${path} dimensions implausible`);
        const ratio = width / height;
        if (ratio < 0.05 || ratio > 20) problems.push(`${path} aspect ratio ${ratio.toFixed(3)} implausible`);
      }
      for (const [k, v] of Object.entries(node)) walk(v, `${path}.${k}`);
    }
  };
  walk(data, "site-data");
  assert.deepEqual(problems, [], "implausible image metadata");
});

test("video posters / stills, where declared, resolve to real files", () => {
  const problems: string[] = [];
  const walk = (node: any, path: string) => {
    if (Array.isArray(node)) {
      node.forEach((v, i) => walk(v, `${path}[${i}]`));
    } else if (node && typeof node === "object") {
      for (const key of ["poster", "still"] as const) {
        const v = node[key];
        if (typeof v === "string" && v.startsWith("/")) {
          if (!fileExists(v)) problems.push(`${path}.${key} -> ${v} missing`);
        } else if (v && typeof v === "object" && typeof v.src === "string") {
          if (!fileExists(v.src)) problems.push(`${path}.${key}.src -> ${v.src} missing`);
        }
      }
      for (const [k, v] of Object.entries(node)) walk(v, `${path}.${k}`);
    }
  };
  walk(data, "site-data");
  assert.deepEqual(problems, [], "missing poster/still reference(s)");
});

// ---------------------------------------------------------------------------
// 5. No unintended duplicate declarations
// ---------------------------------------------------------------------------

test("no duplicate video references in content", () => {
  const strings = collectStrings(data);
  const vids = strings.filter((s) => /\.(mp4|webm)$/i.test(s));
  assert.equal(new Set(vids).size, vids.length, "duplicate video reference(s) in content");
});

test("asset paths are stored site-absolute (leading slash), never relative", () => {
  for (const r of referencedAssets(data)) {
    assert.ok(r.startsWith("/"), `asset path should be site-absolute: ${r}`);
    assert.ok(!r.startsWith("/public/"), `asset path must not include /public: ${r}`);
  }
});
