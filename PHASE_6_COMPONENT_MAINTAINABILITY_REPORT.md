# Phase 6 — Component Architecture, Modularisation and Maintainability

**Branch:** `arena/f6e634f8-arc`
**Phase 6 recovery checkpoint:** tag `phase6-pre-component-refactor` → `210820f`
**Commits:** `37a94d6`, `dcd6153`, `80f9952`, `33fa339`
**Final verification:** `npm run verify` exit 0 · 79/79 tests · prod build exit 0

> **Browser parity is UNVERIFIED.** Phase 6 changed no rendered markup, no CSS, no
> shader source and no animation constant, and every moved line was compared
> byte-for-byte against its origin. That is source-level evidence, not visual
> evidence. No browser or GPU was available in this environment; screenshot
> comparison, real-device interaction feel and WebGL output remain Phase 7 work.

---

## 1. Original architecture

Five large client components carried the site's interactive surface:

| Component | Lines | Role |
|---|---|---|
| `src/components/ProfileClient.tsx` | 1080 | Profile page orchestration: credits reel, sleeve rotation, certificate canvas, cloth scroll |
| `src/components/three/ClearTape.tsx` | 1253 | One clear cassette: geometry maths, canvas textures, cached mesh graph, R3F component |
| `src/components/three/TapeDeck3D.tsx` | 1091 | Home CRT deck: loading manager, sleeve mesh, carousel physics, Canvas entry |
| `src/components/three/NewsWatchScene3D.tsx` | 1111 | News Watch: timeline, globe, band shader, title art, picture sphere, Canvas entry |
| `src/components/ProjectClient.tsx` | 648 | Project page: already decomposed into 7 subcomponents |

Each of the four large files mixed at least three separable concerns: pure maths,
GPU resource construction and React/R3F orchestration.

## 2. Dependency maps

The full pre-extraction maps (state, refs, effects, listeners, Three.js objects,
caches, external consumers) are in `PHASE_6_COMPONENT_ARCHITECTURE_PLAN.md`. The
load-bearing findings:

- **`shellMaps`, `floorTexture`, `packTexture`, `turnedTexture`, `stickerTexture`
  have zero external consumers.** This mattered: the original file marked them
  `export`, which looked like a public contract but was in fact vestigial. Nothing
  outside `ClearTape.tsx` ever imported them, so the caches could travel with
  their readers without touching a single caller.
- **`ClearTape.tsx` held six module-level GPU caches.** `cachedCore` and
  `cachedOuterMats` are the mesh graph and material set; the other four are
  textures. Each had to move *as a unit with its readers*.
- **`TapeDeck3D.tsx` held the only cross-module mutable state on the site**: the
  `THREE.DefaultLoadingManager` progress trio plus the three texture caches.
- **`NewsWatchScene3D.tsx` had no module-level mutable state**, so it was the
  safest of the three 3D files despite being the largest.
- **`ProfileClient` binds `.vhs-about` from two independent effects**, and the
  reel effect writes `style.translate`/`style.scale` directly onto `.vhs-sleeve`.
  That is a DOM contract on class names, not React state, so class names had to
  stay byte-identical.

## 3. Responsibilities after extraction

Each file now owns exactly one layer:

- `*/geometry.ts`, `*/timeline.ts`, `*/types.ts` — pure data and maths, no React.
- `*/textures.ts` — canvas painting and the caches that own the results.
- `*/cassette.ts` — GPU resource graph construction.
- `*-tape/*.tsx`, `*/WireGlobe.tsx`, `*/SleeveMesh.tsx` — in-Canvas components.
- The original entry files — Canvas configuration and scene composition only.

## 4. Extraction decisions

Extraction was only performed along real boundaries. Every module boundary is a
change of *kind* (pure maths vs GPU construction vs React lifecycle), never a
line-count target.

The **cache-transport rule** governed all three 3D files: a cache and every
function that reads it must live in the same module. Splitting a cache from its
reader would have produced two caches and two sets of GPU objects — a silent
correctness bug, not a lint error.

## 5. New module structure

