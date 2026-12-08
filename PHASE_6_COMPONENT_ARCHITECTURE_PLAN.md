# PHASE 6 — COMPONENT ARCHITECTURE PLAN

**Purpose:** the forensic dependency map and extraction decisions, written
**before** any code was moved. Implementation follows this plan; where reality
differed, the deviation is recorded in
`PHASE_6_COMPONENT_MAINTAINABILITY_REPORT.md`.

**Branch:** `arena/f6e634f8-arc`
**Start commit:** `210820f` (tag `phase5-css-architecture`)
**Recovery checkpoint:** `phase6-pre-component-refactor` → `210820f`
**Baseline:** `npm run verify` exit 0, **79/79 tests**, 13/13 routes

---

## 0. Measurement baseline

| File | Lines | Nature |
| --- | --: | --- |
| `src/components/three/ClearTape.tsx` | 1,253 | Pure Three.js geometry + canvas texture generation |
| `src/components/three/NewsWatchScene3D.tsx` | 1,111 | R3F scene: globe, band, title, cards |
| `src/components/three/TapeDeck3D.tsx` | 1,091 | R3F canvas orchestration + carousel + sleeve mesh |
| `src/components/ProfileClient.tsx` | 1,080 | DOM profile page: sleeve, credits, certificate canvas |
| `src/components/ProjectClient.tsx` | 648 | DOM project reader, **already decomposed** |

### 0.1 How these modules are consumed

| Module | Imported by | Contract |
| --- | --- | --- |
| `ProfileClient` | `app/profile/page.tsx` | `default`, `{ about: AboutData }` |
| `ClearTape` | `TapeDeck3D.tsx`, `SleeveTapeCanvas.tsx` | `default` + `type TapeDrive` |
| `TapeDeck3D` | `HomeClient.tsx` (dynamic), `FlatDeck.tsx` (type only) | `default` + `type DeckStageProps` |
| `NewsWatchScene3D` | `NewsWatchClient.tsx` (dynamic) | `default` + `type NewsWatchSceneProps` |
| `ProjectClient` | `app/work/[slug]/page.tsx` | `default` |

**Contract risk is low:** each entry point has one or two callers, and every
type consumers depend on is exported from the file itself.

### 0.2 The critical safety finding

`ClearTape.tsx` exports five helpers besides the component:

```
shellMaps, floorTexture, packTexture, turnedTexture, stickerTexture
```

> **They have zero external consumers.** Each is used only *inside*
> `ClearTape.tsx`; the `export` keyword is vestigial. Nothing outside the file
> imports them, so they are free to move — and no import path outside
> `ClearTape.tsx` must be preserved.

Conversely, **`TapeDeck3D.tsx` holds the majority of module-level mutable and
GPU state** — and that is exactly the state a careless split would duplicate:

| Symbol | Kind | Why moving it is dangerous |
| --- | --- | --- |
| `mgrProgress`, `mgrBaseline`, `mgrBound` | module `let` | Progress-manager binding must happen once |
| `markCache` | module `Map` | Deduplicates in-flight texture loads |
| `cachedShadowTex`, `cachedBackTex`, `cachedShadowGeo` | module caches | **GPU resources shared across instances** |
| `EMPTY_TEX` | module `new THREE.Texture()` | Fallback texture identity |

`ClearTape.tsx` has the same hazard in `cachedCore`, `cachedOuterMats`,
`cachedShellMaps`, `cachedFloorTex`, `cachedPackTex`, `cachedTurnedTex`.

> **Decision:** these caches are the *product* of the component, not incidental
> state. A module split that moves a cache without moving **every** reader
> silently doubles GPU memory and can dispose a texture another component still
> uses. Therefore **each cache moves as one unit with all of its readers**, and
> stays in exactly one module.

---

## 1. `ProfileClient.tsx` — 1,080 lines

### 1.1 Responsibilities

