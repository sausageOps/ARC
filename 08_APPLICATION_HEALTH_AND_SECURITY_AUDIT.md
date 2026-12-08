# 08 — Application Health, Build and Security Audit

All commands below were run read-only. The production build was executed **in a throwaway copy at
`/tmp/auditbuild`** (tracked files copied via `git ls-files`, `node_modules` symlinked) so that the
project's own `.next/` and the running preview were not disturbed. No dependency was installed, upgraded
or removed; the only install performed in this whole audit was the pre-existing `npm ci` from the locked
tree, executed in the previous turn *before* this audit began.

---

## 1. Development server health

| Check | Result |
| --- | --- |
| Start command | `npm run dev` → `next dev --hostname 0.0.0.0 --port 3000` |
| Ready time | **1,437 ms** |
| Bind address | `0.0.0.0:3000` ✓ (preview-safe) |
| E2B preview origin accepted | ✅ request with `Host: 3000-abc.e2b.app` → **200**, no origin rejection |
| Route responses | `/` 200 (30,204 B), `/profile` 200 (50,783 B), `/news-watch` 200 (49,387 B), 7× `/work/*` 200 (45,828–91,808 B) |
| `/gallery` | 308 → `/news-watch` |
| Unknown route | 404 custom page (25,183 B) |
| Missing asset | 404 (correct, not an HTML page masquerading as 200) |
| Request latency | 0.08–0.25 s per route on warm dev server |
| Runtime exceptions in server log | **none** |
| Warnings in server log | autoprefixer gradient warning; webpack `Skipped not serializable cache item … No serializer registered for Warning` (a direct consequence of the autoprefixer warning; harmless, dev-only) |

---

## 2. Production build

```
next build  →  ✓ Compiled successfully in 10.0s
                ✓ Generating static pages (13/13)
                exit code 0
```

| Route | Type | Size | First Load JS |
| --- | :---: | ---: | ---: |
| `/` | ○ Static | 4.65 kB | 116 kB |
| `/_not-found` | ○ Static | 123 B | 103 kB |
| `/news-watch` | ○ Static | 1.2 kB | 122 kB |
| `/profile` | ○ Static | 9.96 kB | 121 kB |
| `/work/[slug]` (7 paths) | ● SSG | 5.32 kB | 126 kB |
| **Shared by all** | | | **102 kB** |

| Artifact | Size |
| --- | ---: |
| Total JS in `.next/static` | 1.8 MB |
| Largest chunks | 364 kB, 323 kB (Three.js scenes, lazily loaded), 214 kB framework, 170 kB, 169 kB |
| CSS | 48,341 B raw → **10,863 B gzipped** |
| gzip transport | ✅ `Content-Encoding: gzip` confirmed on CSS |

**Build warnings (1 real, 2 cosmetic):**

1. ⚠️ **`autoprefixer`: "Gradient has outdated direction syntax. New syntax is like 'closest-side at 0 0' instead of '0 0, closest-side'."** — `src/app/globals.css:1330`. A legacy gradient syntax survives in one rule. Rendering still occurs, but autoprefixer emits no vendor prefixes for it and the declaration may be ignored by stricter browsers. **LOW**, single-line fix.
2. ⚠️ webpack cache-serialisation warning — a *side effect of warning 1* (a Warning object cannot be cached). Disappears when warning 1 is fixed.
3. ℹ️ Next.js 15 deprecation notice for `next lint` (see §4).

---

## 3. Production server verification

Started with `npx next start --hostname 0.0.0.0 --port 3100` (from `/tmp/auditbuild`), then stopped.

| Route | Result |
| --- | --- |
| `/` | 200 (19,773 B — compressed/prerendered output) |
| `/profile` | 200 (40,551 B) |
| `/news-watch` | 200 (30,442 B) |
| `/work/depthfirst` | 200 (64,867 B) |
| `/work/pollen` | 200 (38,758 B) |
| `/gallery` | 308 |
| `/nope` | 404 (13,077 B) |

Ready in 320 ms. **The production build is fully functional**, not just compilable.

---

## 4. Tooling and validation scripts

| Command | Result |
| --- | --- |
| `npx tsc --noEmit` | ✅ **exit 0, zero errors** under `strict: true` |
| `npm run build` | ✅ exit 0 |
| `npm run start` | ✅ works |
| `npm run dev` | ✅ works |
| **`npm run lint`** | ❌ **BROKEN** — prints `next lint` deprecation notice, then `? How would you like to configure ESLint?` and **exits 1** waiting for a TTY choice. No `.eslintrc*`, no `eslint.config.*`, no ESLint dependency installed. |

A documented npm script that cannot run non-interactively is a real defect for CI or for any future
maintainer. **MEDIUM.**

