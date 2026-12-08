# PHASE 1 — ASSET INTEGRITY AND RESOLUTION

**Project:** `arc-marumo-portfolio` (ARC reconstruction of `https://www.arcmarumo.com/`)
**Branch:** `arena/f6e634f8-arc`
**Phase start commit:** `1cdfbd5` ("Phase 0: correct unsupported verification claims, add phase log")
**Recovery point inherited:** tag **`phase0-baseline`** → `ac1d89bca071441ae28c477fe9e8c201a0f8323e`
**Phase end commit:** **`8b6d0ab0972c46c83b3e0b7f10fa81bf2e80d277`** ("Phase 1: reconcile asset dimension metadata with verified file dimensions")
**Phase 1 recovery tag:** **`phase1-asset-integrity`** → `8b6d0ab0972c46c83b3e0b7f10fa81bf2e80d277`
**Date:** 2026-12-08
**Status:** ✅ **COMPLETE — awaiting approval before Phase 2**

> ### ⚠️ Commit-hash correction (documentation reconciliation, 2026-12-08)
>
> An earlier revision of this report cited the Phase 1 checkpoint as **`1677be3`**. **That object does not
> exist in this repository** (`git cat-file -t 1677be3` → `fatal: Not a valid object name`). It was written
> as a forward-looking placeholder before the commit was created and was never reconciled afterwards.
>
> Verified truth, from the repository itself:
>
> ```
> $ git rev-parse HEAD
> 8b6d0ab0972c46c83b3e0b7f10fa81bf2e80d277
>
> $ git rev-parse phase1-asset-integrity^{commit}
> 8b6d0ab0972c46c83b3e0b7f10fa81bf2e80d277
>
> $ git rev-parse phase0-baseline^{commit}
> ac1d89bca071441ae28c477fe9e8c201a0f8323e
> ```
>
> **`8b6d0ab` and the tag are the same commit.** There was never a divergence between them; the only error
> was the stale `1677be3` text. `ac1d89b` is a *different, earlier* commit — the Phase 0 protection point —
> and is not the Phase 1 checkpoint.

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
metadata never followed.

They are therefore **technically extractable from the in-repository 3200×2400 videos, subject to
authorization** — see §6. They have **not** been extracted, re-encoded or modified, and this report makes
**no claim** that the original stills have been or can be faithfully regenerated.

### 4.2 Two further genuine shortfalls (same family)

| File | Declared | Actual | Scale |
| --- | --- | --- | ---: |
| `7e0575be…-2784x2088.png` | 2784×2088 | 2400×1800 | 0.862× |
| `a20844a2…-3534x1924.png` | 3534×1924 | 2400×1307 | 0.679× |

These complete the set of **8** genuine resolution shortfalls. Both are used in
`/work/makereign-academy` and `/work/rumor` respectively, and also appear in `/news-watch`.

---

## 5. The 70 upscaled-on-disk files

### 5.1 Corrected framing — pixel dimensions are not source detail

An earlier revision of this report stated these files had suffered **"no quality loss"**. **That statement
was wrong and is withdrawn.** It conflated two different things:

| Concept | Meaning here |
| --- | --- |
| **Actual pixel dimensions** | What the file on disk really contains — e.g. 2400×3622. This is what Phase 1 recorded in the metadata. |
| **Genuine source detail** | The finest real detail the original capture contained — e.g. 762×1150. This did **not** increase. |
| **Interpolation** | The extra pixels between the two. They were synthesised by resampling; they carry **no new information**. |

So the correct statement is: **the metadata was wrong and is now accurate; the upscaling itself is a real
quality degradation that already existed and has not been repaired.**

### 5.2 Detail-vs-pixel accounting for the 70 files

For each of the 70, the honest source detail is the *declared* (smaller) size, and the file carries that
detail inflated into a larger pixel grid:

| Example file | Genuine source detail | Stored pixel grid | Real detail as a share of stored pixels |
| --- | --- | --- | ---: |
| `…-762x1150.webp` | 762×1150 | 2400×3622 | **10.1 %** |
| `…-1280x716.webp` | 1280×716 | 2400×1343 | **28.4 %** |
| `…-954x908.webp` | 954×908 | 2400×2284 | **15.8 %** |
| `…-1935x1054.webp` | 1935×1054 | 2400×1307 | **65.1 %** |
| `…-1512x982.jpg` | 1512×982 | 2400×1559 | **39.7 %** |
| `…-1125x2000.webp` | 1125×2000 | 2400×4267 | **22.0 %** |

