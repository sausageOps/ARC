/**
 * Shared helpers for the Phase 3 test suite.
 *
 * Design notes:
 *  - Uses only Node built-ins (`node:test`, `node:assert`, `node:fs`) so the
 *    project gains ZERO new runtime/test dependencies.
 *  - Node 22 runs TypeScript directly (type stripping), so tests are `.ts`.
 *  - Tests run against the built `.next` output where the production server is
 *    needed; callers must ensure a build exists.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const PUBLIC_DIR = join(REPO_ROOT, "public");
export const NEXT_DIR = join(REPO_ROOT, ".next");

/** Absolute path inside the repository. */
export function repoPath(...parts: string[]): string {
  return join(REPO_ROOT, ...parts);
}

/**
 * Map a site-relative asset path (e.g. "/media/images/x.webp") to its
 * on-disk location under `public/`. Returns null for non-local paths.
 */
export function publicFileFor(sitePath: string): string | null {
  if (!sitePath.startsWith("/")) return null;
  return join(PUBLIC_DIR, sitePath.slice(1));
}

export function fileExists(sitePath: string): boolean {
  const f = publicFileFor(sitePath);
  return f !== null && existsSync(f);
}

export function fileSize(sitePath: string): number {
  const f = publicFileFor(sitePath);
  if (f === null || !existsSync(f)) return -1;
  return statSync(f).size;
}

/** Read and parse the site content JSON. */
export function loadSiteData(): Record<string, any> {
  return JSON.parse(readFileSync(repoPath("src", "data", "site-data.json"), "utf8"));
}

/**
 * Recursively collect every string value in an object/array tree.
 */
export function collectStrings(node: unknown, out: string[] = []): string[] {
  if (typeof node === "string") {
    out.push(node);
  } else if (Array.isArray(node)) {
    for (const v of node) collectStrings(v, out);
  } else if (node && typeof node === "object") {
    for (const v of Object.values(node as Record<string, unknown>)) {
      collectStrings(v, out);
    }
  }
  return out;
}

/**
 * Every local asset path referenced anywhere in the site data, deduplicated.
 * Only paths that look like a file with a known media extension.
 */
export const MEDIA_EXTENSIONS = [
  // images
  ".webp", ".jpg", ".jpeg", ".png", ".avif", ".gif", ".svg",
  // video
  ".mp4", ".webm", ".mov",
  // fonts
  ".woff2", ".woff", ".ttf", ".otf",
  // site icon
  ".ico",
];

export function referencedAssets(data: unknown): string[] {
  const found = new Set<string>();
  for (const s of collectStrings(data)) {
    if (!s.startsWith("/")) continue;
    const lower = s.toLowerCase();
    if (MEDIA_EXTENSIONS.some((ext) => lower.endsWith(ext))) found.add(s);
  }
  return [...found].sort();
}

/** True for http(s) URLs — used to separate external links from local assets. */
export function isExternalUrl(value: string): boolean {
  return /^https?:\/\//i.test(value);
}

/** Wait until the given URL responds, or throw after `timeoutMs`. */
export async function waitForServer(url: string, timeoutMs = 60000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { redirect: "manual" });
      if (res.status > 0) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`server did not become ready at ${url} within ${timeoutMs}ms`);
}
