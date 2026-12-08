# System Architecture & Forensic Module Map

## 1. High-Level Overview

`arcmarumo.com` is framed inside a physical CRT monitor (`<div className="tv">`) with responsive glass bezel reflections (`TvGlass`), scanlines (`CrtLines`), animated film grain (`Grain`), rolling horizontal sync bars (`.vhs-crt-roll`), and true geometric barrel distortion applied simultaneously to **DOM content** (via an inline SVG `<feDisplacementMap>` filter in `src/lib/bend.ts`) and **WebGL scenes** (via a full-screen offscreen `WebGLRenderTarget` post-process shader in `src/components/three/BentPostProcess.tsx` using the identical `BARREL = 0.08` constant).

All Sanity CMS (`ngr7c3v4/production`) and Vercel Blob (`js6cl9vztfiln5zt.public.blob.vercel-storage.com`) payloads were forensically extracted from the live RSC Flight streams and Sanity GROQ dataset, rewritten to local `/media/*`, `/work/*`, `/about/*`, `/brand/*`, and `/certificates/*` paths, and stored in `src/data/site-data.json`.

---

## 2. Module-by-Module Mapping (Original Turbopack IDs -> Local TypeScript)

| Local File | Original Module ID(s) | Responsibility |
| --- | --- | --- |
| `src/lib/physics.ts` | `942295` | Critically damped spring solver (`springTo`), release velocity clamping (`releaseSpeed`), slot snapping (`settleSlot`), `EASE = 14`, `SETTLE = 2 * sqrt(140)` |
| `src/lib/bend.ts` | `306257` | `BARREL = 0.08`, 256×256 SVG `<feDisplacementMap>` generator, `useBend()` hook (desktop `>= 1025px` Chromium), and Newton-iteration inverse `unbendPoint()` for accurate raycasting/hit-testing under barrel warp |
| `src/lib/gpu.ts` | `916494`, `926236` | `can3D()` hardware WebGL capability detector (filters out software renderers like SwiftShader/llvmpipe and `saveData` connections) + double-`rAF` `afterFirstPaint()` |
| `src/lib/clock.ts` | `783329`, `569414`, `844294` | `Africa/Johannesburg` (`SAST`) minute clock (`useSastClock`), `00:00:00` session counter (`useSiteTime`), client OS detector (`useDevice`), `navSeen`/`markNavSeen` session state |
| `src/lib/screen.ts` | `58685`, `511226` | Pub/sub loader progress store (`setLoadProgress`, `useLoadProgress`, `usePageLoad`) and screen-hold gate (`holdScreen`, `releaseScreen`, `useScreenReady`) |
| `src/lib/transitions.ts` | `172311` | `document.startViewTransition` wrapper (`transitionTo`) with 200ms render settle promise and reduced-motion bypass |
| `src/lib/tilt.ts` | `82396` | Shared normalized pointer + `deviceorientation` tilt bus (`onTilt`) |
| `src/lib/wear.ts` | `599109`, `592563` | Deterministic PRNG (`16807` Park-Miller) 2D canvas VHS cardboard sleeve aging (`drawWear` — radial stains, elliptical edge scuffs, torn rental sticker residue, corner wear, scratches, dust tile) + CSS variable `fontFamily()` resolver |
| `src/lib/tape-dims.ts` | `662181`, `993327` | Shared VHS sleeve proportions (`TAPE_ASPECT = 105 / 190`), circular arc geometry (`onArc`, `measure`), modulo wrap (`mod`), and Next.js local image resizer helper (`sized`) |
| `src/components/ViewTransitions.tsx` | `744218` | Global internal `<a href>` click interceptor triggering View Transitions (`data-back` directional slide support) |
| `src/components/VhsPrimitives.tsx` | `745850`, `495634`, `556304` | `Reveal`, `CrtLines`, `Grain`, `TvGlass`, `BwToggle` (`html.bw` + `localStorage["bw"]`), `ContactLink` (`hello@arcmarumo.com`), `LinkArrow`, `NavLink`, and `useIntro` (`2000 -> 2026` year count-up) |
| `src/components/VhsLoader.tsx` | `111837` | Full-screen VHS boot progress screen (`000%`–`100%` + tick/dash progress track) |
| `src/components/CursorCaption.tsx` | `862356` | Custom fine-pointer floating CRT cursor label (`[Scroll/Drag]`, `[Play tape]`, `[Scroll to discover]`, `[Focus]`) |
| `src/components/ProjectChrome.tsx` | `521145` | Shared header/footer/CRT scanlines/loader chrome for `/profile`, `/news-watch`, and `/work/[slug]` |
| `src/components/MediaLoad.tsx` | `429452` | `[Loading]` placeholder badge + smooth media fade-in hook (`useMediaLoad`) |
| `src/components/ZoomLightbox.tsx` | `900949` | Native `<dialog>` FLIP lightbox (`pj-zoom`) with `unbendPoint`-compensated bounding-rect morphing, keyboard (`Escape`, `ArrowLeft`, `ArrowRight`), swipe gestures, and ambient blurred background still |
| `src/components/three/SafeLoaders.ts` | `662053` | Blob-URL `loadImage()` and `loadTexture()` helpers preventing Next.js dev error overlay noise on transient image decode aborts |
| `src/components/three/BentPostProcess.tsx` | `119789` | Offscreen `HalfFloatType` MSAA `WebGLRenderTarget` + barrel-warp & smoothstep vignette GLSL post-processing pass |
| `src/components/three/TapeStudioEnv.tsx` | `318615` | Procedural `PMREMGenerator` studio softbox environment (key, rim, top strip, warm bounce, front fill, floor) |
| `src/components/three/ClearTape.tsx` | `929487`, `284442` | Procedural CAD-grade transparent VHS cassette (`188 × 104 × 25 mm`): CSG-like extruded outer shell with reel windows, internal ribs/bosses, Philips screws, dark magnetic tape reels + threaded ribbon path, chrome helical spring (`SpringCurve`), steel leaf spring, and procedural portrait/spine canvas labels |
| `src/components/three/SleeveTapeCanvas.tsx` | `14540` | Demand-rendered R3F `<Canvas>` mounting `ClearTape` inside Profile & Case Study `[Next tape]` sleeves |
| `src/components/three/TapeDeck3D.tsx` | `864644` | Home 3D VHS arc carousel: custom vertex-bent open-bottom cardboard sleeves (`uPull`, `uFocus`) with procedural wear overlays + `ClearTape` sliding out on hover |
| `src/components/FlatDeck.tsx` | `473009` | 2D DOM arc carousel fallback when `can3D()` detects software/low-power GPU |
| `src/components/three/NewsWatchScene3D.tsx` | `634990` | 3D News Watch scene: 12-parallel / 24-meridian wireframe globe, dual counter-rotating `NEWS WATCH` cylinder banners (`Advercase` canvas alpha map), 68 Fibonacci-sphere project cards with radial edge fade shader, pointer/drag/wheel orbital physics, and raycast zoom |
| `src/components/HomeClient.tsx` | `133634` | Home controller coordinating `TapeDeck3D`/`FlatDeck`, `SwapText` project captions, `sessionStorage["arc:tape"]`, keyboard & pointer navigation |
| `src/components/ProfileClient.tsx` | `733247` | Profile controller: 3-copy seamless infinite credits loop parting dynamically around the shrinking/growing 3D-spinning VHS sleeve, plus `CertificateHoverCanvas` real-time sine-wave cloth renderer |
| `src/components/NewsWatchClient.tsx` | `545025` | News Watch controller: `<= 700px` redirect to `/`, error boundary + `/brand/news-watch-still.webp` fallback, and `ZoomLightbox` integration |
| `src/components/ProjectClient.tsx` | `645645` | Case study controller: horizontal (`>= 1025px`) / vertical (`<= 1024px`) track, `Math.tanh` per-slide lag parallax, `IntersectionObserver` video playback, paired shots (`.pj-pair`), editorial sections (`.pj-copy`), and `[Next tape]` |
| `src/components/NotFoundClient.tsx` | `780038` | 404 controller: 24fps analog snow canvas with rolling hum bar, spring-stretched 3-slice `404` wordmark, random tracking tear/skew/chromatic-fringe bursts, and 5-second pointer-hold SMPTE color bars |

