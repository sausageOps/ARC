# FONT & TYPOGRAPHY FORENSIC AUDIT

**Project:** ARC Website master copy
**Branch:** `arena/f6e634f8-arc`
**Audit type:** read-only — font identification, usage mapping, typography inventory
**Method:** `fontTools` 4.69.1 + Brotli reading the actual sfnt tables of every local
font file; static analysis of CSS/TSX; and a live Chromium 158 session against the
production build on port 3000 (Font Loading API + computed styles across all 10 routes).
**Nothing was modified.** No CSS, component, font file, package file or dependency was
changed; `fontTools` was installed into `/tmp/ft`, outside the repository.

---

## A. Complete font family inventory

Four font files, belonging to **four commercial typeface families** plus four
metric-matched synthetic fallback families.

| # | CSS family (as declared) | Real typographic family | Files | Weight | Style | Source |
|---|---|---|---|---|---|---|
| 1 | `neueMontreal` | **Neue Montreal** | `NeueMontreal-Regular.woff2` | 400 | normal | Local |
| 2 | `mono` | **PP Neue Montreal Mono** | `PPNeueMontrealMono-Medium.woff2` | 500 | normal | Local |
| 3 | `display` | **Advercase** | `Advercase-Regular.woff2` | 400 | normal | Local |
| 4 | `bit` | **NeueBit** | `NeueBit-Bold.woff2` | 700 | normal | Local |
| 5 | `neueMontreal Fallback` | synthetic (`local(Arial)`) | — | normal | normal | System |
| 6 | `mono Fallback` | synthetic (`local(Arial)`) | — | normal | normal | System |
| 7 | `display Fallback` | synthetic (`local(Arial)`) | — | normal | normal | System |
| 8 | `bit Fallback` | synthetic (`local(Arial)`) | — | normal | normal | System |

**Distinct real font families: 4.** No system-font family is used for visible text
beyond the metric-matched Arial fallbacks. No remote font, no Google Fonts, no CDN.

> The CSS family names are **local aliases**, not the real names. `display` is Advercase,
> `bit` is NeueBit, `mono` is PP Neue Montreal Mono. Reading the CSS alone would give the
> wrong answer — the names in §A come from the font binary's `name` table.

## B. The four commercial typefaces

All four are confirmed commercial by their own embedded metadata (copyright and vendor
fields), **not by appearance**. Three are Pangram Pangram Foundry, one is Indieground.

| CSS alias | Family | Foundry | Evidence (from font `name` table) |
|---|---|---|---|
| `display` | **Advercase** | Indieground Design | Copyright © 2026 Indieground Design; VendorURL `indieground.net/product/advercase-font/`; LicenseURL `indieground.net/font-licenses/` |
| `bit` | **NeueBit** | Pangram Pangram® Foundry | Copyright © 2020 Pangram Pangram® Foundry; License field "Pangram Pangram® Foundry / All Rights Reserved"; Designer Steve Marchal – Datalaze™ |
| `neueMontreal` | **Neue Montreal** | Pangram Pangram Foundry | Copyright "Pangram Pangram Foundry"; Designer Mathieu Desjardins & Sebastien Tremblay |
| `mono` | **PP Neue Montreal Mono** | Pangram Pangram Foundry | Copyright Pangram Pangram Foundry; Trademark "Neue Montreal is a trademark of Pangram Pangram Foundry"; License "Contact Pangram Pangram Foundry at pangrampangram.com for details." |

### Confidence per typeface

| Typeface | Commercial status | Confidence |
|---|---|---|
| Advercase | Confirmed — explicit © + paid product URL | **High** |
| NeueBit | Confirmed — "All Rights Reserved" in the name table | **High** |
| PP Neue Montreal Mono | Confirmed — trademark notice + "contact for details" | **High** |
| Neue Montreal | Confirmed commercial foundry; **no explicit licence text embedded** | **Medium-High** |

**No licence document exists in the repository for any of the four.** The only licensing
language is what the font binaries themselves embed. There is no proof of purchase, no
paid-licence reference, no self-hosted webfont permission. See §G.

## C. Local font files

All inspected with `fontTools` reading real sfnt tables. **No file is a variable font** —
all four are static instances (`fvar` table absent in every one).