```
src/components/profile/             (Phase 6a)
  certificates.ts            59    CERTIFICATES data + findCertificate
  links.ts                   11    ACHIEVEMENT_LINKS
  SleeveArtwork.tsx          55    sleeve print
  CreditsBlock.tsx          135    credits reel content
  InteractiveSleeve.tsx     442    rotation + cloth interaction
  CertificateHoverCanvas.tsx 216   certificate canvas

src/components/three/clear-tape/    (Phase 6b)
  geometry.ts               240    shapes, BufferGeometry maths, depth constants
  textures.ts               530    shell normal map, floor, pack, turned, sticker
  cassette.ts               373    cached mesh graph + material set, SpringCurve

src/components/three/tape-deck/     (Phase 6b)
  types.ts                   35    DeckProjectItem / DeckStageProps
  loaders.ts                 76    loading-manager progress + mark preloading
  textures.ts                65    shadow / back-sleeve prints + shadow geometry
  SleeveMesh.tsx            295    sleeve plane
  DeckCarousel.tsx          583    placement, drag/wheel/fling, settle physics
  Rig.tsx                    94    TexturePrewarmer + AdaptiveDpr

src/components/three/news-watch/    (Phase 6b)
  timeline.ts                49    T_* windows, easings, linePulse
  types.ts                   37    SpinState, props, TitleArt
  bandMaterial.ts            59    BAND_VERT / BAND_FRAG + makeBandMaterial
  WireGlobe.tsx             241    meridians, latitudes, drag spin
  EquatorialBand.tsx        155    band + painted title artwork
  NewsWatchTitle.tsx         87    billboarded title plate
  SpherePictures.tsx        375    curved-card shader + picture loaders
  PicturesErrorBoundary.tsx  27    loader failure containment
  NewsWatchWorld.tsx        151    scene graph
```

Layering is strictly one-way in every directory, so no import cycle is possible:

```
clear-tape:   cassette → { geometry, textures }
tape-deck:    DeckCarousel → { SleeveMesh, types };  SleeveMesh → { loaders, textures }
news-watch:   NewsWatchWorld → { WireGlobe, NewsWatchTitle, SpherePictures, boundary }
              NewsWatchTitle → EquatorialBand → bandMaterial
              (all) → timeline, types
```

## 6. Components refactored

### 6a — `ProfileClient.tsx`, 1080 → 249 lines (`37a94d6`)

Split into six cohesive profile modules. Both `.vhs-about` effects and the
`style.translate`/`scale` writes on `.vhs-sleeve` stayed in their original
components with the same dependency arrays and the same timing. Event listeners
measured before and after at 17 add / 17 remove.

### 6b — `ClearTape.tsx`, 1253 → 183 lines (`dcd6153`)

Geometry, textures and the cassette mesh graph became three modules. `SpringCurve`
moved next to its only consumer. The component retains the ribbon memo, the
idle-scheduled sticker build, `useFrame` and the reel/group refs.

### 6b — `TapeDeck3D.tsx`, 1091 → 69 lines (`80f9952`)

Six modules. The entry keeps only the Canvas configuration and composition order.
All four `useFrame` calls survive in the same components.

### 6b — `NewsWatchScene3D.tsx`, 1111 → 71 lines (`33fa339`)

Nine modules. All five `useFrame` calls survive. Shader sources are byte-identical
(see §9).

## 7. Components intentionally left unchanged

**`ProjectClient.tsx` (648 lines) — not refactored.** The file is already
decomposed into seven subcomponents. The largest is the default export at 436
lines, which is one indivisible scroll/gesture engine: `viewRef`, `trackRef`,
`scrollToSlideRef`, the wheel/touch/keyboard effect and the slide-rect lookup are
all closed over by that single effect, and `useBend(viewRef)` plus the
imperative `scrollToSlideRef.current` handoff bind the JSX to it.

Extracting it would mean a hook returning roughly ten values — refs, state
setters and a rect getter — behind a `{...}` spread. That does move code, but it
fragments the one place where the scroll timing is legible and adds a
ref-identity surface that could regress interaction feel for no maintainability
gain. Per the Phase 6 brief, a large file is not by itself a reason to refactor,
so this is reported rather than forced.