There are **no automated tests** anywhere: no test runner in `devDependencies`, no `*.test.*`/`*.spec.*`
files, no `__tests__` directory, no CI configuration.

---

## 5. Security vulnerability audit (non-fixing)

`npm audit` was run without `fix`.

```
info 0 · low 0 · moderate 1 · high 2 · critical 0 · total 3
```

| Package | Severity | Direct? | Installed | Advisory range | Path | Production or dev impact |
| --- | --- | :---: | --- | --- | --- | --- |
| `sharp` | **HIGH** | **direct** | 0.34.5 | `<0.35.0`, `<0.35.4`, further (audit reports `≤0.35.5-rc.1`) | `node_modules/sharp` (+ `@img/sharp-libvips-linux-x64`, musl variant) | **Build/runtime image pipeline.** Advisories: inherited **libvips** CVEs (CVE-2026-33327/33328/35590/35591), **libheif** issues (GHSA-g89c-p67h-r497, GHSA-2jg2-4ch7-h545), **librsvg** CVE-2026-96889 |
| `postcss` | **HIGH** | transitive (via `next`) | bundled | `≤8.5.22` | `node_modules/postcss` | Build-time CSS processing. Advisory GHSA-qx2v-qp2m-jg93 (XSS via unescaped `</style>`) is rated *moderate* by the source; `npm audit` escalates it through `next` |
| `next` | MODERATE | **direct** | 15.5.29 | `9.3.4-canary.0 – 16.3.0-preview.10` | `node_modules/next` | **Runtime framework.** Reported *via* `postcss` (transitive inheritance). No separate Next.js CVE is listed in this tree |

### Practical exploitability assessment for *this* site

- **`sharp`**: only used to re-encode images that already exist in `public/`. The attack surface in the
  advisories is processing of **attacker-supplied** image files (malicious HEIF/SVG/etc.). This site
  accepts **no uploads** and has **no user input**. Real risk is therefore **near-zero at runtime**, but
  the packages are flagged and the advisories are real. Upgrading `sharp` to ≥0.35.4/0.35.6 is the
  remediation and is a minor-version bump.
- **`postcss`**: build-time only; not shipped to browsers.
- **`next`**: flagged only through `postcss`. **Note:** the reported range spans up to
  `16.3.0-preview.10`, meaning npm's advisory range is unusually broad; upgrading to
  `next@16.5.1` (latest) would clear it but is a **major** upgrade and must not be done inside this audit.

**No critical vulnerabilities. No credentials or secrets in the repo. No suspicious or typosquatted
packages (54 installed packages, all attributable).**

---

## 6. Dependency health

| Check | Result |
| --- | --- |
| Declared vs installed alignment | ✅ coherent; `package.json` uses carets, lockfile pins 78 entries |
| Installed packages | 54 |
| Duplicate/deprecated top-level packages | none; nested `react@19.3.1` etc. appear multiple times in `npm ls --all` because of R3F's peer tree, not conflicting versions |
| Outdated (major behind) | `next` 15.5.29 → 16.5.1 · `three` 0.176 → 0.187 · `@types/three` 0.176 → 0.187 · `sharp` 0.34.5 → 0.35.6 · `typescript` 5.9.3 → 7.0.2 · `@types/node` 22 → 26 |
| Missing peer dependencies | ✅ none reported by `npm ls` |
| Lockfile present and committed | ✅ `package-lock.json` (v3) |
| Reproducible install | ✅ `npm ci` succeeded (50 packages, 12 s) |

Being behind latest **is not a defect** for a master copy: pinning is correct. It matters only because the
`sharp` advisory is inside the pinned version.

---

## 7. Assets and performance health

| Check | Result |
| --- | --- |
| `public/` payload | **103.6 MiB / 182 files** (correctly reported by README) |
| Largest source image | 5.0 MB PNG (`2926d0…-1392x893.png`) |
| 4 images 4–5 MB | `2926…png`, `71f2…png`, `3b67…png`, `2406…png` — all PNG, all reachable through `next/image` |
| Image optimisation | ✅ `/_next/image` responds 200 and returns `image/jpeg` (17,549 B for a 74 kB source); AVIF/WebP formats configured |
| Video delivery | ✅ range requests (206), `preload="metadata"` avoids full pre-download |
| Font delivery | ✅ two preloaded with `crossOrigin`, `font-display: swap` |
| CSS | gzip ✅ |
| JS | code-split; 3D deferred until after first paint (`afterFirstPaint` with 4 s fallback) |
| **Static asset caching** | ⚠️ `Cache-Control: public, max-age=0` on `/brand/tv-glass.webp`, fonts **and MP4s** in production. No `immutable`/long `max-age` policy. Repeat visits re-validate every asset (ETag present, so 304s, but no local caching). **MEDIUM** performance issue given 103.6 MiB of assets. |
| HTML caching | `s-maxage=31536000` on prerendered HTML — reasonable |
| Compression | gzip confirmed (no Brotli observed) |

