# PHASE 5 — CSS ARCHITECTURE IMPROVEMENT & DESIGN TOKEN SYSTEM

**Project:** ARC Website Master Copy
**Primary stylesheet:** `src/app/globals.css`
**Branch:** `arena/f6e634f8-arc` (session-pinned; no branch switch)
**Phase 4 commit (start):** `d330c53` — *"Phase 4: configuration, SEO, security headers and technical cleanup"*
**Pre-change checkpoint:** **`phase5-pre-css-refactor`** → `d330c53`
**Baseline `globals.css` SHA-256:** `981609b942b6109f12c38a6acc83569b94c1435eac33a10e0c04d812bbc04c59`
**Date:** 2026-12-08
**Status:** ✅ **COMPLETE — `npm run verify` green (79 tests); awaiting approval before Phase 6**

---

## 1. Original CSS structure

### 1.1 Protection (done before any edit)

| Item | Value |
| --- | --- |
| `HEAD` at start | `d330c53`, working tree clean |
| Prior tags verified | `phase0-baseline` `ac1d89b`, `phase1-asset-integrity` `8b6d0ab`, `phase2-security-repair` `8b2641d`, `phase3-tooling-and-tests` `763b0d0`, `phase4-configuration-seo` `d330c53` |
| New checkpoint | **`phase5-pre-css-refactor`** → `d330c53` |
| Baseline `npm run verify` | **exit 0** — 67/67 tests, 11 lint warnings, build 13/13 |
| Baseline emitted CSS | `588f4fe52e08c1a5.css` (48,274 B), archived to `/tmp/p5_baseline_css/` |
| Stylesheets in project | **1** — `globals.css`; imported once (`layout.tsx:4`) |

No other `.css`, `.scss`, `.module.css` file exists, and no CSS is imported from
anywhere but `layout.tsx`. There was therefore no split-file risk to weigh.

### 1.2 Measured state (postcss parse, not estimation)

| Metric | Value |
| --- | --- |
| Lines / bytes | 2,761 / 58,347 |
| Rules | 463 |
| Selectors | 515 (339 distinct) |
| Declarations | 1,473 |
| At-rules | 53 — 23 `@keyframes`, 22 `@media`, 8 `@font-face` |
| `!important` | **1** (`.apply` colours) |
| Custom properties | 57 declarations |
| **Comments** | **0** |
| Repeated selectors | 90 |
| Distinct hex values | 59 across 147 occurrences |
| Distinct media queries | 9 |
| Distinct `z-index` values | 14 (`0`–`60`) |

### 1.3 The actual problem

The stylesheet was **not disorganised — it was unannotated**. Rule order was
already purposeful (it carries 90 repeated selectors and a trailing override
section), but with **zero comments in 2,761 lines** there was no way to know:

- which of the 90 repeats were intentional overrides and which were accidents;
- that `.vhs` declares a container-query unit system (`--u`, 110 uses) that
  everything below depends on;
- that the four `next/font` `__variable` classes are read at runtime by
  `wear.ts`, and are therefore load-bearing;
- that `.apply`'s single `!important` is deliberate;
- that the CRT alpha values are per-keyframe animation states, not stray colours.

**The fix was therefore annotation + a small, semantically justified token
layer — not reordering.** That is exactly what the brief's cascade rule
requires, and it is what was done.

---

## 2. Sections created

18 banners were added; **not one rule, at-rule or keyframe moved.**

| § | Title | Lines |
| :-: | --- | --- |
| — | Font registration (generated — do not hand-edit) | 1–8 |
| 0 | Design tokens | 9–131 |
| 1 | Reset and document base | 132–163 |
| 2 | Link treatment and theme-scoped hover animations | 164–277 |
| 3 | Grain / noise film overlay | 278–329 |
| 4 | Homepage / channel shell | 330–365 |
| 5 | Project pages | 366–736 |
| 6 | 404 / "no feed" screen | 737–961 |
| 7 | News Watch | 962–1030 |
| 8 | Next tape | 1031–1126 |
| 9 | Next-project progress | 1127–1143 |
| 10 | Reveal utility | 1144–1259 |
| 11 | `.tv` viewport shell | 1260–1295 |
| 12 | `.vhs` core composition | 1296–1844 |
| 13 | Profile / about + sleeve print | 1845–2417 |
| 14 | Apply overlay | 2418–2547 |
| 15 | View-transition and channel swap | 2548–2786 |
| 16 | Responsive overrides | 2787–2863 |