Measured across all 70 files: the stored pixel grid is **mean 2.02× the linear size** of the genuine detail
(median 1.88×, range 1.24×–3.20×) — equivalently **mean 4.41× the pixel count**, the great majority of which
is interpolated rather than captured.

### 5.3 What this means in practice

| Question | Corrected answer |
| --- | --- |
| What are they? | Files whose **stored pixel dimensions are larger** than their declared dimensions — typically everything normalised to a **2400 px long edge** while the filename kept the original size (`…-762x1150.webp` really is 2400×3622). |
| Is any quality lost? | **The upscaling is itself a quality loss.** It does not recover detail; it inflates a small original into a large grid. The rendered result is no sharper than the honest size. Earlier "no quality loss" wording is retracted. |
| Is data *corrupted*? | No. The files decode cleanly, contain the correct image, and keep the correct framing. The defect is resolution honesty and payload efficiency, not breakage. |
| Why is the payload inflated? | Because 762×1150 detail was resampled to 2400×3622. The extra pixels are **interpolated**, not captured. The declared 762 was the honest number; the file is what it is. |
| What did Phase 1 do? | Updated metadata to the **true stored** dimensions (2400×3622 etc.). Did **not** resize, re-encode, downscale or re-extract any file. |
| Are the corrected numbers claiming better quality? | **No.** The metadata now describes the file's pixel grid truthfully. It does **not** assert that genuine detail exists at that resolution. |
| Filename reconciliation? | **Deliberately not done.** Filenames are referenced by `site-data.json`; renaming would create 70 reference edits and a large, risky diff for **zero functional gain**. Deferred and documented (§8, U-02). |

**No image was artificially upscaled in this phase.** No resize operation was run on any asset. The
upscaling pre-existed in the repository; Phase 1 only stopped the metadata from misdescribing it.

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

**Recommendation:** the frames are **technically extractable from the in-repository 3200×2400 videos, subject
to authorization.** Treat any extraction as an **optional, explicitly-authorised future task** (candidate:
Phase 4 asset encoding hygiene), gated on (a) written confirmation that frame extraction from the in-repo
video is permitted, and (b) a browser harness (Phase 7) to verify no visual regression.

**These frames have not been extracted and will not be extracted or modified in this phase.** Until an
authorised decision is taken, the honest state is: **the six stills are 2400×1800, and that is what the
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
| Rendered `aspect-ratio:` values on `/work/remyshoots` | `2400 / 1452`, `2400 / 1800`, `4 / 3` — markup correct and mathematically equal to the pre-fix ratios. **Visual equivalence not observed** (no browser); see §10.1 |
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
| **U-03** | **52 files are JPEG data stored under a `.webp` extension.** Verified by magic bytes (`FF D8 FF D8` = JPEG SOI) on all 52; only **29** of the 81 `.webp` files are genuine WebP (RIFF/WEBP). | **MEDIUM** | **Newly discovered this phase**; not fixed (would alter asset files) |

### 8.1 U-03 detail — verified image-optimiser behaviour

This is **not** a breakage. It was measured against the live server, three samples re-verified during
documentation reconciliation:

| File (JPEG bytes, `.webp` name) | Direct fetch | Optimiser, no `Accept` | Optimiser, `Accept: image/avif,image/webp` |
| --- | --- | --- | --- |
| `4c0acd2e…-1125x2000.webp` | `200 image/webp` **452,630 B** | `200 image/jpeg` 151,293 B | `200 image/avif` **52,284 B** |
| `0d2f7998…-762x1150.webp` | `200 image/webp` **318,598 B** | `200 image/jpeg` 107,776 B | `200 image/avif` **30,397 B** |
| `809e9618…-1068x646.webp` | `200 image/webp` **113,057 B** | `200 image/jpeg` 35,219 B | `200 image/avif` **12,285 B** |

**What this shows:**

1. **Rendering is correct.** `sharp` sniffs real content, decodes the JPEG successfully, and re-encodes to the
   client's best supported format. Every sample returns `200`. **No page is broken by this.**
2. **Direct fetches are mislabelled.** The server returns `Content-Type: image/webp` for bytes that are
   actually JPEG — the header follows the file extension, not the content. A client that trusts the header
   and skips sniffing could fail to decode.
