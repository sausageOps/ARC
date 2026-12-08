# CSS ARCHITECTURE

**File:** `src/app/globals.css` — the single stylesheet for the whole site.
**Size:** 2,862 lines (2,761 pre-Phase-5 + comments and tokens).
**Loaded by:** `src/app/layout.tsx` via `import "./globals.css"` — there are no
other stylesheets, no CSS Modules, no Tailwind and no CSS-in-JS.

This document explains how the stylesheet is organised and how to change it
safely. It describes the architecture that exists; it does not propose a
redesign.

---

## 1. Guiding rule

> **The cascade position of a rule is part of the design.**

Two identical declarations in different places are not interchangeable. This
stylesheet contains 90 repeated selectors and 22 media queries whose position
alone decides which one wins. Therefore:

- **Never reorder rules to make the file look tidier.**
- **Never merge two rules** unless they are adjacent *and* have exactly the
  same declaration body — the minifier already does that safely.
- **Never change selector specificity** as part of a cleanup.
- Add descriptive comments *around* the existing rules; do not move them.

Phase 5 reorganised this file **by annotation only**: not one selector, at-rule
or declaration was moved (see §10 and `PHASE_5_CSS_ARCHITECTURE_REPORT.md` §8).

---

## 2. Section organisation

Every section is introduced by a banner comment:

```css
/* ==========================================================================
   5  PROJECT PAGES  (.pj-*)
      The project reader: viewport, metadata, story, shots, copy, lightbox
      (zoom) and the custom cursor caption.
   ========================================================================== */
```

Current sections, in document order:

| § | Title | Lines | Contents |
| :-: | --- | --- | --- |
| — | Font registration | 1–8 | `next/font` output. **Generated — do not hand-edit.** |
| 0 | Design tokens | 9–131 | `:root` token layer (see §4). |
| 1 | Reset and document base | 132–163 | `*`, `html,body`, `.tv` clipper, overflow locks. |
| 2 | Link treatment and hover animations | 164–277 | `a`, `a:before`, the two channel-hover keyframes. |
| 3 | Grain / noise film overlay | 278–329 | `.grain*`, `grain-shift`. |
| 4 | Homepage / channel shell | 330–365 | `.chrome`, `.logo`, `.footer`. |
| 5 | Project pages | 366–736 | `.pj-*` — reader, shots, copy, lightbox, cursor caption. |
| 6 | 404 / "no feed" screen | 737–961 | `.nf-*` — distorted word, static, bars. |
| 7 | News Watch | 962–1030 | `.nw-*` — screen, still, ticker. |
| 8 | Next tape | 1031–1126 | `.pj-next-*` — cassette/sleeve footer. |
| 9 | Next-project progress | 1127–1143 | `.pj-progress`, loader dashes. |
| 10 | Reveal utility | 1144–1259 | `.rv*` entrance primitives. |
| 11 | `.tv` viewport shell | 1260–1295 | The monitor frame. |
| 12 | **`.vhs` core composition** | 1296–1844 | Unit system, CRT, header, caption, footer, loader, cert. |
| 13 | Profile / about + sleeve print | 1845–2417 | `.vhs-about`, `.sleeve-*`, `.back-*`. |
| 14 | Apply overlay | 2418–2547 | `.apply*` — long-form body copy over the canvas. |
| 15 | View transitions | 2548–2786 | `::view-transition*`, channel keyframes. |
| 16 | Responsive overrides | 2787–2863 | Trailing breakpoint overrides. |

> **On the suggested 19-section outline:** the brief proposed separating
> *"3D interface / HUD"*, *"galleries and lightboxes"*, *"loading and transition
> states"* and *"accessibility"* into their own sections. In this stylesheet
> those rules are **interleaved** with the components that own them — the `.pj-zoom`
> lightbox sits inside the project section, the loader sits inside `.vhs`, and the
> `.rv` reveal utility is already its own block. Extracting them into separate
> sections would have required **moving rules**, which §3 of the brief forbids.
> They are therefore documented in place (§8) rather than extracted.

