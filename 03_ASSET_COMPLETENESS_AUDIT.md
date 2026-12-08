# 03 — Asset Completeness Audit

**Method.** All 182 files under `public/` were enumerated and hashed. Every asset path referenced by the
data layer, by components, or by CSS was extracted and resolved against the filesystem. Every raster asset
was opened with the project's own `sharp` to read **actual** pixel dimensions. Every MP4 was parsed at the
box level for `ftyp`/`moov` and duration. Nothing was assumed from a filename.

---

## 1. Inventory (measured)

| Extension | Count | Notes |
| --- | ---: | --- |
| `.webp` | 113 | primary raster format |
| `.mp4` | 23 | 19 in `public/media/videos/`, 4 in `public/work/rumor/` |
| `.png` | 18 | some large (up to 5.0 MB) |
| `.svg` | 11 | logo, arrows, covers, marks |
| `.jpg` | 11 | mixed with webp in `media/images` |
| `.woff2` | 4 | typefaces |
| `.ico` / `.avif` | 1 / 1 | favicon; AVIF variant of TV glass |
| **Total** | **182** | **108,645,397 B = 103.6 MiB** |

Directory structure:

```
public/
├── about/        12  portrait, stills, sleeve/cover/mark SVGs
├── brand/         9  logos, arrow, rule, TV glass (3 sizes incl. AVIF), news-watch still
├── certificates/  7  award images
├── fonts/         4  woff2
├── media/images/  129 project photography/stills
├── media/videos/  19 project video
├── work/<slug>/   13 named, content-hashed stills + 4 MP4 (rumor)
└── (root)         favicon.ico, icon.svg, icon1.png, apple-icon.png, og.jpg
```

---

## 2. Reference resolution — the decisive test

| Test | Result |
| --- | --- |
| Distinct string asset refs inside `site-data.json` | **148** |
| Of those, files present on disk | **148** |
| **Missing → 404 risk** | **0** |
| Hardcoded asset strings in `src/**/*.ts(x)` | 31, **all present** |
| CSS `url()` targets | 8, **all present and local** |
| Dynamically constructed asset paths | only route links (`/work/${slug}`) — the 7 slugs all exist |
| **Orphaned / unreferenced files in `public/`** | **0 of 182** |
| **Duplicate files by SHA-256** | **0** |

There is no dead asset weight and no broken reference. Serving was confirmed through the live server:

| Request | Result |
| --- | --- |
| `/fonts/NeueBit-Bold.woff2` | 200 `font/woff2` 62,140 B |
| `/media/videos/0527…mp4` | 200 `video/mp4` 1,537,932 B |
| `/brand/tv-glass.webp` | 200 `image/webp` 238,138 B |
| `/about/portrait.webp` | 200 `image/webp` 73,908 B |
| `/certificates/awwwards-jury-2026.webp` | 200 `image/webp` 25,142 B |
| `/og.jpg` | 200 `image/jpeg` 52,021 B |
| `/media/images/2926…png` | 200 `image/png` 5,252,170 B |
| `/media/videos/does-not-exist.mp4` | 404 (correct) |
| Range request on MP4 | **206 Partial Content**, `Accept-Ranges: bytes` — seeking works |

---

## 3. Image dimension verification (major finding)

130 distinct raster assets have declared `width`/`height` in the data layer. Each was opened with `sharp`:

| Outcome | Count |
| --- | ---: |
| Declared size **matches** actual file | **29** |
| Declared size **differs** from actual file | **78** (70 upscaled, 8 downscaled) |
| Aspect ratio changed by more than 1 % (i.e. a **different crop**) | **0** |
| Files unreadable / corrupt | **0** |

**Key conclusion: no image was re-cropped.** Every mismatch is a uniform scale, so framing and composition
are preserved. But two distinct sub-findings matter:

### 3.1 Upscaled files (70)

Files are typically `2400 px` on the long edge regardless of the declared size, e.g.:

