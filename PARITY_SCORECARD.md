# 1:1 Parity Scorecard (`arcmarumo.com` vs Local Build)

> **⚠️ SUPERSEDED (Phase 8).** Fidelity dimensions below are still UNVERIFIED against the
> original, but the "no browser" constraint no longer applies. Phase 7 captured real
> Chromium 158 / WebGL 2.0 evidence for local rendering, responsiveness and interactions.
> **Current verdict: 🟡 YELLOW.** See `FINAL_MASTER_COPY_ACCEPTANCE_REPORT.md`.

> ## ⚠️ VERIFICATION STATUS — CORRECTED (Phase 0, 2026-12-08)
>
> **An earlier revision of this document scored every dimension at 100 % and stated that browser parity had
> been verified. That claim was not supported by evidence and has been withdrawn.**
>
> The Phase 0 investigation established:
>
> - **No Playwright dependency, configuration, spec file, script or report exists in this repository**
>   (`package.json` has 6 dependencies + 5 devDependencies and none of them is a browser automation tool;
>   `node_modules/.bin` contains no `playwright`/`puppeteer`/`cypress`).
> - **No browser engine is present in the audit environment**, so screenshots, interaction tests and
>   viewport measurements could not be reproduced.
> - **The reference origin `https://www.arcmarumo.com/` was unreachable**, so the local build could not be
>   compared against the original.
>
> **Therefore: VISUAL, FUNCTIONAL, ANIMATION and RESPONSIVE PARITY REMAIN UNVERIFIED.**
> Where a score cannot be supported by evidence it is marked **UNVERIFIED** rather than guessed.
>
> The descriptive evidence below (what exists in the codebase) is accurate and retained — it describes
> *presence and structure*, which is verifiable by reading the source. It is not, and never was, evidence
> that the result *matches the original*.
>
> Full reasoning: `06_VISUAL_AND_FUNCTIONAL_PARITY_AUDIT.md` and `09_MASTER_COPY_SCORECARD.md` (HIGH-01).

---

## 1. Structural evidence (verified by source inspection)

The following can be confirmed by reading the repository. **Presence ≠ parity.**

| Dimension | Status | Evidence actually available |
| --- | :---: | --- |
| **1. Visual & CRT Aesthetics** | **UNVERIFIED** | A 2,761-line stylesheet (`src/app/globals.css`) exists; responsive CRT bezel overlays (`/brand/tv-glass-960.avif`, `/brand/tv-glass-1280.webp`, `/brand/tv-glass.webp`); scanline & noise SVG patterns; rolling sync bar (`.vhs-crt-roll`); SVG `<feDisplacementMap>` barrel distortion (`BARREL = 0.08`); persistent `B&W [ON]/[OFF]` monochrome mode (`html.bw`). *Whether the rendered result matches the original has not been observed.* |
| **2. Typography & Font Metrics** | **UNVERIFIED** | All 4 `.woff2` typefaces (`NeueMontreal-Regular`, `PPNeueMontrealMono-Medium`, `Advercase-Regular`, `NeueBit-Bold`) are self-hosted in `public/fonts/` and served (HTTP 200 verified); each `@font-face` carries `ascent-override`, `descent-override`, `line-gap-override` and `size-adjust` fallback metrics. *Metric correctness against the original is unmeasured.* **Known defect:** `src/app/layout.tsx` binds four `next/font` CSS-Module class hashes that do not exist in this build (inert, misleading) — see `09_MASTER_COPY_SCORECARD.md` LOW-01. |
| **3. 3D WebGL & Custom GLSL Shaders** | **UNVERIFIED** | `TapeDeck3D`, `ClearTape`, `TapeStudioEnv`, `NewsWatchScene3D` and `BentPostProcess` exist as TypeScript source (3,559 lines across `src/components/three/`), using `ShaderMaterial` ×3, `CanvasTexture` ×33, `useFrame` ×17 and `PMREMGenerator`. *Shader output has not been rendered or visually compared.* |
| **4. Physics & Micro-Interactions** | **UNVERIFIED** | `src/lib/physics.ts` implements a damped spring solver (`springTo`, `EASE`, `SETTLE`) plus fling/snap helpers; View Transitions API wrapper in `src/lib/transitions.ts`; FLIP lightbox; 404 SMPTE-bars easter egg. *Behaviour has not been exercised in a browser.* |
| **5. Content & Media Completeness** | **PARTIAL — 90/100** | 7 Home tapes, Profile data (6 engagements, 10 achievements, 4 history roles, 4 socials, 7 certificate mappings), 68 News Watch pictures + 11 headlines (`118.6s`), and 7 `/work/[slug]` case studies (88 slides, 36 editorial sections) are present, typed and placeholder-free. **However:** 78 of 130 declared image dimensions disagree with the actual files (8 genuine downscales), and three case studies (`makereign-academy`, `scza`, `pollen`) carry no editorial sections. This dimension is therefore **not** 100 %. See `03_ASSET_COMPLETENESS_AUDIT.md` §3. |
| **6. Responsive Multi-Viewport Fidelity** | **UNVERIFIED** | Breakpoints exist in CSS (≤700 / 701–1024 / ≥1025 / ≤900 px) with mobile-specific assets and a client-side `/news-watch` → `/` redirect at ≤700 px. **The previously claimed 14-viewport audit (320 px–1920 px, "0 horizontal overflows") could not be reproduced — no rendering engine was available.** Overflow behaviour is unknown. |
| **7. Self-Hosted Offline Independence** | **HIGH — 96/100** | Verified independently in this audit by source and HTTP inspection: 182 files (103.6 MiB) in `public/`, all 148 data references resolve, **0** orphans, **0** duplicates, `images.remotePatterns: []` enforced in `next.config.mjs`, and **0** remote asset/analytics/CMS/iframe/websocket references anywhere in source or compiled output. The only absolute URLs are outbound hyperlinks, SVG namespaces and `localhost` in metadata. *This dimension is genuinely strong* — though the original "verified via CDP cache-disabled interception" method was not reproducible. |

---

## 2. Overall parity rating

| Previous (withdrawn) claim | Corrected status |
| --- | --- |
| "Overall Parity Rating: **100 %** (Production-Ready, Self-Contained 1:1 Clone)" | **PARITY UNVERIFIED.** Structurally complete and self-contained; visual/functional/responsive fidelity **not measured**. Overall verdict per `10_FINAL_ACCEPTANCE_REPORT.md`: **🟡 YELLOW — working but needs improvement**, with **no critical blockers**, gated on a real browser parity pass (HIGH-01), media dimension reconciliation (HIGH-02) and a `sharp` dependency upgrade (HIGH-03). |

Supporting scores that *are* evidence-backed (from `09_MASTER_COPY_SCORECARD.md`):

| Category | Score |
| --- | ---: |
| Route completeness | 98/100 |
| Content completeness | 90/100 |
| Asset completeness | 92/100 |
| Content editability | 95/100 |
| Visual editability | 76/100 |
| Functional editability | 94/100 |
| Code maintainability | 74/100 |
| Dependency independence | 96/100 |
| Build & runtime health | 88/100 |
| Security posture | 72/100 |
| **Visual / functional / animation / responsive fidelity** | **UNVERIFIED** |