**Deviation from the suggested 19-section outline, stated openly.** The brief
proposed separate sections for *3D/HUD*, *galleries and lightboxes*, *loading and
transition states* and *accessibility*. In this stylesheet those rules are
**interleaved with their owning component** (the `.pj-zoom` lightbox lives inside
the project section; the loader lives inside `.vhs`; reduced-motion blocks are
per component). Extracting them would have required **moving rules**, which the
brief explicitly forbids. They are documented in place instead
(`CSS_ARCHITECTURE.md` §2, §8). Each banner records the traps for its section.

---

## 3. Design tokens introduced

**7 tokens added**, all appended after the original 9 so no existing declaration
shifted. Full table in `CSS_TOKEN_INVENTORY.md`.

| Token | Value | Replaces | Uses |
| --- | --- | --- | --- |
| `--text-strong` | `#fff` | `color: #fff` | 15 |
| `--text-muted` | `#ffffffbf` | `color: #ffffffbf` | 7 |
| `--surface` | `#111` | `background: #111` | 6 |
| `--leading-tight` | `1.2` | `line-height: 1.2` | 19 |
| `--tracking-tight` | `-0.02em` | `letter-spacing: -0.02em` | 14 |
| `--ease-out-expo` | `cubic-bezier(0.16, 1, 0.3, 1)` | same function | 9 |
| `--motion-off` | `0.01ms` | reduced-motion duration | 4 |

**Every token resolves to its exact original literal — proven, not assumed**
(§9.3).

### 3.1 Why these, and not more

The brief warned against merging colours that merely share a hex. Applied here:

- `#fff` occurred 21 times → **split by role**. 15 are `color` (text) and became
  `--text-strong`. The 6 that are `background`/`border` (nav square, `.nf-bars`,
  loader ticks and dashes, `.sleeve-rule`, `.back-barcode`) **stay literal**,
  because they are graphic fills, not text.
- `#111` occurred 7 times → 6 are `background` on panels (`--surface`). The 7th
  set are the `#000`-adjacent stops inside `--about-fade`, `--apply-fade` and
  `--pj-fade`, where `#111` is not a surface but part of a mask — **left literal**.
- `#ffffffbf` occurred 8 times → 7 are `color` (`--text-muted`); the base token
  `--label` **keeps its own identity** and is not aliased to the new token.
- `cubic-bezier(0.16, 1, 0.3, 1)` — 10 occurrences, **9 declarations** became
  `--ease-out-expo`. The 10th is the token's own definition. This is the one
  place a value sits later in the cascade than its definition; verified safe
  because `:root` is defined at line 9, before any consumer.

---

## 4. Hardcoded values consolidated

| Kind | Before | After | Removed |
| --- | --- | --- | --- |
| `color: #fff` | 15 | 0 | 15 |
| `color: #ffffffbf` | 7 | 0 | 7 |
| `background: #111` | 6 | 0 | 6 |
| `line-height: 1.2` | 19 | 0 | 19 |
| `letter-spacing: -0.02em` | 14 | 0 | 14 |
| `cubic-bezier(0.16, 1, 0.3, 1)` | 9 uses | 0 | 9 |
| `0.01ms` | 4 | 0 | 4 |
| **Total declarations rewritten** | | | **74** |
| **Hex occurrences in file** | 147 | **122** | −25 |
| **Distinct hex values** | 59 | **59** | 0 |

Note the last row: **no distinct colour disappeared.** This phase changed *how*
existing colours are referenced, never *which* colours exist. That is the correct
outcome for a refactor with a hard "preserve appearance" constraint.

---

## 5. Values intentionally left hardcoded

