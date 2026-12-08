# 06 — Visual and Functional Parity Audit

## 0. Executive warning — read this before the scores

**This audit could not perform browser-based visual or functional comparison, and the reference site could
not be reached.** I am stating the limitation instead of inventing results, as instructed.

| Required capability | Status in this environment | Evidence |
| --- | --- | --- |
| Headless/real browser (Chromium, Firefox, WebKit) | **NOT AVAILABLE** | `which chromium chromium-browser google-chrome firefox playwright` → all empty |
| Playwright or Puppeteer | **NOT INSTALLABLE** | not in `node_modules`; egress restricted to npm registry only, browser binaries are not fetchable |
| Screenshot capture of either implementation | **IMPOSSIBLE** | no engine to render |
| Reference origin `https://www.arcmarumo.com/` | **UNREACHABLE** | `curl` → `HTTP 000` (DNS/egress blocked; only github/npm/pypi are reachable) |
| Network inspection of remote requests | **IMPOSSIBLE** | no reference to compare against |

Consequence: **every score in this report for "visual fidelity", "functional fidelity", "animation
fidelity" and "responsive fidelity" is either UNKNOWN or derived from static evidence.** I have separated
those clearly below. What *can* be verified — DOM structure, emitted markup, CSS presence, interaction
wiring, keyboard handlers, reduced-motion branches — I did verify, and that is what the partial scores
describe.

The repo's own `PARITY_SCORECARD.md` claims 100 % across all seven dimensions "verified under Playwright
clean-cache" and "audited across all 14 standard viewports". **No Playwright dependency, config, test
script or browser exists in this repository, and none can be installed here.** Those claims are not
reproducible from the shipped artefact and must not be treated as evidence by whoever reads them next.

---

## 1. What was verified about markup and rendering (static + HTTP)

| Check | Result |
| --- | --- |
| Server-rendered content present (no blank shell) | ✅ `RemyShoots`, `multi-disciplinary`, `Series B`, `DepthFirst`, `Rumor` all appear in raw HTML |
| Per-route `<title>` | ✅ correct and unique per route |
| Per-route `<meta name="description">` | ✅ present, route-specific |
| `<html lang="en">` | ✅ all routes |
| `og:image` / Twitter card wired to `/og.jpg` | ✅ present in metadata |
| Landmark structure | ✅ 1 `<main>` per route |
| Heading structure | ⚠️ `/` 1×h1; `/work/*` 1×h1 + 10×h2; `/profile` 12×h2 but **0×h1**; `/news-watch` **0×h1 and 0×h2**; `/nope` 1×h1 |
| Built CSS shipped | ✅ 48,341 B (10,863 B gzipped), **23 `@keyframes`**, 7 `prefers-reduced-motion` blocks, 24 `view-transition` rules |
| Custom CRT 404 | ✅ rendered with grain/lines/roll layers, `noindex, nofollow` |

---

## 2. Visual comparison vs the reference

**Outcome: UNKNOWN.**

No screenshots of the reference can be obtained, and no screenshots of the local site can be rendered. Any
"visual fidelity" percentage would be fabricated. The honest statement is:

> The local implementation contains the structural prerequisites for the reference's visual language —
> the CRT bezel overlay (`TvGlass` + `/brand/tv-glass*` at 3 breakpoints), scanline/noise/roll layers
> (`.vhs-crt-lines`, `.vhs-crt-roll`, `--channel-snow`), 23 keyframe animations, 4 matching typefaces with
> metric-matched fallbacks, barrel-distortion post-processing and a B&W mode. Whether the result **matches
> the original** cannot be determined from here.

**What would be needed:** a browser engine and either access to the reference origin or a stored set of
reference screenshots at 320/375/768/1024/1440/1920 px.

---

## 3. Functional comparison

**Outcome: wiring verified, behaviour UNKNOWN.**

