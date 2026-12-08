# 05 — Code Quality and Maintainability Audit

**Method.** Read every source file; ran `tsc --noEmit`, `next build`, a listener-pairing census, an
export-usage census, a CSS statistics pass and a duplicate/any/TODO scan.

**Headline:** this is disciplined, type-safe, leak-free code with unusually good cleanup hygiene, dragged
down by uneven file granularity, an uncommented monolith stylesheet and a missing lint/test harness.

---

## 1. Measured health indicators

| Indicator | Result | Judgement |
| --- | --- | --- |
| `tsc --noEmit` (strict) | **0 errors** | ✅ |
| `any` | **0** | ✅ |
| `@ts-ignore` / `@ts-expect-error` | **0** | ✅ |
| `console.log` / `debugger` leftovers | **0** | ✅ |
| `console.warn` / `console.error` | 6, all in deliberate 3D fallback paths | ✅ intentional |
| `!important` in CSS | **1** | ✅ |
| `TODO` / `FIXME` / lorem / placeholder | **0 real** | ✅ |
| Event listeners added / removed | **58 / 57** (see §4) | ✅ one deliberate singleton |
| `requestAnimationFrame` loops | 9 (within R3F `useFrame` or guarded effects) | ⚠️ see §5 |
| Production build | **success**, 13 static pages | ✅ |
| Automated tests | **none** | ❌ |
| Lint | **non-functional** | ❌ |

### File-size distribution

```
ClearTape.tsx            1253  ████████████████████████
NewsWatchScene3D.tsx     1111  ██████████████████████
TapeDeck3D.tsx           1091  █████████████████████
ProfileClient.tsx        1076  █████████████████████
ProjectClient.tsx         648  █████████████
FlatDeck.tsx              415  ████████
HomeClient.tsx            412  ████████
ZoomLightbox.tsx          307  ██████
VhsPrimitives.tsx         262  █████
NotFoundClient.tsx        251  █████
```

Five files hold **5,179 of 7,734 component lines (67 %)**.

---

## 2. Code organisation

| Aspect | Assessment |
| --- | --- |
| Directory structure | **Good** — `app/` (routes), `components/` (+ `components/three/`), `lib/`, `data/`, `public/` |
| Separation of concerns | **Good** — routes are 7–57 lines and contain no logic; data is separate from presentation |
| Naming conventions | **Good and consistent** — `*Client` = client island, `use*` = hooks, kebab-case libs, PascalCase components |
| Code duplication | **Low.** Repeated 3D helpers (materials, canvas labels) are re-implemented per scene rather than shared — the main redundancy |
| Shared utilities | **Excellent** — 9 small libs, each single-purpose (`physics`, `clock`, `gpu`, `tilt`, `screen`, `transitions`, `bend`, `wear`, `tape-dims`) |
| State management | **Appropriate** — local state + `useSyncExternalStore` for external singletons; no Redux/Zustand overhead for a static site |
| Routing architecture | **Idiomatic** App Router; no client-side router hacking |

---

## 3. Code quality — specific risks

### 3.1 Very large components (MEDIUM)
`ClearTape`, `NewsWatchScene3D`, `TapeDeck3D`, `ProfileClient` each exceed 1,000 lines. For procedural 3D
this is *tolerable* — the code is one concern (scene construction) — but it breaches the practical limit
for review, diffing and onboarding. `ProfileClient.tsx` is the worst case because it genuinely mixes four
independent interactions (parting credits, sleeve spin, cloth-shader certificate canvas, cassette eject).

**Impact:** a change to certificate animation requires loading 1,076 lines of context; merge conflicts and
regressions become likelier. Not a runtime defect.

### 3.2 Dead export (LOW)
`getAllWorkSlugs()` in `src/data/content.ts` is **referenced once — its own definition**. `getWorkSlugs()`
is the one actually used by `generateStaticParams()`. Trivial dead code.

### 3.3 Dead configuration in `layout.tsx` (LOW–MEDIUM)
`FONT_VARIABLES_CLASS` names four `next/font` CSS-module hashes that do not exist in this build. Inert but
misleading (see reports 01 §8, 04 §5 E4).

### 3.4 CSS architecture (MEDIUM) — see §6 below.

