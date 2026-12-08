# 09 — Master Copy Scorecard

> **⚠️ SUPERSEDED (Phase 8).** This scorecard is a pre-remediation snapshot. Its
> "browser unavailable" premise is now obsolete: Phase 7 obtained Chromium 158 with
> WebGL 2.0 and verified 10/10 routes, 140/140 route-viewport combinations and a clean
> console/network audit. Comparative parity against the original is still UNVERIFIED.
> **Current verdict: 🟡 YELLOW.** See `FINAL_MASTER_COPY_ACCEPTANCE_REPORT.md` and
> `PHASE_7_BROWSER_PARITY_REPORT.md`.

Every score below is tied to evidence gathered in reports 01–08. **Where the evidence does not exist, the
score is UNKNOWN — not a guess.** Three dimensions are UNKNOWN because this sandbox has no browser engine
and cannot reach the reference origin (see report 06 §0).

---

## 1. Score table

| Category | Score | Basis / limiting evidence |
| --- | :---: | --- |
| **Route completeness** | **98/100** | 10 visitor routes return 200; `/gallery` 308 correct; unknown slugs 404; `/studio` intentionally omitted; only `robots.txt` + `sitemap.xml` missing. Measured live. |
| **Content completeness** | **90/100** | 88 slides, 36 sections, 68 pictures, 11 headlines, full profile; **0 placeholders**; **0 prose hardcoded in components**. −10: three case studies have no editorial sections and this can't be confirmed against the original; SEO support files absent. |
| **Asset completeness** | **92/100** | **182/182** files present, **148/148** data refs resolve, **0** orphans, **0** duplicates, 23/23 valid MP4s, 4/4 fonts served. −8: **78 of 130** declared dimensions disagree with the actual files (8 genuine downscales); payload inflation. |
| **Visual fidelity** | **UNKNOWN** | No browser, no reachable reference. Static floor ≈68/100 (all CRT/type/shaders/assets present) cannot substitute for observed parity. |
| **Functional fidelity** | **UNKNOWN** | Every control is implemented and wired (no dead buttons, no `href="#"`), but **nothing could be clicked**. Wiring score 88/100; observed behaviour unproven. |
| **Animation fidelity** | **UNKNOWN** | 23 `@keyframes` ship in built CSS; physics/shader/View-Transition code present. Timing and resemblance unverifiable. |
| **Responsive fidelity** | **UNKNOWN** | Coherent breakpoints in CSS, but 0 of 14 requested viewports could be rendered. |
| **Content editability** | **95/100** | All copy in one typed JSON file; verified zero prose in components. −5: site name repeated across files; certificate `alt` text hardcoded. |
| **Visual editability** | **76/100** | Colour basics + all typography tokenised (well). −24: 147 hex literals / 59 distinct, spacing and breakpoints are literals, 2,761-line stylesheet with **0** comments. |
| **Functional editability** | **94/100** | **Zero** opaque bundles; physics/transitions/tilt/shader code is our own readable source. −6: five large files cluster unrelated interactions. |
| **Code maintainability** | **74/100** | `strict` + 0 `any` + 0 `ts-ignore`; listener pairing 58/57 (correct singleton); 54 deps. −26: no tests, no working lint, uncommented mega-stylesheet, cross-page CSS coupling, 5 files >600 lines, overstated docs. |
| **Dependency independence** | **96/100** | **Zero** original-host deps, zero remote assets, zero analytics, zero CMS, zero iframes, zero runtime fetches. −4: `metadataBase`=localhost, no robots/sitemap, unverified font/asset licensing. |
| **Build and runtime health** | **88/100** | Clean production build, 13/13 static pages, dev+prod both serve correctly, gzip, image optimiser working. −12: `lint` broken, `max-age=0` caching, 3 advisories, no tests. |

### Dimension scores that are honest but uncomfortable

- I will **not** report a visual or responsive score. The repo's own `PARITY_SCORECARD.md` reports 100 % on
  both; my audit found that claim **unreproducible** (no Playwright, no browser, no reference access).
- The static-asset and content layers are genuinely strong — 96 and 95 are earned, not generous.

---

## 2. On the repo's existing "100 %" claims