Because I could not click, hover, drag or scroll anything, I verified *that the handlers exist and are
correctly wired*, not that they *do the right thing on screen*. This distinction is the whole point of the
exercise, so it is tabulated explicitly.

| Interaction | Code present | Handler verified in source | Behaviour verified in browser |
| --- | :---: | :---: | :---: |
| Route navigation / prefetch | ✅ | ✅ `HomeClient` `router.push` + `router.prefetch` | ❌ UNKNOWN |
| View Transitions page morph | ✅ | ✅ `src/lib/transitions.ts`, `view-transition-name: site-head/site-foot/crt/tv-glass` in CSS | ❌ UNKNOWN |
| Keyboard carousel (←/→) | ✅ | ✅ `FlatDeck.tsx:333-339` | ❌ UNKNOWN |
| Keyboard case-study nav (←/→, Enter) | ✅ | ✅ `ProjectClient.tsx:434-446,536` | ❌ UNKNOWN |
| Lightbox open/close/next/prev/Escape | ✅ | ✅ `ZoomLightbox.tsx:252-254` | ❌ UNKNOWN |
| Wheel/drag/fling with spring settle | ✅ | ✅ `src/lib/physics.ts` + 6 rAF sites in `ProfileClient` | ❌ UNKNOWN |
| Custom cursor caption (`[PLAY TAPE]`) | ✅ | ✅ `CursorCaption.tsx` | ❌ UNKNOWN |
| B&W toggle + persistence, no FOUC | ✅ | ✅ inline boot script in `layout.tsx` + `localStorage["bw"]` | ❌ UNKNOWN |
| Tape selection persistence | ✅ | ✅ `sessionStorage["arc:tape"]` in `HomeClient` | ❌ UNKNOWN |
| Device tilt (mobile, permission-gated) | ✅ | ✅ `src/lib/tilt.ts` | ❌ UNKNOWN |
| Video playback (muted/loop/inline) | ✅ | ✅ native `<video muted loop playsInline preload="metadata">` | ❌ UNKNOWN |
| Mobile redirect `/news-watch` → `/` at ≤700 px | ✅ | ✅ `DESKTOP_QUERY` in `NewsWatchClient` | ❌ UNKNOWN |
| 3D scene failure fallback | ✅ | ✅ `SceneFallbackBoundary` → `/brand/news-watch-still.webp`; `SafeLoaders` blank textures | ❌ UNKNOWN |
| GPU tiering (`?3d=0/1`) | ✅ | ✅ `src/lib/gpu.ts` | ❌ UNKNOWN |
| Browser back/forward | ✅ | relies on Next router + View Transitions | ❌ UNKNOWN |

**Every visible control has an implementation.** I found **no** dead `<button>`, no `href="#"` placeholder,
and no handler-less interactive element. That is a meaningful positive finding that a screenshot review
would not reveal.

---

## 4. Animation comparison

**Outcome: UNKNOWN for fidelity; present and coherent by code.**

| Animation family | Implemented | Fidelity vs reference |
| --- | --- | --- |
| CRT boot / VHS loader | `VhsLoader.tsx` + `useLoadProgress` | ❓ UNKNOWN |
| Home tape deck (3D) + flat fallback | `TapeDeck3D` / `FlatDeck` | ❓ UNKNOWN |
| Spring/fling/snap physics | `physics.ts` (`EASE=7`, `SETTLE=4.2`) | ❓ UNKNOWN |
| Cassette eject/insert | `ClearTape` + `SleeveTapeCanvas` | ❓ UNKNOWN |
| Profile parting credits | `ProfileClient` | ❓ UNKNOWN |
| Certificate cloth wave | `ProfileClient` (sine-shaded canvas) | ❓ UNKNOWN |
| News globe + dual banner cylinders | `NewsWatchScene3D` (68 cards) | ❓ UNKNOWN |
| Barrel distortion / CRT warp | `BentPostProcess.tsx` (GLSL) | ❓ UNKNOWN |
| 404 snow + spring 404 + SMPTE easter egg | `NotFoundClient.tsx` | ❓ UNKNOWN |
| Ticker marquee (118.6 s) | CSS animation, `animationDuration` from data | ❓ UNKNOWN |
| Reduced-motion variants | 6 CSS blocks + 10 JS branches | ✅ logic present |