### 3.5 Unused data capability (LOW)
The `MediaAsset.focus` field (`{x,y}`) is declared and typed but **used by 0 of 88 slides**; no component
reads it. Either the crop-focus feature was dropped or the data was never populated.

### 3.6 No error reporting (LOW)
The only error surface is `console.warn` in `SafeLoaders.ts` and two error boundaries. For an internal
master copy that is acceptable; there is no telemetry (which is intentional — report 07).

### 3.7 Unhandled-promise hygiene (GOOD)
`.catch(() => {})` guards appear where appropriate (View Transitions `vt.ready`, iOS orientation
permission, storage access). No floating rejections found.

---

## 4. Listener and lifecycle hygiene (measured, and a genuine strength)

A census of `addEventListener` vs `removeEventListener` per file:

| File | add | remove | Verdict |
| --- | ---: | ---: | --- |
| `CursorCaption.tsx` | 2 | 2 | ✅ |
| `FlatDeck.tsx` | 6 | 6 | ✅ |
| `NewsWatchClient.tsx` | 2 | 2 | ✅ |
| `NotFoundClient.tsx` | 4 | 4 | ✅ |
| `ProfileClient.tsx` | 17 | 17 | ✅ |
| `ProjectClient.tsx` | 9 | 9 | ✅ |
| `VhsPrimitives.tsx` | 1 | 1 | ✅ |
| `ViewTransitions.tsx` | 2 | 2 | ✅ |
| `ZoomLightbox.tsx` | 1 | 1 | ✅ |
| `three/NewsWatchScene3D.tsx` | 5 | 5 | ✅ |
| `three/TapeDeck3D.tsx` | 7 | 7 | ✅ |
| `lib/screen.ts` | 2 | 2 | ✅ |
| `lib/tilt.ts` | 3 | 1 | ✅ deliberate singleton (see below) |

`src/lib/tilt.ts` is not a leak: `attachListener()` is called **once** behind an `initialized` flag, and
the only add/remove asymmetry is a `touchend` listener that the handler removes itself. Subscribers are
removed correctly by the returned unsubscribe closure. **This is correct pub/sub design, not a leak.**

No conflicting duplicate listeners, no un-cleared `setInterval` (clock uses `useSyncExternalStore` with a
`clearInterval` teardown), no double-mounted animation controllers found.

**This is materially better cleanup hygiene than typical for a site of this complexity.** Full marks here.

---

## 5. Animation architecture

| Aspect | Finding |
| --- | --- |
| Animation ownership | Clear: CSS `@keyframes` (23) for declarative effects; `useFrame` for 3D; small JS springs for carousels |
| Animation library | **No** GSAP/Framer/Lottie. Hand-rolled — fewer moving parts, fully editable |
| Scroll controllers | No scroll library. Per-component listeners, all removed on unmount |
| Pointer tracking | Local per-component; `CursorCaption` single instance |
| Timeline duplication | Low. `springTo` is imported 13× — one solver, many consumers (good) |
| State synchronisation | `useSyncExternalStore` for shared singletons (transition running, clock, device) — correct primitive |
| Reduced motion | **6 CSS blocks + 10 JS call sites** honour `prefers-reduced-motion` |

`requestAnimationFrame` appears 6× in `ProfileClient`, 3× in `ProjectClient` (plus R3F-managed loops in
the 3D files). Each is scoped to an effect with cleanup. The risk is *concurrency* (several simultaneous
rAF loops on the profile page), not leakage — and **frame-rate behaviour could not be observed** without a
browser (report 06).

---

## 6. CSS architecture (the weakest structural area)

| Metric | Value | Implication |
| --- | ---: | --- |
| Lines | 2,761 | large single file |
| Comments / section banners | **0** | no navigational structure |
| Rules | ~340 | — |
| `!important` | 1 | low specificity abuse |
| Hardcoded hex | 147 occ. / **59 distinct** | palette drift; `--brand` used, but `#ff2846`, `#2896ff` etc. bypass it |
| `var()` uses | 428 | tokens *are* used — but thin |
| Media queries | 9 combos | coherent breakpoint set |
| `prefers-reduced-motion` | 6 blocks | above average |