| # | Responsibility | Lines | Lifecycle |
| :-: | --- | --- | --- |
| A | Constants: sleeve dimensions, spin/tilt tuning, idle timing | 18–35 | Static |
| B | `getPortraitNoise()` cached 256×256 noise canvas | 37–52 | Module cache |
| C | `BARCODE_BARS` deterministic barcode geometry | 54–64 | Static (IIFE) |
| D | `SleeveHeaderMarks`, `SleeveBarcode` presentational bits | 66–95 | Pure |
| E | **`InteractiveSleeve`** — cassette ejection state, print-canvas
composition, 3D tape, **spin/tilt physics + 9 event listeners** | 97–478 | 3 effects, 5 refs |
| F | `CERTIFICATES` lookup table (7 entries, hand-authored alt text) | 480–526 | Static |
| G | `findCertificate()` normaliser | 528–530 | Pure |
| H | **`CertificateHoverCanvas`** — hover-preview canvas with its own
image cache + rAF | 532–731 | 1 effect |
| I | `ACHIEVEMENT_LINKS` table | 734–738 | Static |
| J | `AchievementItem`, `SocialItem` | 740–773 | Pure |
| K | `CreditsColumn`, `CreditsBlock` | 775–857 | Pure |
| L | **`ProfileClient`** — scroll reel physics, sleeve shrink-on-scroll
layout, bend, `ResizeObserver` | 859–1079 | 1 effect, 1 hook |

### 1.2 Dependency map

```
ProfileClient (L)
├── useBend(sectionRef)                    lib/bend
├── reel effect  → springTo                lib/physics
│   ├── reads .vhs-sleeve via querySelector
│   ├── writes style.translate / style.scale on the sleeve
│   └── writes style.transform on every .vhs-about-line
├── <CreditsBlock about>            (K) → Reveal, ContactLink, LinkArrow
│                                       → AchievementItem (J) → ACHIEVEMENT_LINKS (I), findCertificate (G)
│                                       → SocialItem (J)
├── <InteractiveSleeve>            (E) → getPortraitNoise (B), drawWear, fontFamily,
│   │                                    onTilt, springTo, SleeveTapeCanvas (dynamic)
│   └── <SleeveHeaderMarks> (D), <SleeveBarcode> (D) → BARCODE_BARS (C)
└── <CertificateHoverCanvas>       (H) → findCertificate (G), CERTIFICATES (F)
```

**Cross-component coupling to note:**

- `ProfileClient`'s reel effect and `InteractiveSleeve`'s spin effect **both**
  attach listeners to `.vhs-about` (scroll/touch vs scroll/touch) and both
  depend on the sleeve's measured geometry. They are **independent effects on
  the same element**, not shared state — so they can be separated *as long as
  each keeps its own listener set and cleanup*.
- `ProfileClient` **writes** `style.translate` / `style.scale` on
  `.vhs-sleeve`, which `InteractiveSleeve` owns the markup for. This is a DOM
  contract, not a React one. Splitting the files does not change it (both still
  target the same class), but it must be documented.

### 1.3 Extraction proposal

| Proposed extraction | New module | Contents | Risk |
| --- | --- | --- | --- |
| Presentational sleeve artwork | `profile/SleeveArtwork.tsx` | D, C | **Low** |
| Certificate data + lookup | `profile/certificates.ts` | F, G | **Low** |
| Achievement/social link tables | `profile/links.ts` | I | **Low** |
| Credits presentation | `profile/CreditsBlock.tsx` | J, K | **Low** |
| Interactive sleeve (stateful) | `profile/InteractiveSleeve.tsx` | B, E | **Medium** — 9 listeners, rAF, 3D |
| Certificate hover canvas | `profile/CertificateHoverCanvas.tsx` | H | **Medium** — rAF + image cache |
| Profile page shell | `ProfileClient.tsx` (stays) | A, L | — |

