# PHASE 4 — CONFIGURATION, SEO, SECURITY HEADERS & TECHNICAL CLEANUP

**Project:** `arc-marumo-portfolio` (ARC master copy; reference `https://www.arcmarumo.com/`)
**Branch:** `arena/f6e634f8-arc` (session-pinned; no branch switch)
**Phase 4 start commit:** `763b0d0` — *"Phase 3: developer tooling, automated tests and CI"*
**Pre-change checkpoint:** **`phase4-pre-cleanup`** → `763b0d0`
**Date:** 2026-12-08
**Status:** ✅ **COMPLETE — `npm run verify` green (66 tests); awaiting approval before Phase 5**

---

## 1. Original findings

### 1.1 Protection (done before any edit)

| Item | Value |
| --- | --- |
| `HEAD` at start | `763b0d0`, working tree clean |
| `phase0-baseline` | ✅ `ac1d89b` |
| `phase1-asset-integrity` | ✅ `8b6d0ab` |
| `phase2-security-repair` | ✅ `8b2641d` |
| `phase3-tooling-and-tests` | ✅ `763b0d0` |
| New checkpoint | **`phase4-pre-cleanup`** → `763b0d0` |
| Baseline `npm run verify` | **exit 0** — 48/48 tests, 11 lint warnings, build 13/13 |

### 1.2 Confirmed defects

| # | Finding | Severity | Verified how |
| :---: | --- | :---: | --- |
| F-1 | `npm run verify` omitted `npm audit --audit-level=low`; CI ran it as a **separate** step. Phase 3 docs claimed CI "mirrors verify exactly" — **that claim was false** | MEDIUM | comparing `package.json` vs `ci.yml` |
| F-2 | `metadataBase` hardcoded to `http://localhost:3000` | HIGH | `layout.tsx:12`; canonical tags pointed at localhost |
| F-3 | **No `rel=canonical` and no `og:url` on any route** | HIGH | curl of all routes |
| F-4 | `robots.txt` → **404**, `sitemap.xml` → **404** | MEDIUM | curl |
| F-5 | **Zero security headers** (`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`, CSP all absent) | MEDIUM | curl -I |
| F-6 | `/public` assets served `Cache-Control: public, max-age=0` | MEDIUM | curl -I |
| F-7 | **404 emitted two `<meta name="robots">` tags** (`noindex` + `noindex, nofollow`) | LOW | rendered HTML |
| F-8 | `/profile` and `/news-watch` had **no `<h1>`** (`/profile` had 12 `h2`s, `/news-watch` 0 of either) | MEDIUM | rendered HTML |
| F-9 | W-01 autoprefixer gradient warning + W-02 (its webpack side effect) | LOW | cold build |
| F-10 | **65 JPEG-encoded files carrying a `.webp` extension** | MEDIUM | `sharp` magic-byte scan |
| F-11 | **91 image filenames whose `-WxH` suffix does not match actual dimensions** (0 of 91 matched) | LOW | `sharp` metadata |
| F-12 | Dead export `getAllWorkSlugs()` (byte-identical to `getWorkSlugs()`) | LOW | reference scan |

### 1.3 Findings that were **investigated and rejected**

| Claim | Audit source | Verdict |
| --- | --- | --- |
| "Phantom `FONT_VARIABLES_CLASS` — four `next/font` hashes that **do not exist in this build**" | `05_CODE_QUALITY…:77`, `09_MASTER_COPY_SCORECARD.md` LOW-01 | ❌ **FALSE.** All four classes exist in `globals.css` (lines 21/45/68/91) and are the **only** definition of `--font-neue-montreal`, `--font-mono`, `--font-display`, `--font-bit`. Those variables are consumed by **16** `var()` declarations (10 for `--font-display` alone). Removing the class silently drops Advercase/mono/NeueMontreal to `Georgia`/`monospace`. **Kept, and now documented as load-bearing.** |
| "Unused `focus` data field" | LOW-05 | ⚠️ **Not removable in this phase.** It is typed in `content.ts` and consumed by `HomeClient.tsx:164` → `TapeDeck3D.tsx:955,964` (animation). Removing it means editing 3D components, which §12 forbids. **Deferred.** |
| Stale `-WxH` filenames are "cosmetic only" | Phase 1 U-02 | ⚠️ Understated: **0 of 91** matched. Corrected this phase. |

