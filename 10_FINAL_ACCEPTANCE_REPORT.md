# 10 — Final Acceptance Report

> **⚠️ SUPERSEDED (Phase 8).** This was the Phase 0-era verdict. Its headline blocker
> **HIGH-01 ("parity never verified in a browser")** was addressed in Phase 7, which ran
> a real Chromium 158 + WebGL 2.0 session. Its YELLOW verdict is retained, but for a
> narrower reason: comparative visual parity against the original is still UNVERIFIED
> because the environment cannot route to `arcmarumo.com`.
> **Current verdict: 🟡 YELLOW.** See `FINAL_MASTER_COPY_ACCEPTANCE_REPORT.md`.

**Project:** `arc-marumo-portfolio` — local reconstruction of `https://www.arcmarumo.com/`
**Audited commit:** `a3b2f87` on `arena/f6e634f8-arc`
**Audit date:** 2026-12-08
**Mode:** Read-only. **No implementation file was modified, added to source, or deleted.**

---

## 0. Integrity statement (project state preserved)

| Check | Baseline (start of audit) | Final (end of audit) |
| --- | --- | --- |
| `git rev-parse --abbrev-ref HEAD` | `arena/f6e634f8-arc` | `arena/f6e634f8-arc` |
| `git diff --stat HEAD` (tracked changes) | empty | **empty** |
| Untracked, non-audit | `.next/`, `node_modules/` | `.next/`, `node_modules/`, `tsconfig.tsbuildinfo` |
| Audit artefacts added | — | `01…10_*.md` (10 report files) |

**No tracked implementation file was modified.** The audit's own writes are limited to the ten report files
required by the brief. Generated build artefacts are identified separately below and none were produced
inside the project directory:

| Artefact | Location | Caused by | In project tree? |
| --- | --- | --- | --- |
| `.next/` (dev) | project | `npm run dev` (pre-existing preview) | yes, untracked |
| `node_modules/` | project | `npm ci` — installed **before** this audit, from the committed lockfile | yes, untracked |
| `tsconfig.tsbuildinfo` | project root | `npx tsc --noEmit` (`incremental: true`) | yes, untracked |
| `.next/` production build | **`/tmp/auditbuild`** | isolated production-build test | **no** — outside the repo |

The production build was deliberately run on a throwaway copy (`git ls-files` → `/tmp/auditbuild`,
`node_modules` symlinked) so the running preview and the project's own `.next/` were untouched. That copy
and the temporary server on port 3100 have been stopped.

---

## 1. Direct answers to the twenty questions

**1. Has the entire accessible website been copied?**
**Very probably, but not provable from here.** All 10 documented visitor routes exist, render and serve
real content; 182 assets are local; content inventory is complete and internally consistent. The reference
origin was unreachable, so "entire" cannot be confirmed against the live site. Three case studies
(`makereign-academy`, `scza`, `pollen`) have slides but no editorial sections — consistent with the repo's
own route matrix, but unverified.

**2. Are all pages and routes implemented?**
**Yes** for visitor routes: `/`, `/profile`, `/news-watch`, 7× `/work/[slug]`, `/gallery` (308),
custom 404. `robots.txt` and `sitemap.xml` are **missing** (404). The `/studio` CMS authoring route is
**intentionally omitted** (content is baked into JSON).

**3. Are all important images and media present?**
**Yes.** 182/182 files present, 148/148 data references resolve, 31/31 component references resolve, 8/8 CSS
`url()` resolve, **0 orphans, 0 duplicates**, 23/23 MP4s structurally valid with range support.
**Caveat (HIGH-02):** 78 of 130 declared dimensions disagree with the real files (8 genuine downscales).

**4. Are the original fonts correctly integrated?**
**Yes, technically well.** Four self-hosted `.woff2` typefaces with real `@font-face`, metric-matched Arial
fallbacks, `font-display: swap`, two preloaded. **But** `layout.tsx` carries four phantom `next/font` class
hashes that don't exist (LOW-01), and font **licensing** is undocumented (LOW-08).

**5. Are all major animations reproduced?**
**Implemented in code — fidelity UNKNOWN.** 23 `@keyframes` ship in compiled CSS, plus inline GLSL
shaders, spring physics, View Transitions, cloth-shader certificates, and a snow-canvas 404. Whether they
*look like the original* could not be observed (no browser, no reference).

