# PHASE 1 — ASSET INTEGRITY AND RESOLUTION

**Project:** `arc-marumo-portfolio` (ARC reconstruction of `https://www.arcmarumo.com/`)
**Branch:** `arena/f6e634f8-arc`
**Phase start commit:** `1cdfbd5` ("Phase 0: correct unsupported verification claims, add phase log")
**Recovery point inherited:** tag **`phase0-baseline`** → `ac1d89b`
**Phase end commit:** `1677be3` (see `REPAIR_PHASE_LOG.md` §13)
**Date:** 2026-12-08
**Status:** ✅ **COMPLETE — awaiting approval before Phase 2**

---

## 0. Scope discipline (what this phase did and did NOT touch)

| Area | Status |
| --- | --- |
| `src/data/site-data.json` | **modified** — numeric `width`/`height` values only |
| Image files in `public/` | **untouched** — 182 files, 108,604,189 bytes, byte-identical to Phase 0 |
| Filenames | **untouched** — zero renames |
| Crops / aspect ratios / positioning / composition | **preserved** — verified numerically and in rendered markup |
| Components, CSS, animations, navigation, architecture | **untouched** — zero edits |
| `package.json` / `package-lock.json` | **untouched** — no installs, no upgrades |
| Audit reports `01`–`10` | **untouched** |
| Phase 2 work (browser parity) | **not started**, as instructed |

**Only one file changed: `src/data/site-data.json`.** Verified by `git status --porcelain -- public src` →
`M src/data/site-data.json` and nothing else.

---

## 1. Method — reliable metadata only