---

## 2. Files changed

| File | Change |
| --- | --- |
| `package.json` | `verify` now includes the audit; new `audit` script |
| `.github/workflows/ci.yml` | runs `npm ci` → **`npm run verify`** only |
| `.env.example` | **new** — documents `NEXT_PUBLIC_SITE_URL` |
| `src/lib/site.ts` | **new** — central site identity + canonical URL resolution |
| `src/lib/metadata.ts` | **new** — shared per-route canonical/OG/Twitter builder |
| `src/app/robots.ts` | **new** — metadata route |
| `src/app/sitemap.ts` | **new** — metadata route from real route inventory |
| `src/app/layout.tsx` | `metadataBase` from config; identity constants imported |
| `src/app/page.tsx` | homepage canonical + og:url + og:image |
| `src/app/profile/page.tsx` | uses `pageMetadata()` |
| `src/app/news-watch/page.tsx` | uses `pageMetadata()`; adds `<h1 class="sr-only">` |
| `src/app/work/[slug]/page.tsx` | uses `pageMetadata()` |
| `src/app/not-found.tsx` | removed duplicate `robots` override |
| `src/app/globals.css` | **one declaration** — gradient syntax (line 1330) |
| `src/components/ProfileClient.tsx` | **one line** — `<h1 class="sr-only">` |
| `src/data/content.ts` | removed dead `getAllWorkSlugs()` (4 lines) |
| `src/data/site-data.json` | 156 asset paths updated (rename migration) |
| `next.config.mjs` | security headers + 3-class cache policy |
| `ASSET_MANIFEST.md` | 91 rows renamed to match reality |
| `tests/assets.test.ts` | video coverage extended (both directories) |
| `tests/phase4.test.ts` | **new** — 18 regression guards |
| `public/media/images/*` | **91 pure renames** (100% content match) |

**No component was refactored. No layout, animation or CSS structure was touched.**

---

## 3. Configuration improvements

### 3.1 Site identity centralisation — `src/lib/site.ts`

One module now owns site name, default description, OG image, contact address and the canonical origin. `layout.tsx` imports from it instead of declaring three local constants.

### 3.2 Canonical URL: no hardcoded production domain

Resolution order:

1. `NEXT_PUBLIC_SITE_URL`
2. `VERCEL_PROJECT_PRODUCTION_URL` (Vercel-provided)
3. `VERCEL_URL` (Vercel preview)
4. `http://localhost:3000` — **development fallback only**

Guards that prevent a silent localhost canonical in production:

- `isLocalhostFallback` is exported, and `robots.ts` **omits** the `Sitemap:`/`Host:` lines entirely when it is true — it never advertises `http://localhost:3000/sitemap.xml`.
- `sitemap.ts` emits a build-time `console.warn` when the URL is unset.
- `.env.example` states plainly that the URL is required in production and is **not** assumed to be `arcmarumo.com`.

Verified both ways: with `NEXT_PUBLIC_SITE_URL=https://arc-staging.example.org` the canonical became `https://arc-staging.example.org/profile` and robots/sitemap used that origin; without it, robots had no sitemap line and the sitemap used the documented dev fallback.

**No secrets are required to build** — the variable is a public URL, and the build succeeds with it unset.

---

## 4. SEO improvements

| Route | Title | Canonical | og:url | og:image | description |
| --- | --- | :---: | :---: | :---: | :---: |
| `/` | `Arc ©'26` | ✅ | ✅ | ✅ | ✅ |
| `/profile` | `Profile — Arc ©'26` | ✅ | ✅ | ✅ | ✅ |
| `/news-watch` | `News Watch — Arc ©'26` | ✅ | ✅ | ✅ | ✅ |
| `/work/remyshoots` … ×7 | `<Title> — Arc ©'26` | ✅ | ✅ | ✅ | ✅ |
| 404 | `404 — Arc ©'26` | — (correctly none) | — | — | ✅ |

All **10** titles and **10** canonicals are unique — asserted by `tests/phase4.test.ts`.