**Layout shift / overflow / rendering performance:** **UNVERIFIED** — requires a browser engine, which
this environment does not have. I did not invent Core Web Vitals numbers.

---

## 8. Responsive health

**Status: UNVERIFIED.** Testing at 320/360/375/390/414/430 · 650/768/820/1024 · 1280/1440/1600/1920 px
requires a rendering engine. There is no headless browser, Playwright, Puppeteer or WebKit available, and
browser binaries cannot be downloaded from this sandbox (egress limited to the npm registry, PyPI, GitHub
and the reference origin is itself unreachable).

Static evidence that responsive work exists: coherent breakpoints at 700/1024 px, `hover`-gated effects,
`prefers-reduced-motion` blocks, mobile-specific assets (`tv-glass-960.avif` for ≤700 px), a mobile
`/news-watch` → `/` redirect, and 20+ `overflow: hidden` rules.

The repo's claim of **"0 horizontal overflows across all 14 viewports"** could not be reproduced.

---

## 9. Security headers and server configuration

| Header | Status |
| --- | --- |
| `X-Powered-By` | ✅ **absent** (`poweredByHeader: false`) |
| `Content-Security-Policy` | ❌ absent |
| `X-Content-Type-Options: nosniff` | ❌ absent |
| `Referrer-Policy` | ❌ absent |
| `Permissions-Policy` | ❌ absent |
| `Strict-Transport-Security` | ❌ absent |
| `X-Frame-Options` / `frame-ancestors` | ❌ absent |
| HTTPS/TLS | out of scope (deployment concern) |

**Assessment: acceptable-with-caveats.** This is a static, read-only, no-auth, no-form, no-cookie site with
no third-party scripts and no user input, so the missing headers are not an exploitable hole — the classic
reasons for CSP/HSTS are largely absent. Emitting `nosniff` and `Referrer-Policy` plus a `frame-ancestors`
policy would be cheap hardening (clickjacking is the only realistic vector: the site *can* be framed).
**LOW–MEDIUM**, not a blocker.

`allowedDevOrigins: ["*.e2b.app", "localhost", "127.0.0.1"]` is dev-only and is what makes the sandboxed
preview work; harmless in production.

---

## 10. Repository hygiene

| Item | Status |
| --- | --- |
| `.gitignore` | ❌ **absent**. A `git add .` would stage `node_modules/` (54 packages), `.next/` and `tsconfig.tsbuildinfo` |
| Tracked files | 232 (source + docs + `public/`) — appropriate |
| Build output committed | ✅ no |
| Secrets committed | ✅ none |
| `robots.txt` / `sitemap.xml` | ❌ absent |
| `favicon.ico`, `icon.svg`, `apple-icon.png`, `og.jpg` | ✅ present and referenced |

---

## 11. Defect register from this phase

| ID | Severity | Finding |
| --- | --- | --- |
| H-01 | **MEDIUM** | `npm run lint` cannot run (no ESLint config; interactive prompt; exit 1) |
| H-02 | **MEDIUM** | Static assets served with `Cache-Control: public, max-age=0` — no long-lived caching for 103.6 MiB of media |
| H-03 | **MEDIUM** | 3 npm advisories: `sharp` HIGH (direct), `postcss` HIGH (transitive), `next` MODERATE (via postcss) |
| H-04 | MEDIUM | No automated tests at all |
| H-05 | LOW–MEDIUM | Missing security headers (CSP, nosniff, Referrer-Policy, frame-ancestors) |
| H-06 | LOW | autoprefixer gradient-syntax warning at `globals.css:1330` (+ its webpack cache side-warning) |
| H-07 | LOW | `.gitignore` missing |
| H-08 | LOW | `robots.txt` / `sitemap.xml` absent |
| H-09 | LOW | 404 renders duplicate `<meta name="robots">` |
| H-10 | LOW | Lead image weight: four 4–5 MB PNGs in `public/` |
| H-11 | **UNKNOWN** | Responsive behaviour at all 14 requested viewports — untestable here |
| H-12 | **UNKNOWN** | Runtime console errors, hydration warnings and memory behaviour in a real browser — untestable here |

---

## 12. Phase score

**Build and runtime health: 88/100** — builds clean, runs in dev and production, every route correct,
strict types pass, code-split, gzip, image optimisation working, zero runtime exceptions observed.

**Security posture: 72/100** — no critical/high exploitable surface, no secrets, no user input, but three
advisories (one direct HIGH in `sharp`), no security headers, and no framing protection.

Combined phase score: **82/100.**