| Asset | Declared | Actual | Linear factor |
| --- | --- | --- | ---: |
| `…-1125x2000.webp` (home cover) | 1125×2000 | 2400×4267 | 2.13× |
| `…-762x1150.webp` (home sleeve) | 762×1150 | 2400×3622 | 3.15× |
| `…-1400x1050.webp` (home cover) | 1400×1050 | 2400×1800 | 1.71× |
| `…-1068x646.webp` (remyshoots) | 1068×646 | 2400×1452 | 2.25× |

The filename still carries the original width×height (`…-762x1150.webp`) while the bytes are 2400 px wide.
This is **file-size inflation without new detail** — the 103.6 MiB payload is materially larger than the
true content requires, and the filenames misdescribe the files. Because the *declared* dimensions are the
originals and no crop changed, rendering should be visually unaffected (a browser displays 2400 px into a
762-wide box). It is a payload/quality and integrity issue, not a broken-render issue.

### 3.2 Downscaled files (8) — the only genuine quality loss

Six RemyShoots "still" pairs and two PNG slides are **smaller than declared**:

| Asset | Declared | Actual | Linear factor |
| --- | --- | --- | ---: |
| `…-3200x2400.webp` × 6 (remyshoots stills) | 3200×2400 | 2400×1800 | **0.75×** |
| `…-1600x1200.png` × 2 | 1600×1200 | 2400×1800 | (upscaled) |

The six `3200×2400` stills are actually `2400×1800` — **75 % of the declared resolution**. Since the data
layer advertises 3200×2400, any component or future developer that relies on that number for
`srcset`/zoom quality will over-promise. At normal display sizes this is invisible; at full-screen in the
zoom lightbox on a HiDPI display it may soften slightly. Aspect ratio is correct (4:3 in both cases).

---

## 4. Video verification

All **23** MP4 files parse as valid ISO-BMFF:

- `ftyp` brand `isom` on every file; `moov` present on every file (not truncated, not
  `moov`-at-end-only broken).
- Durations 3.23 s → 24.92 s; sizes 0.22 MB → 4.95 MB.
- 0 corrupt or truncated files.
- Served with `video/mp4` and `Accept-Ranges: bytes`; `206` range responses confirmed.
- 17 of 23 video slides carry a poster image; the remaining native `<video>` elements use
  `muted loop playsInline preload="metadata"` (correct for iOS inline autoplay).

---

## 5. Typography verification

| Font | File | Served | Registration |
| --- | --- | --- | --- |
| NeueMontreal Regular | `NeueMontreal-Regular.woff2` | 200 ✓ | `@font-face "neueMontreal"` + metric-matched `"neueMontreal Fallback"` (Arial, `ascent-override 102.46%`, `size-adjust 95.16%`) |
| PP Neue Montreal Mono Medium | `PPNeueMontrealMono-Medium.woff2` | 200 ✓ (preloaded) | `@font-face "mono"` + fallback (`72.86%` / `131.49%`) |
| Advercase Regular | `Advercase-Regular.woff2` | 200 ✓ | `@font-face "display"` + fallback (`107.95%` / `103.85%`) |
| NeueBit Bold | `NeueBit-Bold.woff2` | 200 ✓ (preloaded) | `@font-face "bit"` + fallback |

Weights: one file per family (Regular 400 / Medium 500 / Bold), no italic, no variable fonts — and the CSS
only ever requests those weights via `font-family` (no `font-weight: 700` against NeueMontreal, which
would synthesise). **Free of synthetic-bold risk.**

Caveat (also in report 01 §8): `layout.tsx` sets `FONT_VARIABLES_CLASS` to four `next/font` module hashes
that **do not exist** in this project's compiled CSS. Fonts work because `@font-face` is self-contained;
the class is dead weight. This is a *readability* defect, not a missing-asset defect.

---

## 6. Technical assets