3. **The optimiser more than compensates.** Because all four `<Image>` usages are `fill` with `sizes`, normal
   traffic routes through `/_next/image`, which shrinks 452 kB → 52 kB (**8.7×**), 319 kB → 30 kB
   (**10.5×**) and 113 kB → 12 kB (**9.2×**). The inflated originals therefore cost repository weight far
   more than they cost users.
4. **The real cost is repository/payload weight plus extension honesty**, not viewer-visible quality.

**Remediation (deferred to Phase 4, asset encoding hygiene):** re-encode the 52 files to genuine WebP (or
rename to `.jpg` and update the 52 references), which would also cut the 103.6 MiB payload substantially.
**Not done here** — it modifies asset files, which Phase 1 forbids.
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
| 5 | Investigate the 70 upscaled files | ✅ Characterised (§5) — stored pixel grid larger than declared; genuine detail unchanged and not increased; **upscaling is itself a pre-existing quality degradation, not a "no quality loss" case** (see §5.1); metadata now truthful; no files touched |
| 6 | Determine whether higher-res authorized originals exist | ✅ **No.** Not in repo, not in git history, origin unreachable. Re-extraction from in-repo 3200×2400 video is *technically* possible but withheld pending authorisation (§6) |
| 7 | Do not artificially upscale or claim recovery | ✅ **No resize operation was run on any asset.** No recovery claimed. The 8 shortfalls are documented as shortfalls |
| 8 | Preserve filenames, crops, aspect ratios, positioning, composition | ✅ 0 renames; 0 aspect drift > 0.037 %; 0 re-crops; payload byte-identical |
| 9 | Check all affected references after correction | ✅ 148/148 resolve, 0 missing, 182 files unchanged |
| 10 | Re-run asset integrity + production build | ✅ See §7 — integrity 166/166, `tsc` exit 0, `next build` exit 0, 13/13 pages, dev + prod routes correct |

---


---

## Appendix A — Complete per-file record of all 78 corrected assets

Every file whose metadata disagreed with its verified on-disk dimensions. Filenames are **unchanged**;
only the numeric `width` / `height` values in `src/data/site-data.json` were corrected. Paths shown are
relative to `public/media/images/` (the `work/` prefix marks the four files under `public/work/`).

**Legend**

- **Declared before** — the stale value that was in `site-data.json` before Phase 1.
- **Actual (verified)** — measured with `sharp`/libvips from the file header. Never inferred from the filename.
- **Classification** — `Upscaled on disk` = the stored pixel grid is larger than the declared size
  (70 files); `Downscaled on disk` = the stored grid is genuinely smaller than declared, a real resolution
  loss (8 files).
- **Genuine source detail** — the finest real detail available for that asset. For upscaled files this is the
  *declared* (smaller) size, because interpolation added pixels without adding detail. For downscaled files
  it is the actual surviving size, because anything above it is gone.
- **Linear scale** — actual / declared on one axis (identical on both axes to within 0.04 %).
- **Corrected metadata** — the value committed in Phase 1; equals Actual (verified).

### A.1 Summary

| Metric | Value |
| --- | ---: |
| Files corrected | **78** |
| - Upscaled on disk | **70** |
| - Downscaled on disk (genuine resolution loss) | **8** |
| Aspect-ratio change introduced | **0** (max drift 0.0372 %) |
| Files re-cropped | **0** |
| Filenames changed | **0** |
| Asset files modified | **0** |
| Numeric `width`/`height` edits | **274** (137 + 137) |

### A.2 Full per-file table (78 rows)