| Claim in `PARITY_SCORECARD.md` / `QA_REPORT.md` | Audit finding |
| --- | --- |
| "Self-hosted offline independence **100 %**, 0 external requests under Playwright clean-cache (`Network.setCacheDisabled`)" | **Unreproducible.** No Playwright dependency, config, script or browser exists in the repo. Direction of the claim is *supported* by my static evidence; the stated method is not. |
| "Content & media completeness **100 %**" | **Contradicted.** 78 of 130 declared image dimensions disagree with the files (report 03 §3). |
| "Responsive fidelity **100 %**, 0 horizontal overflows across 14 viewports" | **Unverifiable** here (no browser). |
| "Visual & CRT aesthetics **100 %**" | **Unverifiable** (no reference access). |
| "Documentation completeness" (implied) | Docs exist and are detailed, but **overstate** the verification performed. |

This matters for the scorecard because the *existence* of these documents may cause a future owner to skip
the verification that has not actually been done.

---

## 3. Full finding register

### CRITICAL — none

No finding prevents the site from operating, being edited, or being deployed. I specifically looked for and
did **not** find: broken routes, remote-asset dependencies, missing content files, build failures,
unreadable source, or credential requirements.

### HIGH

| ID | Severity | Path / route | Finding | Evidence | Impact | Recommended correction | Verification required |
| --- | :---: | --- | --- | --- | --- | --- | --- |
| **HIGH-01** | HIGH | all routes (visual/responsive/functional) | **Parity is unproven.** No browser-based verification of appearance, interaction, animation or responsiveness exists or can be performed in this environment, yet the repo asserts 100 % on all dimensions. | No `playwright`/`puppeteer` in `node_modules` or `package.json`; `which chromium firefox` empty; reference origin returns `HTTP 000`. | The "permanent master copy" claim rests on an unverified visual surface. A latent visual or interactive regression could ship undetected. | Run a real Playwright/Puppeteer parity pass (14 viewports × all routes, screenshot diff vs reference, interaction script) on a machine with a browser and reference access; store the screenshots and the script in-repo. | **Mandatory before acceptance.** |
| **HIGH-02** | HIGH | `src/data/site-data.json` ↔ `public/` | **78 of 130 declared media dimensions disagree with the actual files**; 6 RemyShoots `3200×2400` stills are really `2400×1800` (75 % of declared resolution), and 70 files are upscaled to 2400 px while keeping original size in the filename. | `sharp` metadata sweep (report 03 §3). Aspect ratios identical in all 130 → no re-crop. | Components that trust `width`/`height` (or a future `srcset`) will mis-size; the zoom lightbox may not reach advertised quality; `103.6 MiB` payload is materially larger than the real content needs. | Either correct the JSON dimensions to the true pixel sizes, or (better) re-export from source at the declared sizes; normalise filenames. | Re-run the dimension sweep after any change; inspect the zoom lightbox at 3200 px in a browser. |
| **HIGH-03** | HIGH | `package.json` → `sharp@0.34.5` (direct) | Three known advisories, incl. **direct HIGH in `sharp`** (libvips CVE-2026-33327/33328/35590/35591, libheif GHSA-g89c-p67h-r497 / GHSA-2jg2-4ch7-h545, librsvg CVE-2026-96889) which is **below the patched 0.35.x line**. | `npm audit` (report 08 §5). | Low practical exploitability here (no uploads, no user input) but the dependency is genuinely vulnerable and the fix is a minor bump. | Upgrade `sharp` to ≥0.35.6 and re-run `npm ci` + `next build`. | Re-run `npm audit`; confirm image optimisation still returns 200. |

### MEDIUM