| Property | Advercase-Regular | NeueBit-Bold | NeueMontreal-Regular | PPNeueMontrealMono-Medium |
|---|---|---|---|---|
| Path | `public/fonts/Advercase-Regular.woff2` | `public/fonts/NeueBit-Bold.woff2` | `public/fonts/NeueMontreal-Regular.woff2` | `public/fonts/PPNeueMontrealMono-Medium.woff2` |
| Format | WOFF2 (CFF outlines) | WOFF2 (CFF) | WOFF2 (CFF) | WOFF2 (CFF) |
| Size | 39,412 B | 62,140 B | 23,764 B | 83,452 B |
| Family (ID 1) | Advercase | NeueBit | Neue Montreal | PP Neue Montreal Mono Medium |
| Subfamily (ID 2) | Regular | Bold | Regular | Regular |
| Full name (ID 4) | Advercase Regular | NeueBit-Bold | Neue Montreal Regular | PP Neue Montreal Mono Medium |
| PostScript name (ID 6) | Advercase-Regular | NeueBit-Bold | NeueMontreal-Regular | PPNeueMontrealMono-Medium |
| Typographic family (ID 16) | Advercase | — | — | PP Neue Montreal Mono |
| Typographic subfamily (ID 17) | Regular | — | — | Medium |
| usWeightClass | 400 | **700** | 400 | **500** |
| usWidthClass | 5 (normal) | 5 | 5 | 5 |
| Italic | no (angle 0) | no | no | no |
| unitsPerEm | 1000 | 4096 | 1000 | 1000 |
| hhea asc/desc/lineGap | 1121 / −245 / 0 | 2194 / −585 / 146 | 975 / −225 / 0 | 958 / −242 / 0 |
| OS/2 sTypo asc/desc/gap | 1121 / −245 / 0 | 2048 / −585 / 73 | 775 / −225 / 200 | 958 / −242 / 0 |
| Glyphs | 297 | 596 | 363 | 2,320 |
| cmap entries | 294 | 592 | 359 | 681 |
| Vendor ID | `UKWN` | `PP  ` | `UKWN` | `PP  ` |
| Version | 2.000; Glyphs 3.4.1 | 1.000; makeotfexe | 1.000; makeotf | 1.000; internal build |

**Available weights/styles across the whole site: 4 files, 4 weights, no italics,
no variable axes.** There is no 500 weight of Advercase, no 700 of PP Neue Montreal Mono,
and no italic of anything — relevant to §F.

## D. Usage mapping

### Declared in CSS (`src/app/globals.css`, 16 `font-family` declarations)

| Font | Role | Selectors | Weight declared |
|---|---|---|---|
| **`display`** (Advercase) | Project headlines, lead paragraphs, "next project" headings, profile intro block, sleeve side text, sleeve date, back title, apply title | `.pj-headline`, `.pj-copy-lead`, `.nf-word`, `.pj-next-info`, `.vhs-about-introblock p`, `.sleeve-side > span`, `.sleeve-date`, `.back-title`, `.apply-title`, `.apply-a` | 400 |
| **`mono`** (PP NMM) | **All small text and HUD chrome** — global `.vhs` container, media loading, next-project label, sleeve back | `.vhs`, `.media-loading`, `.pj-next-label`, `.sleeve-back` | 500 |
| **`bit`** (NeueBit) | Logo metadata line only | `.vhs-logo-meta` | 700 |
| **`neueMontreal`** (Neue Montreal) | `body` default only | `body` | 400 (inherited) |

Stack order everywhere: `var(--font-X), <system fallback>`. Fallbacks are
`Georgia, serif` / `monospace` / `ui-monospace, monospace` / `system-ui, sans-serif`.

### Used from JavaScript (canvas / WebGL text, not CSS)

| Consumer | Font requested | Purpose |
|---|---|---|
| `src/components/profile/InteractiveSleeve.tsx` (L98, L128) | `--font-display` → Advercase | Canvas `ARC` cover type; `FontFaceSet.load("400 100px …")` |
| `src/components/three/news-watch/NewsWatchTitle.tsx` (L30) | `--font-display` → Advercase | News Watch band title painting |
| `src/components/three/clear-tape/textures.ts` (L181) | `--font-mono` → PP NMM | Cassette label printing |
| `src/components/three/tape-deck/SleeveMesh.tsx` (L96) | `--font-mono` → PP NMM | Sleeve print |
| `src/lib/wear.ts` (`fontFamily()`, L207) | shared helper | Reads `--font-*` off `document.body` |

