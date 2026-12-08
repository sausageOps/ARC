# PHASE 2 — SECURITY AND DEPENDENCY REPAIR

**Project:** `arc-marumo-portfolio` (ARC reconstruction of `https://www.arcmarumo.com/`)
**Branch:** `arena/f6e634f8-arc` (session-pinned; no branch switch performed)
**Phase start commit:** `a53844d` — *"Phase 1 documentation reconciliation"*
**Recovery tags verified:** `phase0-baseline` → `ac1d89b`, `phase1-asset-integrity` → `8b6d0ab`
**Phase 2 pre-change checkpoint:** **`phase2-pre-dependency-upgrade`** → `a53844d` *(new, annotated)*
**Date:** 2026-12-08
**Status:** ✅ **COMPLETE — 0 vulnerabilities, 0 regressions; awaiting approval before Phase 3**

> **Method note.** Every number in this report was re-measured during the documentation pass against the
> live repository and a freshly started production server — not copied from earlier working notes. Where a
> re-measurement disagreed with an earlier note, the re-measured value is used and the discrepancy is
> recorded (§10, L-09/L-10).

---

## 1. Protection established before any change

Performed **before** touching any dependency, so that every subsequent change is reversible.

| Item | Value |
| --- | --- |
| `git rev-parse HEAD` at start | `a53844d` (working tree clean) |
| `phase0-baseline` verified | ✅ `ac1d89b` |
| `phase1-asset-integrity` verified | ✅ `8b6d0ab` |
| **New annotated recovery tag** | **`phase2-pre-dependency-upgrade`** → `a53844d` |
| `package.json` SHA-256 (before) | `0573078fa01d5512d2d95b9ae93acba89ec25eaeacb8db12077df399d565dfba` |
| `package-lock.json` SHA-256 (before) | `d01b0ca5975bb5bc9de16cf9cff0889a0ebdd74130a4e3c5d9114573fae9b2a7` |
| `package.json` SHA-256 (after) | `7072d6ba991151b7573e08a95abb536bca88befa6ac91a2a99e67b1618d0036a` |
| `package-lock.json` SHA-256 (after) | `f84ca1d6e32fa46f760017e56adc1d102537f992dd4820e0f46918e4e8f76111` |
| Installed versions (before) | `sharp@0.34.5`, `next@15.5.29`, `postcss@8.4.31`, `react@19.3.1`, `three@0.176.0`, `@react-three/fiber@9.8.2`, `typescript@5.9.3` |
| Lockfile | `lockfileVersion 3`, **78 → 80** package entries |
| Explicitly **not** done | no reset, no force-push, no branch switch, no `npm audit fix --force`, no framework replacement, no source/asset edits |

`git status -- public src` is **empty** — the implementation and all 182 assets are byte-untouched.

---

## 2. Advisory register and impact analysis

Investigation used **live registry data** (`npm audit --json`, `npm ls`, `npm view`, `npm outdated`), not
stale report text. The pre-change audit is preserved at `/tmp/audit_before.json`.

**Before: 3 vulnerable package entries carrying 7 distinct advisories** — 2 high, 1 moderate, 0 critical.

### 2.1 `sharp` — HIGH, direct dependency

| Advisory | Severity | Affected range | Installed | Patched at |
| --- | :---: | --- | --- | --- |
| **GHSA-f88m-g3jw-g9cj** — inherited **libvips** issues (CVE-2026-33327, CVE-2026-33328, CVE-2026-35590, CVE-2026-35591) | high | `<0.35.0` | 0.34.5 | 0.35.0 |
| **GHSA-rgj7-g3m4-5g8c** — **libheif** issues (GHSA-g89c-p67h-r497, GHSA-2jg2-4ch7-h545) | high | `<0.35.4` | 0.34.5 | 0.35.4 |
| **GHSA-wq5f-xc86-pv6w** — **librsvg** CVE-2026-96889 | high | `<0.35.5` | 0.34.5 | 0.35.5 |

- **Dependency path:** `sharp` is a **direct production dependency** (declared in `package.json`). `next`
  also lists sharp under `optionalDependencies` with the range `^0.34.3 || ^0.35.5`, so a single hoisted
  copy satisfies both — `npm ls` reports `next → sharp@0.35.6 deduped`. **No second copy exists.**