**6. Are all interactive elements working?**
**Every control is implemented and wired; behaviour is UNVERIFIED.** No dead buttons, no `href="#"`, no
handler-less interactive element. Keyboard handling exists for ←/→/Enter/Escape. Nothing could be clicked in
this environment.

**7. Does the local website match the original visually?**
**UNKNOWN.** No browser engine exists here and the reference origin is unreachable. The repo's "100 %
visual parity" claim is **not reproducible** from the shipped artefact.

**8. Is all essential functionality running locally?**
**Yes.** All rendering, media, fonts, navigation, 3D scenes and animations run locally. There is no
backend, no CMS call, no API request.

**9. Are there hidden original-host dependencies?**
**No — none.** Zero remote images, fonts, videos, CDN scripts, iframes, websockets, analytics or CMS
endpoints. Every absolute URL is either an SVG namespace, an outbound hyperlink, `localhost` metadata, or a
framework doc string. `images.remotePatterns: []` structurally blocks remote image fetch.

**10. Can we edit all text and content?**
**Yes — 95/100.** All copy lives in one typed JSON file; a scan proved **zero** prose hardcoded in
components. Minor exceptions: site name repeated across ~6 files; certificate `alt` text hardcoded.

**11. Can we replace all images and videos?**
**Yes.** Assets are plain files in `public/` referenced by path from JSON. Swap a file (or edit the path)
and it renders. Caveat: media dimension metadata must be updated with the real pixel size, or layout
assumptions break (HIGH-02).

**12. Can we modify layouts and typography?**
**Yes, with friction.** Typography is beautifully centralised (4 font tokens + metric fallbacks).
Colour is partly tokenised. Spacing, breakpoints, shadows and 59 distinct accent hex values are literals
inside a **2,761-line stylesheet with zero comments** — edits are possible but have wide blast radius.

**13. Can we edit animation behaviour?**
**Yes — 94/100.** Physics constants live in a 38-line `src/lib/physics.ts`; transitions in 58 lines; tilt in
88 lines; shaders in readable inline GLSL. No GSAP/Framer/Lottie, no compiled animation blob.

**14. Is the source code properly structured?**
**Yes, largely.** Thin route layer (307 lines, no logic), typed data layer, 9 single-purpose libs, client
islands, deliberate 3D/2D fallback tiering. Weak points: five files >600 lines and one mega-stylesheet.

**15. Can another developer understand and maintain it?**
**Yes, with a short briefing.** `tsc --strict` clean, 0 `any`, 0 `ts-ignore`, 0 leftover `console.log`,
58 listeners paired with 57 removals (the gap is a correct singleton). Obstacles to hand over:
`npm run lint` is broken, there are no tests, the stylesheet has no landmarks, `layout.tsx` lies about
fonts, and the existing docs **overstate** what was verified.

**16. Are there significant technical debts?**
**Yes, four of note:** (a) **HIGH-02** media dimension mismatches; (b) **HIGH-03** direct HIGH `sharp`
advisory; (c) **MED-02** uncommented 2,761-line CSS with cross-page coupling; (d) **MED-01/MED-04** no
working lint and no tests. None prevents operation.

**17. Are there unresolved security vulnerabilities?**
**Three npm advisories: 1 moderate, 2 high, 0 critical.** `sharp` (direct, HIGH, libvips/libheif/librsvg),
`postcss` (transitive, HIGH, build-time), `next` (MODERATE, inherited via postcss). Practical exploitability
is low: no user input, no uploads, no auth, no cookies, no third-party scripts. Also missing: CSP, `nosniff`,
`Referrer-Policy`, `frame-ancestors` (LOW–MEDIUM). No secrets in the repo.

**18. Does the production build work?**
**Yes.** `next build` → exit 0, 13/13 static pages, 10.0 s. Production server verified on a spare port: all
routes 200, redirect 308, unknown 404. First-load JS 103–126 kB; 3D code-split into lazy chunks; CSS 10.9 kB
gzipped. One non-fatal autoprefixer gradient warning.