**Target:** ~1,080 → ~230 lines in `ProfileClient.tsx`, with the physics
untouched in its new homes.

### 1.4 Risk register

| Risk | Mitigation |
| --- | --- |
| Event listeners duplicated or dropped | Move effect bodies **verbatim**; assert listener counts before/after |
| `BARCODE_BARS` IIFE re-evaluated | Keep it module-scope in the new file (still evaluated once) |
| `getPortraitNoise` cache duplicated | Single module, single cache |
| `SleeveTapeCanvas` `dynamic()` called twice | One `dynamic()` per module that renders it |
| DOM contract (`.vhs-sleeve`, `.vhs-about-line`) broken | Keep class names byte-identical; no wrapper elements |
| Render order changes | Keep the same JSX tree order in `ProfileClient` |

---

## 2. `ClearTape.tsx` — 1,253 lines

### 2.1 Responsibilities

| # | Responsibility | Lines | Kind |
| :-: | --- | --- | --- |
| A | `TapeDrive` interface | 10–15 | Contract |
| B | Canvas texture generation: `makeTapeCanvas`, `heightToNormalCanvas`,
`shellMaps`, `drawFlippedText`, `drawEngravedPath`, `floorTexture`,
`packTexture`, `turnedTexture`, `stickerTexture` | 16–531 | Pure 2D canvas |
| C | Geometry builders: `addRoundedRect`, `mergeNonIndexed`, `makeFlangeGeo`,
`makeZCy`, `outerTangent`, `arcPoints`, `packRadius`,
`buildTapeRibbonGeometry` | 532–781 | Pure math/Three |
| D | `getCassetteCore()` — builds + caches the whole cassette mesh graph | 782–1071 | Module cache |
| E | `getOuterMats()` — builds + caches the material set | 1072–1102 | Module cache |
| F | `ClearTape` component — refs, `useFrame`, ribbon memo, sticker effect | 1103–1253 | R3F |

### 2.2 Dependency map

```
ClearTape (F)
├── getCassetteCore (D) ── uses ──> helpers (C) + shellMaps/floor/pack/turned (B)
├── getOuterMats   (E) ── uses ──> (B) textures, colour literals
├── buildTapeRibbonGeometry (C) ── uses ──> packRadius, mergeNonIndexed, arcPoints
├── packRadius (C)
└── stickerTexture (B)  [in the whenIdle effect]
```

`D` is the **hub**: `ClearTape` only touches `geo`/`mat` from `D` and
`outer` from `E`. `B` and `C` are leaves.

### 2.3 Extraction proposal

| Proposed extraction | New module | Contents | Risk |
| --- | --- | --- | --- |
| Canvas texture painting | `clear-tape/textures.ts` | B (incl. all five caches) | **Low-Med** — must carry `cachedShellMaps`, `cachedFloorTex`, `cachedPackTex`, `cachedTurnedTex` with it |
| Geometry math | `clear-tape/geometry.ts` | C | **Low** — pure functions |
| Cached mesh + materials | `clear-tape/cassette.ts` | D, E | **Medium** — `cachedCore`, `cachedOuterMats` move as one unit |
| Component | `ClearTape.tsx` (stays) | A, F | — |

**Target:** ~1,253 → ~190 lines, with `useFrame` and every hook exactly where
they are now.

### 2.4 Risk register

| Risk | Mitigation |
| --- | --- |
| `cachedCore` re-created per import path | One module owns it; verify single builder |
| Texture cache split across modules | Move all four texture caches into `textures.ts` |
| Circular import (`cassette` ↔ `textures` ↔ `geometry`) | Strict layering: `geometry` ← `textures` ← `cassette` ← component. **One direction only.** |
| Hook order / R3F context | `useFrame` and the `memo()` wrapper stay in the component file |
| Disposal timing | `ribbonGeo.dispose()` and sticker disposal stay in the component effect |

---

## 3. `TapeDeck3D.tsx` — 1,091 lines