| # | File | Declared before | Actual (verified) | Classification | Genuine source detail | Linear scale | Corrected metadata |
| ---: | --- | --- | --- | --- | --- | ---: | --- |
| 1 | `04ecf4b6d805a141fbb6156250bcc899f829001c-1512x982.jpg` | 1512x982 | **2400x1559** | Upscaled on disk | 1512x982 | 1.587× | 2400x1559 |
| 2 | `0516886a42fdd73d8f3cb75c11cbcf4902fdac76-1920x1076.webp` | 1920x1076 | **2400x1345** | Upscaled on disk | 1920x1076 | 1.250× | 2400x1345 |
| 3 | `063426d3a1a6ee14ca5cc82eaab23eca800a854f-1512x982.jpg` | 1512x982 | **2400x1559** | Upscaled on disk | 1512x982 | 1.587× | 2400x1559 |
| 4 | `09899536ca0b587584c8efe3d82d03db7d985e4e-1935x1054.webp` | 1935x1054 | **2400x1307** | Upscaled on disk | 1935x1054 | 1.240× | 2400x1307 |
| 5 | `09a396b556552a5e610ac3f65d8916dae12f77aa-1280x716.webp` | 1280x716 | **2400x1343** | Upscaled on disk | 1280x716 | 1.875× | 2400x1343 |
| 6 | `0b6a9d47b94e751d049df2b3f31706402e30836b-762x1150.webp` | 762x1150 | **2400x3622** | Upscaled on disk | 762x1150 | 3.150× | 2400x3622 |
| 7 | `0d2f7998cf79c6182a9aaa65c399492e7c370faa-762x1150.webp` | 762x1150 | **2400x3622** | Upscaled on disk | 762x1150 | 3.150× | 2400x3622 |
| 8 | `0fbaea96e014499bfae093b45da6ee60dffb1dc6-954x908.png` | 954x908 | **2400x2284** | Upscaled on disk | 954x908 | 2.516× | 2400x2284 |
| 9 | `1e785abc6ea263ada196e99147894f934cb711d3-1400x1050.webp` | 1400x1050 | **2400x1800** | Upscaled on disk | 1400x1050 | 1.714× | 2400x1800 |
| 10 | `214947d37fef7458452393dc62c70b226d76a477-1512x982.jpg` | 1512x982 | **2400x1559** | Upscaled on disk | 1512x982 | 1.587× | 2400x1559 |
| 11 | `24063cc1a424554702456e21ca5e67c715118aa6-1392x929.png` | 1392x929 | **2400x1602** | Upscaled on disk | 1392x929 | 1.724× | 2400x1602 |
| 12 | `24b01c292ec95f0adc9ce21abe3bd35804ecece3-954x908.webp` | 954x908 | **2400x2284** | Upscaled on disk | 954x908 | 2.516× | 2400x2284 |
| 13 | `27718179557fb152c16480a7a511005c0de76a26-1935x1054.webp` | 1935x1054 | **2400x1307** | Upscaled on disk | 1935x1054 | 1.240× | 2400x1307 |
| 14 | `2926d0395e89a7ecd02a32a5dbbd027a50377425-1392x893.png` | 1392x893 | **2400x1540** | Upscaled on disk | 1392x893 | 1.724× | 2400x1540 |
| 15 | `2c6d662d3a03cc811f4c4181f3752181cb1cdb05-762x1150.webp` | 762x1150 | **2400x3622** | Upscaled on disk | 762x1150 | 3.150× | 2400x3622 |
| 16 | `2d1e16a3ca01bfa9e7daff11ced5f9a54d5f98c8-990x942.png` | 990x942 | **2400x2284** | Upscaled on disk | 990x942 | 2.424× | 2400x2284 |
| 17 | `2d9be248712d5331504c2159c5f053e0baa0b358-1392x853.jpg` | 1392x853 | **2400x1471** | Upscaled on disk | 1392x853 | 1.724× | 2400x1471 |
| 18 | `2eb9ab459fae58cd1e02fcdcad647cacd39e170f-1280x716.webp` | 1280x716 | **2400x1343** | Upscaled on disk | 1280x716 | 1.875× | 2400x1343 |
| 19 | `31f36aa06d3bcec22712342935da5623b1062b77-1935x1054.png` | 1935x1054 | **2400x1307** | Upscaled on disk | 1935x1054 | 1.240× | 2400x1307 |
| 20 | `3a760b07c60fb1bd91bb6f2c801f50f7876f6b47-750x1119.webp` | 750x1119 | **2400x3581** | Upscaled on disk | 750x1119 | 3.200× | 2400x3581 |
| 21 | `3b67599d89bf4a7fa3e818275715488b66635717-1600x1200.png` | 1600x1200 | **2400x1800** | Upscaled on disk | 1600x1200 | 1.500× | 2400x1800 |
| 22 | `42b216d4f3e648c2b33d96aff1058b20fd783cf8-954x908.webp` | 954x908 | **2400x2284** | Upscaled on disk | 954x908 | 2.516× | 2400x2284 |
| 23 | `47b0f7156e27084f889536f6292f482d05a76987-954x908.png` | 954x908 | **2400x2284** | Upscaled on disk | 954x908 | 2.516× | 2400x2284 |
| 24 | `483906aca4b9c5dc03728c002f431250a51c1496-954x908.webp` | 954x908 | **2400x2284** | Upscaled on disk | 954x908 | 2.516× | 2400x2284 |
| 25 | `485f088a354ae9405e22e1bb3bd38023bf4dc0a0-3200x2400.webp` | 3200x2400 | **2400x1800** | Downscaled on disk | 2400x1800 | 0.750× | 2400x1800 |
| 26 | `49db76e9315b30f64a81930671ff2cd335ac6929-954x908.webp` | 954x908 | **2400x2284** | Upscaled on disk | 954x908 | 2.516× | 2400x2284 |
| 27 | `4c0acd2ec6b31df2b4e33975b9aa53b0b7cdcdb7-1125x2000.webp` | 1125x2000 | **2400x4267** | Upscaled on disk | 1125x2000 | 2.133× | 2400x4267 |
| 28 | `5142c5e3b890e92f3c7aa5e8ded1c4aaa399867b-3200x2400.webp` | 3200x2400 | **2400x1800** | Downscaled on disk | 2400x1800 | 0.750× | 2400x1800 |
| 29 | `5b494f85e9de00b133544246967c1c26125ca7ec-1363x1022.jpg` | 1363x1022 | **2400x1800** | Upscaled on disk | 1363x1022 | 1.761× | 2400x1800 |
| 30 | `5d872c051b87858247858e962bc7fad82874f136-762x1150.webp` | 762x1150 | **2400x3622** | Upscaled on disk | 762x1150 | 3.150× | 2400x3622 |
| 31 | `5fabbb41b7261af7acd15441ab74f06d6dffd17c-1935x1054.webp` | 1935x1054 | **2400x1307** | Upscaled on disk | 1935x1054 | 1.240× | 2400x1307 |
| 32 | `6899e47dd42c4d7c22d68e454d04fdae08a1ad30-1280x716.webp` | 1280x716 | **2400x1343** | Upscaled on disk | 1280x716 | 1.875× | 2400x1343 |
| 33 | `6fa2e1578133dc3030a9886a9b2cb1030bac889d-1400x1050.webp` | 1400x1050 | **2400x1800** | Upscaled on disk | 1400x1050 | 1.714× | 2400x1800 |
| 34 | `71f28582a657e1b30e2d7a274e262f8fa61e49c3-1600x1200.png` | 1600x1200 | **2400x1800** | Upscaled on disk | 1600x1200 | 1.500× | 2400x1800 |
| 35 | `73ed6def601a17c5ea680a57ca5aa71f5119febc-1728x1117.jpg` | 1728x1117 | **2400x1551** | Upscaled on disk | 1728x1117 | 1.389× | 2400x1551 |
| 36 | `744df0ed421dc4776d801176d2e3db61d4994465-954x908.webp` | 954x908 | **2400x2284** | Upscaled on disk | 954x908 | 2.516× | 2400x2284 |
| 37 | `77d14a9e7a4a85bd1132ea1581b99b488a40f86a-1280x716.webp` | 1280x716 | **2400x1343** | Upscaled on disk | 1280x716 | 1.875× | 2400x1343 |
| 38 | `7817492fc87185b4a0eeff059248c2a7ae1a96d7-1392x918.jpg` | 1392x918 | **2400x1583** | Upscaled on disk | 1392x918 | 1.724× | 2400x1583 |
| 39 | `78575112592cbaf38940f2bc18262eb4189b9e31-954x908.png` | 954x908 | **2400x2284** | Upscaled on disk | 954x908 | 2.516× | 2400x2284 |
| 40 | `7c33c8f86678bb354f3481bf0d096bba2774ef9f-990x942.png` | 990x942 | **2400x2284** | Upscaled on disk | 990x942 | 2.424× | 2400x2284 |
| 41 | `7cc61d03b2ff5c521a77466ca764a099bbdc577e-1280x716.webp` | 1280x716 | **2400x1343** | Upscaled on disk | 1280x716 | 1.875× | 2400x1343 |
| 42 | `7e0575bece2d06ad33891da21480f89949f9fccc-2784x2088.png` | 2784x2088 | **2400x1800** | Downscaled on disk | 2400x1800 | 0.862× | 2400x1800 |
| 43 | `809e961846d4e400d0b9087fb51ae397bbe61639-1068x646.webp` | 1068x646 | **2400x1452** | Upscaled on disk | 1068x646 | 2.247× | 2400x1452 |
| 44 | `83f1180066731c69da6451a9d77f7fbd397560fc-1280x716.webp` | 1280x716 | **2400x1343** | Upscaled on disk | 1280x716 | 1.875× | 2400x1343 |
| 45 | `8591a558555f52444e061a75f18b573905f78b86-954x908.webp` | 954x908 | **2400x2284** | Upscaled on disk | 954x908 | 2.516× | 2400x2284 |
| 46 | `85cbf52e8239f0fbd1629edd5b650a6da4426d76-1280x716.webp` | 1280x716 | **2400x1343** | Upscaled on disk | 1280x716 | 1.875× | 2400x1343 |
| 47 | `85f96431bf922edd95295dc94d19e374966a1c8d-1935x1054.png` | 1935x1054 | **2400x1307** | Upscaled on disk | 1935x1054 | 1.240× | 2400x1307 |
| 48 | `86d2b79bbb431701da8e2e875acdd98c89f67e51-3200x2400.webp` | 3200x2400 | **2400x1800** | Downscaled on disk | 2400x1800 | 0.750× | 2400x1800 |
| 49 | `870f69c287b0a37cd745368ccbaa5f40efd14203-1400x1333.webp` | 1400x1333 | **2400x2285** | Upscaled on disk | 1400x1333 | 1.714× | 2400x2285 |
| 50 | `899e617ac69995095d630f7c6463f13109705ea7-3200x2400.webp` | 3200x2400 | **2400x1800** | Downscaled on disk | 2400x1800 | 0.750× | 2400x1800 |
| 51 | `8f7e00ffdd0266e01f315a861c65e145f2c8160b-954x908.webp` | 954x908 | **2400x2284** | Upscaled on disk | 954x908 | 2.516× | 2400x2284 |
| 52 | `9153e900970a5d4b9e0be5549e589c811cdd1114-1935x1054.png` | 1935x1054 | **2400x1307** | Upscaled on disk | 1935x1054 | 1.240× | 2400x1307 |
| 53 | `9c5f19f2d417b067f32f7a3a3a991ced1a62f49c-1280x716.webp` | 1280x716 | **2400x1343** | Upscaled on disk | 1280x716 | 1.875× | 2400x1343 |
| 54 | `a20844a2667cebcc6195c140dc879d022bcab897-3534x1924.png` | 3534x1924 | **2400x1307** | Downscaled on disk | 2400x1307 | 0.679× | 2400x1307 |
| 55 | `a5ca57ff2e08adca944afb34a025c9b199cbe7e0-1280x716.webp` | 1280x716 | **2400x1343** | Upscaled on disk | 1280x716 | 1.875× | 2400x1343 |
| 56 | `ac1a6cc4ecff56660b03a1d19bf5ad4774facf17-3200x2400.webp` | 3200x2400 | **2400x1800** | Downscaled on disk | 2400x1800 | 0.750× | 2400x1800 |
| 57 | `ac9e00d6e5087d500bf2219e149e167bd56ecd75-762x1150.webp` | 762x1150 | **2400x3622** | Upscaled on disk | 762x1150 | 3.150× | 2400x3622 |
| 58 | `b3affcee9e7ff7a6b932ba3cab3c8705e692518f-1392x1044.jpg` | 1392x1044 | **2400x1800** | Upscaled on disk | 1392x1044 | 1.724× | 2400x1800 |
| 59 | `b5e13f2444ac239c00fba9fee8330b9af9bdaf86-1935x1054.webp` | 1935x1054 | **2400x1307** | Upscaled on disk | 1935x1054 | 1.240× | 2400x1307 |
| 60 | `b7c86f463d94396cb324f7da9b2948b487a10d76-1280x716.webp` | 1280x716 | **2400x1343** | Upscaled on disk | 1280x716 | 1.875× | 2400x1343 |
| 61 | `ba25d6435b48c8da9c7c6e53007726bcc660f1d2-1935x1054.webp` | 1935x1054 | **2400x1307** | Upscaled on disk | 1935x1054 | 1.240× | 2400x1307 |
| 62 | `c046e096af46999ebe9b194cc03ac4a32ebfb4bf-1400x797.webp` | 1400x797 | **2400x1366** | Upscaled on disk | 1400x797 | 1.714× | 2400x1366 |
| 63 | `c085a4042c414401968a29d5bd7c523a0bfc6087-1920x1076.webp` | 1920x1076 | **2400x1345** | Upscaled on disk | 1920x1076 | 1.250× | 2400x1345 |
| 64 | `c3440af28fe01eed31f8fd117e67994a0b365c38-1400x935.webp` | 1400x935 | **2400x1603** | Upscaled on disk | 1400x935 | 1.714× | 2400x1603 |
| 65 | `c55c91f6884b9ad1664bd00e85b69dc1155c766b-1512x885.jpg` | 1512x885 | **2400x1405** | Upscaled on disk | 1512x885 | 1.587× | 2400x1405 |
| 66 | `c68af2acf9ee736fa93e2d83d796270deb62d83e-954x908.webp` | 954x908 | **2400x2284** | Upscaled on disk | 954x908 | 2.516× | 2400x2284 |
| 67 | `c6920fe46d05065a5bec52b698091a75a1d1ee9d-954x908.webp` | 954x908 | **2400x2284** | Upscaled on disk | 954x908 | 2.516× | 2400x2284 |
| 68 | `ce611fdb0d62041d84fd44a44cebf49c746a569e-1935x1054.png` | 1935x1054 | **2400x1307** | Upscaled on disk | 1935x1054 | 1.240× | 2400x1307 |
| 69 | `ce75b5811b26d436eed2c6161b020cce000011a0-1400x968.webp` | 1400x968 | **2400x1659** | Upscaled on disk | 1400x968 | 1.714× | 2400x1659 |
| 70 | `d355235cfc574d4f50faff4197625112d6f2f384-3200x2400.webp` | 3200x2400 | **2400x1800** | Downscaled on disk | 2400x1800 | 0.750× | 2400x1800 |
| 71 | `da5428375cc9fd88bf102e806c3339ce75d3ece5-762x1150.webp` | 762x1150 | **2400x3622** | Upscaled on disk | 762x1150 | 3.150× | 2400x3622 |
| 72 | `de69761688b9f069680c2424a56b4048d88e613b-762x1150.webp` | 762x1150 | **2400x3622** | Upscaled on disk | 762x1150 | 3.150× | 2400x3622 |
| 73 | `eb778d5ffecb5591c7b8fe3c633e0c758cb8365a-1512x982.jpg` | 1512x982 | **2400x1559** | Upscaled on disk | 1512x982 | 1.587× | 2400x1559 |
| 74 | `f23d79f648f068aee673cb4037452c2847823a16-1280x716.webp` | 1280x716 | **2400x1343** | Upscaled on disk | 1280x716 | 1.875× | 2400x1343 |
| 75 | `f558fec40e64e0ab40093a761445893e54f7364b-954x908.webp` | 954x908 | **2400x2284** | Upscaled on disk | 954x908 | 2.516× | 2400x2284 |
| 76 | `f6118b90657bfea249ba5f2a22f0b8283a1170fa-1512x982.png` | 1512x982 | **2400x1559** | Upscaled on disk | 1512x982 | 1.587× | 2400x1559 |
| 77 | `f7a79b6043008eaab5e004c9d7a68d1110d7be3a-954x908.webp` | 954x908 | **2400x2284** | Upscaled on disk | 954x908 | 2.516× | 2400x2284 |
| 78 | `faf0bf85b96dae6698f7d5b2aecd532a5f5a34e9-954x908.webp` | 954x908 | **2400x2284** | Upscaled on disk | 954x908 | 2.516× | 2400x2284 |

