# 07 — External Dependency and Independence Audit

**Core question:** does the local website genuinely operate without the original site's hosting
infrastructure?

**Answer: yes.** There is no original-host dependency of any kind — no remote images, fonts, videos, CDN
scripts, CMS calls, analytics, iframes or websockets. The only absolute URLs in the codebase are
(a) outbound navigation links, (b) SVG XML namespaces, (c) `localhost` in metadata, (d) framework doc links
inside bundled React/Next code.

---

## 1. Complete external-URL inventory (every occurrence found)

### 1.1 URLs in application source (`src/**`)

| URL | File | Classification | Why it cannot break the site |
| --- | --- | --- | --- |
| `http://www.w3.org/2000/svg` | `globals.css`, `lib/bend.ts` | SVG XML namespace identifier | **Not a request.** Namespace strings are never fetched. |
| `http://localhost:3000` | `app/layout.tsx` (`metadataBase`) | Local config / deployment flaw | Not a runtime fetch; affects canonical/OG URLs only (see §5). |
| `https://www.awwwards.com/Arc_Marumo/` | `site-data.json` (socials) | Outbound navigation | User-clicked link |
| `https://www.linkedin.com/in/…` | `site-data.json` (socials) | Outbound navigation | User-clicked link |
| `https://dribbble.com/_thapelomarumo` | `site-data.json` (socials) | Outbound navigation | User-clicked link |
| `https://www.remyshoots.co.za/` | `site-data.json` (project URL) | Outbound navigation | User-clicked link |
| `https://depthfirst-mirror.netlify.app/` | `site-data.json` | Outbound navigation (project live link) | User-clicked link |
| `https://refresh-beta.vercel.app/` | `site-data.json` | Outbound navigation (project live link) | User-clicked link |
| `https://scza.netlify.app/` | `site-data.json` | Outbound navigation (project live link) | User-clicked link |
| `https://mr-graduate-programme.netlify.app/` | `site-data.json` | Outbound navigation (project live link) | User-clicked link |
| `https://depthfirst.com/post/series-b-announcement` | `ProfileClient.tsx` | Outbound navigation (achievement link) | User-clicked link |
| `https://traded.co/vc/deal/rumor-secures-3-million…` | `ProfileClient.tsx` | Outbound navigation (achievement link) | User-clicked link |

> Note on the four Netlify/Vercel project links: these are **content** ("see the live project"), the same
> way the original portfolio links out to its clients' sites. They are **not** used to render anything
> locally. If a client site dies, one hyperlink 404s; the local page still renders.

### 1.2 URLs in the compiled production output

Scanning `.next/static`, `.next/server/app` and the route manifests for `https?://host` yields only:

| Host | Count | Origin |
| --- | ---: | --- |
| `www.w3.org` | 42 | SVG namespaces, inline data-URI patterns |
| `nextjs.org` | 19 | Next.js error-message documentation strings |
| `localhost` | 12 | `metadataBase` + Next dev overlays |
| `github.com`, `react.dev`, `docs.pmnd.rs` | 8 / 5 / 1 | React/three error-message links inside bundles |
| `www.linkedin.com`, `www.awwwards.com`, `traded.co`, `dribbble.com`, `depthfirst.com`, `www.remyshoots.co.za`, `scza.netlify.app`, `refresh-beta.vercel.app`, `mr-graduate-programme.netlify.app`, `depthfirst-mirror.netlify.app` | 3–5 each | the outbound links from §1.1, serialised into the page payload |

**There is no `src=` pointing at another host, no `<link rel=stylesheet>` to a CDN, no script tag to a
third party, and no `@import`.** Verified separately:

- `grep -nE '@import|url\(https?:' src/app/globals.css` → **no matches**
- every CSS `url()` → `/fonts/*` or `/brand/*` only
- `next.config.mjs` → `images.remotePatterns: []` (remote image fetching structurally disabled)

---

## 2. Dependency classification

| Dependency | Class |
| --- | --- |
| 182 files in `public/` | **Essential local resource** |
| React / Next.js / three / `@react-three/fiber` | **Independent third-party (npm, open source, pinned)** |
| `sharp` (Next image optimiser backend) | **Independent third-party (local, build/runtime-local)** |
| 12 outbound hyperlinks | **External navigation** |
| Four project "live site" links (Netlify/Vercel/own domain) | **External navigation** (content) |
| `localhost:3000` in `metadataBase` | **Configuration defect**, not a dependency |
| Analytics / telemetry / error reporting | **None — removed** (see §3) |
| CMS / API / WebSocket / iframe / worker / WASM | **None** |