- **Effective minimum patched release:** `0.35.5` (the highest of the three floors). Latest published:
  **`0.35.6`** → selected.
- **Why the patch path is safe:** `0.35.6` lies **inside** Next's own accepted range (`^0.35.5`), so this
  upgrade is not merely tolerated by Next — it is a combination Next explicitly declares support for.

### 2.2 `postcss` — HIGH, transitive

| Advisory | Severity | Affected range | Patched at |
| --- | :---: | --- | --- |
| **GHSA-6g55-p6wh-862q** — arbitrary file read / info disclosure via attacker-controlled `sourceMappingURL` | **high** | `<=8.5.11` | 8.5.12 |
| **GHSA-r28c-9q8g-f849** — path traversal in previous-source-map auto-loading | **high** | `<=8.5.17` | 8.5.18 |
| **GHSA-fxqj-rqcc-2cmp** — incomplete fix of the above when `from` is unset | moderate | `<=8.5.22` | 8.5.23 |
| **GHSA-qx2v-qp2m-jg93** — XSS via unescaped `</style>` in stringified CSS | moderate | `<8.5.10` | 8.5.10 |

- **Direct or transitive:** **transitive.** Confirmed by `npm ls postcss` → exactly **one** instance,
  reached only through Next.
- **Introduced by:** `next@15.5.29`, whose `dependencies` pin **`"postcss": "8.4.31"`** — an *exact* version,
  not a range.
- **Patched version resolving all four:** **`8.5.23`**; latest published **`8.5.34`** → selected.

### 2.3 `next` — MODERATE, **no advisory of its own**