| Value | Kept because |
| --- | --- |
| `#fff` (7 uses) | Graphic fills: nav square, `.nf-bars`, loader ticks/dashes, sleeve rule, barcode fill |
| `#000` (19) | Mask stops and `repeating-linear-gradient` scanlines — "fully opaque" in a mask is not a colour token |
| `#0000` (7) | The transparent half of gradient/mask stop pairs |
| `#131313`, `#00c0c0`, `#c000c0`, `#0000c0` | Six-layer `.nf-bars` blend composition |
| `#ff2846*`, `#2896ff*` alphas | Each alpha is a **different keyframe state** of the RGB channel split |
| `#050505`, `#0000008c`, `#f6f5ee`, `#fff9`, `#fff0`, `#ffffff0d` | Physical-material shading on tape/sleeve/CRT |
| `calc(<n> * var(--u))` ×110 | Resolution-independent scale, not spacing |
| `!important` ×1 | `.apply` must beat deck inheritance |
| `line-height` `1`, `0.8`, `1.4`, `0.95` | Per-element optical leading |
| `letter-spacing` `-0.03em`, `-0.01em`, `0.08em` | Per-element optical tracking |
| 14 distinct `z-index` values | Every layer is ordered by design; a shared scale would invite reordering |
| 9 breakpoint literals | `@media` cannot read custom properties; a preprocessor would be a new dependency |

---

## 6. Shared styling conventions

Documented in `CSS_ARCHITECTURE.md` and encoded in the banners:

1. **Cascade position is part of the design.** Never reorder or merge rules.
2. **Section banners carry the traps** — that is where a future editor looks.
3. **Colour tokens are role-named**, never value-named; equal hex ≠ equal token.
4. **`font-family` always pairs a token with its literal fallback.**
5. **The unit system is the scale**, not pixel spacing (`--u` ×110).
6. **Keyframes live next to their consumer**, never centralised.
7. **Both reduced-motion layers stay** (per-component + `--motion-off`).
8. **New tokens append; they never reorder.**
9. **The font block is generated** — never hand-edited.

---

## 7. Keyframe and media-query preservation

| Check | Baseline | After | Result |
| --- | --- | --- | --- |
| `@keyframes` | 23 | **23** | ✅ identical |
| Keyframe **names** and [order] | 23 | **23** | ✅ sequence identical |
| Keyframe **bodies** (every frame and declaration) | 23 | **23** | ✅ byte-identical |
| `@media` | 22 | **22** | ✅ identical |
| Distinct media queries | 9 | **9** | ✅ identical |
| Media-query **order** | 22 | **22** | ✅ sequence identical |
| `@font-face` | 8 | **8** | ✅ identical |
| `!important` | 1 | **1** | ✅ unchanged |

Verified by parsing both files and comparing the keyframe/media/at-rule
sequences element by element — not by counting.

**No keyframe was touched.** Not one of the 23 was renamed, moved, or edited;
all CRT, VHS, channel, cert and sleeve animations are byte-identical.

---

## 8. Structural comparison results

Source-to-source, postcss AST, baseline (`/tmp/globals.phase5.backup.css`) vs
final (`src/app/globals.css`):

| Metric | Before | After | Verdict |
| --- | --- | --- | --- |
| Rules | 463 | **463** | ✅ none lost |
| Selectors | 515 | **515** | ✅ none lost |
| Declarations | 1,473 | 1,480 | +7 (the new token declarations) |
| **Selector sequence** (selector + enclosing at-rule, in order) | — | — | ✅ **identical** |
| Keyframe sequence | — | — | ✅ **identical** |
| Media-query sequence | — | — | ✅ **identical** |
| Font-face bodies | 8 | 8 | ✅ identical |

### 8.1 Every changed rule explained

53 rule bodies differ. Each was machine-checked by reversing the approved
substitutions and re-comparing:

- **52** became byte-identical to the baseline once the 7 substitutions were
  reversed → **pure token substitution, nothing else**.
- **1** is the `:root` block gaining the 7 new declarations → **intended**.

**Zero unexplained differences.**

---

## 9. Generated CSS comparison

### 9.1 Method

Build artefacts cannot be compared by filename (the hash changes) or by raw
bytes (the minifier reacts to `var()`). The comparison was done at the level that
actually determines rendering: parse both minified stylesheets, **expand the 7
new tokens back to their literals**, remove the 7 new declarations, and compare
every `(selector, enclosing media query, declaration)` triple as a multiset.

