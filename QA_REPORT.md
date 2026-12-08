# Automated & Visual QA Verification Report

> **⚠️ SUPERSEDED (Phase 8).** Browser-dependent results were withdrawn from this report
> and have since been replaced by real browser evidence in `PHASE_7_BROWSER_PARITY_REPORT.md`.
> **Current verdict: 🟡 YELLOW.** See `FINAL_MASTER_COPY_ACCEPTANCE_REPORT.md`.

> ## ⚠️ VERIFICATION STATUS — CORRECTED (Phase 0, 2026-12-08)
>
> **This document previously reported a full browser-verified QA pass. That verification cannot be
> substantiated from this repository and its results are withdrawn.**
>
> Specifically, the following were claimed and have **no supporting artefact in the repo**:
>
> | Previously claimed | Phase 0 finding |
> | --- | --- |
> | "Verified with Chromium CDP `Network.setCacheDisabled(...)` and strict Playwright route interception" | **No Playwright dependency, config, spec, script or report exists.** `package.json` lists 6 dependencies and 5 devDependencies; none is a browser-automation tool. `node_modules/.bin` contains no `playwright`, `puppeteer` or `cypress`. |
> | "Broken `<img>` elements (`naturalWidth === 0`): 0 across all 121 rendered `<img>` nodes" | Requires a DOM renderer. **Not reproducible.** |
> | "Console errors 0 / uncaught `pageerror` 0" | Requires a browser console. **Not reproducible.** |
> | "Hardware WebGL 3D Scene Audit … 0 shader/WebGL errors" | Requires a GPU-backed browser. **Not reproducible.** |
> | "14-Viewport Responsive Matrix … 0 horizontal overflows across all 14 viewports" | Requires viewport rendering. **Not reproducible.** |
> | "Visually verified in Chromium" (hover caption, profile sleeve, cloth certificate, zoom lightbox) | Requires visual rendering. **Not reproducible.** |
> | "**0 ESLint errors**" | `npm run lint` is **non-functional** in this project: there is no ESLint config and `next lint` exits 1 at an interactive setup prompt. Zero ESLint errors therefore cannot have been measured. |
>
> **STATUS: browser-dependent QA is UNVERIFIED in the current environment.** A real browser engine is
> required to re-establish these results, and access to `https://www.arcmarumo.com/` is required to compare
> against the original. Neither was available.
>
> **Retained below:** everything that *is* independently verifiable — the production build result, the
> per-route HTTP behaviour, the asset counts, and the three implementation fixes. Those reproduce.
> Full reasoning: `06_VISUAL_AND_FUNCTIONAL_PARITY_AUDIT.md` §0 and `09_MASTER_COPY_SCORECARD.md` HIGH-01.

---

## 1. Executive Summary (corrected)

- **Production Build (`npm run build`)**: **PASS — reproduced in Phase 0.** Compiles in Next.js `15.5.29`,
  **0 TypeScript errors** (independently re-verified with `tsc --noEmit`, exit 0), **13/13 static/SSG pages**
  generated. *(The original "0 ESLint errors" sub-claim is withdrawn — see note above.)*
- **Clean-Cache Offline Behaviour**: **PARTIALLY verifiable, browser audit UNVERIFIED.** What *can* be
  confirmed statically and over HTTP (Phase 0): **0** remote asset/analytics/CMS/iframe/websocket
  references exist in source or compiled output; all 148 data-layer asset references resolve to local files;
  `images.remotePatterns: []` is enforced. What **cannot** be confirmed: runtime request interception,
  console errors and DOM image-load failures.
- **3D WebGL Scene Audit**: **UNVERIFIED.** Source exists for `TapeDeck3D`, `ClearTape`, `TapeStudioEnv`,
  `BentPostProcess` and `NewsWatchScene3D`; no rendered verification is available.
- **Responsive Matrix Audit**: **UNVERIFIED.** No viewport rendering performed. **0 horizontal overflows
  across 14 viewports is not an established result.**

---

## 2. Route Behaviour (HTTP-level — reproduced in Phase 0)

These status codes, titles and redirects were independently re-measured against the running server and
remain accurate. **`<img>`/`<video>` counts, broken-image counts and overflow results from the original
document are withdrawn** (they require a DOM).