Also deliberately unchanged: `FlatDeck.tsx`, `HomeClient.tsx`, `ZoomLightbox.tsx`,
`VhsPrimitives.tsx`, `NewsWatchClient.tsx`, `ProjectChrome.tsx`, all of `src/lib/`,
all of `src/data/`, and `src/app/globals.css`.

## 8. Hook and lifecycle preservation

Verified at each gate:

- `useFrame` inside the Canvas tree — **preserved exactly**: TapeDeck 4, NewsWatch
  5, ClearTape's single call, in the same components, same order.
- No `useFrame`/`useThree` consumer was moved into a plain `.ts` module. The pure
  modules import neither R3F nor React (except `types.ts`, which imports types
  only).
- Ref identity unchanged: refs are still created in the same component and still
  passed to the same children.
- Dependency arrays unchanged — no effect was re-scoped.
- No animation constant, easing, spring, damping or delta-time expression was
  edited. `easeInOutQuad` was *moved*, not retyped.

## 9. Three.js resource management

**Shader identity — verified, not assumed.** `BAND_VERT`, `BAND_FRAG` and
`curvedCardVertex` were sliced out of the original rather than retyped, then
diffed against the pre-refactor source:

| Shader | Result |
|---|---|
| `BAND_VERT` | byte-identical, sha256 `2aff2072997e9f85`, 352 chars |
| `BAND_FRAG` | byte-identical, sha256 `6eef89311b8d1105`, 343 chars |
| `curvedCardVertex` | byte-identical, 306 chars |

**Cache uniqueness — verified by grep.** All twelve module-level GPU/state
caches in the touched directories have exactly one declaration each:
`cachedCore`, `cachedOuterMats`, `cachedShellMaps`, `cachedFloorTex`,
`cachedPackTex`, `cachedTurnedTex`, `mgrProgress`, `mgrBaseline`, `mgrSubs`,
`mgrBound`, `cachedShadowTex`, `cachedBackTex`, `cachedShadowGeo`, `EMPTY_TEX`,
`drivesPool`, `markCache`.

This check exists because **TypeScript cannot catch this class of bug**. During
the TapeDeck split, slice boundaries bled across block separators and left
`mgrProgress`/`mgrBaseline`/`mgrSubs`/`mgrBound` declared in both `types.ts` and
`loaders.ts`, and the three texture caches in both `loaders.ts` and `textures.ts`.
Every copy compiled cleanly — each was independently valid — while runtime would
have had two progress managers writing two different values, and textures built
twice. It was found by grepping declarations, not by the compiler, and is the most
important lesson from this phase. Every extraction step since ran the same grep.

No resource was moved to module scope that was not already there. Disposal paths
(`map.dispose()`, `glow.dispose()`, the ribbon `useMemo` cleanup) are unchanged and
stay in the components that own the resources.

## 10. Test coverage

**79 tests, unchanged.** No test was added, removed, weakened or adjusted.

Focused unit tests were considered for the extracted pure modules and rejected:
`geometry.ts`, `timeline.ts` and `bandMaterial.ts` expose arithmetic whose only
meaningful assertion would restate the implementation (`assert buildTapeRibbon
returns 4096 vertices`). That is testing code against itself, which the Phase 6
brief explicitly rules out. The behaviour that actually matters — that the
geometry is identical to before — was verified more strongly by byte-diffing the
moved source, because there is no pre-refactor output to regress against.

## 11. Build results

```
npm run build    exit 0
✓ Compiled successfully
✓ Generating static pages (15/15)

Route (app)                     Size  First Load JS
┌ ○ /                        4.65 kB         116 kB
├ ○ /_not-found                131 B         103 kB
├ ○ /news-watch               1.2 kB         122 kB
├ ○ /profile                 9.99 kB         122 kB
├ ○ /robots.txt                131 B         103 kB
├ ○ /sitemap.xml               131 B         103 kB
└ ● /work/[slug]             5.32 kB         126 kB
```

`npm run verify` at the final commit: exit 0 · 79/79 tests · 0 errors ·
11 eslint warnings · 0 vulnerabilities. The warning count equals the Phase 6
baseline exactly (11; the raw log contains 22 matching lines because each warning
is echoed in two sections — both numbers match the baseline log).

## 12. Regression results