> **A regression I introduced and caught.** My first implementation put `openGraph`/`twitter` in each page's metadata. Because Next.js **replaces** rather than merges a parent's `openGraph` object, that silently **removed `og:image` from all 10 routes**. The Phase 4 test suite caught it; the shared builder now re-declares `images`, `siteName`, `type` and `card`. Verified present again on every page.

### 4.1 Descriptions

Descriptions were **not invented**. `/profile`, `/news-watch` and each project already had authored descriptions in their route files or `seoDescription` field; those strings are reused verbatim. A `?? ""` fallback was added where `seoDescription` may be absent from the type.

---

## 5. robots.txt and sitemap results

### 5.1 `robots.txt` (metadata route)

```
User-Agent: *
Allow: /

Host: <origin>            # only when NEXT_PUBLIC_SITE_URL is set
Sitemap: <origin>/sitemap.xml
```

- Allows the whole public site; **no `Disallow` at all**, so `/_next/`, `/fonts/` and `/media/` can never be blocked.
- Lists no non-public or authoring endpoints (there are none).
- Never references the original reference domain.

### 5.2 `sitemap.xml`

- **10 URLs**: `/`, `/profile`, `/news-watch` + all **7** project routes.
- Derived from `getWorkSlugs()` — the same source `generateStaticParams()` uses, so it cannot drift.
- **Excludes** `/gallery` (a 308 redirect, never 200), unknown slugs, and the 404 route.
- Parsed and validated with Python's `ElementTree`: well-formed, correct `urlset` namespace, no duplicate `<loc>`.

---

## 6. Security headers

Implemented on `/:path*`:

| Header | Value | Rationale |
| --- | --- | --- |
| `X-Content-Type-Options` | `nosniff` | Prevents MIME reinterpretation |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Standard, preserves same-origin analytics-free behaviour |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), interest-cohort=()` | Site uses none of these |
| `X-Frame-Options` | `SAMEORIGIN` | Legacy clickjacking protection; allows self-embedding |
| `Content-Security-Policy-Report-Only` | see below | **Report-only** — cannot be browser-verified here |

### 6.1 CSP — derived from actual requirements

```
default-src 'self'; script-src 'self' 'unsafe-inline';
style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:;
font-src 'self'; media-src 'self'; worker-src 'self' blob:;
connect-src 'self'; object-src 'none'; base-uri 'self';
form-action 'self'; frame-ancestors 'none'
```

| Requirement | Evidence | Directive |
| --- | --- | --- |
| Next.js inline bootstrap + RSC flight scripts | `_next` inline `<script>` | `script-src 'unsafe-inline'` |
| Inline `<script>` B&W boot | `layout.tsx:102` `dangerouslySetInnerHTML` | same |
| `canvas.toDataURL()` texture | `src/lib/bend.ts:85` | `img-src data:` |
| WebGL / three.js | `@react-three/fiber` `<Canvas>` renders to canvas | (no extra origin needed) |
| Same-origin video | `<video>`/`<source>` on `/media/videos` | `media-src 'self'` |
| Local woff2 fonts | `/fonts/*.preload` | `font-src 'self'` |
| Optimiser `blob:` responses | `/_next/image` | `img-src blob:`, `worker-src blob:` |

**`unsafe-eval` is NOT granted** — `grep -rnE "\beval\(|new Function\("` over `src/` returns nothing. Asserted by test.

### 6.2 Deferred restrictions

- **CSP promotion to enforcing** — needs a real browser to confirm no shader/worker violation. **Phase 7.**
- **HSTS** — deliberately **not set**. HSTS is host-scoped and effectively irreversible for its `max-age`; enabling it before an HTTPS production domain is confirmed would be reckless. **Deferred until a domain is chosen.**

---

## 7. Cache policies

Three distinct classes, tested over HTTP:

| Class | Paths | Header | Why |
| --- | --- | --- | --- |
| Fingerprinted build output | `/_next/static/*` | `public, max-age=31536000, immutable` | Content-addressed by Next; **left as-is** |
| Stable-name assets | `/brand`, `/fonts`, `/about`, `/certificates`, `/media`, `/work`, root icons/og | `public, max-age=86400, stale-while-revalidate=604800` | Filenames don't change when contents do — **deliberately NOT immutable** |
| Optimiser output | `/_next/image` | `public, max-age=31536000, immutable` | Derived from immutable source + fixed query |
| HTML | any `Accept: text/html` | `public, max-age=0, must-revalidate` | Never serve stale deployment metadata |

The brief's warning — *"do not blindly apply immutable caching to every public asset"* — is the reason class 2 is 1 day + SWR rather than immutable: `logo-rule.svg` keeps its name forever, so `immutable` would pin a stale logo across redeploys.

**Preserved:** image optimisation (AVIF/WebP/JPEG negotiation all still 200 with correct `Content-Type`), video seeking (`206 Partial Content`, `Accept-Ranges: bytes`, `Content-Range` correct), font loading (`font/woff2`, all four 200), and dev behaviour.

---

## 8. Accessibility improvements

| Route | Before | After |
| --- | --- | --- |
| `/` | 1 `h1` (`vhs-caption-name`) | unchanged ✅ |
| `/work/*` | 1 `h1` (`pj-headline`) | unchanged ✅ |
| `/profile` | **0 `h1`**, 12 `h2` | **1 `h1`** (`sr-only` "Profile") ✅ |
| `/news-watch` | **0 `h1`**, 0 `h2` | **1 `h1`** (`sr-only` "News Watch") ✅ |
| 404 | 1 `h1` | unchanged ✅ |

- Both new headings use the **existing** `.sr-only` utility — no new CSS, no visual change, no duplicate visible heading.
- **Visual composition preserved:** `/profile`'s design is a run of `[bracketed]` credit columns (`h2`), and `/news-watch`'s title is drawn **inside the WebGL canvas**, which assistive technology cannot read. A visible `<h1>` in either place would have changed the composition or duplicated text.
- Existing `h2`/`h3` hierarchy untouched.
- **Alt text:** no alt attributes were changed. Decorative images already use `alt=""` (e.g. `logo-rule.svg`); existing descriptive alts were left alone. **No descriptions were invented for images whose subject is unknown.**
- Interactive naming spot-checked: the B&W toggle exposes `role="switch"` + `aria-checked`, nav links are text-labelled, the loader has `role="status"`.

---

## 9. Removed dead configuration

| Item | Decision | Evidence |
| --- | --- | --- |
| `getAllWorkSlugs()` | ✅ **removed** | Byte-identical to `getWorkSlugs()`; **zero** references in `src/`, `tests/`, config |
| Duplicate robots meta on 404 | ✅ **fixed** | Removing the page-level `robots` override leaves Next's automatic `noindex` — exactly one tag, verified on `/nope` and `/work/nope` |
| `FONT_VARIABLES_CLASS` | ❌ **kept** | **Load-bearing** — see §1.3 |
| `focus` field | ⏸ **deferred** | Consumed by 3D components; out of scope |
| `export` on `shellMaps`/`floorTexture`/… | ❌ **kept** | All used internally; `export` is merely unnecessary, not dead |

**Local fonts still load** through their real `@font-face` definitions — verified in the emitted CSS after the changes: 8 `@font-face` blocks, all four `--font-*` variables defined once and consumed 1/4/10/1 times, body still carrying all four variable classes.

---

## 10. Gradient warning correction

**W-01**, `globals.css:1330`, `.vhs-crt:after`:

```diff
- background: radial-gradient(75% 70%, #0000 55%, #0000008c 100%);
+ background: radial-gradient(75% 70% at 50% 50%, #0000 55%, #0000008c 100%);
```

- **Shape:** ellipse (unchanged) · **Size:** 75% 70% (unchanged) · **Position:** centred (unchanged) · **Stops:** `#0000 55%`, `#0000008c 100%` (unchanged).
- Old syntax is **invalid per spec** (a `<size>` needs a shape or an explicit `at`), which is why autoprefixer complained.
- **W-01: gone.** **W-02: also gone** — it was only the webpack cache choking on W-01's `Warning` object. Cold build now reports `✓ Compiled successfully`.
- **A real latent bug was found here.** The pre-change build emitted `#0000 **0**` — the `55%` stop was **mangled to `0`**, changing where the CRT vignette begins. The fixed build emits `#0000 55%`, i.e. the author's actual value. The complete emitted-CSS diff is exactly two edits (` at 50% 50%` inserted, `0` → `55%`); nothing else in 48,274 bytes changed.

---

## 11. JPEG-to-JPG filename corrections

All **65** mislabelled files were individually verified with `sharp` (magic bytes, not extension), then renamed `.webp` → `.jpg`.

| Check | Result |
| --- | --- |
| Files identified | **65** |
| Collisions | **0** |
| Files with no reference | **0** |
| References found | 65 in `site-data.json`, 65 in `ASSET_MANIFEST.md` |
| Dynamic / templated paths | **none** (no `basename`/template construction anywhere in `src/`) |
| Renamed | **65** |
| **Bytes preserved** | ✅ **65/65 sha256-identical** |
| Re-encoded | ❌ none — no recompression, no quality change |
| Old paths remaining | **0** |

**No filename collisions existed and no reference was unresolved, so every rename was safe to apply.**

---

## 12. Stale filename investigation

The Phase 1 register described `-WxH` suffixes as "cosmetic". Measurement found **0 of 91** matched their real dimensions, so this phase corrected them.

| Check | Result |
| --- | --- |
| Images with a `-WxH` suffix | **91** |
| Name matched actual dimensions | **0** |
| Collisions / no-op / unresolved | **0 / 0 / 0** |
| Renamed | **91** |
| Bytes preserved | ✅ **91/91 sha256-identical** |
| After | ✅ **91/91 names now match actual dimensions** |

**Basename identity preserved**: the content hash prefix was kept, so each file remains traceable to its migrated source. Only the numeric suffix was rewritten. Extension migrations and dimension corrections were applied as **two separate passes** so the first could be verified before the second ran.

---

## 13. Asset reference migration

| Check | Result |
| --- | --- |
| References updated in `site-data.json` | **125** |
| References updated in `ASSET_MANIFEST.md` | **130** |
| Total replacements | **255** |
| `site-data.json` still valid JSON | ✅ |
| Data references resolve | ✅ **148/148** |
| Videos resolve | ✅ **23/23** (19 reels + 4 project clips) |
| Extensions vs real format | ✅ **0 mismatches** across 143 images |
| Optimiser on renamed `.jpg` | ✅ `200 image/avif` |

---

## 14. Security and build results

| Check | Baseline (Phase 3) | Phase 4 |
| --- | --- | --- |
| `npm audit --audit-level=low` | exit 0 (**not in verify**) | ✅ **in `verify`**, exit 0 |
| Vulnerabilities | 0 | ✅ **0** |
| Security headers | **none** | ✅ 5 + CSP report-only |
| HSTS | absent | **deliberately still absent** (§6.2) |

### 14.1 §1.1 reconciliation — one shared gate

```
verify = npm run audit && npm run typecheck && npm run typecheck:tests
         && npm run lint && npm run build && npm run test
```

CI is now exactly two steps: `npm ci`, then `npm run verify`. The audit appears **once**, in the shared script, so local and CI cannot drift.

**Proof the gate is real:** `npm audit --audit-level=low` returns **exit 1** on a deliberately vulnerable tree (`postcss@8.4.31`, "1 high severity vulnerability") and **exit 0** on this one.

**I also corrected the Phase 3 documentation**, which had claimed CI and `verify` were identical when they were not.

> **Remote Actions status: NOT VERIFIED.** A `ci.yml` is committed and its YAML parses, but **no GitHub Actions run has been observed**, so it is not reported as verified.

---

## 15. Regression results

```
$ npm run verify
✓ audit           0 vulnerabilities                        exit 0
✓ typecheck       tsc --noEmit                             exit 0
✓ typecheck:tests tsc -p tsconfig.test.json                exit 0
✓ lint            eslint .                0 errors, 11 warnings
✓ build           next build              13/13, ✓ Compiled successfully
✓ test            node --test                            66/66 pass
                                                  VERIFY EXIT: 0
```

| Check | Result |
| --- | --- |
| 10 visitor routes | ✅ **10/10 → 200** |
| `/gallery` | ✅ **308 → /news-watch** |
| 404s (`/work`, `/work/nope`, `/studio`, `/nope`) | ✅ all 404 |
| Data references | ✅ **148/148** |
| Project routes | ✅ **7/7** |
| Videos | ✅ **23/23** references resolve |
| Local fonts | ✅ **4/4** `200 font/woff2` |
| Image optimiser | ✅ AVIF 56,721 B / WebP 77,022 B / JPEG 129,920 B at w=1080 |
| Video seeking | ✅ `206` + `Content-Range: bytes 1000-2000/1537932` |
| Response headers | ✅ verified per class (§7) |
| robots.txt / sitemap.xml | ✅ 200, valid, 10 routes |
| `public/` files | ✅ **182** |
| `public/` bytes | ✅ **108,604,189** — unchanged |
| Image bytes modified | ✅ **0** (91 pure `R100` renames) |
| CSS change | ✅ gradient declaration only (2 edits in 48,274 bytes) |
| Dead-code removal | ✅ `getAllWorkSlugs` only |

**Test suite grew 48 → 66** (18 new Phase 4 guards covering robots, sitemap, headers, cache classes, SEO uniqueness, single-`h1`, single-robots, and asset-format correctness).

---

## 16. Remaining issues

| ID | Item | Status |
| --- | --- | --- |
| R-01 | **CSP is report-only, unverified** | Needs a browser; promote in **Phase 7** |
| R-02 | **HSTS not enabled** | Requires a known HTTPS production domain; currently unknown, so not configured |
| R-03 | `NEXT_PUBLIC_SITE_URL` unset in this environment | Canonicals resolve to `localhost:3000` **locally only**; robots correctly declines to advertise it. **Must be set at deploy time** |
| R-04 | `focus` field still unused in data | Deferred — removal touches 3D components (§12) |
| R-05 | `export` keywords on 5 internally-used `ClearTape` functions | Harmless; left to avoid churn |
| R-06 | 11 `no-img-element` lint warnings | Intentional raw `<img>` for `srcSet` control |
| R-07 | Stale `-WxH` in **filenames of non-image** assets: none found | — |
| R-08 | Remote GitHub Actions run | **Not verified** (§14.1) |
| R-09 | Audit docs (LOW-01) still assert the font classes are phantom | Corrected in this report and the phase log; the older audit documents are left as historical artefacts with a pointer |

---

## 17. Browser verification limitations

**No browser engine is available in this environment.** Therefore:

- **NOT VERIFIED (UNVERIFIED):** rendered appearance of the CRT vignette after the gradient fix, layout, CSS composition, animations, Three.js/WebGL scenes, gallery behaviour, responsive behaviour at any viewport, and console/CSP violations under real WebGL.
- What **was** verified for the gradient: the emitted CSS declaration parses, contains the author's original values, and differs from the previous build in exactly two edits. That is a **source-level** guarantee, not a visual one.
- The CSP is **report-only** precisely because real WebGL/shader behaviour cannot be observed here; enforcing it blind could break the 3D scenes.
- **No screenshot comparison is claimed.**
- Browser-based visual and functional verification remains scheduled for **Phase 7**.

---

## 18. Independence

**No original-host dependency was introduced.** No remote images (`remotePatterns: []` unchanged), no CDN, no analytics, no iframe, no external font service. `robots.txt` and `sitemap.xml` reference only the configured deployment origin — never `arcmarumo.com`. The site still runs fully offline once built.

---

## 19. Verdict

**Phase 4 objectives: MET.** The master copy is cleaner, more secure, more accessible, better configured and more independent, **without changing its design or behaviour**:

- one shared verification gate that genuinely includes the audit
- configurable canonical URL with a hard guard against localhost leaking into production metadata
- unique titles, canonicals, `og:url` and `og:image` on all 10 routes
- working `robots.txt` and a validated 10-route `sitemap.xml`
- five security headers plus a requirements-derived, report-only CSP
- a three-class cache policy that keeps stable-name assets revalidatable
- exactly one `h1` on every visitor page
- W-01 **and** W-02 eliminated, plus a latent gradient-stop bug fixed
- 65 mislabelled extensions and 91 stale dimension names corrected as **100% pure renames** — zero image bytes altered

**Honest caveats:** the CSP is unverified and report-only; HSTS is deliberately deferred; `NEXT_PUBLIC_SITE_URL` must be set at deploy time; the Actions workflow has not been observed running; and **all visual behaviour remains UNVERIFIED** until Phase 7.

**Awaiting approval before Phase 5 (CSS architecture improvement). No Phase 5 work has begun.**