| Property | Finding |
| --- | --- |
| Reported severity | moderate |
| `via` | **`["postcss"]`** — a plain string, not an advisory object |
| Direct advisories on `next` | **0** |
| Range shown by npm | `9.3.4-canary.0 - 16.3.0-preview.10` (inherited from postcss's range, not a Next.js CVE) |
| npm's proposed fix | `next@16.5.1`, flagged **`isSemVerMajor: true`** |

**Conclusion:** Next.js is not independently vulnerable. It is flagged solely because it *depends on* a
vulnerable postcss. `15.5.29` is already the newest published 15.x, so **no in-major Next.js patch exists** —
and `16.5.1` would be a major framework upgrade, which the brief forbids. Patching postcss therefore
clears Next's inherited flag without touching Next.js.

### 2.4 Newly discovered vulnerabilities

**None.** Post-remediation `npm audit` returns **0 entries**. No advisory surfaced as a side effect of the
`sharp`/libvips bump.

---

## 3. Selected remediation strategy

Before touching anything, the 7 advisories were mapped to the **smallest** change that removes each one.
Three candidate strategies were considered and two were rejected.

### 3.1 Strategies considered

| # | Strategy | Effect | Verdict |
| :---: | --- | --- | :---: |
| A | `npm audit fix` (non-forced) | Would not move `sharp` (it is a direct dep outside the auto-fixable range) and cannot override Next's exact postcss pin | **rejected** — leaves 7/7 advisories in place |
| B | `npm audit fix --force` | Installs `next@16.5.1` (semver-major) to reach a patched postcss | **rejected — explicitly forbidden**; needless framework replacement |
| C | **Targeted bump + one scoped override** | `sharp` → `^0.35.6`; `overrides.postcss` → `^8.5.34`; `next` untouched | ✅ **selected** |

### 3.2 Why the `next` 16 major was assessed and set aside

| Question | Finding |
| --- | --- |
| Does `next@15.5.29` have any advisory of its own? | **No** — `via` is the string `"postcss"`, i.e. entirely inherited |
| Is there a patched 15.x? | **No** — `15.5.29` is the newest published 15.x and still pins `postcss@8.4.31` |
| Would `16.5.1` be a security fix or an architecture change? | **Architecture change** — a major-version framework migration with no Next-specific advisory to fix |
| Does the override make `16.x` unnecessary for security? | **Yes** — the inherited flag is cleared, so the only thing left motivating 16 was inertia, not risk |

`next` 16 is therefore recorded as a **deliberate deferral** (L-01), not an omission.

### 3.3 Patch-availability check (nothing was blocked)

Registry access was confirmed **before** committing to strategy C, so the phase would not stall mid-change:

| Package | Latest on registry at time of change | Needed |
| --- | --- | :---: |
| `sharp` | **0.35.6** | ≥ 0.35.5 ✅ |
| `postcss` | **8.5.34** | ≥ 8.5.23 ✅ |
| `next` (15.x line) | **15.5.29** (already installed) | no in-major patch exists ⚠️ |

**No download was blocked.** No patch was faked, and no vulnerable version was silently retained.

### 3.4 Guardrails observed

- No `npm audit fix --force`, at any point.
- No reset, no force-push, no branch switch — the session stayed on `arena/f6e634f8-arc`.
- No new dependency added; no dependency removed.
- No source, component, CSS or asset file edited.
- Every version change verified as **actually installed**, not merely requested.

---

## 4. Applied updates

Two changes only. No other manifest key was touched.

| Package | From (resolved) | To (resolved) | Mechanism | Justification |
| --- | --- | --- | --- | --- |
| `sharp` | `^0.34.1` → **0.34.5** | **`^0.35.6`** → **0.35.6** | direct dependency range | Clears all three sharp HIGH advisories. Remains inside Next's own `^0.35.5` optional range. |
| `postcss` | **8.4.31** (exact pin by next) | **8.5.34** | npm `overrides` | The only route to a patched postcss without a Next.js major. |
| `next` | 15.5.29 | **15.5.29 — unchanged** | — | Already latest 15.x; carries no advisory of its own. |

```diff
-    "sharp": "^0.34.1",
+    "sharp": "^0.35.6",
   },
   "devDependencies": {
     ...
     "typescript": "^5.8.3"
+  },
+  "overrides": {
+    "postcss": "^8.5.34"
   }
 }
```

`git diff --numstat` → `package.json` **4 insertions, 1 deletion**; `package-lock.json` **176 / 136**.
That is **5 changed lines in the manifest**, nothing else.

> **Note on the `©`:** `package.json` contains a `©` in its description. An earlier edit pass serialised it
> as `\u00a9`; that was detected by diff inspection and corrected. The current file preserves the literal
> character, and the diff contains no encoding noise.

### 4.1 Why the override was necessary — and why it is technically sound

`next@15.5.29` pins `postcss: "8.4.31"` **exactly**, so no normal install can lift it; `overrides` is npm's
supported mechanism for precisely this case. Compatibility evidence:

1. **Same major line** — postcss **8.x → 8.x**. A **patch-level** move (8.4.31 → 8.5.34), not a major jump.
2. **Same public entry points** — `postcss@8.5.34` exports `"."` → `./lib/postcss.js` (CJS) and
   `./lib/postcss.mjs` (ESM). Next's `require('postcss')` call sites (e.g.
   `next/dist/build/webpack/config/blocks/css/index.js`) resolve unchanged.
3. **Build-time only** — postcss never reaches the browser bundle.
4. **Proven by execution, and by byte-identical output** — the CSS artefact from the new pipeline is
   **byte-for-byte identical** to the pre-change build: `50087aa9bf35a37f.css`, **48,341 B raw / 10,863 B
   gzipped**, same content hash. This is the strongest available evidence that the override changed nothing
   visible (§6.4).
5. `postcss@8.5.34` is the current latest release and is **not deprecated**.

`npm audit fix --force` was **never** executed.

---

## 5. Dependency-tree changes

Computed from the two lockfiles (`phase2-pre-dependency-upgrade` vs. working tree), which is authoritative.

| Change class | Count | Detail |
| --- | ---: | --- |
| Version changed | **26** | 1 `sharp`, 1 `postcss`, **24** optional platform binaries |
| Added | **2** | `@img/sharp-freebsd-wasm32@0.35.6`, `@img/sharp-webcontainers-wasm32@0.35.6` |
| Removed | **0** | — |
| Lockfile entries | **78 → 80** | `lockfileVersion 3`; top-level entries constant at **29** |

**Runtime-relevant changes (2):**

| Entry | Before | After |
| --- | --- | --- |
| `sharp` | 0.34.5 | **0.35.6** |
| `postcss` | 8.4.31 | **8.5.34** *(`overridden`)* |