### 3.1 Responsibilities

| # | Responsibility | Lines | Kind |
| :-: | --- | --- | --- |
| A | Contracts: `DeckProjectItem`, `DeckStageProps` | 42–73 | Exported types |
| B | Progress bookkeeping: `ensureManagerBound`, `useThreeProgress` | 74–105 | Module state + hook |
| C | Mark loading: `loadMark`, `loadAllMarks`, `markCache` | 106–133 | Module cache |
| D | Cached canvas textures: `getShadowTexture`, `getBackSleeveTexture` | 134–168 | Module caches |
| E | `SleeveMesh` — memoised sleeve plane | 169–436 | R3F |
| F | `EMPTY_TEX` | 437–441 | Module GPU object |
| G | **`DeckCarousel`** — the carousel/tape layout animation | 442–978 | R3F, big |
| H | `TexturePrewarmer` | 979–1026 | R3F |
| I | `AdaptiveDpr` | 1027–1056 | R3F |
| J | `TapeDeck3D` — Canvas + scene composition | 1057–1091 | R3F entry |

### 3.2 Dependency map

```
TapeDeck3D (J)
└── <Canvas>
    ├── SleeveMesh (E) ──> getBackSleeveTexture (D)
    ├── DeckCarousel (G) ──> ClearTape, getShadowTexture (D), EMPTY_TEX (F),
    │                        useThreeProgress (B)
    ├── TexturePrewarmer (H) ──> loadAllMarks (C)
    └── AdaptiveDpr (I) ──> useThree (gl)
```

### 3.3 Extraction proposal

| Proposed extraction | New module | Contents | Risk |
| --- | --- | --- | --- |
| Contracts | `tape-deck/types.ts` | A | **Low** |
| Load/progress plumbing | `tape-deck/loaders.ts` | B, C | **Medium** — module state must not fork |
| Cached textures | `tape-deck/textures.ts` | D, F | **Medium** — GPU caches |
| Sleeve | `tape-deck/SleeveMesh.tsx` | E | **Low** |
| Carousel | `tape-deck/DeckCarousel.tsx` | G | **High** — 537 lines of animation |
| Utility R3F | `tape-deck/Rig.tsx` | H, I | **Low** |
| Canvas entry | `TapeDeck3D.tsx` (stays) | J | — |

**Target:** ~1,091 → ~110 lines in the entry file.

### 3.4 Risk register

| Risk | Mitigation |
| --- | --- |
| `EMPTY_TEX` re-instantiated per module | Single module; grep for `new THREE.Texture()` after |
| `mgrBound` / `markCache` duplicated | Single module; assert one definition each |
| **Hooks trapped outside `<Canvas>`** | Every extracted component keeps its `useFrame`/`useThree` calls and is rendered **inside** the same Canvas. Verified by reading the JSX nesting after the move. |
| `DeckCarousel` is 537 lines — moving it is high-risk but it is one cohesive unit | Move verbatim; no internal reorganisation in the same step |
| Render-order change inside Canvas | Preserve sibling order exactly |

---

## 4. `NewsWatchScene3D.tsx` — 1,111 lines

### 4.1 Responsibilities

| # | Responsibility | Lines | Kind |
| :-: | --- | --- | --- |
| A | Timeline constants `T_RISE`…`T_ORBIT` (11 windows) | 20–27 | Timing |
| B | `TRAIL_COLORS`, `DRAG_SENS`, `LATITUDE_DEGS`, `TITLE_TEXT` | 29–45 | Constants |
| C | `invertEaseInOut`, `SpinState` | 48–74 | Pure |
| D | `NewsWatchSceneProps` | 75–98 | Exported type |
| E | `WireGlobe` | 99–318 | R3F |
| F | Shader strings `BAND_VERT`/`BAND_FRAG`, `makeBandMaterial` | 319–368 | Shader |
| G | `TitleArt`, `EquatorialBand` | 369–513 | R3F + canvas |
| H | `NewsWatchTitle` | 514–586 | R3F |
| I | `curvedCardVertex`, `SpherePictures`, `LoadedPictures` | 587–943 | R3F + shader |
| J | `NewsWatchWorld` — scene orchestration + orbit animation | 944–1072 | R3F |
| K | `NewsWatchScene3D` — Canvas entry | 1073–1111 | R3F |

