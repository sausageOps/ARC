# FINAL MASTER-COPY ACCEPTANCE REPORT

**Project:** ARC Website — self-hosted master copy
**Branch:** `arena/f6e634f8-arc`
**Audited commit:** `a0e809b` (Phase 7 report) → Phase 8 docs commit
**Recovery checkpoints:** `phase8-pre-acceptance` → `a0e809b`; 13 tags total, all verified
**Audit date:** Phase 8 — verification only, no implementation
**Phases 0–7:** complete

---

## VERDICT

# 🟡 YELLOW

**Technically independent and maintainable. Comparative visual parity remains unverified.**

This is not a hedge. The codebase is self-contained, offline-capable, verified in a real
browser, fully editable locally and documented well enough to develop without the original
website's infrastructure. What it cannot yet claim is that it *looks the same* as the
original, because the original has never been rendered in a browser from this environment.

The four dimensions the brief asks to be kept distinct, scored separately:

| Dimension | Verdict | Basis |
|---|---|---|
| **Technical independence** | ✅ **VERIFIED** | 0 external requests out of 157 with all non-local traffic hard-blocked |
| **Editability** | ✅ **VERIFIED** | All copy in local JSON/TS; 182 assets local; no CMS or vendor account |
| **Maintainability** | ✅ **VERIFIED** | 79 tests, 0 lint errors, modular architecture, documented |
| **Asset rights** | ⚠️ **UNDOCUMENTED** | Assets mirrored from the original; no licence on record (carried LOW-08) |
| **Visual fidelity** | ❌ **UNVERIFIED** | Original never rendered; no score computed or claimed |

GREEN is withheld solely on the last two rows, per the brief's explicit instruction not to
award GREEN while comparative parity is unverified.

---

## 1. Protection of the master copy

| Check | Result |
|---|---|
| Branch | `arena/f6e634f8-arc` (session-pinned; never switched) |
| Working tree at audit start | clean |
| Commits since base `a3b2f87` | 15 |
| Recovery tags | **13/13 present and resolving** (see below) |
| Reset / force-push / overwrite | **none performed** |
| Phase 8 checkpoint | `phase8-pre-acceptance` → `a0e809b` |

Tags verified with resolved commits:

```
phase0-baseline                  ac1d89b    phase4-configuration-and-seo      d330c53
phase1-asset-integrity           8b6d0ab    phase5-pre-css-refactor           d330c53
phase2-pre-dependency-upgrade    a53844d    phase5-css-architecture           210820f
phase2-security-repair           8b2641d    phase6-pre-component-refactor     210820f
phase3-pre-tooling               8b2641d    phase6-component-architecture     e8561d4
phase3-tooling-and-tests         763b0d0    phase7-browser-verification       a0e809b
phase4-pre-cleanup               763b0d0    phase8-pre-acceptance             a0e809b
```

## 2. Full regression verification

| Gate | Command | Result |
|---|---|---|
| Clean install | `npm ci` | **exit 0** — 0 vulnerabilities from lockfile |
| Full gate | `npm run verify` | **exit 0** |
| TypeScript | `npx tsc --noEmit` | **exit 0** |
| ESLint | `npx eslint .` | **exit 0** — 0 errors, 11 warnings (unchanged since Phase 6 baseline) |
| Automated tests | node test runner | **79/79 pass**, 0 fail |
| Production build | `npm run build` | **exit 0** — ✓ Compiled, 15/15 static pages |
| Security audit | `npm audit --audit-level=low` | **0 vulnerabilities** |
| Route smoke | 10 visitor routes | **10/10 → 200** |
| Redirect | `/gallery` | **308 → 200** at `/news-watch` |
| 404 | `/nope` | **404** (custom CRT screen) |
| Asset integrity | every file in `public/` over HTTP | **182/182 → 200**, 0 failures |
| Video integrity | MP4 container check | **19/19 valid** (`ftyp`/`isom`), smallest 234,031 B |

All previous phases remain intact. The 11 ESLint warnings are the pre-existing
`no-img-element` advisories, deliberately left at baseline rather than drive-by "fixed".

## 3. Independent operation

**Proven, not inferred.** A browser context was configured to **abort every request whose URL
was not `127.0.0.1`**, then five representative routes were loaded:

| Route | Rendered text | Canvases | Page errors | External requests attempted |
|---|---|---|---|---|
| `/` | 294 chars | 1 | 0 | **0** |
| `/profile` | 2,695 chars | 5 | 0 | **0** |
| `/news-watch` | 1,180 chars | 1 | 0 | **0** |
| `/work/remyshoots` | 2,453 chars | 2 | 0 | **0** |
| `/work/pollen` | 550 chars | 2 | 0 | **0** |

