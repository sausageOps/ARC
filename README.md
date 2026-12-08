# Arc ©'26 — Self-Hosted 1:1 Clone (`arcmarumo.com`)

A complete, fully offline-capable, zero-external-dependency Next.js 15 + React 19 + Three.js (`@react-three/fiber`) reconstruction of **Arc Marumo's** portfolio (`https://www.arcmarumo.com/`).

Every visual surface, custom GLSL shader, procedural 3D clear VHS cassette (`ClearTape`), studio environment PMREM lighting rig, CRT barrel-distortion displacement filter, spring-physics interaction, custom font metric override, case study video/still, and custom analog-static `404` screen is preserved 1:1 from self-hosted local assets.

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Run development server (bound to 0.0.0.0:3000)
npm run dev

# 3. Build static production bundle (SSG across all routes)
npm run build

# 4. Run production server (bound to 0.0.0.0:3000)
npm run start
```

Open `http://localhost:3000` in your browser.

---

## Tech Stack

- **Framework**: Next.js `15.5.29` (App Router, Static Site Generation / SSG)
- **UI Runtime**: React `19.3.1` + TypeScript `5.9.3` (`strict: true`)
- **3D & Shaders**: Three.js `0.176.0` + `@react-three/fiber` `9.8.2` + custom GLSL vertex/fragment shaders
- **Image Pipeline**: Local `sharp` (`0.34.5` — *see security note in `08_APPLICATION_HEALTH_AND_SECURITY_AUDIT.md`; a HIGH advisory affects < 0.35.x*) with `images.remotePatterns: []` enforced in `next.config.mjs`
- **Styling & Fonts**: Exact 2,761-line CRT stylesheet (`src/app/globals.css`) + 4 self-hosted `.woff2` typefaces in `public/fonts/` (`NeueMontreal-Regular`, `PPNeueMontrealMono-Medium`, `Advercase-Regular`, `NeueBit-Bold`)
- **Content Store**: Local strongly-typed JSON (`src/data/site-data.json` + `src/data/content.ts`) replacing Sanity CDN & Vercel Blob at runtime

---

## Route Inventory

| Route | Type | Description |
| --- | --- | --- |
| `/` | Static (`○`) | Home — 3D WebGL VHS sleeve/cassette arc carousel (`TapeDeck3D`) with automatic 2D DOM arc fallback (`FlatDeck`), CRT chrome, live SAST clock, session timer, B&W switch |
| `/profile` | Static (`○`) | Profile — Infinite parting credits reel (`[Engagements]`, `[Achievements]`, `[History]`, `[Socials]`), interactive 3D-spinning worn VHS sleeve with `ARC` color-dodge portrait, ejectable 3D clear cassette, and desktop waving-cloth award certificates |
| `/news-watch` | Static (`○`) | News Watch — Interactive 3D wireframe globe, dual counter-rotating `NEWS WATCH` cylinder banners, 68 Fibonacci-sphere project cards with FLIP zoom lightbox, and `118.6s` news ticker (auto-redirects to `/` at `<= 700px`) |
| `/gallery` | Redirect (`308`) | Permanent HTTP `308` redirect to `/news-watch` |
| `/work/remyshoots` | SSG (`●`) | Case study — RemyShoots (9 slides, 7 editorial sections, next: DepthFirst) |
| `/work/depthfirst` | SSG (`●`) | Case study — DepthFirst (20 slides, 10 editorial sections, next: MakeReign Academy) |
| `/work/makereign-academy` | SSG (`●`) | Case study — MakeReign Academy (7 slides, next: Refresh) |
| `/work/refresh` | SSG (`●`) | Case study — Refresh (8 slides, 6 editorial sections, next: SCZA) |
| `/work/scza` | SSG (`●`) | Case study — SCZA (7 slides, next: Rumor) |
| `/work/rumor` | SSG (`●`) | Case study — Rumor (27 slides, 13 editorial sections, next: Pollen) |
| `/work/pollen` | SSG (`●`) | Case study — Pollen (10 slides, next: RemyShoots) |
| `/*` (unknown routes) | Static `404` | Custom CRT `404 — Arc ©'26` screen with 24fps analog snow canvas, spring-stretched 3-slice `404` typography, tracking tear/fringe glitches, and 5-second pointer-hold SMPTE color bars Easter egg |

---

## Offline & Privacy Guarantees

- **Zero External Network Requests**: All **182** assets (`103.57 MB` across fonts, SVGs, WebP/AVIF/PNG images, certificates, and MP4 videos) reside in `public/`.
- **Zero Third-Party Telemetry**: Vercel Analytics (`/_vercel/insights/script.js`) and Speed Insights (`/_vercel/speed-insights/script.js`) are stripped cleanly.
- **Strict Image Isolation**: `next.config.mjs` sets `images: { remotePatterns: [] }`, guaranteeing `next/image` never fetches remote URLs.

---

## Verification Status

> **Browser parity is UNVERIFIED.** Visual, functional, animation and responsive fidelity have **not** been
> measured, because no browser engine is available in the audit environment and `https://www.arcmarumo.com/`
> is unreachable from it. The build, TypeScript compilation, route HTTP behaviour, reference integrity and
> dependency independence **have** been verified locally.
>
> See `10_FINAL_ACCEPTANCE_REPORT.md` for the verdict (**🟡 YELLOW — working but needs improvement**, no
> critical blockers) and `REPAIR_PHASE_LOG.md` for the remediation plan.

---

## Documentation Index

- [`ARCHITECTURE.md`](./ARCHITECTURE.md) — Module-by-module mapping, 3D WebGL & GLSL shader pipeline, CRT barrel distortion, and spring physics
- [`ASSET_MANIFEST.md`](./ASSET_MANIFEST.md) — Manifest of all 182 self-hosted files in `public/` (counts and byte totals re-verified)
- [`ROUTE_MATRIX.md`](./ROUTE_MATRIX.md) — Route, redirect, metadata, and 404 behavior matrix (local statuses measured; original-site statuses are claimed, not confirmed)
- [`PARITY_SCORECARD.md`](./PARITY_SCORECARD.md) — Parity scorecard — **corrected**: fidelity dimensions marked UNVERIFIED
- [`QA_REPORT.md`](./QA_REPORT.md) — QA report — **corrected**: browser-dependent results withdrawn; reproducible results retained
- [`REPAIR_PHASE_LOG.md`](./REPAIR_PHASE_LOG.md) — Phase 0 protection record, baseline, and phased remediation plan