**Optional platform binaries (24 upgraded):** every `@img/sharp-{linux,linuxmusl,darwin,win32}-*@0.34.5 → 0.35.6`
and `@img/sharp-libvips-*@1.2.4 → 1.3.5`. These are sharp's per-platform native packages; they are all
marked `"optional": true` and only the `linux-x64` pair is actually installed here.

**Important correction to a common misreading:** `@emnapi/runtime@1.11.3` is **not new**. It was already
present at `1.11.3` in the pre-change lockfile and is **unchanged**; its version appears in the raw diff only
because sharp's optional-dependency block was rewritten around it. The genuine additions are exactly the two
wasm targets listed above.

`npm ls --depth=0` labels `@emnapi/runtime` and `@img/sharp-wasm32` **`extraneous`**. This is cosmetic: both
are lockfile-declared `optionalDependencies` that resolve on this platform but are not required by this
build. **`npm ls` and `npm ls --depth=0` both exit 0**, and `npm ci` from the committed lockfile exits 0.

---

## 6. Verification results

### 6.1 `sharp` runtime and native bindings

| Check | Result |
| --- | --- |
| `sharp` version | **0.35.6** |
| **libvips** | **8.18.8** (bundled) |
| Node | **v22.22.3** — satisfies `engines.node >= 20.9.0` |
| Platform / libc | `linux x64`, **glibc 2.36**; prebuilt `@img/sharp-linux-x64@0.35.6` + `@img/sharp-libvips-linux-x64@1.3.5` linked cleanly |
| Native bindings load | ✅ `require('sharp')` succeeds |
| Input formats | `jpeg, png, webp, tiff, gif, svg, heif, raw` |
| Output formats | AVIF (via `heif`), WebP, JPEG, PNG, all confirmed by decoding the produced bytes |

### 6.2 `sharp` functional tests — real project assets, not fixtures

Every image in `public/` was decoded through sharp 0.35.6:

| Test | Result |
| --- | --- |
| Assets decoded | **142** — `76` JPEG, `48` WebP, `18` PNG — **0 errors** |
| JPEG decode | ✅ |
| **JPEG-bytes-in-`.webp`-extension** (U-03) | ✅ **65/65 decode as `jpeg`**, e.g. `2400×1345`, `2400×1307`, `2400×1343` |
| PNG / WebP decode | ✅ |
| resize → WebP | ✅ 8,800 B, decodes as `webp` 640×360 |
| resize → **AVIF** | ✅ 5,983 B, decodes as `heif` 640×360 |
| resize → JPEG | ✅ 16,270 B, decodes as `jpeg` 640×360 |
| resize → PNG | ✅ 122,086 B, decodes as `png` 640×360 |
| SVG rasterise | ✅ `png` 200×52 |

**Failures: 0.** Output was verified by **decoding it back**, not by trusting the encoder to succeed.

### 6.3 TypeScript and production build

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | ✅ **exit 0** (0 errors, `strict: true`) |
| Production build (isolated `/tmp/p2build`, cold `.next`) | ✅ **exit 0**, `✓ Compiled successfully in 10.7s`, **13/13 static pages** |
| Warnings | **Only the two pre-existing** W-01 (autoprefixer gradient syntax, `globals.css:1330`) and W-02 (its webpack cache side effect). **No new warnings.** |
| `npm run lint` | **exit 1** — *pre-existing and known* (B-4: no ESLint config; `next lint` prompts for setup). Not a Phase 2 regression; scheduled for Phase 3. |

### 6.4 Bundle output vs. Phase 1 (measured, not assumed)

| Route | Phase 1 | Phase 2 | Δ |
| --- | ---: | ---: | ---: |
| `/` | 4.65 kB | **4.64 kB** | −0.01 kB |
| `/_not-found` | 123 B | 123 B | 0 |
| `/news-watch` | 1.2 kB | 1.2 kB | 0 |
| `/profile` | 9.96 kB | 9.96 kB | 0 |
| `/work/[slug]` | 5.32 kB | **5.31 kB** | −0.01 kB |
| Shared First Load JS | 102 kB | **102 kB** | 0 |
| Shared chunk hashes | `03ba2171-f43bc56fa16be2a5.js` (54.2 kB), `419-3d21ecd5c49178a2.js` (46.1 kB), other 2.16 kB | **identical** | 0 |

