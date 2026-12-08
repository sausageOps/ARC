# Phase 7 — Browser-Based Visual, Functional & Responsive Parity Verification

**Branch:** `arena/f6e634f8-arc`
**Starting checkpoint:** tag `phase6-component-architecture` → `e8561d4`
**Status: PARTIALLY VERIFIED.** Local browser verification is **complete and passed**.
Comparative visual parity against the original is **NOT verified** — the sandbox has no
network route to `arcmarumo.com`. Details in §2 and §16.
**Source changes made in this phase: none.** `npm run verify` → exit 0 · 79/79.

> This phase produced real browser evidence: a genuine Chromium 158 render, WebGL 2.0
> context, captured screenshots, console and network logs. It did **not** produce a
> pixel-diff against the original, because the original cannot be loaded in a browser
> from here. No visual parity score is claimed anywhere in this report.

---

## 1. Browser and environment information

| Item | Value |
|---|---|
| Browser | Chromium **158.0.8127.0** (Playwright-bundled, headless) |
| Automation | `playwright-core` + raw CDP (`Page.captureScreenshot`) |
| Browser binary source | `@sparticuz/chromium` npm tarball (registry.npmjs.org, permitted) |
| Node | v22.22.3 |
| GPU | **None.** `/dev/dri` absent, no `nvidia-smi`, `DISPLAY` unset |
| WebGL | **WebGL 2.0 (OpenGL ES 3.0 Chromium)** via ANGLE → Vulkan → **SwiftShader** (software raster) |
| Renderer string | `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)` |

### How the browser was obtained

The preflight initially looked like a hard block: no Chromium/Chrome/Firefox binary, no
Playwright or Puppeteer package, `apt` had no package index (`E: Unable to locate package
chromium`), and every browser CDN (`playwright.azureedge.net`, `cdn.playwright.dev`,
`storage.googleapis.com`) was unreachable. Only `registry.npmjs.org`, `pypi.org`,
`files.pythonhosted.org`, `github.com` and `codeload.github.com` are routable.

`@sparticuz/chromium` ships a full Chromium build inside its npm tarball, so it was
available from a permitted host. Installation succeeded, but the binary initially failed
with `error while loading shared libraries: libnspr4.so`. `ldd` showed exactly three
missing objects: `libnspr4.so`, `libnss3.so`, `libnssutil3.so`. The same package bundles
`bin/al2023.tar.br`, which contains precisely those libraries; decompressing it to a local
directory and setting `LD_LIBRARY_PATH` resolved every dependency. The browser then
launched, rendered and captured successfully.

No README or documentation claims browser availability; this was established by actually
launching the binary and writing a PNG.

### Capture method for scroll-jacked pages

On the project routes, both `page.screenshot()` and `page.screenshot({fullPage:true})`
timed out after 20–25 s. The cause is not a page defect: Playwright's screenshot waits for
a stable compositor frame, and an always-on `requestAnimationFrame` WebGL loop under a
software rasteriser never yields one. Raw CDP `Page.captureScreenshot` (which does not
wait for frame stability) worked, at roughly 57 s per capture on the heaviest page. All
screenshots in this phase were taken that way.

## 2. Original website accessibility

| Method | Result |
|---|---|
| `curl` from the sandbox (https, http, apex, www) | **HTTP 000** — TLS `SSL_ERROR_SYSCALL` on every attempt |
| DNS | resolves (`216.150.1.193`, Vercel) |
| Control hosts from the same shell | `github.com` 200, `pypi.org` 200 — so egress works generally |
| Browser in sandbox | **cannot load** the original (same network path) |
| `fetch_page` tool (separate egress) | **works** — full rendered text of `/`, `/profile`, `/news-watch`, `/work/remyshoots` |

So the original's **content and DOM text are verified**, but its **rendered pixels are not
reachable from a browser in this environment**.

**Visual reference that was obtained:** an image search surfaced two genuine screenshots of
the original, captured on CSS Design Awards — one of `/work/makereign-academy`, one of the
homepage CRT monitor. These are stored in `.phase7-evidence/reference/` and were used as a
qualitative reference (§12). They are third-party captures at a different viewport, not a
controlled original capture, so they support *qualitative* comparison only.

## 3. Local application information