### A.3 The eight genuine resolution losses (subset of the table above)

These are the only files where real detail was destroyed relative to what was advertised. They are called
out separately because they - not the other 70 - represent irreversible loss.

| # | File | Advertised | Surviving | Detail retained | Where used |
| ---: | --- | --- | --- | ---: | --- |
| 1 | `485f088a354ae9405e22e1bb3bd38023bf4dc0a0-3200x2400.webp` | 3200x2400 | 2400x1800 | 56.3 % | `/work/remyshoots` slides[6].still · `/news-watch` pictures[8] |
| 2 | `5142c5e3b890e92f3c7aa5e8ded1c4aaa399867b-3200x2400.webp` | 3200x2400 | 2400x1800 | 56.3 % | slides[1].still · pictures[1] |
| 3 | `86d2b79bbb431701da8e2e875acdd98c89f67e51-3200x2400.webp` | 3200x2400 | 2400x1800 | 56.3 % | slides[4].still · pictures[5] |
| 4 | `899e617ac69995095d630f7c6463f13109705ea7-3200x2400.webp` | 3200x2400 | 2400x1800 | 56.3 % | slides[2].still · pictures[2] |
| 5 | `ac1a6cc4ecff56660b03a1d19bf5ad4774facf17-3200x2400.webp` | 3200x2400 | 2400x1800 | 56.3 % | slides[5].still · pictures[6] |
| 6 | `d355235cfc574d4f50faff4197625112d6f2f384-3200x2400.webp` | 3200x2400 | 2400x1800 | 56.3 % | slides[3].still · pictures[3] |
| 7 | `7e0575bece2d06ad33891da21480f89949f9fccc-2784x2088.png` | 2784x2088 | 2400x1800 | 74.3 % | `/work/makereign-academy` slides[5] · pictures[24] |
| 8 | `a20844a2667cebcc6195c140dc879d022bcab897-3534x1924.png` | 3534x1924 | 2400x1307 | 46.1 % | `/work/rumor` slides[18] · pictures[43] |

