# Automated & Visual QA Verification Report

## 1. Executive Summary

- **Production Build (`npm run build`)**: **PASS** — Compiled cleanly in Next.js `15.5.29` with **0 TypeScript errors**, **0 ESLint errors**, and **13/13 static/SSG pages** generated.
- **Clean-Cache Offline Audit (12 Routes)**: **PASS** — Verified with Chromium CDP `Network.setCacheDisabled({ cacheDisabled: true })` and strict Playwright route interception aborting any non-`localhost` request:
  - **External network requests attempted**: **`0`**
  - **Failed local HTTP requests (`>= 400`, excluding intentional `/404-nonexistent`)**: **`0`**
  - **Broken `<img>` elements (`naturalWidth === 0`)**: **`0`** across all 121 rendered `<img>` nodes
  - **Console errors**: **`0`**
  - **Uncaught `pageerror` exceptions**: **`0`**
- **Hardware WebGL 3D Scene Audit (`three.js r176`)**: **PASS** — Verified with hardware renderer profile (`can3D() === true`) across `/` (`TapeDeck3D` + `ClearTape` + `TapeStudioEnv` + `BentPostProcess`), `/news-watch` (`NewsWatchScene3D` + `BentPostProcess`), and `/profile` (`SleeveTapeCanvas` lazy-mounted on sleeve click) with **0 shader/WebGL errors**.
- **14-Viewport Responsive Matrix Audit (`320px`–`1920px`)**: **PASS** — **0 horizontal overflows** (`scrollWidth <= innerWidth`) across all 14 viewports (`320×640`, `360×740`, `375×812`, `390×844`, `412×915`, `430×932`, `768×1024`, `820×1180`, `834×1194`, `1024×768`, `1280×800`, `1366×768`, `1440×900`, `1920×1080`).

---

## 2. Clean-Cache Offline Route Audit Results

| Requested Route | Resolved Path | HTTP Status | `<title>` | `<img>` Count | Broken Images | `<video>` Count | `.tv-glass` Present | Horizontal Overflow |
| --- | --- | :---: | --- | ---: | ---: | ---: | :---: | :---: |
| `/` | `/` | `200` | `Arc ©'26` | 2 | 0 | 0 | Yes | No |
| `/profile` | `/profile` | `200` | `Profile — Arc ©'26` | 10 | 0 | 0 | Yes | No |
| `/news-watch` | `/news-watch` | `200` | `News Watch — Arc ©'26` | 3 | 0 | 0 | Yes | No |
| `/gallery` | `/news-watch` (`308`) | `200` | `News Watch — Arc ©'26` | 3 | 0 | 0 | Yes | No |
| `/work/remyshoots` | `/work/remyshoots` | `200` | `RemyShoots — Arc ©'26` | 6 | 0 | 6 | Yes | No |
| `/work/depthfirst` | `/work/depthfirst` | `200` | `DepthFirst — Arc ©'26` | 23 | 0 | 1 | Yes | No |
| `/work/makereign-academy` | `/work/makereign-academy` | `200` | `MakeReign Academy — Arc ©'26` | 10 | 0 | 5 | Yes | No |
| `/work/refresh` | `/work/refresh` | `200` | `Refresh — Arc ©'26` | 11 | 0 | 3 | Yes | No |
| `/work/scza` | `/work/scza` | `200` | `SCZA — Arc ©'26` | 10 | 0 | 4 | Yes | No |
| `/work/rumor` | `/work/rumor` | `200` | `Rumor — Arc ©'26` | 30 | 0 | 4 | Yes | No |
| `/work/pollen` | `/work/pollen` | `200` | `Pollen — Arc ©'26` | 13 | 0 | 0 | Yes | No |
| `/404-nonexistent` | `/404-nonexistent` | `404` | `404 — Arc ©'26` | 0 | 0 | 0 | Yes | No |

---

## 3. Interactive Feature Parity Verification