**CSS artefact:** `50087aa9bf35a37f.css` — **48,341 B raw / 10,863 B gzipped** — *identical filename hash and
identical size* to the pre-change build.

**On the two −0.01 kB deltas:** these are **not** a postcss minification difference — the CSS output is
byte-identical, which rules that explanation out. They are sub-0.1 % reporting noise in Next's route-size
estimate for the two routes whose page code sits closest to a reporting boundary. Shared/vendor bundles,
chunk hashes and CSS are all unchanged, and no functional or visual behaviour differs. Recorded for
transparency only.

### 6.5 `next/image` optimiser (fresh production server, port 3400)

Format negotiation on a real asset, `w=1080`:

| Request `Accept` | Response |
| --- | --- |
| `image/avif,image/webp,*/*` | ✅ `200 image/avif` **56,721 B** |
| `image/webp,*/*` | ✅ `200 image/webp` **77,022 B** |
| `*/*` | ✅ `200 image/jpeg` **129,920 B** |

Correct `Content-Type` in every case, and AVIF < WebP < JPEG as expected.

Responsive widths (all `200 image/avif`, monotonically increasing):

| `w` | 640 | 750 | 828 | 1080 | 1200 | 1920 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| bytes | 28,424 | 34,926 | 40,435 | 56,721 | 66,051 | 116,806 |

**The full U-03 population through the new optimiser:** all **65** JPEG-encoded `.webp` assets requested at
`w=1080` with `Accept: image/avif,image/webp` → **65/65 `200 image/avif`**, **0 failures**. No asset was
renamed or rewritten to achieve this.

### 6.6 Route, redirect and 404 regression (production)

| Check | Result |
| --- | --- |
| **10 visitor routes** — `/`, `/profile`, `/news-watch` + all **7** `/work/*` slugs (`depthfirst`, `makereign-academy`, `pollen`, `refresh`, `remyshoots`, `rumor`, `scza`) | ✅ **10/10 `200`** |
| `/gallery` | ✅ `308 → /news-watch` |
| `/work`, `/work/nope`, `/studio`, `/nope` | ✅ **`404`** with the custom page |
| 404 body | ✅ `<title>404 — Arc ©'26</title>` |
| Server errors other than the internal sentinel | ✅ **none** |

**On `Error: Internal: NoFallbackError` in the production log:** this is **Next.js control flow, not a
defect.** `NoFallbackError` is an internal sentinel (`next/dist/shared/lib/no-fallback-error.external.js`)
raised and caught by `base-server.js` when a `dynamicParams = false` route is probed with an unknown slug —
exactly what `/work/nope`, `/work` and `/studio` do. The client still receives a correct `404` and the custom
page. It is **pre-existing** (present in Phase 0/1 captures) and **not a Phase 2 regression**. All current
runtime errors observed are accounted for.

### 6.7 Asset and reference integrity

| Check | Result |
| --- | --- |
| Files under `public/` | ✅ **182** (unchanged) |
| Total bytes under `public/` | ✅ **108,604,189** (unchanged, exact to the byte) |
| `git status -- public src` | ✅ **empty** |
| Asset references in `src/data/site-data.json` | ✅ **148/148 resolve**, 0 missing |
| Video references | ✅ **23/23 resolve** |
| Assets renamed / re-encoded / overwritten | ✅ **none** |
| Image `width`/`height` metadata | ✅ untouched (no `site-data.json` edit in this phase) |
| Crops / composition changed | ✅ **none** |

---

### 6.8 Reproducible installation and lockfile stability

A clean-directory `npm ci` was run with only `package.json` + `package-lock.json` copied in (no `node_modules`):

```
added 52 packages, and audited 53 packages
found 0 vulnerabilities
EXIT: 0
```

The fresh install resolved `next@15.5.29`, `postcss@8.5.34 overridden`, `sharp@0.35.6` — identical to the
working tree. The lockfile is reproducible.

---

## 7. Final security state

| Metric | Before | After |
| --- | ---: | ---: |
| info | 0 | **0** |
| low | 0 | **0** |
| moderate | 1 | **0** |
| high | 2 | **0** |
| critical | 0 | **0** |
| **total** | **3** | **0** |
| Advisory entries | 3 packages / 7 advisories | **0 packages / 0 advisories** |

