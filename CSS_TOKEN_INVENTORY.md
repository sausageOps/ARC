# CSS TOKEN INVENTORY

Complete record of every custom property in `src/app/globals.css`, with its
literal value, the job it does, and where it is used.

**Totals:** 19 tokens declared in the base `:root` (9 original + 7 added in
Phase 5 + 3 font stacks), plus 15 more declared in scoped blocks
(`.vhs`, `.vhs-about`, `.apply`, sleeve, channel). **34 distinct token names.**

- **9 original tokens** — untouched, in their original order.
- **7 tokens added in Phase 5** — each replaces a literal that was repeated
  with a single meaning.
- **4 original tokens are unused** (`--brand`, `--gray-200`, `--body`,
  `--label`). They were unused before Phase 5 too. They are **preserved, not
  removed**, because removing part of the original token layer is a separate
  decision and outside this phase's mandate. Flagged in §13 of the report.

> **Rule:** a token is introduced only when a value is genuinely reused *and*
> serves one role. A colour is **never** merged into another token just because
> the hex matches.

---

## 1. Base token layer — `:root` (line 9)

### 1.1 Original tokens (unmodified)

| Token | Original value | Semantic purpose | Uses |
| --- | --- | --- | --- |
| `--bg` | `#111` | Document fill behind everything | **3** — `html,body`, `.vhs`, `.vhs-loader` |
| `--brand` | `#ff3131` | Brand red | **0** — *unused, preserved* |
| `--light` | `#fcf8ef` | Default body text colour | **1** — `html,body` |
| `--gray-100` | `#e4dfd9` | Muted structural text (chrome, counters, captions) | **5** |
| `--gray-200` | `#b2aeab` | Secondary grey | **0** — *unused, preserved* |
| `--body` | `clamp(13px, 0.926vw, 18px)` | Body text scale | **0** — *unused, preserved* |
| `--foot` | `clamp(14px, 1.042vw, 20px)` | Footer/chrome text scale | **1** — `.footer` |
| `--label` | `#ffffffbf` | Small-caps label colour | **0** — *unused, preserved* |
| `--edge` | `40px` | Page gutter for the chrome layer | **2** — `.chrome` L/R padding (redefined to `20px` in `@media (max-width: 900px)`) |

### 1.2 Tokens added in Phase 5

All seven are appended **after** the original nine, so no original declaration
moved.

| Token | Value | Semantic purpose | Replaces | Uses |
| --- | --- | --- | --- | --- |
| `--text-strong` | `#fff` | Emphasis text inside a dark panel | `color: #fff` | **15** |
| `--text-muted` | `#ffffffbf` | Secondary / meta text | `color: #ffffffbf` | **7** |
| `--surface` | `#111` | Painted panel surface over `--bg` | `background: #111` | **6** |
| `--leading-tight` | `1.2` | Body/meta line rhythm | `line-height: 1.2` | **19** |
| `--tracking-tight` | `-0.02em` | Body/meta letter tracking | `letter-spacing: -0.02em` | **14** |
| `--ease-out-expo` | `cubic-bezier(0.16, 1, 0.3, 1)` | Primary decelerating ease (entrances, sleeve, transforms) | identical `cubic-bezier()` | **9** |
| `--motion-off` | `0.01ms` | "Instant" duration under `prefers-reduced-motion` | `0.01ms` | **4** |