**Risk: cross-page coupling.** Classes such as `.pj`, `.vhs`, `.tv`, `.sleeve-cover`, `.media-loading` are
shared across home, profile, news-watch and case-study pages. Changing `.vhs` padding for one page changes
all of them. There is no scoping mechanism (no modules, no BEM namespace enforcement, no `@layer`).

**Concrete example of the coupling risk:** `.pj-zoom` has 10 rules and `.vhs-head` has 7, both used by
several pages; `.sleeve-cover` has 5 rules consumed by both `/profile` and `/work/*`.

This does **not** break anything today. It means "small change, surprising blast radius", which is the
definition of a maintainability risk.

---

## 7. Documentation

| Document | Present | Quality |
| --- | :---: | --- |
| `README.md` (setup, stack, route inventory, offline guarantees) | ✅ | **Good** — accurate on stack and routes |
| `ARCHITECTURE.md` (module map, shader pipeline) | ✅ | Good, but thin (3 headings) |
| `ROUTE_MATRIX.md` (per-route status/title/behaviour) | ✅ | Very detailed |
| `ASSET_MANIFEST.md` (182 files) | ✅ | Detailed |
| `PARITY_SCORECARD.md` | ✅ | **Overstated — see report 09 §2** |
| `QA_REPORT.md` | ✅ | Claims Playwright verification that cannot be reproduced here |
| Component-level docstrings | ❌ | none |
| "How to change X" guide | ❌ | none |
| `.env` requirements | ✅ (none needed) | documented implicitly |

**What a new developer must understand before editing:**
1. That content lives in `site-data.json`, not in components (not stated in README).
2. That `layout.tsx`'s font class string is a lie (see E4).
3. That `globals.css` is one file with no landmarks.
4. That the site has a 3D/2D capability split (`can3D`, `FlatDeck`, error boundaries) — documented in
   `ARCHITECTURE.md`, which is short.
5. That `npm run lint` does not work.

That list is short enough to hand over in an afternoon — but it is currently **tribal knowledge**, not
documentation.

---

## 8. Documentation accuracy issues (integrity findings)

The repo's own reports make claims that this audit could **not** substantiate, and one that is
**contradicted**:

- `PARITY_SCORECARD.md` awards **100 % on every one of 7 dimensions**, including
  "Self-Hosted Offline Independence 100 % … 0 external requests verified under Playwright clean-cache
  (`Network.setCacheDisabled`)". **No Playwright dependency, config or browser is present in the repo**,
  and none can be installed here. The claim is unreproducible as shipped. My own evidence supports the
  *direction* (zero remote asset references) but not the stated verification method.
- Same file: "Content & Media Completeness 100 %" — my dimension audit found 78 declared sizes that
  disagree with the files (report 03 §3). 100 % is not supportable.
- Same file: "Responsive Multi-Viewport Fidelity 100 % … 0 horizontal overflows" across 14 viewports —
  **cannot be verified** here (no browser).
- `README.md` says TypeScript `5.8.3` and three `0.176.0`; installed TypeScript is `5.9.3`
  (`package.json` says `^5.8.3`, so this is just staleness, not an error).

**Implication for maintainability:** the docs describe an *idealised* state. A future maintainer inherits
overstated guarantees. That is itself a maintenance risk (MEDIUM) because it suppresses the very diligence
the project needs.

---

## 9. What a future developer would trip over (ranked)

1. `npm run lint` prompts and fails — the project has no working static gate.
2. No tests at all — no regression safety net for 9,261 lines, especially the 3D work.
3. 2,761-line uncommented stylesheet.
4. No `.gitignore` — a careless commit adds 54 packages + build output.
5. `metadataBase` hardcoded to `localhost:3000`.
6. `layout.tsx`'s phantom font classes.
7. Overstated parity/QA docs.

---

## 10. Phase score

**Code quality & maintainability: 74/100**

Strengths that earn most of the score: strict types with zero escapes, zero listener leaks, deliberate
fallback architecture, minimal dependency surface (54 packages), hand-rolled-but-readable animation, real
reduced-motion support, and good top-level docs.

Penalties: −8 no tests, −7 no working lint gate, −6 uncommented 2,761-line stylesheet with cross-page
coupling, −5 five files >600 lines, −4 documentation overstatement, −3 missing `.gitignore`, −2 dead
config/exports, −1 media metadata mismatch.