Route smoke against `next start` on the production build:

| Check | Result |
|---|---|
| 10 visitor routes (`/`, `/profile`, `/news-watch`, 7 × `/work/*`) | **10/10 → 200** |
| `/gallery` redirect | **308** (matches Phase 5) |
| Local fonts | **4/4 → 200** (`Advercase-Regular`, `NeueBit-Bold`, `NeueMontreal-Regular`, `PPNeueMontrealMono-Medium`) |
| CSS payload | **49,377 B — byte-identical to Phase 5** |
| `src/app/globals.css` | **untouched** (`git diff` vs `phase5-css-architecture` empty) |
| `public/` media | **no changes** (`git diff --stat` empty) |
| Media assets | 182 files / 108,604,189 B — unchanged |
| 3D code in client chunks | present (`BAND_VERT`/`uBend`/`uRadius`, `packRadius`, `arc-mark.svg`, `/news-watch` page chunk) |
| Reduced-motion rules | present in built CSS |

## 13. Maintainability improvements

- The four largest components dropped from 1080/1253/1091/1111 to
  249/183/69/71 lines — a 90% reduction in the files that were hardest to reason
  about.
- Maths is now separable from rendering. `geometry.ts` has no dependency on React,
  R3F or the Canvas, so tape dimensions can be checked without a browser.
- Shader source now has a dedicated home (`bandMaterial.ts`), making GLSL changes
  reviewable in isolation.
- The public surface of every component is unchanged: same default exports, same
  named types, same prop interfaces, same import paths. No caller was edited —
  `HomeClient`, `NewsWatchClient`, `app/profile/page.tsx`,
  `app/work/[slug]/page.tsx`, `TapeDeck3D` and `SleeveTapeCanvas` all compile
  against the same contracts as before.
- Module-level state is now auditable in one grep instead of being scattered
  through thousand-line files.

## 14. Remaining technical debt

1. **Browser parity unproven.** No browser or GPU existed here. Untested: whether
   module-evaluation order shifts anything observable, whether HMR behaves
   identically for the new module graph, and whether the 3D scenes render
   pixel-identically. Phase 7 must verify all three.
2. **`textures.ts` remains large** (530 lines in `clear-tape`). It is cohesive — a
   flat list of paint routines plus four caches — and splitting it further would
   fragment the caches from their readers. Left as is deliberately.
3. **`DeckCarousel.tsx` is 583 lines** and still the densest single unit. It is one
   interaction engine (drag, wheel, fling, settle) sharing a single physics loop;
   a further split would have to thread the same shared refs as `ProjectClient`
   and was judged the same way.
4. **`ProjectClient.tsx` unchanged** — rationale in §7. A future phase could add
   scroll tests first and refactor second, but not in this phase.
5. **`getShadowGeo()` restructures one assignment.** `cachedShadowGeo` was written
   directly from `SleeveMesh`'s render body. It is now created inside a getter in
   its owning module, called at the identical point in the same render. Same lazy
   timing, same geometry, same dimensions — but the module-scope write from
   another module is gone. This is the one intentional structural change in the
   phase, and it is the only place where moved code is not a pure relocation.
6. **No automated guard for the duplicate-cache failure mode.** It was found by
   hand-written greps. A lint rule or a test asserting one declaration per cache
   name would be a genuine improvement, but adding it was out of scope here.
7. **Warning count is at baseline, not zero.** The 11 `no-img-element` warnings are
   pre-existing and were left alone rather than fixed as drive-by changes.

## 15. Browser limitations

Explicitly **UNVERIFIED** in this phase:

- Visual parity of the home deck, News Watch scene and cassette at any viewport.
- Scroll, drag, wheel and fling *feel* on the profile and project pages.
- WebGL shader compilation and output on real GPUs.
- CSS bending (`useBend`) and post-process distortion.
- Reduced-motion behaviour end to end.
- Any screenshot comparison whatsoever.

What *is* verified is source-level: identical markup structure, identical class
names, identical CSS bytes, byte-identical shader source and geometry maths,
identical hook registration and cleanup, and identical module-level cache
identity. Those eliminate the most likely regression causes but do not constitute
visual verification, and no claim of visual parity is made.