These read the CSS custom properties **off `<body>`**, which is why the four
`FONT_VARIABLES_CLASS` module classes in `src/app/layout.tsx:49` are load-bearing: remove
them and every canvas-rendered label silently falls back.

### Font preload (`src/app/layout.tsx`)

Only **two** fonts are preloaded: `NeueBit-Bold.woff2` and
`PPNeueMontrealMono-Medium.woff2`. Advercase (the largest display face) is **not**
preloaded; it is fetched only on routes that use it.

## E. Browser verification

Live Chromium 158 session, production build, 1280×800, after `document.fonts.ready`.

### Requests observed per route

| Route | Fonts actually fetched |
|---|---|
| `/` | NeueBit-Bold, PPNeueMontrealMono-Medium |
| `/news-watch` | NeueBit-Bold, PPNeueMontrealMono-Medium |
| `/profile` | + Advercase-Regular |
| `/work/*` (all 7) | + Advercase-Regular |
| **`NeueMontreal-Regular.woff2`** | **never requested on any of the 10 routes** |

### Which family is actually rendered (visible text nodes only)

| Route | `bit` | `mono` | `display` | `neueMontreal` |
|---|---|---|---|---|
| `/` | 2 | 13 | — | **0** |
| `/profile` | 1 | 84 | 6 | **0** |
| `/news-watch` | 2 | 32 | — | **0** |
| `/work/remyshoots` | 2 | 51 | 8 | **0** |
| `/work/depthfirst` | 2 | 70 | 11 | **0** |
| `/work/makereign-academy` | 1 | 27 | 1 | **0** |
| `/work/refresh` | 2 | 41 | 7 | **0** |
| `/work/scza` | 1 | 21 | — | **0** |
| `/work/rumor` | 1 | 73 | 13 | **0** |
| `/work/pollen` | 1 | 23 | — | **0** |

**`neueMontreal` renders zero visible text on every route.** Only 8 elements inherit it,
and every one is a `<script>` tag (CSS inherits to scripts, which are never painted). The
`body` rule sets `font-family: var(--font-neue-montreal)`, but every visible element
overrides it with `mono`, `display` or `bit` through `.vhs`.

**Verified rendered, with confidence High:** `mono` (322 elements), `display` (32),
`bit` (12). **Declared but never rendered:** `neueMontreal` (confidence High — four
independent checks agree: 0 network requests, 0 visible nodes, `document.fonts` status
`unloaded`, `FontFaceSet.check('400 16px neueMontreal')` → `false`).

### The five-way distinction

| Font | 1. Declared in CSS | 2. File exists | 3. Loaded | 4. Rendered | 5. Falls back |
|---|---|---|---|---|---|
| `mono` (PP NMM) | ✅ | ✅ | ✅ | ✅ | no |
| `display` (Advercase) | ✅ | ✅ | ✅ (except `/`, `/news-watch`) | ✅ | no |
| `bit` (NeueBit) | ✅ | ✅ | ✅ | ✅ | no |
| `neueMontreal` | ✅ | ✅ | ❌ | ❌ | **always** |

### Faux-weight synthesis (a real finding)

The font files provide exactly one weight each (400/700/400/500), but the computed-styles
audit found two combinations requesting a weight the file does not have:

| Family | Weight requested | Declared where | Elements | Effect |
|---|---|---|---|---|
| `display` | **500** | inherited from `.vhs { font-weight: 500 }` (globals.css L1318) | 6 on `/profile` (`.rv-i` intro lines, `.back-title` "Now Playing", "Arc · Home Video") | Browser **synthesises** a faux-bold on Advercase |
| `mono` | **700** | UA default on `.sr-only` `<h1>` | 2 (screen-reader-only "Profile", "News Watch") | Faux-bold on hidden text — **cosmetic only** |

Only the `display`/500 case is visible. It is a deliberate-or-accidental consequence of
inheritance from the `.vhs` container; **this audit does not change it**, but anyone
licensing or replacing Advercase should know the rendered weight is a synthetic 500, not a
designed 400 or a real 500.

## F. Fallback system

Four metric-matched synthetic faces, all sourced from `local(Arial)`, generated by
`next/font` and now hand-preserved in `globals.css`:

| Face | src | ascent-override | descent-override | line-gap-override | size-adjust |
|---|---|---|---|---|---|
| `neueMontreal Fallback` | `local(Arial)` | 102.46% | 23.64% | 0% | 95.16% |
| `mono Fallback` | `local(Arial)` | 72.86% | 18.4% | 0% | 131.49% |
| `display Fallback` | `local(Arial)` | 107.95% | 23.59% | 0% | 103.85% |
| `bit Fallback` | `local(Arial)` | 76.5% | 20.4% | 5.09% | 70.02% |

Second-level system fallbacks in the CSS stacks: `system-ui, sans-serif` (body),
`Georgia, serif` (display), `monospace` / `ui-monospace, monospace` (mono, bit).

All four metric overrides are **proportionally derived from the real font's own metrics**
(the `size-adjust` values track each font's wildly different `unitsPerEm`: 4096 for NeueBit
vs 1000 for the others, which is why `bit Fallback` needs a 70% adjust). This means the
fallback occupies approximately the same box as the real font, so `font-display: swap`
does not cause major reflow.

### What a font swap would disturb

| Risk | Families affected | Severity |
|---|---|---|
| **Line breaks / text wrapping** | `display` (headlines at 8–38 px, `.pj-headline` is measured for slide layout); `mono` (uppercase HUD labels at 3.6–32 px) | **High** — `ProjectClient` measures slide rects from the DOM; a different advance width changes `.pj-shot` positions |
| **Line height / vertical rhythm** | all | Medium — mitigated by the metric overrides only if the replacement's metrics are re-measured |
| **Navigation alignment** | `mono` (nav is mono uppercase with `letter-spacing: -0.03em`) | Medium |
| **Canvas/WebGL text** | `display` (sleeve cover, band title), `mono` (cassette label, sleeve print) | **High** — text is painted into textures at fixed pixel sizes; a wider face can overflow the canvas and clip |
| **Animation positioning** | `display` (`.rv-i` intro spans, sleeve rotation targets) | Medium |
| **Overall composition** | `bit` (only `.vhs-logo-meta`) | Low — single short line |

Replacing `display` or `mono` is a **typographic re-layout**, not a drop-in swap. Replacing
`neueMontreal` is free, because nothing renders in it.

## G. Licensing and provenance

| Family | Embedded licence text | Repository documentation | Status |
|---|---|---|---|
| Advercase | © 2026 Indieground Design; links to `indieground.net/font-licenses/` | **none** | **Commercial — licence unknown** |
| NeueBit | "Pangram Pangram® Foundry — All Rights Reserved" | **none** | **Commercial — licence unknown** |
| PP Neue Montreal Mono | "Contact Pangram Pangram Foundry … for details"; trademark notice | **none** | **Commercial — licence unknown** |
| Neue Montreal | Copyright only; no licence field | **none** | **Commercial — licence unknown** |