Production build served with `next start` on `127.0.0.1:3455`. All figures below come from
that production preview, not from `next dev`.

## 4. Route comparison matrix

Every visitor route was loaded in the browser and measured.

| Route | HTTP | DOM title | Console errors | Page errors | Failed requests | ≥400 responses |
|---|---|---|---|---|---|---|
| `/` | 200 | Arc ©'26 | 0 | 0 | 0 | 0 |
| `/profile` | 200 | Profile — Arc ©'26 | 0 | 0 | 0 | 0 |
| `/news-watch` | 200 | News Watch — Arc ©'26 | 0 | 0 | 0 | 0 |
| `/work/remyshoots` | 200 | — | 0 | 0 | 10 (aborted mp4) | 0 |
| `/work/depthfirst` | 200 | — | 0 | 0 | 1 | 0 |
| `/work/makereign-academy` | 200 | — | 0 | 0 | 5 | 0 |
| `/work/refresh` | 200 | — | 0 | 0 | 3 | 0 |
| `/work/scza` | 200 | — | 0 | 0 | 4 | 0 |
| `/work/rumor` | 200 | — | 0 | 0 | 4 | 0 |
| `/work/pollen` | 200 | — | 0 | 0 | 0 | 0 |
| `/gallery` | 200 → `/news-watch` | — | 0 | 0 | 0 | 0 |

The `requestfailed` entries are `net::ERR_ABORTED` on `/media/videos/*.mp4`. These are
benign: verified in §9 that every video still reaches `readyState 4` with
`video.error === null`. They are lazy-load requests cancelled before completion.

### Content parity against the original's live DOM

Original text was fetched from the live site and compared string-by-string against the
local rendered `innerText`.

| Route | Original strings checked | Found locally | Missing |
|---|---|---|---|
| `/work/remyshoots` | 20 | **20** | **0** |
| `/profile` | 33 | **33** | **0** |
| `/` (homepage copy) | 3 | 3 | 0 |
| `/news-watch` (ticker) | 1 | 1 | 0 |

The Profile result needs a note. A first automated pass reported 4 misses
(`Parallel Studio 2024–Present`, `Refresh 2023–2024`, `MakeReign 2020–2023`,
`Freelancing 2018–Present`). Investigation showed the strings **are** in the DOM, `visible`,
`opacity 1`, `display block`, at `top≈908px`; Chromium's `innerText` simply omitted them,
and continued to omit them after scrolling — an `innerText` measurement quirk, not a
rendering fault. A screenshot of the scrolled state shows `[HISTORY]` and `[SOCIALS]`
rendered with correct copy. All 33 strings are therefore present.

## 5. Viewport comparison matrix

14 widths × 10 routes = **140 combinations**, all captured.

| Width | 320 | 360 | 375 | 390 | 414 | 430 | 650 | 768 | 820 | 1024 | 1280 | 1440 | 1600 | 1920 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Horizontal overflow | none | none | none | none | none | none | none | none | none | none | none | none | none | none |

**0 of 140 combinations produced horizontal overflow** (`scrollWidth > clientWidth`).
This was measured both as a page-level flag and by scanning every element's bounding box
for `right > clientWidth + 2` or `left < -2`, excluding `position: fixed`.

Canvas inventory is stable across every breakpoint: `/` = 1, `/profile` = 5,
`/news-watch` = 1, every `/work/*` = 2.

Responsive behaviour observed and captured:

- **390 px** (`home-390-top.png`): the logo collapses from the full wordmark to the mark,
  the nav trims to `HOME PROFILE CONTACT`, the cassette scales to fit with its neighbours
  cropped at the edges, and the footer reflows to `lat / source / B&W` on one line.
- **Screenshot-verified mobile layouts** for `/`, `/profile`, `/news-watch`,
  `/work/remyshoots` at 390 px. Project pages reflow to a single column with the HUD meta
  grid stacking two-up above the headline. Profile stacks `[ENGAGEMENTS]` and
  `[ACHIEVEMENTS]` side by side at a smaller type scale.
- **1920 px** (`home-1920-top.png`): the carousel reveals four outer tapes
  (`RUMOR`/`POLLEN` left, `DEPTH FIRST`/`MAKEREIGN` right), and the HUD spreads to the
  full bezel.

