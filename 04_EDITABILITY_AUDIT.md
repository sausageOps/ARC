# 04 — Editability Audit

**Question answered here:** do we actually *own and control* the working implementation, or can we merely
view it?

**Short answer:** yes, we own it. Content, copy, media, layout, typography and animation are all in files
we can edit without touching a compiled or obfuscated artefact. There is no CMS, no external bundle and no
encrypted/compiled code. The friction points are granularity issues (a 2,761-line stylesheet, five large
components, thin tokens), not ownership issues.

---

## 1. Content editability

| Content | Where it lives | Edit difficulty |
| --- | --- | --- |
| All project copy, summaries, client, year, services, results | `src/data/site-data.json` → `work.<slug>` | **Easy** — one JSON file |
| Case-study editorial sections (36 across 4 projects) | `site-data.json` → `work.<slug>.sections[]` (`at`, `label`, `lead`, `body[]`) | **Easy** |
| Media slide order, kind, alt, poster, pairing | `site-data.json` → `work.<slug>.slides[]` | **Easy** |
| Home tape list, titles, disciplines, descriptions, years | `site-data.json` → `home.projects[]` | **Easy** |
| Profile intro, engagements, achievements, history, socials, availability | `site-data.json` → `profile.about` | **Easy** |
| News Watch pictures and 11 headlines | `site-data.json` → `newsWatch` | **Easy** |
| Ticker speed | `newsWatch.animationDuration` (`"118.6s"`) | **Easy** |
| Page `<title>` / description / OG per route | `src/app/*/page.tsx` `metadata` + `work.<slug>.seoDescription` | Moderate (one literal per route) |
| Nav labels (`[PROFILE]`, `[NEWS WATCH]`, …) | `ProjectChrome.tsx` / `HomeClient.tsx` | Moderate |
| `alt` text for certificates and fallback stills | Hardcoded in `ProfileClient.tsx` (7 strings), `NewsWatchClient.tsx` (1) | Moderate — not in data |
| Footer / legal copy | In `ProjectChrome.tsx` | Moderate |
| Site name `"Arc ©'26"` | `layout.tsx` constant + repeated in page modules | **Scattered** — 4+ locations |

**Evidence for the "content is separated" claim:** a scan for JSX text nodes longer than 25 characters
across all components returned **zero** hits. Every paragraph in the site comes from JSON. Editing the
entire body copy of a project therefore requires touching exactly one file and no component.

**Assessment: strong.** The one design smell is that the *site identity string* and per-page metadata are
repeated as literals rather than derived from one `site` block — a rename would be a find-and-replace
across ~6 files. Impact: LOW.

---

## 2. Visual editability

| Aspect | Location | Assessment |
| --- | --- | --- |
| Colour palette | `:root` `--bg`, `--brand`, `--light`, `--gray-100/200`, `--label` | **Partly centralised.** But **147 hex literals / 59 distinct values** bypass the tokens |
| Type scale | `--body: clamp(13px, .926vw, 18px)`, `--foot: clamp(14px,1.042vw,20px)` | **Centralised** |
| Font families | `--font-neue-montreal`, `--font-mono`, `--font-display`, `--font-bit` + 4 metric fallbacks | **Centralised and excellent** — swap a family in one place, fallback metrics travel with it |
| Spacing / page edge | `--edge: 40px`, plus many literal `padding`/`gap` values | **Scattered** |
| Breakpoints | Literal `@media (max-width: 700px)`, `1024px`, `900px`, `701–1024`, `1025px` | **Scattered** — not tokens (CSS custom properties cannot be used in media queries without preprocessor support) |
| Layout / grids | Component-specific rules in `globals.css` | Moderate |
| Gradients / textures | Inline in `globals.css`, one data-URI SVG noise texture token (`--channel-snow`) | Moderate |
| Image crops | `object-fit`/`object-position` in CSS; `focus` field exists in the data type but **0 of 88 slides use it** | Easy but currently unused |
| CRT bezel / TV glass | `--channel-*` vars + `/brand/tv-glass*` assets | Easy |

**Assessment: moderate.** You can restyle the brand colour and all typography in one place. You cannot
change the *spacing rhythm* or *breakpoints* from a single block. Small change to one component can affect
unrelated pages where the same utility class is reused (see report 05 §7.3).

---

## 3. Component editability

| Component | Independently editable? | Note |
| --- | --- | --- |
| Header / nav / footer (`ProjectChrome.tsx`, 142 lines) | **Yes** — small and focused | shared by all inner pages |
| Home HUD / tape selection (`HomeClient.tsx`, 412) | Yes | one clear responsibility |
| Project cards / slides (`ProjectClient.tsx`, 648) | Yes but large | 36 inner functions |
| Gallery / lightbox (`ZoomLightbox.tsx`, 307) | Yes | self-contained |
| 3D deck (`TapeDeck3D.tsx`, 1,091) | **Ownable but not easily maintainable** | 60 inner functions, 11 effects |
| 3D cassette (`ClearTape.tsx`, 1,253) | **Ownable but not easily maintainable** | 42 functions |
| 3D news globe (`NewsWatchScene3D.tsx`, 1,111) | **Ownable but not easily maintainable** | 70 functions, 13 effects |
| Profile page (`ProfileClient.tsx`, 1,076) | **Ownable but not easily maintainable** | mixes credits reel, sleeve spin, cloth canvas, cassette eject |
| Animations (`src/lib/physics.ts`, 38 lines) | **Yes — exemplary** | `springTo`, `settleSlot`, `releaseSpeed` with tunable `EASE`/`SETTLE` constants |
| 404 (`NotFoundClient.tsx`, 251) | Yes | |