**19. Can the application operate independently?**
**Yes, with one deployment edit.** Nothing depends on the original host, a CMS or a CDN. Static output runs
on any Node host or container. Before going live, change `metadataBase` from `http://localhost:3000`.

**20. Is the project ready to become our permanent master copy?**
**Not yet — but it is close, and it does not need rebuilding.** It is structurally sound, fully
self-hosted, editable and deployable. What stands between it and "approved master copy" is a **verification
pass that has never actually been performed** (browser/visual/responsive), a **media metadata
reconciliation**, one **dependency bump**, and a **small maintainability sweep**. See §4.

---

## 2. Verdict

# 🟡 YELLOW — WORKING BUT NEEDS IMPROVEMENT

**Why not GREEN:** the brief forbids GREEN on the basis that "the homepage renders, the preview runs, the
build succeeds and a few screenshots look similar". I cannot produce even those screenshots. Visual,
functional, animation and responsive parity are **UNKNOWN**, and a master copy is defined by exactly those
properties. Additionally, HIGH-02 (media metadata) and HIGH-03 (direct HIGH advisory) are open.

**Why not ORANGE:** the substantial-work test fails. Every route exists, 182 assets are complete with zero
orphans, content is fully externalised and editable, there are **no remote dependencies whatsoever**, the
build and both servers work, and there are **no critical blockers**. This is not "a convincing homepage with
incomplete secondary pages" — the secondary pages carry 50–92 kB of real prerendered content each.

**Why not RED:** nothing is structurally broken, nothing depends on the original host, and nothing requires
a rebuild.

---

## 3. Summary scores

| Dimension | Score |
| --- | --- |
| **VISUAL COMPLETENESS** | **UNKNOWN** (static-evidence floor ≈ **68/100**) |
| **FUNCTIONAL COMPLETENESS** | **UNKNOWN** (wiring evidence ≈ **88/100**) |
| **EDITABILITY** | **85/100** (content 95 · visual 76 · functional 94) |
| **MAINTAINABILITY** | **74/100** |
| **INFRASTRUCTURE INDEPENDENCE** | **96/100** |
| Route completeness | **98/100** |
| Content completeness | **90/100** |
| Asset completeness | **92/100** |
| Animation fidelity | **UNKNOWN** |
| Responsive fidelity | **UNKNOWN** |
| Build & runtime health | **88/100** |
| Security posture | **72/100** |

**Verified-evidence composite: ≈79/100** across everything measurable — deliberately **not** presented as
an overall verdict, because the decisive fidelity group could not be measured.

---

## 4. CRITICAL BLOCKERS

**None.**

I searched specifically for and found none of the usual disqualifiers: no broken route, no remote-asset
dependency, no missing content file, no failing build, no unreadable/compiled-only source, no credential
requirement.

---

## 5. HIGH-PRIORITY ISSUES

| ID | Issue | Why it is HIGH |
| --- | --- | --- |
| **HIGH-01** | **Parity never verified in a browser**, while repo docs claim 100 % on 7 dimensions "verified under Playwright". No Playwright/browser exists in the repo; reference origin unreachable. | The core deliverable's quality attribute is unproven *and* misrepresented. This is the item that blocks GREEN. |
| **HIGH-02** | **78 of 130 declared media dimensions disagree with the files**; six `3200×2400` stills are really `2400×1800`; 70 files upscaled with stale size in the filename. | Silent risk of mis-sized layout, degraded lightbox quality, and 103.6 MiB of avoidable payload. |
| **HIGH-03** | **`sharp@0.34.5` carries a direct HIGH advisory** (libvips/libheif/librsvg CVEs); `postcss` HIGH (transitive); `next` MODERATE. | Real, published vulnerability in a direct dependency; fixed by a minor bump. |

---

## 6. REMAINING WORK (ordered, and deliberately small)