---

## 3. Section banners

Format:

```
/* ==========================================================================
   <number> <TITLE>  (<primary selector scope>)
      <one or two lines explaining what lives here and any trap>
   ========================================================================== */
```

Rules for banners:

- The number is left-padded to two characters (`9 `, `13`), so a banner stays
  greppable: `grep -n "^   [0-9]" src/app/globals.css`.
- Numbers ascend. A new section appended at the end takes the next number.
- Never renumber existing sections — the numbers are referenced by
  `PHASE_5_CSS_ARCHITECTURE_REPORT.md` and by `tests/css.test.ts`.
- If a section gains a trap (an overriding rule, a forced colour, a
  load-bearing variable) record it in the banner. The banner is the only
  documentation a future editor is guaranteed to read.

---

## 4. Token system

### 4.1 Naming convention

Tokens use `--<category>-<role>`, not `--<category>-<value>`. A token is named
for the **job it does**, which is why two tokens can hold the same literal.

| Prefix | Meaning | Example |
| --- | --- | --- |
| `--font-*` | Font stacks (written by `next/font`) | `--font-display` |
| `--text-*` | Text colour roles | `--text-strong`, `--text-muted` |
| `--surface-*` | Painted panel surfaces | `--surface` |
| `--leading-*` / `--tracking-*` | Typographic metrics | `--leading-tight` |
| `--ease-*` / `--motion-*` | Motion | `--ease-out-expo`, `--motion-off` |
| `--u`, `--s`, `--type*`, `--pad-*` | The container-query scale (§7) | `--u` |
| `--channel-*` | Scoped to the view-transition effect | `--channel-ms` |

### 4.2 The base token block

`:root` at line 9 holds **9 original tokens** in their original order, followed
by **7 tokens added in Phase 5**. The original nine are preserved byte-for-byte
because their position in the cascade is part of the design:

```css
--bg  --brand  --light  --gray-100  --gray-200
--body  --foot  --label  --edge
```

Phase 5 appends (`CSS_TOKEN_INVENTORY.md` has the full table):

```css
--text-strong  --text-muted  --surface
--leading-tight  --tracking-tight
--ease-out-expo  --motion-off
```

**Appending is safe; reordering is not.** `--edge` is redefined inside
`@media (max-width: 900px)`, so anything that reorders the `:root` blocks can
change which value wins.

### 4.3 The hard rule on colours

> **A colour is never merged into another token just because the hex matches.**

`#fff` appears 7 times in this file *after* tokenisation. It is text in some
places and a **background** in others (`@media` link squares, `.nf-bars`,
loader ticks/dashes, sleeve rules, barcode). Those are different jobs:

- `--text-strong` means "emphasis text on a dark surface".
- A white *fill* is a graphic object and stays literal.

The same reasoning protects `#111`: it is `--surface` on six panels, but it is
also a gradient stop in `--about-fade`, `--apply-fade` and the `--pj-fade` mask,
where it means "fully opaque for the mask". Those stops stay literal.

---

## 5. Typography

Fonts are registered by `next/font` (`src/app/fonts.ts`) and emitted at the top
of this file:

| Variable | Family | Registered |
| --- | --- | --- |
| `--font-neue-montreal` | Neue Montreal + metric-matched Arial fallback | `.neuemontreal_…__variable` |
| `--font-mono` | PP Neue Montreal Mono (500) | `.mono_…__variable` |
| `--font-display` | Advercase (400) | `.display_…__variable` |
| `--font-bit` | Neue Bit (700) | `.bit_…__variable` |

The four `__variable` classes are placed on `<body>` by `layout.tsx`.

> **These classes are load-bearing.** `src/lib/wear.ts` `fontFamily()` reads
> `--font-display` / `--font-mono` from `getComputedStyle(document.body)` at
> runtime, and `ProfileClient`, `ClearTape` and `TapeDeck3D` depend on it for
> canvas and texture text. `NewsWatchScene3D` reads `--font-display` directly.
> **Deleting a `__variable` class silently drops the site to fallback fonts.**
> A pre-Phase-5 audit claimed these were "phantom"; it was wrong.