| Feature / Flow | Expected Behavior | Measured Result | Status |
| --- | --- | --- | :---: |
| **Home Carousel Keyboard & Session Persistence** | Pressing `ArrowRight` advances active tape from `RemyShoots` to `DepthFirst` and stores `"depthfirst"` in `sessionStorage["arc:tape"]` | `initialProject: "RemyShoots"` -> `secondProject: "DepthFirst"`, `savedTape: "depthfirst"` | **PASS** |
| **Home Hover Caption** | Moving mouse over tape sleeve displays `[PLAY TAPE]` cursor caption | Visually verified in Chromium (`[PLAY TAPE]` rendered beside cursor) | **PASS** |
| **B&W CRT Switch & Persistence** | Clicking `B&W [OFF]` adds `html.bw`, stores `localStorage["bw"] = "1"`, persists across full page reload without FOUC via inline boot script, and toggles off on second click | `bwOn: { hasClass: true, stored: "1" }`, `bwPersisted: true`, `bwOff: false` | **PASS** |
| **Profile Sleeve Portrait & Parting Reel** | `ARC` red `color-dodge` display typography composited onto `/about/portrait.webp` with procedural wear; scrolling grows/spins sleeve and parts `[Engagements]` / `[Achievements]` columns around it | Visually verified in Chromium at initial and scrolled positions | **PASS** |
| **Profile Waving Cloth Certificate** | Hovering `[data-cert]` achievement (e.g. `Awwwards Jury`) animates real-time sine-shaded certificate canvas above pointer | Visually verified in Chromium (`Awwwards Jury 2026` cloth wave rendered) | **PASS** |
| **News Watch Mobile Redirect** | Visiting `/news-watch` at `<= 700px` redirects client-side to `/`; `>= 701px` stays on `/news-watch` | `375×812` -> `/`, `700×800` -> `/`, `768×1024` -> `/news-watch`, `1440×900` -> `/news-watch` | **PASS** |
| **Case Study Zoom Lightbox** | Clicking `.pj-shot` opens FLIP `<dialog class="pj-zoom">` (`CLOSE[X]`, blurred backdrop, next/prev arrows); pressing `Escape` closes smoothly | Visually & functionally verified in Chromium on `/work/remyshoots` | **PASS** |
| **Custom 404 CRT Screen** | Unknown routes return HTTP `404` with 24fps static snow canvas, 3-slice spring-stretched `404` chromatic-aberration typography, and `[←]GO BACK` link | Verified HTTP `404` + visual inspection at `/404-test-route` | **PASS** |

---

## 4. Issues Caught & Resolved During Build & QA

1. **Protected `THREE.Curve` Constructor in Strict TypeScript**: `@types/three` marks `Curve`'s constructor `protected`, causing `new SpringCurve()` in `ClearTape.tsx` to fail typechecking. Added an explicit `constructor() { super(); }` to `SpringCurve`.
2. **Linux Missing `local(Arial)` Fallback Font Rejection on `/profile` Sleeve**: `globals.css` declares `@font-face { font-family: display Fallback; src: local(Arial); }`. On Linux environments without Microsoft Arial installed, `document.fonts.load('400 100px "display", "display Fallback", Georgia, serif')` rejected its Promise when attempting to resolve `display Fallback`, skipping the `sleeve-print` canvas draw. Fixed by loading `"400 100px display"` directly and guarding `document.fonts.load(...).catch(() => {})` inside `Promise.all`, plus aligning `<link rel="preload" as="font">` paths in `src/app/layout.tsx` to `/fonts/NeueBit-Bold.woff2` and `/fonts/PPNeueMontrealMono-Medium.woff2`.
3. **37 Relative `/work/{depthfirst,refresh,rumor}/*` Static Assets**: Server log inspection during QA caught `next/image` requests for static `/work/...` WebP/MP4 paths in `site-data.json` that did not use `cdn.sanity.io` URLs in the original RSC payload. All 37 static files (`33` `.webp` + `4` `.mp4` = `7.52 MB`) were downloaded from `arcmarumo.com` into `public/work/`, verified at 100% HTTP `200`, and re-audited with **0** missing local assets across all 182 referenced paths.