### 9.2 Result

```
(selector, context, declaration) pairs   before: 1616   after: 1616
pairs only in baseline: 0
pairs only in new     : 0
PASS: every selector still receives exactly the same declarations
```

**1,616 / 1,616 triples identical. Zero differences.**

### 9.3 Token resolution proof

Independent check that each token resolves to its original literal:

```
OK  --text-strong   -> #fff
OK  --text-muted    -> #ffffffbf
OK  --surface       -> #111
OK  --leading-tight -> 1.2
OK  --tracking-tight-> -0.02em
OK  --ease-out-expo -> cubic-bezier(0.16, 1, 0.3, 1)
OK  --motion-off    -> 0.01ms
all 12 original tokens byte-identical
```

### 9.4 The three real differences, and why they are harmless

The minifier behaves slightly differently because `var()` is opaque to its
constant folding. Exactly three consequences, all enumerated:

| # | Effect | Assessment |
| :-: | --- | --- |
| 1 | **Rule merging.** `.pj-next-label` and `.pj-next-info` now start with identical declarations, so lightningcss merged them into one rule with a selector list. Groups went 346 → 348; entries 536 → 540. | ✅ **Cascade-neutral.** Merging is only applied to rules with identical bodies, which by definition cannot affect the result. Proven by the 1616/1616 triple match. |
| 2 | **3 `animation` shorthand reorders.** e.g. `animation: nf-bars-in 1.4s cubic-bezier(...) both` → `animation: 1.4s var(--ease-out-expo) both nf-bars-in`. | ✅ **Semantically identical.** `animation` shorthand components are order-independent; the name is unambiguous because it is not a keyword. Same duration, easing, and fill. |
| 3 | **New token declarations** in the emitted `:root`. | ✅ Intended. |

No other difference exists. The file grew from 2,761 → 2,862 lines, entirely
from comments (+86 lines of banners and token annotations) and the 7 tokens.

**I am not claiming browser-level visual equivalence** — see §14.

---

## 10. TypeScript results

```
npm run typecheck        (tsc --noEmit)              exit 0
npm run typecheck:tests  (tsc -p tsconfig.test.json) exit 0
```

No TypeScript file was modified in this phase.

---

## 11. Test results

```
$ npm run verify
✓ audit            0 vulnerabilities
✓ typecheck        exit 0
✓ typecheck:tests  exit 0
✓ lint             0 errors, 11 warnings (pre-existing no-img-element)
✓ build            13/13 routes, ✓ Compiled successfully
✓ test             79/79 pass
                                             VERIFY EXIT: 0
```

**Suite grew 67 → 79** with a new `tests/css.test.ts` (12 guards):
token presence, original-value immutability, exact token resolution,
**self-reference detection**, unused-token allow-list, keyframe count + names +
"every keyframe is used", breakpoint set, both reduced-motion layers, 17 banners
in ascending order, the four `--font-*` variable classes + 8 `@font-face`,
and a size sanity bound.

The self-reference guard exists because this phase actually hit that bug (§13).

---

## 12. Build results

| Check | Result |
| --- | --- |
| Production build | ✅ exit 0, `✓ Compiled successfully in 2.2s` |
| Routes generated | ✅ 13/13 |
| CSS emitted | ✅ `a809883acba26844.css`, 49,377 B |
| CSS served | ✅ `200 text/css; charset=UTF-8` |
| 10 visitor routes | ✅ **10/10 → 200** |
| `/gallery` | ✅ **308 → /news-watch** |
| 404s (`/work`, `/nope`) | ✅ both 404 |
| Local fonts | ✅ **4/4** `200 font/woff2` |
| `--font-*` vars + classes | ✅ 4/4 defined, 1/4/10/1 uses, all 4 on `<body>` |
| `@font-face` in output | ✅ 8 |
| New tokens in output | ✅ 7/7 |
| Asset integrity | ✅ 182 files / 108,604,189 B unchanged |
| Data references | ✅ 148/148 |

---

## 13. Remaining issues