**157 total requests, 0 external.** Every page renders fully with all network egress except
localhost denied. This is the strongest independence evidence the environment can produce.

Supporting checks:

- **Source scan:** the only absolute URLs in `src/` are two outbound client links
  (`depthfirst.com`, `traded.co`) in `profile/links.ts` — attribution links, not dependencies.
- **Data scan:** 183 local `/media/*` references; the 8 absolute URLs in `site-data.json` are
  all "Visit Live Site" / social targets, never assets.
- **`arcmarumo.com` in source:** appears only as the contact email string
  (`hello@arcmarumo.com`) and deep links — no asset or API dependency.
- **`next.config.mjs`** enforces `images: { remotePatterns: [] }`.
- **Fonts:** 4/4 served locally; 0 remote font requests.
- **Content locally editable:** all copy lives in `src/data/site-data.json` (1,983 lines) and
  `src/data/content.ts` (151 lines). No CMS, no vendor account, no remote schema.
- **CSP:** served as `Content-Security-Policy-Report-Only`. Verified in-browser on
  `/`, `/profile`, `/news-watch`, `/work/remyshoots` → **0 CSP violations**, 0 page errors.
- **HSTS:** correctly **absent** — HTTPS deployment and final domain are still unconfirmed.
- **Offline:** the site is fully static (SSG) and serves entirely from `public/` + `.next`;
  with egress blocked it renders identically to the unblocked runs.

## 4. Maintainability verification

### Architecture

- **50 source modules**, 9,912 lines total. Largest file `ProjectClient.tsx` at 648 lines
  (deliberately unsplit — one indivisible scroll/gesture engine; rationale in the Phase 6
  report). Four files over 500 lines, all cohesive interaction engines.
- **Layered one-way dependencies** with no cycles:
  `clear-tape` (geometry ← textures ← cassette ← component);
  `tape-deck` (types/loaders/textures ← meshes ← carousel);
  `news-watch` (timeline/types ← band ← world).
- Pure maths (`geometry.ts`, `timeline.ts`, `bandMaterial.ts`) has **no React or R3F import**,
  so it is testable and reviewable without a browser.
- Public contracts preserved through Phases 6: no caller was changed for any extraction.

### Verification assets

| Suite | Tests |
|---|---|
| `assets.test.ts` | 12 |
| `content.test.ts` | 22 |
| `css.test.ts` | 12 |
| `phase4.test.ts` | 18 |
| `routes.test.ts` | 15 |
| **Total** | **79** |

### Documentation

28 markdown documents covering architecture, assets, routes, CSS, components, browser
verification and this audit. `REPAIR_PHASE_LOG.md` records Phases 0–8 chronologically.

### Deployment configuration

Documented in `README.md` (Quick Start: `npm install` → `npm run dev|build|start`) and
`next.config.mjs` (CSP, security headers, `remotePatterns: []`). The site is portable
Next.js 15 / React 19 with no proprietary services. **Not documented:** the production
hosting target and final domain — deliberately, since neither has been confirmed and
inventing one was explicitly ruled out.

**Can future development proceed without the original's infrastructure?** Yes. There is no
Sanity studio, no Vercel Blob, no CMS dependency and no vendor account in the loop; content
is local typed JSON and every asset is in `public/`.

## 5. Outstanding Phase 7 issues — preserved, not passed

All seven remain open. None is claimed as resolved.

| # | Issue | Status | Notes |
|---|---|---|---|
| 1 | **Original/local visual comparison unavailable** | ❌ UNVERIFIED | `arcmarumo.com` unreachable from the sandbox (TLS `SSL_ERROR_SYSCALL`; DNS resolves). Two third-party CSSDA screenshots used for *qualitative* comparison only |
| 2 | **Animation timing parity unavailable** | ❌ UNVERIFIED | Requires watching the original. Local timelines run and settle correctly; no parity measured |
| 3 | **Real-GPU behaviour unverified** | ❌ UNVERIFIED | Single software rasteriser (SwiftShader). No hardware GPU, no `/dev/dri` |
| 4 | **Touch and cross-browser unverified** | ❌ UNVERIFIED | Chromium only, pointer events only, no touch device, no Firefox/Safari |
| 5 | **HMR after modularisation untested** | ❌ UNVERIFIED | `next dev` never exercised; module-evaluation order under HMR still unknown |
| 6 | **D1 carousel/footer overlap** | 🔵 OPEN (LOW) | Outer cassette overlaps footer HUD at 1920 width. Unfixed: the original's carousel is also viewport-scaled, so a "fix" might break parity |
| 7 | **D2 Enter-key focus dependency** | 🔵 OPEN (LOW) | `Enter` opens the centre project only once the page has focus. Unfixed: a document-level listener would be a behaviour change |