### 4.2 Dependency map

```
NewsWatchScene3D (K)
└── <Canvas>
    └── NewsWatchWorld (J) ── timeline A/B, useTransitionRunning
        ├── WireGlobe (E) ── C, B
        ├── EquatorialBand (G) ── F, TitleArt
        ├── NewsWatchTitle (H) ── TITLE_TEXT
        └── SpherePictures (I) ── curvedCardVertex, LoadedPictures
```

**No module-level mutable state.** This is the cleanest of the three 3D files.

### 4.3 Extraction proposal

| Proposed extraction | New module | Contents | Risk |
| --- | --- | --- | --- |
| Timeline + scene constants | `news-watch/timeline.ts` | A, B | **Low** |
| Contracts + helpers | `news-watch/types.ts` | C, D | **Low** |
| Band material shader | `news-watch/bandMaterial.ts` | F | **Low-Med** — GLSL strings must be byte-identical |
| Globe | `news-watch/WireGlobe.tsx` | E | **Med** |
| Band + title | `news-watch/EquatorialBand.tsx`, `NewsWatchTitle.tsx` | G, H | **Med** |
| Pictures | `news-watch/SpherePictures.tsx` | I | **Med-High** — shader + geometry |
| World orchestration | `news-watch/NewsWatchWorld.tsx` | J | **High** — the animation timeline |
| Canvas entry | `NewsWatchScene3D.tsx` (stays) | K | — |

**Target:** ~1,111 → ~90 lines in the entry file.

### 4.4 Risk register

| Risk | Mitigation |
| --- | --- |
| GLSL altered by an editor "tidy" | Copy template literals byte-for-byte; diff the shader strings after the move |
| Timeline windows reordered | Move constants verbatim; they are read-only |
| `useFrame` outside Canvas | Same rule as §3.4 |
| Orbit state objects re-allocated | Keep them where they are |

---

## 5. `ProjectClient.tsx` — 648 lines — **recommendation: leave unchanged**

It is **already decomposed**: seven local presentational components
(`NextSleeveWear`, `NextSleeveCover`, `NextProjectSection`, `EditorialSection`,
`MetaGroup`, `SlideMedia`) before the main export at line 214. All the state
that remains (scroll progress, zoom index, from-rect) is **page-level
orchestration that must observe the same DOM**, so extracting it would require
lifting state into a context — new abstraction, new failure modes, no
readability gain.

**Decision: no refactor.** Documented per the brief's instruction to report
rather than force an extraction.

---

## 6. Execution order and gates

Order adapted for dependency complexity (the brief's suggested order, reordered
so the pattern is proven on the lowest-risk file first):

1. `ProfileClient` (DOM, no R3F context hazard) — proves the pattern.
2. `ClearTape` (pure functions; no canvas context in the extracted parts).
3. `TapeDeck3D` (R3F; module-state hazard).
4. `NewsWatchScene3D` (R3F; shader hazard).
5. `ProjectClient` — **not refactored** (§5).

**Gate after every step, with no exceptions:**

```
npx tsc --noEmit && npm run verify
```

plus: entry file still exports the same names/types; hook counts and order in
each moved component unchanged; listener add/remove counts unchanged; no new
`new THREE.*` at module scope; `git diff --stat` shows no CSS or data changes.

## 7. Global non-goals

No CSS change. No data change. No dependency change. No DOM wrapper added. No
class renamed. No animation, physics, shader or timing edit. No algorithm
optimisation in the same commit as a move.