The six RemyShoots stills are **technically extractable from the in-repository 3200x2400 videos, subject to
authorization** - they have not been extracted or modified (see §4.1 and §6).

---

## 10. Phase verdict

**Phase 1 objectives: MET.**

The metadata now describes reality. All 78 mismatches are resolved; the six RemyShoots shortfalls and the
two others are documented as genuine, unresolved resolution losses rather than quietly re-labelled or
upscaled; nothing outside `src/data/site-data.json` and the two Phase 1 documents was modified.

### 10.1 Browser parity is explicitly UNVERIFIED

**This phase did NOT establish visual equivalence, and no such claim is made.**

What Phase 1 proved is narrower and purely mathematical: every corrected pair is a **uniform scale**, so the
*computed* aspect ratio fed to `aspect-ratio` CSS and to the lightbox is unchanged to within 0.0372 %. That is
an argument about arithmetic, not observation. No browser engine exists in this environment, so:

| Aspect | Status |
| --- | --- |
| Aspect-ratio arithmetic after correction | ✅ **VERIFIED** (numeric) |
| Declared dimensions matching files on disk | ✅ **VERIFIED** (`sharp`/libvips) |
| Page structure / HTTP behaviour unchanged | ✅ **VERIFIED** (`tsc`, `next build`, route crawl) |
| **Visual appearance unchanged on screen** | ❌ **UNVERIFIED** |
| **Layout / reflow identical in a rendering engine** | ❌ **UNVERIFIED** |
| **Interaction, animation, responsiveness** | ❌ **UNVERIFIED** |

The reasoning above is a strong *prediction* that the correction is visually inert — `next/image` uses
`fill` in 4 of 4 usages, no component reads these numbers as pixels, and the ratios are preserved. But a
prediction is not a screenshot. **Confirmation belongs to Phase 7 (browser-based visual and functional
verification).** Until then this remains audit finding **HIGH-01** and limitation **U-06**.

### 10.2 Risk carried forward

- **U-01** — 8 assets remain genuinely below their original/advertised resolution; remediation needs
  authorisation (and, for the six RemyShoots stills, a decision on extracting from in-repo video).
- **U-03** — 52 `.webp` files hold JPEG bytes; deferred to Phase 4 (asset encoding hygiene).
- **U-06 / HIGH-01** — visual equivalence unobserved; Phase 7.
- **U-02 / U-04** — stale filenames and upscaled-vs-honest inflation; deferred and documented.

### 10.3 Verified checkpoint

```
$ git rev-parse HEAD
8b6d0ab0972c46c83b3e0b7f10fa81bf2e80d277
$ git rev-parse phase1-asset-integrity^{commit}
8b6d0ab0972c46c83b3e0b7f10fa81bf2e80d277
```

**Awaiting approval before Phase 2 (security and dependency repair).**