**No visual similarity score exists for this project and none is offered.** No SSIM, no
pixel-diff, no percentage. Producing one would require a controlled capture of the original,
which the environment cannot take.

Two further Phase 7 observations were investigated and **rejected as defects**, and are
recorded as such rather than dropped: Profile's `[HISTORY]`/`[SOCIALS]` appear absent from
`innerText` but render correctly (verified by screenshot), and the `ERR_ABORTED` MP4 entries
are lazy-load cancellations (all videos reach `readyState 4`).

## 6. Documentation created and updated

**Created:** `FINAL_MASTER_COPY_ACCEPTANCE_REPORT.md` (this document).

**Updated:**

| File | Change |
|---|---|
| `README.md` | Replaced the obsolete "no browser engine is available" verification block with the Phase 7 result and the YELLOW verdict; corrected the present-tense stylesheet size (2,761 → **2,862** lines); extended the documentation index; added a note that reports 01–10 are historical snapshots |
| `REPAIR_PHASE_LOG.md` | Appended the Phase 8 audit entry |
| `09_MASTER_COPY_SCORECARD.md` | Supersession banner — browser premise obsolete |
| `10_FINAL_ACCEPTANCE_REPORT.md` | Supersession banner — HIGH-01 ("parity never verified in a browser") was addressed in Phase 7 |
| `PARITY_SCORECARD.md` | Supersession banner — "no browser" constraint no longer applies |
| `QA_REPORT.md` | Supersession banner — browser-dependent results now superseded by Phase 7 |

**Deliberately not rewritten:** the numeric content of reports `01`–`09` (e.g. "2,761 CSS
lines", "0 comments"). Those are point-in-time audit snapshots of the pre-remediation
code; silently editing them to match today's numbers would falsify the record of what was
found. They are marked superseded instead. Attempting such a rewrite mid-audit was reverted
after it was spotted inserting "2,862 lines with 0 comments" — a statement that was never
true and mixed a corrected metric with a stale one.

## 7. Defect register — final state

| ID | Severity | State |
|---|---|---|
| HIGH-01 parity never verified in a browser | HIGH | **RESOLVED in Phase 7** — real Chromium 158 / WebGL 2.0 session; 10/10 routes, 140/140 viewport combinations |
| D1 carousel/footer overlap at 1920 | LOW | **OPEN** — see §5 |
| D2 Enter-key focus dependency | LOW | **OPEN** — see §5 |
| LOW-08 font/asset licensing undocumented | LOW | **OPEN** — see §8 |
| — | CRITICAL | **none found** |
| — | HIGH (remaining) | **none found** |

No critical defects: no broken pages, no unusable navigation, no failed essential rendering,
no runtime exceptions across any route.

## 8. Asset rights

182 files / 108,604,189 bytes are self-hosted. `ASSET_MANIFEST.md` documents each file's
**original source URL** — the assets were mirrored from the original site, including four
commercial typefaces (`Advercase`, `NeueBit`, `Neue Montreal`, `PP Neue Montreal Mono`) and the
photography/video work of the studio and its clients.

**No document in the repository records a usage licence, permission or transfer of rights.**
This was previously filed as LOW-08 and remains open. It is a legal question, not an
engineering one, and this audit cannot resolve it: reuse of the typefaces and client
photography needs the rights holder's permission before this copy is published under a
different owner.

Technically the assets are complete, verified and hostage to no external host. Whether they
may be *used* is a separate question that is **not** covered by any technical verification in
this report.

## 9. What would move this to GREEN

1. **Allow-list `arcmarumo.com`** (plus `cdn.sanity.io` for original media) for the sandbox,
   **or** supply reference screenshots of the original at the 14 tested widths. Either unblocks
   the pixel-diff, animation and viewport comparisons — the Phase 7 harness already produces
   everything else.
2. **Record asset rights** for the typefaces and photography (LOW-08).
3. Resolve **D1**/**D2**, ideally against a matched original capture so the fix cannot
   introduce divergence.

Until at least (1) is met, this master copy is **technically accepted but visually
unproven**, and the verdict stays YELLOW.

---

**Verdict: 🟡 YELLOW — technically independent, editable and maintainable; comparative visual
parity unverified; asset rights undocumented; two LOW interaction/layout issues open.**

No implementation phase started. The master copy is preserved; no source, CSS, test or asset
was modified in Phase 8.
