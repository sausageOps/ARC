# 01 — Codebase Structure Audit

**Audit date:** 2026-12-08
**Audited commit:** `a3b2f87` ("Upload website") on branch `arena/f6e634f8-arc`
**Audit mode:** Read-only forensic inspection. No tracked implementation file was modified.

> **Scope note.** Every statement below was produced by reading the actual files, running the actual
> commands and querying the actual running server. Where a claim could not be verified it is marked
> **UNVERIFIED**. Two hard environmental limits apply to this whole audit and are restated in report 06:
> no browser engine is installed in the audit sandbox, and the reference origin `www.arcmarumo.com`
> is not reachable from it.

---

## 1. Stack identification

| Property | Value | Evidence |
| --- | --- | --- |
| Framework | Next.js **15.5.29** (App Router) | build output header; `package.json` declares `^15.3.1`, resolved 15.5.29 |
| UI runtime | React **19.3.1** / react-dom 19.3.1 | `npm ls --depth=0` |
| 3D runtime | three **0.176.0** + `@react-three/fiber` **9.8.2** | `package.json`; `npm ls` |
| Language | TypeScript **5.9.3**, `strict: true`, `noEmit: true` | `tsconfig.json` |
| Runtime | Node **22.22.3** | `node -v` |
| Package manager | npm **10.9.8**, lockfileVersion **3**, 78 lock entries | `package-lock.json` |
| Build system | Next.js/webpack (`next build`), PostCSS + autoprefixer + css-loader | build log |
| Styling | One global stylesheet, plain CSS (no CSS Modules, no Tailwind, no CSS-in-JS) | `find src -name '*.module.css'` → none |
| Image pipeline | `next/image` + local `sharp` 0.34.5 | 2 `next/image` imports; optimizer responds 200 |
| Content store | Local typed JSON: `src/data/site-data.json` (1,983 lines) + `src/data/content.ts` (155 lines) | files |

### Size metrics (measured)

| Area | Lines |
| --- | ---: |
| All `src/**/*.ts(x)` | **9,261** |
| `src/components` (24 files) | 7,734 |
| `src/app` route files (6) | 307 |
| `src/lib` (8 files) | 986 |
| `src/data` (TS + JSON) | 2,138 |
| `src/app/globals.css` | **2,761** |
| Tracked files (git) | 232 |

---

## 2. Application entry points

| Entry point | File | Role |
| --- | --- | --- |
| Root layout | `src/app/layout.tsx` | `<html>`/`<body>`, metadata, font preloads, B&W boot script, `ViewTransitions` |
| Home route | `src/app/page.tsx` (7 lines) | Server component → `HomeClient` |
| Case study route | `src/app/work/[slug]/page.tsx` | SSG via `generateStaticParams`, `dynamicParams = false` |
| Profile route | `src/app/profile/page.tsx` | Static → `ProfileClient` |
| News Watch route | `src/app/news-watch/page.tsx` | Static → `NewsWatchClient` + ticker |
| 404 | `src/app/not-found.tsx` | Custom CRT 404 |
| Config | `next.config.mjs` | redirect `/gallery` → `/news-watch`, `allowedDevOrigins`, `images.remotePatterns: []` |

Clean separation: **all four routes are thin server components** (7–57 lines each) that fetch typed data
from `src/data/content.ts` and hand it to a single client component. There is no business logic in the
route layer.

---

## 3. Routing architecture

- App Router, file-system routing, **no route groups**, **no parallel/intercepting routes**.
- One dynamic segment: `/work/[slug]` with `generateStaticParams()` over the 7 keys of `siteData.work`
  and `dynamicParams = false` (unknown slugs 404 rather than render dynamically).
- One config-level redirect (`/gallery` → `/news-watch`, permanent 308).
- `/work` (index) is deliberately absent → 404. `/studio` is deliberately absent → 404 (documented as
  the omitted CMS authoring route).
- All routes verified live: 10 routes return **200**; `/gallery` returns **308**; unknown → **404**.

**Verdict:** coherent, minimal and idiomatic. No routing anti-patterns found.

---

## 4. Component architecture

24 components. Classification below is based on reading each file, not on filename:

| Component | Lines | Classification | Notes |
| --- | ---: | --- | --- |
| `three/ClearTape.tsx` | 1,253 | **Fully implemented, monolithic** | Procedural cassette geometry, materials, animations in one module |
| `three/NewsWatchScene3D.tsx` | 1,111 | **Fully implemented, monolithic** | Globe, 68 cards, banner cylinders, camera rig |
| `three/TapeDeck3D.tsx` | 1,091 | **Fully implemented, monolithic** | Curved tape deck, hover pull, spring physics |
| `ProfileClient.tsx` | 1,076 | **Fully implemented, monolithic** | Credits reel + sleeve spin + cloth certificates + cassette eject |
| `ProjectClient.tsx` | 648 | Fully implemented, large | Slides, editorial sections, next-tape link |
| `FlatDeck.tsx` | 415 | Fully implemented | **Fallback** carousel for software/no-GPU clients — actively used |
| `HomeClient.tsx` | 412 | Fully implemented | Mode selection (`3d` / `flat`), HUD, clock, B&W toggle |
| `ZoomLightbox.tsx` | 307 | Fully implemented | FLIP zoom, keyboard, focus handling |
| `VhsPrimitives.tsx` | 262 | Fully implemented | Shared `TvGlass`, `CrtLines`, `Grain` |
| `NotFoundClient.tsx` | 251 | Fully implemented | Snow canvas, spring 404, SMPTE easter egg |
| `NewsWatchClient.tsx` | 144 | Fully implemented | Desktop media query gate + 3D/fallback + error boundary |
| `ProjectChrome.tsx` | 142 | Fully implemented | Shared header/nav/footer chrome |
| `CursorCaption.tsx` | 133 | Fully implemented | Custom cursor caption |
| `three/TapeStudioEnv.tsx` | 125 | Fully implemented | PMREM environment |
| `three/BentPostProcess.tsx` | 108 | Fully implemented | Barrel-distortion post shader |
| `three/SafeLoaders.ts` | 79 | Fully implemented | Texture/image fallbacks + idle queue |
| `ViewTransitions.tsx` | 81 | Fully implemented | View Transitions API hook |
| `three/SleeveTapeCanvas.tsx` | 83 | Fully implemented | Standalone sleeve canvas |
| `VhsLoader.tsx` | 71 | Fully implemented | Boot loader |
| `MediaLoad.tsx` | 21 | Fully implemented | Tiny media-loading helper |

- **Unused components: 0.** Every component is imported by a route or by another component.
- **Duplicated components: 0.** No near-duplicate files found.
- **Broken components: 0** observed statically. `tsc --noEmit` passes under `strict`.
- **Dependency on external resources: 0** components (see report 07).
- **Difficult to maintain: 5** files exceed 600 lines and are flagged in report 05.

The **3D/2D pairing is a genuine architectural feature, not a stub**: `HomeClient` chooses
`TapeDeck3D` or `FlatDeck` from `can3D()` in `src/lib/gpu.ts`, and `NewsWatchClient` wraps the 3D scene
in a `SceneFallbackBoundary` error boundary that renders `/brand/news-watch-still.webp` on failure.
`SafeLoaders` additionally substitutes blank textures rather than throwing when a picture fails.

---

## 5. Rendering architecture

- **Default: Server Components.** Only files with `"use client"` ship JS. `src/app/*/page.tsx` and
  `layout.tsx` are server components; each renders exactly one `*Client` island.
- **Static generation:** all routes prerender. Build reports `○ (Static)` for `/`, `/profile`,
  `/news-watch`, `/_not-found` and `● (SSG)` for `/work/[slug]` (7 paths) — **13 pages total**.
- **Progressive enhancement:** server HTML contains the real content (verified: `RemyShoots`,
  `multi-disciplinary`, `Series B`, `DepthFirst`, `Rumor` all present in raw HTML responses).
- **Code splitting:** all five heavyweight modules are loaded with `next/dynamic` +
  `ssr: false` (`TapeDeck3D`, `FlatDeck`, `NewsWatchScene3D`, `SleeveTapeCanvas` ×2). Three.js lands in
  lazy chunks (`e2199098…js` 364 kB, `8b83252a…js` 323 kB), **not** in the 102 kB shared entry bundle.
- **Hydration guards:** `useSyncExternalStore` with a server snapshot is used for clock, site timer,
  device name and transition state — avoiding hydration mismatches rather than suppressing them.

---

## 6. Styling architecture

| Property | Measured |
| --- | --- |
| Stylesheet | `src/app/globals.css`, **2,761 lines**, single global file |
| CSS comments / section markers | **0** |
| Rules | ~340 rule blocks, ~463 selector heads |
| Custom property definitions | 57 (`--bg`, `--brand`, `--light`, `--gray-100/200`, `--body`, `--foot`, `--label`, `--edge`, 4 font stacks, 4 fallback metrics, plus decorative channel vars) |
| `var(--…)` uses | 428 |
| Hardcoded hex colours | 147 occurrences / **59 distinct** |
| `!important` | 1 |
| `@keyframes` | 23 |
| `@media` blocks | 9 combinations (700 / 900 / 1024 / 701–1024 / 1025 px; `hover`, `prefers-reduced-motion`) |
| `@media (prefers-reduced-motion: reduce)` | 6 blocks + 10 JS call sites |
| External `@import` / remote `url()` | **none** — all `url()` are `/fonts/*` or `/brand/*` |

Design tokens exist but are **thin**: colours (`#111`, `#ff3131`, `#fcf8ef`) and the two type scales are
tokenised; spacing, borders, radii, shadows, z-index and the ~59 distinct accent hex values are inline.
A change to the CRT palette means touching many rules, not one token block. Detailed in report 05 §7.3.