---

## 3. Directory Structure

```text
/home/user/
├── next.config.mjs              # images.remotePatterns: [], /gallery -> /news-watch 308 redirect
├── package.json                 # Next 15, React 19, Three 0.176, R3F 9.1, sharp
├── tsconfig.json                # Strict TypeScript config
├── public/                      # 182 self-hosted static files (103.57 MB)
│   ├── about/                   # Portrait + sleeve SVG marks + back-cover stills
│   ├── brand/                   # Arc rainbow mark, CRT glass AVIF/WebP overlays, News Watch fallback
│   ├── certificates/            # 7 Awwwards & CSSDA certificate WebPs
│   ├── fonts/                   # 4 custom WOFF2 fonts
│   ├── media/
│   │   ├── images/              # 91 localized Sanity case study & News Watch images
│   │   └── videos/              # 19 localized Vercel Blob MP4 videos
│   └── work/                    # 37 static case study WebPs & MP4s (DepthFirst, Refresh, Rumor)
└── src/
    ├── app/                     # Next.js App Router pages, layout, globals.css, not-found.tsx
    ├── components/              # Shared UI, page controllers, and three/ R3F modules
    ├── data/                    # site-data.json + typed content.ts accessors
    └── lib/                     # Spring physics, CRT barrel bend, GPU check, wear, clocks
```