| ID | Item | Status |
| --- | --- | --- |
| R-01 | **4 original tokens are unused** (`--brand`, `--gray-200`, `--body`, `--label`) | **Preserved deliberately.** They were unused before Phase 5. Removing them is a behaviour-neutral but *scope-expanding* change; flagged here rather than done unilaterally. Recommend a decision in a later phase. |
| R-02 | **Token count is modest** (7 new) | Intentional. The brief asked for genuine reuse, not maximum substitution. 35 of the 59 distinct hex values occur **once**; tokenising them would add indirection with no leverage. |
| R-03 | `#fff`/`#111`/`#ffffffbf` still appear literally in non-text roles | Correct by design — different semantic jobs (§5). |
| R-04 | Sections 3D/HUD, lightbox, loading and accessibility are **not separate sections** | Could not be extracted without moving rules, which the brief forbids. Documented in place. |
| R-05 | `--a`, `--b`, `--size`, `--loaded`, `--k`, `--zp` are written from TypeScript | Not tokens to prune; read by `NotFoundClient`, `ZoomLightbox`, `ProjectClient`. Grep `src/` before touching. |
| R-06 | Build hash changes (`588f4fe52e08c1a5` → `a809883acba26844`) | Expected: the file content changed. Not a regression. |
| R-07 | **Browser/visual parity UNVERIFIED** | See §14. |

### 13.1 Bugs found and fixed during this phase

Disclosed because they affected the work, not the delivered result:

1. **Self-referencing token (caught before build).** A blind global substitution
   rewrote the token's own declaration to `--ease-out-expo: var(--ease-out-expo);`.
   That would have made every eased transition fall back to `ease`. Caught by
   inspecting the written block; fixed; **and a permanent test guard added**.
2. **A first attempt at banner insertion used line numbers** and misplaced
   banners inside rules. Detected immediately by re-parsing; the file was
   restored from the verified baseline (`sha256 981609b9…`) and the work redone
   with **AST node insertion** and asserted anchor lookups, which cannot drift.
3. **Miscounted audit figures.** My initial tallies for `#fff`, `#111` and the
   easing were off (14/5/9 vs the true 15/6/10). The scripts assert exact counts,
   so the discrepancy surfaced as a hard failure rather than a silent partial
   substitution — which is why those assertions are in place.

---

## 14. Browser verification limitations

**No browser engine is available in this environment.** Therefore:

- **UNVERIFIED:** rendered appearance, computed styles, layout at any viewport,
  CRT/VHS rendering, WebGL scenes, animation playback, hover behaviour,
  scroll behaviour, the view-transition effect, and reduced-motion behaviour in
  a real browser.
- What **was** verified is stronger than a byte diff and weaker than a
  screenshot: **every selector in the produced stylesheet still receives exactly
  the same declarations, in the same media-query context, as before the
  refactor (1,616/1,616 triples)**, and all 23 keyframes are byte-identical.
  Static analysis cannot detect a difference that static analysis cannot see;
  it cannot substitute for rendering.
- **No screenshot comparison is claimed.** Visual parity remains scheduled for
  **Phase 7**.

I am confident the stylesheet is semantically unchanged. I am **not** asserting
that the pages look identical until a browser says so.

---

## 15. Verdict

**Phase 5 objectives: MET.**

- The stylesheet is now **navigable**: 18 banner sections replace zero comments.
- Its **cascade is untouched**: 463/463 rules, identical selector order,
  23/23 keyframes, 22/22 media queries, 9/9 breakpoints, 1/1 `!important`.
- It is **token-driven where it counts**: 74 repeated declarations now resolve
  through 7 role-named tokens that provably equal their originals.
- It is **documented**: `CSS_ARCHITECTURE.md` (12 sections) and
  `CSS_TOKEN_INVENTORY.md` (5 sections) explain the system and the rules for
  changing it.
- It is **guarded**: 12 new tests fail the build if a token self-references, a
  keyframe disappears, a breakpoint is lost, the font classes are removed, or
  the file drifts structurally.

**Honest shortfall:** no browser was available, so rendered visual parity is
**UNVERIFIED**. Four pre-existing unused tokens were left in place rather than
removed, and four suggested sections could not be separated without violating
the cascade rule. Both are recorded above rather than papered over.

**Awaiting approval before Phase 6. No Phase 6 work has begun.**