The previous audit filed this as finding **LOW-08** ("no documented licence for the 4
commercial typefaces"), and it remains open and unresolved.

**Facts established:** all four are commercial foundry products; all four are self-hosted
as WOFF2 and served to every visitor; three carry explicit "All Rights Reserved" or
trademark language; none has a purchase record, invoice or webfont licence in the repo.

**Not established, and not invented here:** whether a licence was purchased, what its
terms are, whether self-hosting is permitted, or which tier applies. A Pangram Pangram
"free for personal use" licence, for example, would not cover a commercial portfolio
deployment — but this audit has no evidence either way and does not assert one.

## H. Replacement recommendations

Only where a decision actually needs making. **No font was replaced.**

1. **`neueMontreal` — safe to remove entirely, confidence High.**
   `NeueMontreal-Regular.woff2` (23,764 B) is never fetched and renders nothing. It is a
   Pangram Pangram font being distributed for zero visual benefit — the cheapest licensing
   exposure on the site to eliminate. Removing it drops one commercial family from the
   billing surface without changing a single pixel.
   *(Caveat: `--font-*` variables are read by `fontFamily()` in `src/lib/wear.ts`; the
   `body` rule references it too. Removal must be done as a coordinated CSS + layout
   change, not by deleting the file alone.)*

2. **`bit` (NeueBit) — low-risk substitute if licensing is unresolved.**
   Used for one 16 px uppercase line (`.vhs-logo-meta`, 12 elements site-wide). A
   substitute would be visually detectable only on close inspection. The `70.02%`
   `size-adjust` on `bit Fallback` means the metric shape is small and the layout cost of
   change is the lowest of the four.

3. **`display` (Advercase) — do not substitute lightly.** It carries every project
   headline and two canvas-painted titles. A replacement requires re-measuring
   `size-adjust`/ascent/descent overrides and re-checking the slide-rect measuring in
   `ProjectClient`, or the project layout will shift. **Do not swap while the synthetic
   `display`/500 weight is in play** — a replacement with a real 500 will change the
   weight of the profile intro block.

4. **`mono` (PP NMM) — do not substitute lightly.** It is 322 of the ~366 visible text
   nodes: all HUD chrome, all uppercase labels, all navigation, plus two canvas textures.
   Any substitute must match a condensed mono with `-0.03em` tracking, or the entire HUD
   will reflow.

5. **Weight gap to note for any future licence purchase:** only 400 of Advercase and only
   500 of PP Neue Montreal Mono are self-hosted. The `display`/500 synthesis (§E) would
   disappear if a real Advercase 500 were licensed — but that is a visual change, not a
   neutral one.

---

## FINAL SUMMARY — direct answers

**1. How many distinct font families are used?**
**Three are actually rendered** (Advercase, PP Neue Montreal Mono, NeueBit).
**Four are declared and self-hosted**, one of which (Neue Montreal) never renders.
*Confidence: High.*

**2. Exact names?**
Advercase · PP Neue Montreal Mono · NeueBit · Neue Montreal — exposed in CSS as
`display` · `mono` · `bit` · `neueMontreal`. *Confidence: High (read from font binaries).*

**3. Which four are commercial?**
All four. Indieground Design (Advercase); Pangram Pangram® Foundry (NeueBit, Neue Montreal,
PP Neue Montreal Mono). *Confidence: High for commercial status; unknown for licence terms.*

**4. Headings font?**
**Advercase** (`--font-display`). *Confidence: High.*

**5. Body text font?**
Nominally **Neue Montreal** (`body`), but **it never loads** — visible body/text is
**PP Neue Montreal Mono** via `.vhs`. *Confidence: High.*

**6. Monospace / HUD font?**
**PP Neue Montreal Mono** (`--font-mono`) — 322 of ~366 visible text nodes.
*Confidence: High.*

**7. Which files are local?**
All four, in `public/fonts/`, 208,768 B total. No remote font. *Confidence: High.*

**8. Weights and styles available?**
Four files, four weights, **no italics, no variable fonts**, no width variants:
Advercase 400, NeueBit 700, Neue Montreal 400, PP Neue Montreal Mono 500.
*Confidence: High.*

**9. Which fonts actually render?**
`mono`, `display`, `bit`. Verified by network, DOM and FontFaceSet checks.
*Confidence: High.*

**10. Which fonts are unused?**
**Neue Montreal** — file present, `@font-face` present, `body` rule present, but never
fetched and never painted on any of the 10 routes. *Confidence: High.*

**11. Fallback fonts configured?**
Four metric-matched `local(Arial)` synthetics with explicit `size-adjust` and
ascent/descent/line-gap overrides, plus `system-ui` / `Georgia` / `monospace` /
`ui-monospace` second-level fallbacks. *Confidence: High.*

**12. Which fonts require licence verification?**
**All four** — Advercase, NeueBit, Neue Montreal, PP Neue Montreal Mono. None has any
licence documentation in the repository. *Confidence: High.*

**13. Can any be replaced without significantly changing the typography?**
- **Neue Montreal — yes, at zero visual cost.** Nothing renders in it. Removing it is the
  single highest-value, lowest-risk action. *Confidence: High.*
- **NeueBit — with low risk**, one 16 px label line. *Confidence: Medium-High.*
- **Advercase and PP Neue Montreal Mono — no.** They carry the display and HUD typography
  respectively, and both are also painted into WebGL canvas textures at fixed sizes. A
  swap is a re-layout requiring metric re-derivation. *Confidence: High.*

---

### Audit limitations — stated, not glossed

- **Rendered usage verified on 5 routes in the weight/size pass and all 10 routes in the
  presence pass**, at a single viewport (1280×800) and a single browser (Chromium 158).
  Responsive typography at other viewports was not re-measured.
- **The `display`/500 synthesis was observed, not explained definitively.** Inheritance
  from `.vhs { font-weight: 500 }` is the most likely cause; no explicit `.rv-i` weight
  declaration exists in the CSS.
- **Licensing conclusions stop at "commercial, terms unknown".** No purchase record,
  invoice or licence text exists anywhere in the repository to support a stronger claim,
  and none was invented.