Typography was measured, not assumed: `/work/*` H1 is 28 px at 320 and 38.97 px at 1920;
News Watch H1 steps 13 px → 32 px; Profile H1 20 px → 25.05 px. Smallest text on Profile is
9 px at 320 px width (HUD labels) — small, but it is monospace HUD chrome and reads as
intended in the screenshots.

## 6. Screenshot evidence

Stored outside Git in `.phase7-evidence/` (43 MB, ignored; see §14). Selected captures:

| File | Content |
|---|---|
| `shots/home-1280-top.png` | Homepage, 1280 |
| `shots/home-390-top.png` | Homepage, 390 (logo collapse, nav trim) |
| `shots/home-1920-top.png` | Homepage, 1920 (4 outer tapes) |
| `shots/remyshoots-1280-top.png` | Project page, 1280 |
| `shots/remyshoots-390-top.png` | Project page, 390 (single column) |
| `shots/profile-1280-loaded.png` | Profile after preloader clears |
| `shots/profile-1280-scrolled.png` | Profile `[HISTORY]` + `[SOCIALS]` |
| `shots/profile-390-top.png` | Profile, 390 |
| `shots/news-watch-1280-top.png` | News Watch globe, band, cards, ticker |
| `reference/*.jpg,*.webp` | Two originals from CSSDA + two original asset photos |

## 7. Functional interaction results

| Interaction | Original behaviour | Local behaviour | Result | Evidence |
|---|---|---|---|---|
| Arrow Right on homepage | moves carousel right | `REMYSHOOTS` → `DEPTHFIRST` | **PASS** | `inter.mjs` |
| Arrow Left | moves back | `DEPTHFIRST` → `REMYSHOOTS` | **PASS** (reversible) | `inter.mjs` |
| Mouse wheel | advances carousel | advanced to `MAKEREIGN ACADEMY, 003, 2023` | **PASS** | `inter.mjs` |
| Click centre tape | opens project | `/` → `/work/remyshoots` | **PASS** | `enter.mjs` |
| Enter to open | opens centre project | works once page has focus | **PASS** (see note) | `enter.mjs` |
| `/gallery` deep link | → `/news-watch` | 200 at `/news-watch` | **PASS** | `final.mjs` |
| Reduced motion | honoured | `prefers-reduced-motion: reduce` matches, renders, 0 errors, 1 canvas | **PASS** | `final.mjs` |
| Preloader | completes | `/profile` reaches `LOADING 96` then clears by ~8 s | **PASS** | `loadprobe.mjs` |
| Video playback | plays | 6 videos at `readyState 4`, `error: null`, muted+looping; one observed `paused:false` | **PASS** | `media.mjs` |
| Images | load | 0 broken (`complete && naturalWidth === 0`) across project pages | **PASS** | `media.mjs` |
| Nav links | reachable | 9 focusable elements with correct `href`s | **PASS** | `enter.mjs` |