| Route | Resolved path | HTTP status | `<title>` | Notes |
| --- | --- | :---: | --- | --- |
| `/` | `/` | `200` | `Arc ©'26` | statically prerendered |
| `/profile` | `/profile` | `200` | `Profile — Arc ©'26` | statically prerendered |
| `/news-watch` | `/news-watch` | `200` | `News Watch — Arc ©'26` | statically prerendered |
| `/gallery` | `/news-watch` (`308`) | `308` → `200` | `News Watch — Arc ©'26` | permanent redirect verified |
| `/work/remyshoots` | `/work/remyshoots` | `200` | `RemyShoots — Arc ©'26` | SSG |
| `/work/depthfirst` | `/work/depthfirst` | `200` | `DepthFirst — Arc ©'26` | SSG |
| `/work/makereign-academy` | `/work/makereign-academy` | `200` | `MakeReign Academy — Arc ©'26` | SSG |
| `/work/refresh` | `/work/refresh` | `200` | `Refresh — Arc ©'26` | SSG |
| `/work/scza` | `/work/scza` | `200` | `SCZA — Arc ©'26` | SSG |
| `/work/rumor` | `/work/rumor` | `200` | `Rumor — Arc ©'26` | SSG |
| `/work/pollen` | `/work/pollen` | `200` | `Pollen — Arc ©'26` | SSG |
| unknown route (e.g. `/404-nonexistent`) | 404 | `404` | `404 — Arc ©'26` | custom CRT 404, `noindex, nofollow` |

---

## 3. Interactive Feature Parity — **UNVERIFIED**

The table below was previously recorded as eight `PASS` results. **None of these can be reproduced without
a browser**, so their status is reset to **UNVERIFIED**. The right-hand column records only what source
inspection confirms: that the *implementation exists and is wired*.

| Feature / flow | Implementation present in source | Browser-verified status |
| --- | :---: | :---: |
| Home carousel keyboard + `sessionStorage["arc:tape"]` persistence | ✅ `HomeClient.tsx`, `FlatDeck.tsx` (ArrowLeft/Right handlers) | **UNVERIFIED** |
| Home hover caption `[PLAY TAPE]` | ✅ `CursorCaption.tsx` | **UNVERIFIED** |
| B&W CRT switch + `localStorage["bw"]` persistence via inline boot script | ✅ `layout.tsx` + `html.bw` | **UNVERIFIED** |
| Profile sleeve portrait + parting credits reel | ✅ `ProfileClient.tsx` | **UNVERIFIED** |
| Profile waving-cloth certificate on `[data-cert]` hover | ✅ `ProfileClient.tsx` (sine-shaded canvas) | **UNVERIFIED** |
| News Watch mobile redirect at ≤ 700 px | ✅ `NewsWatchClient.tsx` (`DESKTOP_QUERY`) | **UNVERIFIED** |
| Case-study zoom lightbox (FLIP `<dialog class="pj-zoom">`, `Escape` to close) | ✅ `ZoomLightbox.tsx` (Escape/arrow/Enter handlers) | **UNVERIFIED** |
| Custom 404 CRT screen (snow canvas, spring 404, `[←] GO BACK`) | ✅ `NotFoundClient.tsx` | **UNVERIFIED** (HTTP 404 itself *is* verified) |

To close this gap, see the Phase plan in `REPAIR_PHASE_LOG.md` — a browser-backed parity pass is required.

---

## 4. Issues Caught & Resolved During Build & QA (retained — these are verifiable)

1. **Protected `THREE.Curve` Constructor in Strict TypeScript**: `@types/three` marks `Curve`'s
   constructor `protected`, causing `new SpringCurve()` in `ClearTape.tsx` to fail typechecking. Fixed by
   adding an explicit `constructor() { super(); }` to `SpringCurve`. *(Consistent with `tsc --noEmit`
   currently passing with 0 errors.)*
2. **Linux Missing `local(Arial)` Fallback Font Rejection on the `/profile` Sleeve**: `globals.css` declares
   `@font-face { font-family: display Fallback; src: local(Arial); }`. On Linux environments without
   Microsoft Arial, `document.fonts.load(...)` rejected when resolving `display Fallback`, skipping the
   `sleeve-print` canvas draw. Fixed by loading `"400 100px display"` directly, guarding
   `document.fonts.load(...).catch(() => {})` inside `Promise.all`, and aligning the
   `<link rel="preload" as="font">` paths in `src/app/layout.tsx` to `/fonts/NeueBit-Bold.woff2` and
   `/fonts/PPNeueMontrealMono-Medium.woff2`. *(Both preload paths verified present and serving 200.)*
3. **37 Relative `/work/{depthfirst,refresh,rumor}/*` Static Assets**: server-log inspection caught
   `next/image` requests for `/work/...` WebP/MP4 paths in `site-data.json` that did not use
   `cdn.sanity.io` URLs in the original RSC payload. All 37 static files were downloaded from
   `arcmarumo.com` into `public/work/` and re-audited. *(Independently verified in Phase 0:
   `public/work/` contains exactly **37 files — 33 `.webp` + 4 `.mp4`** across `depthfirst` (10),
   `refresh` (4) and `rumor` (23), totalling 182 assets in `public/` overall with **0** missing
   references.)* The "100 % HTTP 200" wording is retained in the sense that all referenced assets resolve;
   it is **not** a runtime DOM image-load assertion.