Usage pattern: `font-family: var(--font-display), Georgia, serif;` — always keep
the literal fallback after the token.

---

## 6. Colour system

Two colour systems coexist. They are not duplicates; they belong to different
visual layers.

**A. Deck / editorial layer** — uses the base tokens.

| Role | Token | Literal |
| --- | --- | --- |
| Document fill | `--bg` | `#111` |
| Panel surface | `--surface` | `#111` |
| Primary text | `--light` | `#fcf8ef` |
| Emphasis text | `--text-strong` | `#fff` |
| Secondary text | `--label` / `--text-muted` | `#ffffffbf` |
| Muted structural text | `--gray-100` | `#e4dfd9` |

**B. CRT / channel layer** — deliberately literal values, never tokenised.
These encode the analogue-video look:

| Role | Values |
| --- | --- |
| RGB channel split (red) | `#ff2846bf/a6/b3/59/99` |
| RGB channel split (blue) | `#2896ffbf/a6/b3/59/99` |
| Blend noise | `#131313` `#00c0c0` `#c000c0` `#0000c0` |
| Tape shadow | `#0000008c` `#050505` `#f6f5ee` |

The alpha suffixes are the animation itself — channel-hover and cert-in/out
step through different alphas at different keyframe percentages. Collapsing them
into one token would destroy the effect.

---

## 7. Spacing, sizing and the unit system

Most spacing is **not** in pixels. Inside `.vhs` everything is derived from a
container-query unit:

```css
--u:         min(calc(100cqw / 1728), calc(100cqh / 1117));  /* design width */
--pad-x:     max(12px, 3.2cqw);
--pad-y:     max(12px, 3.6cqh);
--margin:    calc(40 * var(--u) + var(--pad-x));
--type:      max(12px, calc(18 * var(--u)));
--type-s:    max(11px, calc(16 * var(--u)));
```

`calc(<n> * var(--u))` is the scale unit — `--u` is used **110 times**. Do not
replace these with pixel values; the whole composition is resolution-independent
because of them.

The `--s` scale in section 13 is the same idea at sleeve scale
(`--s-fill`, overridden per breakpoint).

**Where pixel spacing is used** it is usually one-off and intentional
(`calc(40 * var(--u))`, `16px` gaps in narrow layouts). These stay literal.

---

## 8. Component styling notes

- **Project reader (§5)** — `.pj-view` is the scroll container; `--pj-top` /
  `--pj-bottom` define its mask band and are redefined at three breakpoints.
  The lightbox `.pj-zoom` deliberately paints its **own** `#111` surface rather
  than `--surface`, because its stacking context differs from the panels.
- **404 (§6)** — `.nf-bars` is a six-layer `repeating-linear-gradient` of
  all-literal colours; `#131313` and the C0 scanlines must stay together.
- **Deck (§12)** — `.vhs` declares the unit system; every rule below it depends
  on `--u`, `--pad-x`, `--pad-y`. `html.bw` switches the whole deck to
  grayscale via `filter`.
- **Sleeve print (§13)** — pure container-query art (`.sleeve-*`, `.back-*`).
  Coordinates like `calc(772 * var(--s))` are print-registration positions, not
  spacing. Never normalise them.
- **Apply (§14)** — forces `color`/`background` with `!important` (the file's
  only `!important`) to override the deck, and masks the canvas with a gradient.
- **Reduced motion** — handled per component (5 blocks) plus a global
  `transition-duration: var(--motion-off)` reset. **Keep both layers.**

---

## 9. Animations

23 keyframes, all named `<scope>-<action>`:

| Scope | Keyframes |
| --- | --- |
| `channel-` | `hover-logo`, `hover`, `snow`, `blue`, `out`, `in` |
| `crt-` | `roll`, `flicker` |
| `nf-` | `static-flare`, `bars-in`, `jolt`, `tear` |
| `swap-`, `cert-`, `sleeve-`, `foot-`, `pj-`, `nw-`, `grain-`, `media-` | `swap-out/in`, `cert-in/out`, `sleeve-in`, `foot-out`, `pj-zoom-in`, `nw-ticker`, `grain-shift`, `media-tracking/blink` |

Conventions:

- Keyframes are declared **next to the rule that uses them**, so a component
  section is self-contained. Do not centralise them.
- `--ease-out-expo` is the primary easing (10 uses). `step-end` is used
  deliberately for the glitch effects — it is not an oversight.
- Every keyframe is referenced; `tests/css.test.ts` enforces this.

---

## 10. Responsive strategy

Nine distinct media queries:

| Query | Purpose |
| --- | --- |
| `(max-width: 1024px)` ×2 | Tablet + below |
| `(min-width: 1025px)` | Desktop-only enhancements |
| `(max-width: 900px)` | Mid tablet |
| `(min-width: 701px) and (max-width: 1024px)` | Tablet-only |
| `(max-width: 700px)` | Phone |
| `(min-width: 701px)` | Not-phone |
| `(hover: hover)` | Pointer-capable devices only |
| `(hover: hover) and (prefers-reduced-motion: no-preference)` | Hover effects that are also safe to animate |
| `(prefers-reduced-motion: reduce)` ×5 | Motion opt-out |

Breakpoints are **literal values, not tokens** — `@media` cannot read custom
properties, and a build-time preprocessor would be a new dependency. A comment
in each banner states the intent instead.

Section 16 holds trailing overrides that must come last to win. Rules are
repeated there on purpose.

---

## 11. Exceptional hardcoded values

Left literal deliberately. Do not "clean these up":

| Value | Where | Why literal |
| --- | --- | --- |
| `#fff` (×7) | backgrounds/fills | Graphic objects, not text roles |
| `#000` (×19) | masks, scanlines, shadows | Mask stops mean "fully opaque" |
| `#0000` (×7) | gradient/mask transparency | Part of a stop pair |
| `#131313`, `#00c0c0`, `#c000c0`, `#0000c0` | `.nf-bars` | Blend-mode noise composition |
| `#ff2846*`, `#2896ff*` | channel/cert keyframes | Per-keyframe alpha is the effect |
| `#050505`, `#f6f5ee`, `#0000008c` | tape, sleeve | Physical-material shading |
| `calc(<n> * var(--u))` (×110) | `.vhs` | Resolution-independent scale |
| `!important` (×1) | `.apply` colours | Must beat deck inheritance |

---

## 12. Rules for future modification

1. **Read the section banner first.** It records the traps.
2. **Never reorder or merge rules.** Add at the end of the relevant section.
3. **Never change specificity** while editing.
4. **Adding a token?** Only if the value is reused **and** serves one role.
   Append it at the end of the `:root` block; never reorder existing tokens.
5. **Never tokenise** a keyframe alpha, a mask stop, or a `calc(* var(--u))`.
6. **Keep `var(--font-*)` and its literal fallback together** in `font-family`.
7. **Keep both reduced-motion layers** (per-component + `--motion-off`).
8. **Never hand-edit the font registration block** (§ — it is `next/font` output).
9. **Update the banner** when you add a trap to a section.
10. **Bump expectations in `tests/css.test.ts`** only with a deliberate,
    explained structural change — that test exists to stop silent drift.

### Verifying a change

```bash
npm run verify                                  # types, lint, build, 79 tests
node --test tests/css.test.ts                   # stylesheet guards only
```

Then compare the emitted CSS against a known-good build:

```bash
# after a build, compare selector→declaration pairs
ls .next/static/css/                            # note the hash
```

The hash in `.next/static/css/` changes whenever the file's content changes;
compare the previous hash's file to the new one. `PHASE_5_CSS_ARCHITECTURE_REPORT.md`
§9 documents the comparison method used in Phase 5.