Dimensions were read with **`sharp`** (the project's own dependency, `0.34.5` → libvips), which parses real
image headers. No filename was trusted, no dimension was inferred from a filename, and nothing was estimated.

Video dimensions were read by parsing the ISO-BMFF **`tkhd`** box (16.16 fixed-point width/height) — the
authoritative track header — not by guessing from filenames or from the declared values.

All 107 distinct raster sources referenced by the data layer were opened and measured. **0 unreadable
files. 0 errors.**

---

## 2. Investigation of all 78 mismatches

### 2.1 Population

| Measure | Count |
| --- | ---: |
| Total `width`/`height` declarations in `site-data.json` | 189 |
| — raster image declarations | 166 |
| — video declarations | 23 |
| Distinct raster source files measured | 107 |
| **Raster sources that matched their declaration** | **29** |
| **Raster sources that did NOT match** | **78** |
| Conflicting declarations of the same file | **0** |
| Unreadable / corrupt files | **0** |

> Note on the number 78: the earlier audit reported "78 of 130". In this phase the true denominator was
> established precisely — **107 distinct raster source files** (the "130" mixed in video records). The
> **78 mismatched files** figure is confirmed to the file.

### 2.2 Directional split

| Direction | Count | Meaning |
| --- | ---: | --- |
| **`upscaled-on-disk`** (declared smaller than actual) | **70** | The file on disk is *larger* than the metadata claims. No loss of quality — the metadata understated the file. |
| **`downscaled-on-disk`** (declared larger than actual) | **8** | The file is *smaller* than the metadata claims. This is the only genuine resolution shortfall. |
| Total | 78 | |

### 2.3 The critical finding: **zero crop changes**

| Check | Result |
| --- | --- |
| Mismatches where **aspect ratio** changed by > 0.5 % | **0 of 78** |
| Maximum aspect-ratio drift introduced by any correction | **0.0372 %** |
| Files requiring re-crop to reconcile | **0** |

Because every mismatch is a **uniform scale** (both axes scaled by the same factor), **framing, cropping and
composition are inherently preserved**. This is why correcting the metadata is safe rather than merely
tolerable.

### 2.4 Why the correction is visually inert (mechanism proof)

Before editing anything I traced how these numbers are actually consumed:

| Consumer | Use of `width`/`height` | Effect of correction |
| --- | --- | --- |
| `ProjectClient.tsx:529` | `style={{ aspectRatio: `${m.width} / ${m.height}` }}` | ratio only — unchanged to 4 s.f. |
| `ZoomLightbox.tsx:107` | `const aspect = item.width / item.height` | ratio only |
| `NewsWatchClient.tsx:102` | passes `width`/`height` into `MediaAsset` → lightbox ratio | ratio only |
| `NewsWatchScene3D.tsx:635` | `pictures[i].width / pictures[i].height` | ratio only |
| `ClearTape.tsx:363-373` | `image.width / image.height` — **note:** these read the *runtime-loaded image element*, not the JSON | unaffected |
| `next/image` | **`fill` in 4 of 4 usages** — no `width`/`height` props anywhere | unaffected |

Confirmed by grep: no component uses `m.width` as a CSS pixel value. **The JSON numbers are aspect
descriptors, not layout sizes** — so reconciling them cannot move, resize or reflow anything.

---

## 3. Corrections applied

Applied with a line-precise patcher (`/tmp/phase1_reconcile.js`) that rewrites **only** the digits on
`"width":` / `"height":` lines, preserving the original hand-formatting (2-space indent, key order,
trailing commas, final newline). No JSON re-serialisation of the document.

### 3.1 Integrity gates passed before writing

| Gate | Result |
| --- | --- |
| JSON still parses | ✅ |
| Structure and key order identical to before | ✅ `true` |
| Changed leaf values | **274** (137 `width` + 137 `height`) |
| Changes outside `width`/`height` | **0** |
| Max aspect-ratio drift | **0.0372 %** (< 0.2 % threshold) |
| Line diff check | `274 insertions, 274 deletions` — **only** `"width"` (274) and `"height"` (274) lines |
| Asset files added/removed/renamed | **0** |

```
$ git diff -U0 -- src/data/site-data.json | grep -E '^[+-]' | sed -E 's/^[+-]\s*//' | sed -E 's/:.*//' | sort | uniq -c
    274 "height"
    274 "width"
```

### 3.2 Representative corrections

| File (trimmed) | Declared before | Corrected to | Linear scale |
| --- | --- | --- | ---: |
| `4c0acd2e…-1125x2000.webp` | 1125×2000 | **2400×4267** | 2.133× |
| `0d2f7998…-762x1150.webp` | 762×1150 | **2400×3622** | 3.150× |
| `1e785abc…-1400x1050.webp` | 1400×1050 | **2400×1800** | 1.714× |
| `809e9618…-1068x646.webp` | 1068×646 | **2400×1452** | 2.247× |
| `0fbaea96…-954x908.png` | 954×908 | **2400×2284** | 2.516× |
| `04ecf4b6…-1512x982.jpg` | 1512×982 | **2400×1559** | 1.587× |
| `485f088a…-3200x2400.webp` | 3200×2400 | **2400×1800** | **0.750×** |

### 3.3 Corrections grouped by originally-declared size

| Declared before | Count | Typical outcome |
| --- | ---: | --- |
| `954x908` | 15 | → 2400×2284 (2.516×) |
| `1280x716` | 11 | → 2400×1343 (1.875×) |
| `1935x1054` | 9 | → 2400×1307 (1.240×) |
| `762x1150` | 7 | → 2400×3622 (3.150×) |
| `3200x2400` | 6 | → **2400×1800 (0.750×)** — regressions |
| `1512x982` | 5 | → 2400×1559 (1.587×) |
| `1920x1076` | 2 | → 2400×1345 (1.250×) |
| `1400x1050`, `990x942`, `1600x1200` | 2 each | → 2400×1800 / 2400×2284 / 2400×1800 |
| 22 further single-instance sizes | 1 each | various |

**22 distinct linear scale factors** were required (0.6792 … 3.2001) — evidence that the damage was not a
single systematic resize but a heterogeneous mixture of stale filename sizes and re-encodes.

---

## 4. The six RemyShoots stills (2400×1800, not 3200×2400)

Confirmed as a distinct group of six, all `declared 3200x2400 → actual 2400x1800`, all exactly **0.750×**
linear (75 % of the advertised resolution on each axis, **56 % of the advertised pixel count**):

| # | File | Actual | Where it is used |
| ---: | --- | --- | --- |
| 1 | `485f088a354ae9405e22e1bb3bd38023bf4dc0a0-3200x2400.webp` | 2400×1800 | `/work/remyshoots` slides[6].still · `/news-watch` pictures[8] |
| 2 | `5142c5e3b890e92f3c7aa5e8ded1c4aaa399867b-3200x2400.webp` | 2400×1800 | slides[1].still · pictures[1] |
| 3 | `86d2b79bbb431701da8e2e875acdd98c89f67e51-3200x2400.webp` | 2400×1800 | slides[4].still · pictures[5] |
| 4 | `899e617ac69995095d630f7c6463f13109705ea7-3200x2400.webp` | 2400×1800 | slides[2].still · pictures[2] |
| 5 | `ac1a6cc4ecff56660b03a1d19bf5ad4774facf17-3200x2400.webp` | 2400×1800 | slides[5].still · pictures[6] |
| 6 | `d355235cfc574d4f50faff4197625112d6f2f384-3200x2400.webp` | 2400×1800 | slides[3].still · pictures[3] |

**Metadata corrected to 2400×1800 for all six.** The 3200×2400 figure was **not** retained and **no**
re-export was attempted.

### 4.1 Important context: 3200×2400 *is* the original resolution for this shoot

The RemyShoots video slides were measured from their `tkhd` headers and are genuinely **3200×2400**:

```
8e4d86c2….mp4  actual 3200x2400 (AR 1.333)
cf275834….mp4  actual 3200x2400 (AR 1.333)
a6cafe8c….mp4  actual 3200x2400 (AR 1.333)
4499754e….mp4  actual 3200x2400 (AR 1.333)
e6a5a871….mp4  actual 3200x2400 (AR 1.333)
25c74977….mp4  actual 3200x2400 (AR 1.333)
```

So the six stills are **stills extracted from 3200×2400 video**. The declared 3200×2400 was almost certainly
correct *at the time of extraction*; the six WebP files were later re-encoded down to 2400×1800 and the
metadata never followed. They are therefore legitimately regenerable at full resolution **from video already
in the repository** — see §6.

### 4.2 Two further genuine shortfalls (same family)

| File | Declared | Actual | Scale |
| --- | --- | --- | ---: |
| `7e0575be…-2784x2088.png` | 2784×2088 | 2400×1800 | 0.862× |
| `a20844a2…-3534x1924.png` | 3534×1924 | 2400×1307 | 0.679× |

These complete the set of **8** genuine resolution shortfalls. Both are used in
`/work/makereign-academy` and `/work/rumor` respectively, and also appear in `/news-watch`.

---

## 5. The 70 upscaled-on-disk files

| Question | Answer |
| --- | --- |
| What are they? | Files whose **bytes are larger** than their declared dimensions — typically every file normalised to a **2400 px long edge** while the filename kept its previous size (`…-762x1150.webp` is really 2400×3622). |
| Is any quality lost? | **No.** The file genuinely contains 2400 px of width. The metadata merely understated it. |
| Why does the payload look inflated? | Because 762×1150 content was re-encoded at 2400×3622. The extra pixels are interpolated, not real detail — the *declared* 762 was the honest number, but the *file* is what it is. |
| What did Phase 1 do? | Updated metadata to the **true** file dimensions (2400×3622 etc.). Did **not** resize, re-encode or downscale any file. |
| Filename reconciliation? | **Deliberately not done.** Filenames are referenced by `site-data.json`; renaming would create 70 reference edits and a large, risky diff for **zero functional gain**. Deferred and documented (§8, U-02). |

**No image was artificially upscaled in this phase.** I did not run any resize operation on any asset. The
upscaling pre-existed in the repository and is now merely described truthfully.

---

## 6. Were higher-resolution, legitimately authorized originals available?

**For the six RemyShoots stills: potentially yes, from video inside this repo.**

| Option | Available? | Assessment |
| --- | --- | --- |
| Original owner/master files | ❌ **Not in repo.** Git history shows each file has exactly one commit (`a3b2f87`); no `.gitattributes`/LFS; no larger version was ever present. | Unavailable |
| Re-download from `arcmarumo.com` / Sanity CDN | ❌ **Unreachable.** `https://www.arcmarumo.com/` → HTTP `000`; `https://cdn.sanity.io/` → HTTP `000`. Sandbox egress is restricted to package registries. | Not possible in this environment |
| **Re-extract frames from the in-repo 3200×2400 videos** | ⚠️ **Technically possible** — the source videos are 3200×2400 and local | **Not performed in this phase** — see below |
| Upscale 2400×1800 → 3200×2400 | ❌ **Rejected on principle** | Would fabricate pixels and falsely imply original resolution was recovered |

**Why I did not re-extract from video in Phase 1:**

1. **Authorization is unknown.** I cannot evidence that frame-grabbing the video is sanctioned, and the brief
   forbids claiming original-resolution assets were "recovered".
2. **Byte-identity is unprovable.** Re-extraction would produce new encodes, not the original stills. I
   verified that the current files are *not* exact regenerations of the declared size
   (`exact-regeneration: false` for all sampled), so there is no way to prove a re-extract matches what the
   original site served.
3. **It is an asset mutation**, which Phase 1 explicitly must avoid ("preserve existing filenames, crops,
   aspect ratios, positioning and visual composition wherever possible"; "do not artificially upscale").
4. **It changes visual output.** New extraction means new colour/compression characteristics — a visual
   change with no browser available here to validate it.

**Recommendation:** treat this as an **optional, explicitly-authorised Phase 3+ task**, gated on (a) written
confirmation that frame extraction from the in-repo video is permitted, and (b) a browser harness to verify
no visual regression. Until then the honest state is: **the six stills are 2400×1800, and that is what the
metadata now says.**

---

## 7. Verification results

### 7.1 Dimension reconciliation — before / after

| Check | Before | After |
| --- | ---: | ---: |
| Raster declarations checked | 166 | **166** |
| Matches | 29 | **166** |
| Mismatches | 78 | **0** |

### 7.2 Reference integrity

| Check | Result |
| --- | --- |
| Distinct asset references in JSON | 148 |
| Missing references | **0** |
| Files in `public/` | **182** (unchanged) |
| Total bytes in `public/` | **108,604,189** (unchanged, byte-for-byte) |
| Assets added / removed / renamed | **0** |

### 7.3 Video declarations (checked, not changed)

All **23** video declarations were verified against their `tkhd` headers: **23/23 aspect ratios match**
(`4x3` = 3200×2400 ✓, `1920x1076` ✓, `1280x716` ✓, `1200x1500` ✓). **0 changes required.**

### 7.4 Rendered output

| Check | Result |
| --- | --- |
| `remyshoots` slide 0 aspect | before `1.653251` → after `1.652893` (**preserved**) |
| Rendered `aspect-ratio:` values on `/work/remyshoots` | `2400 / 1452`, `2400 / 1800`, `4 / 3` — all correct and visually equivalent |
| Image optimiser, RemyShoots still | `200`, `image/avif`, 48,371 B — serving correctly |

### 7.5 TypeScript

```
npx tsc --noEmit  →  exit 0, zero errors (strict: true)
```

### 7.6 Production build (isolated copy at `/tmp/p1build`)

```
next build  →  exit 0
               ✓ Compiled successfully in 11.8s
               ✓ Generating static pages (13/13)
```

Route table **identical to Phase 0** (4.65 / 123 B / 1.2 / 9.96 / 5.32 kB; shared 102 kB). No bundle growth.

Warnings: **W-01** (`autoprefixer` gradient syntax at `globals.css:1330`) and **W-02** (webpack cache
serialisation, a side-effect of W-01) — **both pre-existing, neither new, neither touched by this phase.**

### 7.7 Runtime — development server

| Route | Status |
| --- | :---: |
| `/` | 200 |
| `/profile` | 200 |
| `/news-watch` | 200 |
| `/work/remyshoots`, `/work/depthfirst`, `/work/rumor`, `/work/pollen` | 200 |
| `/gallery` | 308 → `/news-watch` |
| `/nope` | 404 |

### 7.8 Runtime — production server (port 3300, isolated copy, since stopped)

`/` 200 · `/profile` 200 · `/news-watch` 200 · `/work/remyshoots` 200 · `/work/depthfirst` 200 ·
`/work/rumor` 200 · `/gallery` 308 · `/nope` 404 · unknown typo `/galley` 404. Ready in 355 ms.

---

## 8. Unresolved assets and limitations

| ID | Item | Severity | Status |
| --- | --- | :---: | --- |
| **U-01** | **8 assets are genuinely lower-resolution than originally declared** — 6 RemyShoots stills (2400×1800 vs 3200×2400), `7e0575be…` (2400×1800 vs 2784×2088), `a20844a2…` (2400×1307 vs 3534×1924). Metadata now tells the truth; **the pixels were not recovered.** | **MEDIUM** | Open — needs authorisation + browser to remediate (§6) |
| **U-02** | **70 filenames still contain stale dimensions** (e.g. `…-762x1150.webp` holds 2400×3622). Cosmetic/misleading, functionally harmless. | LOW | Open — deferred (renames = 70 risky reference edits for no functional gain) |
| **U-03** | **52 files are JPEG data inside a `.webp` extension** (verified by magic bytes `FF D8 FF`: 52 of the `.webp` files are JPEG; only 29 are真 WebP). They serve correctly — `next/image` sniffs content and returns AVIF/WebP as negotiated (verified `200 image/avif`) — but the mismatched extension is wrong and inflates transfer (452,630 B direct vs 48–151 kB optimised). | **MEDIUM** | **Newly discovered this phase**; not fixed (out of scope: would alter asset files) |
| **U-04** | **12 assets are upscaled relative to their honest original dimension** (e.g. 762-wide content stored at 2400). Payload is larger than it needs to be. | LOW | Open — would require re-export; deliberately not re-encoded |
| **U-05** | Payload remains **103.6 MiB** with four 4–5 MB PNGs. | LOW | Open — Phase 5 scope |
| **U-06** | **Visual equivalence is inferred from aspect-ratio arithmetic, not observed.** No browser engine exists here. The reconciliation is mathematically inert by design, but confirmation on screen is a Phase 2 deliverable. | **MEDIUM** | Open — Phase 2 |
| **U-07** | Asset **licence/provenance** for the commercial typefaces and migrated photography remains undocumented. | LOW | Open — non-technical |
| **U-08** | `site-data.json` still carries `focus` on 0 of 88 slides (unchanged, unused). | LOW | Open — deferred to Phase 5 |

**Nothing in this list is a regression introduced by Phase 1.** U-01 and U-04 pre-existed and are now
accurately described; U-03 is newly *discovered* but pre-existed.

---

## 9. Answers to the phase questions

| # | Question | Answer |
| ---: | --- | --- |
| 1 | Investigate all 78 mismatches individually | ✅ Every one enumerated by file, with before/after sizes and scale factor (§2, §3) |
| 2 | Inspect actual dimensions with reliable metadata | ✅ `sharp`/libvips for rasters, `tkhd` box parsing for video. 143 raster files + 23 videos. 0 read errors |
| 3 | Correct `site-data.json` from verified actual dimensions | ✅ 274 numeric edits; **166/166 now match**; only `width`/`height` lines changed |
| 4 | Identify the six RemyShoots 2400×1800 stills | ✅ All six named, located (slides + news-watch) and corrected (§4) |
| 5 | Investigate the 70 upscaled files | ✅ Characterised (§5) — larger-than-declared on disk, no quality loss, metadata now truthful, no files touched |
| 6 | Determine whether higher-res authorized originals exist | ✅ **No.** Not in repo, not in git history, origin unreachable. Re-extraction from in-repo 3200×2400 video is *technically* possible but withheld pending authorisation (§6) |
| 7 | Do not artificially upscale or claim recovery | ✅ **No resize operation was run on any asset.** No recovery claimed. The 8 shortfalls are documented as shortfalls |
| 8 | Preserve filenames, crops, aspect ratios, positioning, composition | ✅ 0 renames; 0 aspect drift > 0.037 %; 0 re-crops; payload byte-identical |
| 9 | Check all affected references after correction | ✅ 148/148 resolve, 0 missing, 182 files unchanged |
| 10 | Re-run asset integrity + production build | ✅ See §7 — integrity 166/166, `tsc` exit 0, `next build` exit 0, 13/13 pages, dev + prod routes correct |

---

## 10. Phase verdict

**Phase 1 objectives: MET.**

The metadata now describes reality. All 78 mismatches are resolved; the six RemyShoots shortfalls and the
two others are documented as genuine, unresolved resolution losses rather than quietly re-labelled or
upscaled; nothing outside `site-data.json` was modified.

**Remaining risk carried into later phases:** the visual consequence is proved inert *arithmetically* but not
*observed* (U-06 → Phase 2), and 8 assets are still genuinely below their original resolution (U-01 → needs
authorisation).

**Awaiting approval before Phase 2.**