| ID | Severity | Path | Finding | Impact | Recommended correction |
| --- | :---: | --- | --- | --- | --- |
| MED-01 | MEDIUM | `package.json` (`lint`) | `npm run lint` opens an interactive ESLint-setup prompt and **exits 1**; no `.eslintrc*` / `eslint.config.*` / ESLint dependency. | No automated style/quality gate; CI-hostile. | Add `eslint-config-next` + a flat config; make `lint` non-interactive. |
| MED-02 | MEDIUM | `src/app/globals.css` (2,761 lines, **0** comments) | Single uncommented stylesheet; shared class families (`.vhs`, `.pj`, `.sleeve-cover`, `.tv`, `.media-loading`) used by multiple pages; tokens cover only 10 values against 428 `var()` uses and 147 hex literals. | A small change can silently affect unrelated routes; high onboarding cost. | Add section banners, extend the token set (spacing, radii, z-index, accent palette), consider splitting per-surface with `@layer`. |
| MED-03 | MEDIUM | `src/app/layout.tsx` (`metadataBase`) | `new URL("http://localhost:3000")`. | Canonical, OG and Twitter URLs point at localhost once deployed. | Make it an env-driven or single constant `SITE_URL`. |
| MED-04 | MEDIUM | deployment | **No automated tests**: no runner, no spec files, no CI. | 9,261 lines (incl. 3,455 lines of 3D) with zero regression safety. | Add at least route smoke tests and a build-in-CI check. |
| MED-05 | MEDIUM | `next start` static assets | `Cache-Control: public, max-age=0` on brand images, fonts **and MP4s**. | Every repeat visit re-validates 103.6 MiB worth of assets. | Add long-lived `immutable` caching for content-hashed paths via headers config. |
| MED-06 | MEDIUM | `src/components/three/*`, `ProfileClient`, `ProjectClient` | 5 files >600 lines (1,253 / 1,111 / 1,091 / 1,076 / 648); `ProfileClient` mixes four unrelated interactions. | Feature work and review happen in 1,000-line units. | Extract scene sub-modules and split `ProfileClient` interactions into hooks. |
| MED-07 | MEDIUM | `/news-watch`, `/profile` | No `<h1>` on either route (measured in served HTML); `/news-watch` has no `<h2>` at all. | Screen-reader heading navigation is degraded. | Introduce a visually-hidden `<h1>` per route. |
| MED-08 | MEDIUM | repo root | **No `.gitignore`** — `node_modules/`, `.next/`, `tsconfig.tsbuildinfo` are untracked-but-stageable. | One careless `git add .` commits 54 packages and build output. | Add `.gitignore`. |

### LOW

| ID | Severity | Path | Finding |
| --- | :---: | --- | --- |
| LOW-01 | LOW | `src/app/layout.tsx` | `FONT_VARIABLES_CLASS` names four `next/font` module hashes that do not exist in this build (inert, misleading). |
| LOW-02 | LOW | `src/app/globals.css:1330` | autoprefixer "gradient has outdated direction syntax" warning (+ its webpack cache side-warning). |
| LOW-03 | LOW | `/nope` | Duplicate `<meta name="robots">` (`noindex` and `noindex, nofollow`). |
| LOW-04 | LOW | `src/data/content.ts` | Dead export `getAllWorkSlugs()` (referenced only by its definition). |
| LOW-05 | LOW | `src/data/content.ts` | `MediaAsset.focus` declared but used by **0 of 88** slides; no consumer reads it. |
| LOW-06 | LOW | repo root | `robots.txt`, `sitemap.xml` absent (both 404). |
| LOW-07 | LOW | `public/` | Four 4–5 MB PNGs; 11 `.jpg` + 18 `.png` mixed with `.webp` for comparable content; two different naming conventions (`<hash>-WxH` vs `slug.name`). |
| LOW-08 | LOW | `public/`, `src` | No documented licence for the 4 commercial typefaces or for migrated photography. |
| LOW-09 | LOW | responses | Missing security headers (CSP, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors`). |
| LOW-10 | LOW | `/gallery/`, `/work/` | Two-hop trailing-slash redirects. |
| LOW-11 | LOW | `README.md` | Version drift (`typescript 5.8.3` documented vs 5.9.3 installed) and overstated parity claims. |

### UNKNOWN (cannot be assessed in this environment)

| ID | Item | Blocker |
| --- | --- | --- |
| UNK-01 | Visual parity vs reference | no browser + reference unreachable |
| UNK-02 | Functional parity (hover/drag/wheel/keyboard/transitions/video) | no browser |
| UNK-03 | Animation timing/easing fidelity | no browser |
| UNK-04 | Responsive behaviour at all 14 viewports | no browser |
| UNK-05 | Runtime console errors, hydration warnings, memory | no browser |
| UNK-06 | Layout shift / Core Web Vitals | no browser |
| UNK-07 | Screen-reader traversal | no browser |
| UNK-08 | Byte-for-byte asset provenance vs original | reference unreachable |

---

## 4. Weighted view (for the verdict only)

| Group | Weight | Score | Contribution |
| --- | ---: | ---: | ---: |
| Completeness (routes, content, assets) | 30 % | 93.3 | 28.0 |
| Editability (content, visual, functional) | 25 % | 88.3 | 22.1 |
| Maintainability + health (code, build, security) | 25 % | 78.0 | 19.5 |
| Independence | 10 % | 96.0 | 9.6 |
| **Fidelity (visual, functional, animation, responsive)** | **10 %** | **UNKNOWN** | **not counted** |

**Verified-evidence composite: ≈79/100 across what could be measured.**

That 79 is **not** an overall verdict score, because the 10 % fidelity group is the part that decides
whether this is a faithful *copy* at all — and it is unknown. Treat 79 as "the parts we can see are in good
shape".