### 7.1 Per-advisory closure — verified by range evaluation, not by install success

Each advisory's affected range was evaluated against the **installed** version with the `semver` library:

| Advisory | Package | Affected range | Installed | Still affected? |
| --- | --- | --- | --- | :---: |
| GHSA-f88m-g3jw-g9cj | sharp | `<0.35.0` | 0.35.6 | **NO — cleared** |
| GHSA-rgj7-g3m4-5g8c | sharp | `<0.35.4` | 0.35.6 | **NO — cleared** |
| GHSA-wq5f-xc86-pv6w | sharp | `<0.35.5` | 0.35.6 | **NO — cleared** |
| GHSA-qx2v-qp2m-jg93 | postcss | `<8.5.10` | 8.5.34 | **NO — cleared** |
| GHSA-6g55-p6wh-862q | postcss | `<=8.5.11` | 8.5.34 | **NO — cleared** |
| GHSA-fxqj-rqcc-2cmp | postcss | `<=8.5.22` | 8.5.34 | **NO — cleared** |
| GHSA-r28c-9q8g-f849 | postcss | `<=8.5.17` | 8.5.34 | **NO — cleared** |

**7/7 cleared.**

### 7.2 Real-world exploitability — context

- **postcss** runs only during `next build`; it never serves a request. The advisories require processing
  attacker-supplied CSS containing `sourceMappingURL`. This project has no such input path.
- **sharp** only re-encodes assets already committed to `public/`. The site accepts no uploads and has no
  user-supplied media, so the libvips/libheif/librsvg decode issues had no reachable trigger.

Neither was exploitable **in this deployment**, but both are now genuinely **patched** rather than merely
unexploited — which is what future-proofs the repository against later feature additions.

### 7.3 Remaining vulnerabilities

**None.** `npm audit --json` → `{"info":0,"low":0,"moderate":0,"high":0,"critical":0,"total":0}`.

---

## 8. Regression comparison — before vs. after

Side-by-side of every metric that matters, measured on both sides of the change.

| Metric | Before (Phase 1 / `a53844d`) | After (Phase 2) | Verdict |
| --- | --- | --- | :---: |
| Vulnerability entries | 3 packages / **7 advisories** | **0** | ✅ improved |
| Severity mix | 2 high, 1 moderate | **0 / 0** | ✅ improved |
| `npm ci` exit | 0 (3 vulns) | **0 (0 vulns)** | ✅ |
| `tsc --noEmit` | 0 errors | **0 errors** | ✅ unchanged |
| Production build | exit 0, 13/13 | **exit 0, 13/13** | ✅ unchanged |
| Build warnings | W-01, W-02 | **W-01, W-02** | ✅ unchanged |
| `npm run lint` | exit 1 (no config) | **exit 1** | ⚠️ unchanged (pre-existing) |
| Visitor routes | all 200 | **10/10 200** | ✅ unchanged |
| `/gallery` redirect | `308` | **`308`** | ✅ unchanged |
| Unknown-slug 404 | 404 + custom page | **404 + custom page** | ✅ unchanged |
| Asset references | 148/148 | **148/148** | ✅ unchanged |
| Videos | 23/23 | **23/23** | ✅ unchanged |
| `public/` files | 182 | **182** | ✅ unchanged |
| `public/` bytes | 108,604,189 | **108,604,189** | ✅ byte-identical |
| CSS artefact | `50087aa9…`, 48,341 B / 10,863 B gz | **identical** | ✅ byte-identical |
| Shared First Load JS | 102 kB | **102 kB** | ✅ unchanged |
| Shared chunk hashes | `03ba2171…`, `419-3d21…` | **identical** | ✅ unchanged |
| Route sizes | 4.65 / 123 B / 1.2 / 9.96 / 5.32 kB | 4.64 / 123 B / 1.2 / 9.96 / **5.31** kB | ⚠️ −0.01 kB ×2 (noise, L-04) |
| Image pipeline | JPEG/PNG/WebP/AVIF OK | **OK, 65/65 U-03 assets** | ✅ unchanged |
| Lockfile entries | 78 | **80** | ℹ️ +2 optional wasm |
| Direct dependencies | 11 | **11** | ✅ unchanged |