---

## 7. Data and content architecture

- Content is **fully externalised** to `src/data/site-data.json` and consumed through typed accessors in
  `src/data/content.ts` (`getHomeProjects`, `getProfileData`, `getNewsWatchData`, `getWorkSlugs`,
  `getWorkProject`). Interfaces (`MediaAsset`, `WorkProject`, `ProjectSection`, …) are declared and the
  JSON is cast through a schema interface.
- Scanner for JSX text nodes longer than 25 characters returned **zero** hits, i.e. **no prose is
  hardcoded in components**. The only hardcoded strings are `alt` text for certificates/fallbacks and
  CSS font-stack strings.
- Data volume: 7 home projects, 7 full case studies, 88 media slides, 36 editorial sections,
  68 News Watch pictures, 11 headlines, profile with 6 engagements / 10 achievements / 4 roles /
  4 socials / 7 certificates.

---

## 8. Assets, fonts, media

- `public/` holds **182 files, 108,645,397 bytes (103.6 MiB)**: 113 `.webp`, 23 `.mp4`, 18 `.png`,
  11 `.svg`, 11 `.jpg`, 4 `.woff2`, 1 `.ico`, 1 `.avif`.
- Fonts are **self-hosted** and registered by real `@font-face` rules (`neueMontreal`, `mono`,
  `display`, `bit`) each paired with a metric-matched Arial fallback (`ascent-override`,
  `size-adjust`, …) and `font-display: swap`. Two are preloaded in `layout.tsx`.
- Media: 23 MP4s, all parsing as valid `isom` files with `ftyp` + `moov` and durations 3.2 s–24.9 s.
- Asset-level detail (dimensions, verification, duplicates) is in report 03.

### Misleading artefact worth flagging

`src/app/layout.tsx` line ~70 declares:

```
const FONT_VARIABLES_CLASS =
  "neuemontreal_705b3d90-module__U6r8ya__variable mono_1ff2e079-module__Y1-KXq__variable display_877b2927-module__pMBHAq__variable bit_76cc551e-module__fPAsiq__variable";
```

These are `next/font` CSS-Module hashes captured from the **original** build. This project has **no**
CSS Modules and **no** `next/font` usage — the string matches no rule in the compiled CSS, so the
classes are inert. Fonts work because `@font-face` in `globals.css` is self-contained. Practical effect:
**none today**; maintenance effect: a developer inspecting `layout.tsx` would be misled, and the real
font wiring is invisible from the component that appears to own it. See report 04 §6.3.

---

## 9. Configuration, environment, scripts, tests

| Item | State |
| --- | --- |
| `next.config.mjs` | `reactStrictMode`, `poweredByHeader: false`, `allowedDevOrigins: ["*.e2b.app","localhost","127.0.0.1"]`, `images.remotePatterns: []`, 1 redirect |
| Environment files | **none** (`.env*` absent) — correct for a zero-backend site |
| `distDir` | not set (default `.next`) |
| `npm run dev` | `next dev --hostname 0.0.0.0 --port 3000` — works |
| `npm run build` | `next build` — works, 13 static pages |
| `npm run start` | `next start --hostname 0.0.0.0 --port 3000` — works |
| `npm run lint` | `next lint` — **broken** (no ESLint config; command opens an interactive prompt and exits 1) |
| Automated tests | **none** — no test runner, no spec files, no CI config |
| `.gitignore` | **absent** — `node_modules/`, `.next/`, `tsconfig.tsbuildinfo` show as untracked |
| `robots.txt` / `sitemap.xml` | **absent** (404) |

---

## 10. Is the project logically organised or merely assembled for a first visual result?

**Logically organised.** Evidence:

1. Route layer (307 lines) contains no logic.
2. Content layer is separated, typed and complete; zero prose in components.
3. Cross-cutting behaviour is extracted into 8 small, single-purpose libs (`physics`, `clock`, `gpu`,
   `tilt`, `screen`, `transitions`, `bend`, `wear`, `tape-dims`).
4. A deliberate capability-tiering architecture (hardware 3D → software 2D `FlatDeck` → still image error
   boundary → blank-texture loaders) exists throughout.
5. Type safety is real: `strict: true`, **0** `any`, **0** `@ts-ignore`, `tsc` clean.

Counter-evidence (filed in report 05, not disqualifying): five components >600 lines, one 2,761-line
stylesheet with zero section comments, thin design tokens, and one dead export (`getAllWorkSlugs`).

**Score for this phase: 82/100** — sound skeleton, uneven file-level granularity.

---

## 11. Unresolved limitations of this phase

- Visual/interaction behaviour of components was **not** observed in a browser (none installed).
- Comparison against the original site's *source* structure was **not** possible; the original is
  unreachable from this sandbox. Structural judgement is therefore made against Next.js/React idioms and
  internal consistency, not against the upstream codebase.