| # | Task | Effort | Addresses |
| --- | --- | --- | --- |
| 1 | Run a browser-based parity pass: 14 viewports × all routes, screenshot diff vs reference, scripted interactions (drag, wheel, keys, lightbox, transitions, video), console/network assertion | 1–2 days | HIGH-01, UNK-01…08 |
| 2 | Reconcile every `width`/`height` in `site-data.json` with the real file dimensions (or re-export assets at the declared sizes) | 2–4 h | HIGH-02 |
| 3 | Upgrade `sharp` to ≥0.35.6; re-run `npm ci`, `next build`, `npm audit` | 30 min | HIGH-03 |
| 4 | Add ESLint (`eslint-config-next` + flat config) so `npm run lint` runs non-interactively | 30 min | MED-01 |
| 5 | Add `.gitignore` for `node_modules/`, `.next/`, `*.tsbuildinfo` | 2 min | MED-08 |
| 6 | Make `metadataBase` configurable (env or one constant) | 5 min | MED-03 |
| 7 | Add `robots.txt` + `sitemap.xml` | 20 min | LOW-06 |
| 8 | Add long-lived cache headers for content-hashed assets/fonts/media | 30 min | MED-05 |
| 9 | Add section banners + extend design tokens in `globals.css`; split 3D scene modules | 1 day | MED-02, MED-06 |
| 10 | Add missing `<h1>` to `/news-watch` and `/profile`; fix duplicate `robots` meta | 20 min | MED-07, LOW-03 |
| 11 | Remove phantom `FONT_VARIABLES_CLASS`, dead `getAllWorkSlugs`, unused `focus` field; fix gradient syntax at `globals.css:1330` | 30 min | LOW-01/02/04/05 |
| 12 | Smoke tests in CI (route 200s, build success); correct/soften the 100 % claims in `PARITY_SCORECARD.md` and `QA_REPORT.md` | 4 h | MED-04, doc integrity |
| 13 | Document licence provenance for the 4 typefaces and the migrated photography | non-technical | LOW-08 |

**Nothing in this list requires a rewrite, a redesign, or a new implementation.**

---

## 7. RECOMMENDATION

> ## **FIX BEFORE ACCEPTING**
>
> Do **not** rebuild. Do **not** redesign. This reconstruction is structurally sound, fully self-hosted,
> genuinely editable and deployable — it is the best kind of migration artefact: everything that matters is
> already ours.
>
> **Accept it as the master copy after four items are closed:** (1) a real browser parity verification pass,
> (2) media dimension reconciliation, (3) the `sharp` upgrade, and (4) the maintainability sweep above.
> Items 5–13 are the difference between "works" and "a pleasure to maintain".
>
> The single most important sentence in this audit: **the project's own documentation states that parity
> was verified to 100 % with Playwright — that verification does not exist in this repository, cannot be
> reproduced in this environment, and must not be inherited as fact.**

---

## 8. Report index

| File | Contents |
| --- | --- |
| `01_CODEBASE_STRUCTURE_AUDIT.md` | Stack, entry points, routing, component inventory & classification, rendering, CSS architecture, data architecture, scripts, organisation verdict |
| `02_WEBSITE_COMPLETENESS_AUDIT.md` | Route-by-route table, redirect chains, content-depth counts, cross-route behaviour, what could not be verified |
| `03_ASSET_COMPLETENESS_AUDIT.md` | 182-file inventory, reference resolution (148/148), dimension verification (78 mismatches), video validity, fonts, organisation |
| `04_EDITABILITY_AUDIT.md` | Content / visual / component / functional editability, 11 ranked friction points, sub-scores |
| `05_CODE_QUALITY_AND_MAINTAINABILITY_AUDIT.md` | Health metrics, file-size distribution, listener census, animation architecture, CSS coupling, documentation accuracy |
| `06_VISUAL_AND_FUNCTIONAL_PARITY_AUDIT.md` | Capability limitation statement, what was verified, per-interaction matrix, honest UNKNOWN scores |
| `07_EXTERNAL_DEPENDENCY_AND_INDEPENDENCE_AUDIT.md` | Complete external-URL inventory, dependency classification, telemetry audit, offline test, vendor lock-in |
| `08_APPLICATION_HEALTH_AND_SECURITY_AUDIT.md` | Dev/prod build & server, lint failure, npm advisories, caching, security headers, hygiene, defect register |
| `09_MASTER_COPY_SCORECARD.md` | Score table with evidence, full CRITICAL→LOW finding register, UNKNOWN register, weighted view |
| `10_FINAL_ACCEPTANCE_REPORT.md` | This report: 20 answers, verdict, blockers, remaining work, recommendation |