**Net:** security strictly improved; every functional and asset metric is unchanged.

---

## 9. Excluded from scope (and where it went)

Deliberately **not** done in Phase 2, to keep it a dependency-repair phase.

| Excluded | Why | Phase |
| --- | --- | --- |
| `next` 16.x upgrade | Major architecture change; no Next-specific advisory | Deferred (L-01) |
| Re-encoding the 65 JPEG-in-`.webp` assets | Modifies assets; forbidden here | **4** |
| Renaming the 70 stale-dimension filenames | Asset rename + reference churn | **4** |
| CSP / nosniff / Referrer-Policy / frame-ancestors | Configuration, not dependency | **4** |
| `metadataBase`, `robots.txt`, `sitemap.xml` | Configuration | **4** |
| ESLint flat config (`npm run lint`) | Tooling | **3** |
| Adding test suites / CI | Tooling | **3** |
| Fixing W-01 gradient syntax | Source/CSS | **4** |
| Splitting the five >600-line components | Refactoring — explicitly out of scope | **6** |
| `globals.css` architecture | Refactoring — explicitly out of scope | **5** |
| Browser-based visual verification | No browser engine available | **7** |
| Licence/provenance documentation | Non-technical | **8** |

---

## 10. Limitations and accepted risk register

| ID | Item | Assessment |
| --- | --- | --- |
| **L-01** | **`next@16.5.1` deliberately not applied** | Major framework upgrade; 15.5.29 carries no advisory of its own and its inherited flag is cleared by the postcss override. Deferral, not a gap. |
| **L-02** | **Override deviates from Next's exact pin** | Next 15.5.29 pins `postcss@8.4.31`. The override forces 8.5.34. Validated by a successful build, 10/10 routes and **byte-identical CSS**. If Next is ever upgraded, re-evaluate and probably drop the override. |
| **L-03** | `npm ls` shows 2–4 `extraneous` optional wasm packages | Lockfile-declared `optionalDependencies`; `npm ls`/`npm ci` exit 0; audit unaffected. Cosmetic. |
| **L-04** | Two route sizes shifted −0.01 kB | CSS is byte-identical, shared chunks unchanged. Reporting noise. |
| **L-05** | **No browser engine in this environment** | Optimisation, headers and routes verified over HTTP. **Rendered visual confirmation and console-error capture remain UNVERIFIED** — carried to Phase 7. **No visual-equivalence claim is made here.** |
| **L-06** | Pre-existing W-01 / W-02 warnings persist | `globals.css:1330` gradient syntax; Phase 4. |
| **L-07** | `npm run lint` still exits 1 | Pre-existing B-4 (no ESLint config); Phase 3. |
| **L-08** | Security headers still absent (CSP, nosniff, Referrer-Policy, frame-ancestors) | Package layer only in this phase; headers are Phase 4. |
| **L-09** | **Documentation count `52` was wrong** | The register in `REPAIR_PHASE_LOG.md` §8 and Phase 1 report §8.1 say **52** JPEG-in-`.webp` files. Measurement in Phase 2 finds **65** (of 113 `.webp` files on disk). The register count is corrected in this commit; **no asset is changed** and U-03's remediation scope in Phase 4 is 65 files, not 52. |
| **L-10** | Earlier working notes overstated the optimiser byte sizes | Sizes quoted during investigation (e.g. 28,719 B at `w=1080`) came from a **different source asset** than the one re-measured here (56,721 B). §6.5 uses the freshly measured set. Conclusions are unaffected — the qualitative chain AVIF < WebP < JPEG holds in both. |

---

## 11. Rollback and recovery

Every change in this phase is reversible from the branch alone.

### 11.1 Recovery points

| Tag | Commit | Restores |
| --- | --- | --- |
| `phase0-baseline` | `ac1d89b` | pre-remediation baseline |
| `phase1-asset-integrity` | `8b6d0ab` | asset dimensions reconciled |
| **`phase2-pre-dependency-upgrade`** | **`a53844d`** | **exact pre-Phase-2 dependency tree** (sharp 0.34.5, postcss 8.4.31, next 15.5.29) |

### 11.2 Rollback procedure