**Original-host dependency (arcmarumo.com or its CDN/Sanity/Vercel Blob): ZERO.**

---

## 3. Third-party services and telemetry

| Service | Present? | Evidence |
| --- | :---: | --- |
| Vercel Analytics / Speed Insights | **No** | no `_vercel/*` references in `src` |
| Google Analytics / GTM | **No** | no `gtag`, `googletagmanager` |
| Sentry / Segment / Mixpanel / Hotjar / Clarity / PostHog | **No** | no matches |
| Sanity CDN / CMS API | **No** | content is local JSON; no `sanity` dependency |
| Google Fonts / Typekit / CDN fonts | **No** | all fonts in `public/fonts/`, `@font-face` only |
| External video host (Mux/Vimeo/YouTube) | **No** | all 23 videos are local MP4 with range support |
| External image host | **No** | all local; `remotePatterns: []` |

The only remaining third-party is npm package installation itself, which is a normal build-time
requirement, not a runtime dependency on anyone's infrastructure.

---

## 4. Independence test — what would actually happen offline

I could not execute a browser with network interception (no engine; see report 06 §0), so I ran the
strongest static equivalent available:

| Test | Result |
| --- | --- |
| All asset references resolve to files on disk | **148/148 data refs, 31/31 component refs, 8/8 CSS refs** |
| Any reference whose host is not the local origin | **0** (see §1) |
| Runtime `fetch` / `XHR` / `WebSocket` / `EventSource` | **0** in `src` (the single `fetch(`-like hit is `router.prefetch`, which is same-origin) |
| Iframes | **0** |
| Service worker / remote manifest | **0** |
| Server-side network calls at request time | **none** — all routes are statically prerendered at build time |

**Therefore:** with WAN egress blocked, the pages, images, fonts, videos, styles, animations and navigation
continue to work from disk; only the 12 outbound hyperlinks (and the "live project" links) would fail *if
clicked*. Nothing backend-dependent exists, so there is no genuinely backend-dependent function to report
separately — except:

- **Deployment-time considerations** (not runtime dependencies of the *site*, but of *ownership*):
  `metadataBase` is `http://localhost:3000`, so canonical/OpenGraph URLs produced in production would be
  wrong until that constant is changed.

---

## 5. Configuration-level independence findings

| Finding | Severity | Detail |
| --- | --- | --- |
| `metadataBase: new URL("http://localhost:3000")` | **MEDIUM** | `src/app/layout.tsx`. Canonical/OG/Twitter URLs will advertise localhost on a real deployment. One-line fix, but must not be forgotten before going live. |
| `allowedDevOrigins: ["*.e2b.app","localhost","127.0.0.1"]` | LOW (config correctness) | `next.config.mjs` — this keeps the sandbox preview working; it is dev-only and harmless in production, but note Next.js expects **hostnames without a wildcard scheme**; the current entry is permissive-by-design. |
| No `robots.txt` / `sitemap.xml` | LOW | Independent operation is unaffected; search-engine onboarding is incomplete. |
| No `.env` files | ✅ none needed | correct for a zero-backend site |
| No credentials / secrets in repo | ✅ | no `.env`, no tokens, no keys found |
| `images.remotePatterns: []` | ✅ positive | structurally prevents any future remote image fetch |

---

## 6. Vendor-lock assessment

| Lock-in vector | Risk |
| --- | --- |
| Hosting provider | **None** — static output runs on any Node host, container, or static file server |
| CMS | **None** — JSON in the repo |
| CDN | **None** |
| 3D / animation vendor | **None** — open-source Three.js, no licensed runtime |
| Font licensing | ⚠️ **Verify separately** — Advercase (commercial), PP Neue Montreal, NeueBit are commercial/licensed typefaces. Self-hosting them in `public/` is technically independent but **licence compliance is a legal question this audit cannot answer**. `ASSET_MANIFEST.md` does not record licences. |
| Image/video provenance | ⚠️ **Unknown** — assets are local and functional, but the audit could not verify they were obtained or transformed with permission. Outside technical scope; flagged as a due-diligence item. |

The font-licence point is the only item that could, in principle, threaten the "permanent independent
master copy" goal. It is not a technical blocker.

---

## 7. Phase score

**Dependency independence: 96/100**

- Zero original-host dependencies, zero external assets, zero analytics, zero CMS, zero iframes, zero
  runtime network calls: this is exceptional for a migrated site and is the project's strongest attribute.
- −4: `metadataBase` hardcoded to localhost; missing `robots.txt`/`sitemap.xml`; over-permissive
  `allowedDevOrigins`; and unverified asset/font licensing (non-technical).