| Category | Finding |
| --- | --- |
| Shaders | Inline GLSL strings in `BentPostProcess.tsx` (3 refs) and `NewsWatchScene3D.tsx` (4); 25 shader-token lines (`uniform`/`varying`/`vec*`). No external `.glsl` files — cannot be missing |
| WebGL resources | Generated procedurally at runtime (`CanvasTexture` ×33). No HDR/PMREM files on disk; environment comes from `TapeStudioEnv.tsx` |
| Workers | none |
| WebAssembly | none |
| Data files fetched at runtime | none |

---

## 7. Asset organisation assessment

**Strengths**

- Clean separation by role: `about/`, `brand/`, `certificates/`, `fonts/`, `media/images/`, `media/videos/`,
  `work/<slug>/`.
- Content-hashed filenames for extracted media — safe to cache, immune to overwrite collisions.
- Responsive variants exist for the heaviest shared graphic (`tv-glass.webp` / `-1280` / `-960` / `-960.avif`).
- Zero duplicates, zero orphans.

**Weaknesses**

- The `work/<slug>/` naming convention (`home.10d8b3.webp`) is **different** from `media/images/`
  (`<40-hex>-WxH.webp`). Two conventions for the same kind of thing.
- Filenames embed old dimensions that no longer match the bytes (§3.1) — actively misleading.
- 23 of 24 MB of JS-adjacent weight: `media/images` alone is most of the 103.6 MiB; several PNGs are
  4–5 MB (`2926…png` 5.0 MB, `71f2…png` 4.7 MB, `3b67…png` 4.5 MB, `2406…png` 4.1 MB) for images that
  would be ~10× smaller as WebP. **These are served through `next/image` so they are optimised per-request,
  but the originals stay large in the repo.**
- 11 `.jpg` and 18 `.png` coexist with `.webp` for comparable content — no single policy.

---

## 8. Asset-to-page verification (spot-checked end to end)

| Asset | Used by | Loads | Format/size | Correct original or substitute? |
| --- | --- | --- | --- | --- |
| `/about/portrait.webp` | `ProfileClient` sleeve | ✓ | webp 73,908 B | original (declared dims match) |
| `/brand/tv-glass*.{webp,avif}` | `VhsPrimitives` `TvGlass`, preloaded in layout | ✓ | webp/avif 238 kB | original, 3 breakpoints |
| `/brand/news-watch-still.webp` | `NewsWatchClient` error fallback | ✓ | webp | purpose-built fallback |
| `/certificates/*.webp` ×7 | `ProfileClient` achievements | ✓ | 7 files, all present | original set |
| `/fonts/*.woff2` ×4 | `globals.css` | ✓ | 62 kB etc. | original |
| `/media/videos/*.mp4` ×19 | `ProjectClient` slides | ✓ | 0.2–5.0 MB, all valid | originals |
| `/work/rumor/*.mp4` ×4 | rumor case study | ✓ | 0.6–2.1 MB | originals |
| `/media/images/…3200x2400…` ×6 | remyshoots stills | ✓ | actually 2400×1800 | **downscaled substitute** |

---

## 9. What could not be verified

- **Pixel-level comparison with the original site's assets.** The origin is unreachable; I cannot prove
  that, e.g., `/about/portrait.webp` is byte-identical to (or a re-encode of) the upstream image. I can
  only prove the asset exists, loads, has the expected aspect ratio, and is described correctly enough to
  render. Re-encoding/upscaling is *evidenced* by the dimension mismatches, not by upstream comparison.
- **Visual rendering quality** (banding, sharpness, colour) — needs a browser.

---

## 10. Phase score

**Asset completeness 92/100** — all 182 files present, referenced and serving; zero orphans, zero
duplicates, zero broken links, valid videos, self-hosted fonts.

Deductions: −5 for 78 dimension declarations that disagree with the files (8 of them genuine resolution
loss on the `3200×2400` stills), −3 for payload inflation and misleading filenames and for inconsistent
naming conventions.