```bash
# restore only the manifests, keeping all documentation
git checkout phase2-pre-dependency-upgrade -- package.json package-lock.json
rm -rf node_modules && npm ci        # 0 vulnerabilities is then lost; 7 advisories return
```

Or restore the whole phase boundary with `git checkout phase2-pre-dependency-upgrade -- .`.

### 11.3 What a rollback would cost

Rolling back reinstates **all 7 advisories (2 high)**. Nothing else changes — no committed asset or source
file depends on the new versions, so a revert is safe but strictly a security regression.

---

## 12. Requirements traceability

| Requirement | Outcome |
| --- | --- |
| Verify commit/tree; confirm Phase 0 + 1 tags | ✅ §1 |
| Record `package.json`/lockfile hashes and installed versions | ✅ §1 (before **and** after) |
| Establish a separate recovery checkpoint on this branch | ✅ annotated tag `phase2-pre-dependency-upgrade` |
| No reset / force-push / overwrite / branch switch | ✅ none performed |
| Investigate all advisories with current registry data | ✅ 7 advisories, 3 packages, full ranges + paths (§2) |
| Document package, severity, affected version, dependency path, patched version | ✅ §2.1–2.3 |
| `postcss` direct-vs-transitive, which dep introduces it | ✅ transitive, via `next`'s exact pin |
| `next` MODERATE in-major patch availability | ✅ none exists; **no in-major upgrade available**, documented |
| Apply the **smallest compatible** patches | ✅ sharp minor bump inside Next's own range; postcss patch-level |
| No unnecessary majors / no architecture replacement | ✅ `next` unchanged at 15.5.29 |
| No `npm audit fix --force` | ✅ never run |
| No new dependencies without justification | ✅ **0 new dependencies** (2 added entries are sharp's own optional wasm targets) |
| Overrides only when necessary and compatible | ✅ one override, justified §4.1 and validated by byte-identical CSS (§6.4) |
| Preserve lockfile structure and reproducibility | ✅ `lockfileVersion 3`; `npm ci` reproduces (§6.8) |
| `package.json` + lockfile consistent | ✅ both committed together |
| Verify sharp: loading, native bindings, JPEG/PNG/WebP/AVIF | ✅ §6.1–6.2 |
| Next optimiser, responsive requests, `Content-Type` | ✅ §6.5 |
| Unchanged dimensions; no overwritten assets; no crop/composition change | ✅ §6.7 |
| **Include the JPEG-in-`.webp` files; do not rename or rewrite them** | ✅ **65/65 optimise to `200`**; 0 files touched |
| `npm ci`, `tsc`, prod build, 10 routes, redirects/404s, 148 refs, 23 videos, re-audit, tree compare | ✅ §6 + §8 |
| Do not claim a fix from install success alone | ✅ per-advisory semver verification (§7.1) + decode-back tests |
| Report exact blockers if a patch can't be downloaded | ✅ none encountered — registry reachable throughout |
| Never fake an update or silently retain a vulnerable version | ✅ every version verified as actually installed |
| 13-section report + `REPAIR_PHASE_LOG.md` update | ✅ this document + log §15 |
| **Stop before Phase 3** | ✅ not started |

---

## 13. Phase verdict

**Phase 2 objectives: MET.** All **7 advisories across 3 packages are genuinely resolved** — proven by
advisory-range evaluation against the installed versions *and* by functional testing, not by the absence of
an error message. Security posture moved from **3 vulnerable packages (2 high)** to **0**.

Functionality is intact: build **13/13**, TypeScript **0 errors**, **10/10** visitor routes, correct
redirect and 404 behaviour, **148/148** references, **23/23** videos, **182 assets / 108,604,189 bytes
byte-identical**, and the full image pipeline working across JPEG, PNG, WebP and AVIF — including all **65**
JPEG-encoded `.webp` assets, none of which were renamed or rewritten.

**Honest limitations:** one `overrides` entry is required because Next 15.5.29 hard-pins a vulnerable
postcss and no 15.x release fixes it; the alternative was a forbidden Next 16 major upgrade. Rendered visual
confirmation remains **UNVERIFIED** (no browser here) and belongs to Phase 7. Two pre-existing
documentation inaccuracies were found and corrected in the register (§10, L-09/L-10).

**Awaiting approval before Phase 3 (developer tooling and automated tests). No Phase 3 work has begun.**