23 keyframes ship in the built CSS. Timing, easing and sequencing **cannot** be compared without rendering.

---

## 5. Responsive comparison

**Outcome: UNKNOWN across every requested breakpoint.**

The brief asked for 320 / 360 / 375 / 390 / 414 / 430 (mobile), 650 / 768 / 820 / 1024 (tablet) and
1280 / 1440 / 1600 / 1920 (desktop) — and the same widths against the original. **None can be executed**
without a rendering engine.

What *is* verifiable statically:

- Breakpoints are coherent: `≤700`, `701–1024`, `≥1025`, plus `≤900`, and `hover`/reduced-motion queries.
- `overflow: hidden` is applied in 20+ rules, so the CRT frame itself clips.
- Fixed pixel widths of `700px`/`1024px`/`701px`/`1025px`/`900px` appear **only inside media-query
  conditions** (5 + 4 + 2 + 1 + 1 occurrences), not as layout widths — so they are not overflow traps.
- Mobile-specific paths exist: mobile Arc bands mark, `/news-watch` → `/` redirect at ≤700 px, and the
  `tv-glass-960.avif` asset preloaded for `max-width: 700px`.
- Touch: `aria-pressed`, `aria-checked`, `aria-modal` state attributes are present; `playsInline` is set.

**Horizontal overflow, layout order, typography reflow and touch behaviour remain UNVERIFIED.** The
repo's "0 horizontal overflows across 14 viewports" claim is not reproducible here.

---

## 6. Accessibility observations (structural only)

| Observation | Severity |
| --- | --- |
| `/news-watch` has **no `<h1>` and no `<h2>`** heading at all | MEDIUM — screen-reader navigation degraded on that route |
| `/profile` has **no `<h1>`** (12 `<h2>` sections) | MEDIUM |
| 404 emits **two `<meta name="robots">` tags** (`noindex` from Next, `noindex, nofollow` from page) | LOW |
| 13 `<img>` tags, 6 with `alt=""` (decorative) — acceptable; but certificate `alt` text is hardcoded rather than data-driven | LOW |
| 28 `aria-hidden`, 18 `aria-label`, 2 `aria-live`, `aria-modal`, `aria-pressed`, `aria-checked`, `aria-current` present | ✅ positive |
| Reduced-motion honoured in CSS and JS | ✅ positive |
| Marquee implemented with `role="marquee"` + `aria-label`, duplicate run `aria-hidden` | ✅ positive |
| Keyboard: Escape/arrows/Enter handled in lightbox and decks | ✅ positive |

---

## 7. Phase scores (honest bounds)

| Dimension | Score | Basis |
| --- | --- | --- |
| Structural visual fidelity (assets, typefaces, CRT layers, shader presence) | **68/100 (evidence: static)** | all visual primitives present and self-hosted; actual resemblance unproven |
| **Visual fidelity vs reference** | **UNKNOWN** | no browser, no reference |
| Functional wiring completeness | **88/100 (evidence: source)** | every control implemented and wired; no dead controls |
| **Functional fidelity (observed behaviour)** | **UNKNOWN** | no browser |
| **Animation fidelity** | **UNKNOWN** | 23 keyframes + shaders present; timing unverifiable |
| **Responsive fidelity** | **UNKNOWN** | no browser |
| Accessibility structure | **62/100** | missing h1 on two routes; otherwise above average |

**Overall for this phase: composite UNKNOWN, with a static-evidence floor of ~72/100.**
This report cannot certify parity. It certifies *presence, wiring and internal consistency*.