No component is a monolith of *unrelated features* except `ProfileClient`, which genuinely implements
four distinct interactions in one file. The 3D files are large because procedural geometry is verbose, not
because they are disorganised — but they are single 1,000+ line units with no internal module boundaries.

---

## 4. Functional editability

| Behaviour | Editable? | Where |
| --- | --- | --- |
| Navigation / route transitions | **Yes** | `src/lib/transitions.ts` (58 lines) — View Transitions API wrapper |
| Spring physics, fling, snapping | **Yes** | `src/lib/physics.ts` — `EASE`, `SETTLE`, `releaseSpeed`, `settleSlot` |
| Scroll interactions | **Yes** | per-component effects; no opaque scroll library |
| Hover / pointer / cursor | **Yes** | `CursorCaption.tsx`, CSS `@media (hover: hover)` |
| Device tilt | **Yes** | `src/lib/tilt.ts` (singleton pub/sub; permission-gated on iOS) |
| Galleries / lightbox | **Yes** | `ZoomLightbox.tsx` |
| Video playback | **Yes** | native `<video muted loop playsInline preload="metadata">` — no player library |
| Animation timing | **Yes** | CSS `@keyframes` (23) and JS constants |
| GPU capability selection | **Yes** | `src/lib/gpu.ts` — `?3d=0` / `?3d=1` query override, `sessionStorage["arc:gpu"]` |
| Shaders | **Yes** | inline GLSL strings in `BentPostProcess.tsx`, `NewsWatchScene3D.tsx` |
| B&W mode | **Yes** | `html.bw` class + inline boot script in `layout.tsx` |

**No functionality is trapped in an opaque or third-party compiled bundle.** The only third-party code is
React, Next.js, three.js and `@react-three/fiber` — all open source, all installed from npm, all
re-installable. There is no minified vendor blob committed to the repo, no Webflow/Framer runtime, no
external script.

The three-tier distinction requested:

| Tier | Present? |
| --- | --- |
| Editable application source | **Yes — 100 % of site-specific behaviour** |
| Locally bundled but hard-to-maintain compiled code | **None committed.** (Only framework output in `.next/`, which is generated, not source) |
| External dependencies | React/Next/three/R3F/sharp — open source, versioned in `package.json` |
| Independently recreated functionality | Shaders, cassette geometry, CRT effects, spring physics — all recreated in readable TS/GLSL |

---

## 5. Things that would block or slow real editing

| # | Friction | Severity | Detail |
| --- | --- | --- | --- |
| E1 | **2,761-line single stylesheet with zero comments** | MEDIUM | Finding any rule requires search. No section banner comments. |
| E2 | **Design tokens are thin** | MEDIUM | Spacing, radii, shadows, z-index and 59 distinct accent colours are literals. |
| E3 | **Five files > 600 lines** (three 3D, `ProfileClient`, `ProjectClient`) | MEDIUM | Feature work lands in file-sized units; no internal module split. |
| E4 | **Dead `next/font` class string in `layout.tsx`** | LOW–MEDIUM | Actively misleading: points at classes that don't exist. Real font wiring is in `globals.css`. |
| E5 | **Site name duplicated** | LOW | Find-and-replace for a rename. |
| E6 | **`alt` text for certificates hardcoded in a component** | LOW | Not in the data layer like the rest of the copy. |
| E7 | **No `.gitignore`** | LOW–MEDIUM | A fresh `git add .` would commit `node_modules/` (54 packages) and `.next/`. |
| E8 | **No ESLint configuration** | MEDIUM | `npm run lint` is interactive and exits 1; there is no automated style gate. |
| E9 | **Media dimension metadata disagrees with files** | LOW | Editing a slide's `width`/`height` requires checking the real file first (report 03 §3). |
| E10 | **No `robots.txt` / `sitemap.xml`** | LOW | SEO surfaces must be authored from scratch. |
| E11 | **`metadataBase: new URL("http://localhost:3000")`** in `layout.tsx` | MEDIUM | Canonical/OG URLs will point at localhost on a production deploy until edited. |

---

## 6. Sub-verdicts

### 6.1 Content editability — **95/100**
Everything a non-engineer would call "content" is one JSON file, validated by TypeScript interfaces. Loss
only for the scattered site-name literals and hardcoded `alt` text.

### 6.2 Visual editability — **76/100**
Tokens cover colour basics and all typography (very well). Spacing, breakpoints, shadows and most accent
colours are literals spread through 2,761 uncommented lines.

### 6.3 Component editability — **74/100**
Clear route→island boundary and small shared components; penalised for five 600–1,253 line units and for
`ProfileClient` carrying four unrelated interactions.

### 6.4 Functional editability — **94/100**
Zero opaque bundles. Every animation, gesture and transition lives in our own small, readable modules.

---

**Phase score — Editability: 85/100.**
The project is genuinely owned and editable; it is not yet *comfortable* to edit at scale.