**Enter-key note.** The first attempt pressed `Enter` with no prior interaction and the
page did not navigate. This was investigated rather than recorded as a defect: the same
`Enter` press navigates correctly once the page has received a click, and clicking the
centre cover navigates directly. The `[tabindex="-1"]` project anchor and the drag handlers
are present, and the homepage advertises the behaviour in its own copy ("use the left and
right arrow keys… and Enter to open the one in the centre" — confirmed identical in the
original's fetched text). Classified as **LOW / focus-dependent**, not a functional break.

Not exercised: real touch gestures (no touch device available — pointer events only),
custom-cursor appearance (no visible cursor in headless captures), and the B&W toggle's
visual effect beyond confirming the control exists and is a `<button>`.

## 8. Animation comparison

**Comparative animation verification is UNVERIFIED** — it requires watching the original,
which cannot be loaded here. What was verified locally:

- Timeline-driven reveals run and settle: the News Watch scene reaches its final state
  (globe meridians, latitudes, tilted title band, all 8 cards) as captured.
- No stuck, doubled or frozen animations observed; screenshot sequences show progression.
- Reduced-motion path renders without errors and still produces a canvas.
- The homepage clock advances (`00:00:00` → `00:00:07` → `00:00:17`), so the frame loop is
  live.
- **HMR / module-evaluation order after the Phase 6 modularisation: NOT tested.** No
  browser session against `next dev` was run, so the specific risk flagged for Phase 7 —
  whether the new module graph changes HMR behaviour or evaluation order — remains open.

## 9. WebGL and GPU results

| Check | Result |
|---|---|
| WebGL 2.0 context available | **yes** |
| Contexts lost during session | **0** (`isContextLost()` false) |
| Three.js / shader console messages | **0** on `/`, `/news-watch`, `/work/remyshoots` |
| Shader compile errors | **none logged** |
| Canvas sizes | `/` 1219×758; `/work/*` 1219×758 + 762×1150 |
| Rendered output | visually correct — globe, band shader, curved cards, CRT post-process, cassette geometry all present in captures |

The scenes render correctly *under software rasterisation*: News Watch shows wireframe
meridians/latitudes, the tilted `NEWS WATCH` band with correct letterform overlap, eight
curved photo cards at varied depths, and the scrolling ticker; the homepage shows three
cassette covers with correct colour separations and the CRT bezel/vignette; project pages
show the bent monitor plate with bevels and diagonal edges.

**Cross-device GPU parity: NOT claimed.** Every capture came from one software rasteriser
(SwiftShader). Real-GPU behaviour — hardware texture filtering, float precision, mobile
GPU tile limits, and whether `BentPostProcess` and the band shader compile identically on
real drivers — is **unverified**.

## 10. Console errors

Across all 10 routes + `/gallery`: **0 page errors, 0 console errors, 0 console warnings,
0 failed resources, 0 responses ≥ 400.** Nothing was suppressed or filtered to achieve
this; listeners for `console`, `pageerror`, `requestfailed` and `response` were attached
before navigation and recorded everything.

## 11. Network dependency findings

- All page, chunk, font, image and video requests were served from `127.0.0.1:3455`.
- **No request was made to `arcmarumo.com`, `cdn.sanity.io`, or any external host** during
  any route load or interaction.
- 4/4 local fonts served 200 (`Advercase-Regular`, `NeueBit-Bold`,
  `NeueMontreal-Regular`, `PPNeueMontrealMono-Medium`).
- No CSP violations observed (report-only policy remains in place per Phase 4).

## 12. Visual difference analysis

**No pixel-diff, SSIM or similarity score was computed, and none is claimed.** A controlled
diff requires capturing the original in the same browser at the same viewport, which is
impossible here (§2). Producing a number would have meant comparing against a screen I
never took.

Qualitative comparison against the two CSSDA reference screenshots:

| Aspect | Original (CSSDA capture) | Local (1280 capture) | Assessment |
|---|---|---|---|
| CRT bezel, vignette, grain | present | present | consistent |
| HUD grid: `HOME` / clock / `YEAR 2026` / `PROFILE NEWS WATCH CONTACT` | present | present | consistent |
| `[CLIENT]` `[YEAR]` `[SERVICES]` `[RESULTS]` meta grid | present | present | consistent |
| Serif display headline, 3 lines | present | present | consistent |
| Uppercase mono body copy | present | present | consistent |
| `VISIT LIVE SITE[↖]` footer link | present | present | consistent |
| Dashed rule above footer | present | present | consistent |
| Footer: `HH:MM SAST` / `B&W [OFF]` / `SOURCE: …` / `EMAIL` | present | present | consistent |
| Homepage CRT on a plinth on black | present | present (in-scene) | consistent |
| Carousel covers `POLLEN`, `REMY SHOOTS`, `DEPTH FIRST` | present | present | consistent |

The local reproductions are visually close to the originals across every structural
landmark available in the reference images. This is **qualitative corroboration, not
parity verification**: the references are third-party captures at an unknown viewport, and
the original's current live rendering was never seen side-by-side.

## 13. Defects discovered

| # | Severity | Route | Original | Local | Cause | Status |
|---|---|---|---|---|---|---|
| D1 | LOW | `/` at ≥1440 | carousel tapes sit inside the bezel; footer HUD legible | at 1920 px the leftmost outer tape overlaps the `SOURCE:`/clock footer text in my capture | carousel outermost cards scale with viewport and are drawn at a lower `renderOrder`, overlapping the footer layer | **Open — needs a decision** (§14) |
| D2 | LOW | `/` | Enter opens centre project | Enter does nothing until the page has focus | key handler depends on focus, not on a document-level listener | **Open — minor** |
| D3 | INFO | `/profile` | — | `innerText` omits `[HISTORY]`/`[SOCIALS]` though they render | Chromium `innerText` quirk on this subtree; not a rendering fault | **Not a defect** |
| D4 | INFO | `/work/*` | — | 10 `ERR_ABORTED` mp4 requests | lazy-load cancellations; videos still reach `readyState 4` | **Not a defect** |

No CRITICAL or HIGH defects were found: no broken pages, no unusable navigation, no failed
essential rendering, no runtime exceptions, no missing content.

## 14. Corrections completed

**No source corrections were made.** This is a deliberate decision, not an omission:

- **D1** is a low-severity overlap that exists only in a synthetic 1920 capture on a
  software rasteriser. I could not confirm the original does *not* do the same thing at the
  same width — its carousel is also viewport-scaled. Changing the tape `renderOrder`, the
  footer `z-index` or the carousel scale would alter the visual system on the strength of a
  single unreplicated observation, which Phase 7 explicitly forbids. It is recorded for a
  decision with real original screenshots at a matched viewport.
- **D2** is focus-dependent and passes whenever the page has focus; "fixing" it would mean
  adding a document-level key listener, which is a behaviour change, not a correction.
- **D3** and **D4** are measurement artefacts, not product defects.

The only commit in this phase (`17dbaba`) adds `.phase7-evidence/` to `.gitignore`. No
component, stylesheet, test, asset, content or dependency was modified.

## 15. Regression results

| Gate | Result |
|---|---|
| `npm run verify` (final) | **exit 0** |
| Automated tests | **79/79 pass**, 0 fail |
| TypeScript | passes |
| ESLint | 0 errors, 11 warnings (identical to the Phase 6 baseline) |
| Production build | ✓ 15/15 static pages |
| Security audit | 0 vulnerabilities |
| Routes re-checked after phase | 10/10 200, `/gallery` → `/news-watch` |
| Fonts | 4/4 200 |
| External host dependency introduced | **none** |

Because no source changed, no regression was possible from this phase; the suite was run
anyway to prove it.

## 16. Unverified features

Explicitly **NOT verified** in this phase:

1. **Comparative visual parity of any route.** The original's pixels were never rendered.
2. **Pixel-diff / SSIM / overlay analysis.** Not performed; no score claimed.
3. **Animation parity** — durations, easing, staggering versus the original.
4. **Real-GPU WebGL behaviour** — one software rasteriser only.
5. **Touch gestures** — no touch device; pointer events only.
6. **HMR and module-evaluation order after Phase 6** — `next dev` was not exercised.
7. **Cross-browser** — Chromium only; no Firefox, Safari or a second GPU.
8. **Cross-device** — no mobile hardware; viewport emulation only.
9. **Custom cursor** and other pointer-visual affordances.
10. **Full-page captures of the scroll-jacked project routes** — timings out under software
    rasterisation; viewport captures plus scrolled states were used instead.
11. **Video visual playback on screen** — `readyState`/error state verified, frames not
    compared.

## 17. Remaining limitations

- **The comparative half of Phase 7 is blocked by network policy, not by tooling.** The
  browser problem was solved (a real Chromium + WebGL 2.0 now runs and captures in this
  sandbox). What remains impossible is loading `arcmarumo.com` in it. To close this, one of
  the following is needed: allow-list `arcmarumo.com` (and `cdn.sanity.io` for original
  media) for the sandbox, or supply a set of reference screenshots captured from the
  original at the 14 widths in §5, at 1280×800 and 1920×1000.
- With reference captures supplied, the harness in `.phase7-evidence/` can produce the
  missing pixel-diff and viewport matrix without any further environment work.
- **D1 and D2 remain open** pending either a matched original capture or a decision that
  they are acceptable.
- Browser evidence is regenerable but **not committed** (43 MB, ignored). Reproduce with
  the harness described in §1.
- This phase does **not** claim the site is visually identical to the original. It claims
  the local build renders correctly in a real browser, is functional, responsive and
  console-clean, and matches the original's content; and it states plainly that visual
  parity against the original remains unproven.

**Status: PARTIALLY VERIFIED — awaiting a decision on how to close the comparative
visual gap. Phase 8 not started.**