**Why `--text-strong` and `--text-muted` coexist with `--light`/`--label`**
(the brief's warning, honoured):

- `--light` is the **document default**, set once on `body`.
- `--text-strong` is **local emphasis** inside a panel.
- `--label` is the **small-caps label treatment**.
- `--text-muted` is **generic secondary text**.

They resolve to the same colours today. They are different jobs, and collapsing
them would lock four independent decisions together.

**Why `--surface` coexists with `--bg`:** `--bg` fills the document;
`--surface` paints a panel that sits *over* it. Six panels use it today. If the
document background ever changes, the panels should not follow automatically.

### 1.3 Font stack tokens

Declared by the generated `next/font` variable classes (not by hand), consumed
by `font-family: var(--font-*), <fallback>` and read at runtime by
`src/lib/wear.ts` and `NewsWatchScene3D`.

| Token | Value | Uses |
| --- | --- | --- |
| `--font-neue-montreal` | `"neueMontreal", "neueMontreal Fallback"` | **1** (`html,body`) |
| `--font-mono` | `"mono", "mono Fallback"` | **4** |
| `--font-display` | `"display", "display Fallback"` | **10** |
| `--font-bit` | `"bit", "bit Fallback"` | **1** |

> **Load-bearing.** `wear.ts fontFamily()` reads `--font-display` / `--font-mono`
> from `getComputedStyle(document.body)`. `ProfileClient`, `ClearTape` and
> `TapeDeck3D` draw canvas/texture text with them. The `__variable` classes must
> stay on `<body>`.

---

## 2. Scoped tokens — the unit system

Declared on `.vhs` (section 12) and redefined at breakpoints. These make the
deck resolution-independent.

| Token | Value | Purpose |
| --- | --- | --- |
| `--u` | `min(calc(100cqw / 1728), calc(100cqh / 1117))` | Master scale unit from the 1728×1117 design frame — **110 uses** |
| `--pad-x` | `max(12px, 3.2cqw)` | Horizontal safe padding |
| `--pad-y` | `max(12px, 3.6cqh)` | Vertical safe padding |
| `--margin` | `calc(40 * var(--u) + var(--pad-x))` | Content margin — **32 uses** |
| `--type` | `max(12px, calc(18 * var(--u)))` | Body type scale — **22 uses** |
| `--type-s` | `max(11px, calc(16 * var(--u)))` | Small type scale — **7 uses** |
| `--pad-y` | — | (redefined at breakpoints alongside the above) |
| `--ink` | `#ece9e1` | Deck ink colour — **5 uses** |
| `--ink-dim` | `#ece9e180` | Dimmed ink — **1 use** |
| `--about-top` | `calc(157 * var(--u) + var(--pad-y))` | Profile section offset |
| `--pj-top` / `--pj-bottom` | `calc(142 * var(--u) + var(--pad-y))` / `calc(171 * var(--u) + var(--pad-y))` | Project viewport mask band |
| `--hit-x` / `--hit-y` | `8px` / `8px` (and `20px` / `18px` for buttons) | Enlarged tap target padding/margin |
| `--square-lift` | `0.035em` (phone: `0.06em`) | Optical alignment of the nav square |
| `--s` / `--s-fill` | sleeve scale, `min(...)` | Sleeve print scale |
| `--about-fade` / `--apply-fade` / `--pj-fade` | `linear-gradient(...)` | Mask gradients — literal `#000` stops |
| `--nav-gap`, `--side`, `--k`, `--zp`, `--a`, `--b`, `--size`, `--loaded` | misc | Set by components at runtime (`style.setProperty`) |

> `--a`, `--b`, `--size`, `--loaded`, `--k`, `--zp` are written from TypeScript
> (`NotFoundClient`, `ZoomLightbox`, `ProjectClient`). **Do not remove them**
> even if a CSS-only search shows few uses — grep `src/` before touching them.

---

## 3. Channel tokens — view-transition scope

Declared in a late `:root` (line ~2557) so they apply only to the
`::view-transition` pseudo-tree.

| Token | Value | Purpose |
| --- | --- | --- |
| `--channel-ms` | `0.9s` | Duration of the channel-in/out swap |
| `--channel-snow` | inline SVG data URI (180×180 turbulence) | Static noise overlaid during the swap |
| `--channel-bands` | `repeating-linear-gradient(...)` of literal `#000` | Horizontal scan bands |

---

## 4. Values deliberately left hardcoded

| Value | Occurrences | Where | Reason |
| --- | --- | --- | --- |
| `#fff` | 7 | `.vhs-head a[aria-current]::after` background, `.nf-bars`, loader ticks/dashes, `.sleeve-rule` border, `.back-barcode` background, `@media` link square | These are **fills**, not text roles |
| `#000` | 19 | `--about-fade`, `--apply-fade`, `--pj-fade`, `--channel-bands`, barcode text, `::view-transition` fill, `channel-blue` keyframes | Mask stops and graphic fills |
| `#0000` | 7 | gradient/mask transparency pairs | Part of a stop pair; changing one half breaks the gradient |
| `#131313`, `#00c0c0`, `#c000c0`, `#0000c0` | 6, 2, 2, 2 | `.nf-bars` | Blend-mode noise composition |
| `#ff2846bf/a6/b3/59/99` | 3+3+2+2 | channel-hover, cert-in/out, `.pj-copy` text-shadow | Each alpha is a distinct keyframe state |
| `#2896ffbf/a6/59/a6` | 3+4+2 | same | Blue half of the RGB split |
| `#050505`, `#0000008c`, `#f6f5ee`, `#fff9`, `#fff0`, `#ffffff0d`, `#ece9e1*` | various | tape, sleeve, CRT, text-shadows | Physical-material shading; no shared role |
| `line-height: 1`, `0.8`, `1.4`, `0.95` | — | headings, tight captions | Optical per-element leading |
| `letter-spacing: -0.03em`, `-0.01em`, `0.08em` | — | display headlines, barcode | Optical tracking |
| `z-index` (14 distinct: `0`–`60`) | — | layering | Every layer is intentional and ordered; a shared scale would invite reordering the stack |

---

## 5. Verification

`tests/css.test.ts` enforces, on every run:

1. All 9 original tokens are present with their **exact original values**
   (checked against the base `:root` block only, since `--edge` is redefined in
   a media query).
2. All 7 Phase 5 tokens are present and **resolve to their exact original literal**.
3. **No token references itself** — this guards the exact bug encountered during
   Phase 5, where a bulk substitution rewrote `--ease-out-expo` to
   `var(--ease-out-expo)`.
4. Every token is used, except the four documented-unused originals.
5. All 23 keyframes exist, are named, and are referenced.
6. The 9 breakpoints are intact.
7. Reduced-motion handling (both layers) is present.
8. The four `--font-*` variable classes and 8 `@font-face` blocks are intact.
