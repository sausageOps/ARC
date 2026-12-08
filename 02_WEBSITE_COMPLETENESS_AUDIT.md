# 02 — Website Completeness Audit

**Method.** Every route was requested from the running local server and from the production server;
HTML was inspected directly. Content volume was counted from the data layer and cross-checked against the
number of `<img>`/`<video>` elements actually emitted in server HTML. The reference site could **not** be
fetched (see §6), so "original status" below is taken from the repo's own route documentation
(`ROUTE_MATRIX.md`) and is explicitly marked as **claimed, unverified**.

---

## 1. Route-by-route status (measured)

| Route | Original status (claimed) | Local status (measured) | Content parity | Functional parity | Missing elements |
| --- | --- | --- | --- | --- | --- |
| `/` | 200 | **200**, 30,204 B HTML (dev) / 19,773 B (prod) | 7 tapes, HUD, clock, B&W switch present in HTML | Interaction **unverified** (no browser) | — |
| `/profile` | 200 | **200**, 50,783 B | 12 `<h2>` sections emitted; engagements/achievements/history/socials present | Interaction **unverified** | — |
| `/news-watch` | 200 | **200**, 49,387 B | 68 pictures in data, 11 headlines in ticker, 118.6 s duration | Interaction **unverified** | — |
| `/gallery` | 308 → `/news-watch` | **308** → `/news-watch` ✓ | n/a | Redirect works on HTTP | — |
| `/work/remyshoots` | 200 | **200**, 47,455 B | 9 slides, 7 sections | **unverified** | — |
| `/work/depthfirst` | 200 | **200**, 75,411 B | 20 slides, 10 sections | **unverified** | — |
| `/work/makereign-academy` | 200 | **200**, 45,828 B | 7 slides | **unverified** | — |
| `/work/refresh` | 200 | **200**, 51,276 B | 8 slides, 6 sections | **unverified** | — |
| `/work/scza` | 200 | **200**, 46,061 B | 7 slides | **unverified** | — |
| `/work/rumor` | 200 | **200**, 91,808 B | 27 slides, 13 sections | **unverified** | — |
| `/work/pollen` | 200 | **200**, 49,341 B | 10 slides | **unverified** | — |
| `/work` (index) | absent upstream too | **404** (custom) | n/a | correct | — |
| `/work/unknown-slug` | none | **404** (custom) | n/a | `dynamicParams=false` works | — |
| `/work/DEPTHFIRST` | none | **404** | n/a | case-sensitive, matches SSG | — |
| `/studio` | CMS authoring (upstream) | **404** by design | **intentionally omitted** | n/a | CMS authoring UI |
| `/about` | none | **404** | n/a | — | — |
| `/robots.txt` | unknown | **404** | n/a | — | **robots.txt** |
| `/sitemap.xml` | unknown | **404** | n/a | — | **sitemap.xml** |
| `/*` fallback | 404 | **404**, 25,183 B custom CRT page | parity of design unverified | — | duplicate `robots` meta tag (see report 08) |

### Redirect chain detail

```
/gallery        308 -> /news-watch     (single hop) ✓
/gallery/       308 -> /gallery        (then -> /news-watch; 2 hops)
/work/          308 -> /work           (then 404; 2 hops)
```

Trailing-slash normalisation is Next.js default behaviour. Cosmetic only.

---

## 2. Content-depth verification

Measured from `src/data/site-data.json`:

| Slug | Slides | Editorial sections | Services | Results |
| --- | ---: | ---: | ---: | ---: |
| remyshoots | 9 | 7 | 2 | 5 |
| depthfirst | 20 | 10 | 2 | 2 |
| makereign-academy | 7 | **0** | 2 | 0 |
| refresh | 8 | 6 | 1 | 0 |
| scza | 7 | **0** | 2 | 0 |
| rumor | 27 | 13 | 1 | 1 |
| pollen | 10 | **0** | 2 | 0 |
| **Total** | **88** | **36** | | |

- Slide kinds: **65 images / 23 videos**, 6 paired runs, 17 videos with poster frames.
- News Watch: 68 pictures, 11 headlines, `118.6s` animation duration.
- Profile: 6 engagements, 10 achievements, 4 history roles, 4 socials, 7 certificate mappings.
- **Zero placeholder markers** found: a scan for `TODO|FIXME|XXX|HACK|lorem|placeholder|dummy|coming soon`
  across all source returned only false positives ("Swipe View" contains "wip"; `alt` attributes).

**Open question — the three case studies without editorial sections.** `makereign-academy`, `scza` and
`pollen` have `slides` but an empty/absent `sections` array, while the other four have 6–13 narrative
sections each. This is consistent with the reference site's own variability between projects and with
`ROUTE_MATRIX.md`, which documents those three without "editorial sections" while the others list them.
It is reported as **MEDIUM/MEDIUM-LOW risk: unverified** — it cannot be confirmed against the original
from this sandbox. If the original does have copy on those pages, those three pages are content-short.

---

## 3. Cross-route behaviour

| Behaviour | Result |
| --- | --- |
| Direct URL access (no client nav) | **Works** — all routes are statically prerendered; raw HTML contains the copy |
| Refresh on deep route | **Works** — SSG, no client-only state required to render |
| Back/forward | Serves prerendered pages; View Transitions hook (`src/lib/transitions.ts`) is present. Actual history behaviour **UNVERIFIED** (no browser) |
| Unknown route → custom 404 | **Works**, `noindex, nofollow` |
| Per-route `<title>` | **Works**: `Arc ©'26`, `Profile — Arc ©'26`, `News Watch — Arc ©'26`, `RemyShoots — Arc ©'26`, `Rumor — Arc ©'26` |
| Per-route `description` | **Works** (unique per route; case studies use `seoDescription`) |
| `robots.txt` / `sitemap.xml` | **Missing (404)** |
| Nav links present in home HTML | `/`, `/profile`, `/news-watch`, `/work/remyshoots`, `/brand/arrow-next.svg`, certificate SVGs — destinations valid |
| Language attribute | `lang="en"` on every route |

---

## 4. Loading, interactive, scroll and expandable states

Present in source and reachable from the HTML:

- Boot/preloader: `VhsLoader.tsx` + `useLoadProgress` (`src/lib/screen.ts`); home defers 3D to
  `afterFirstPaint()` with a 4 s fallback.
- Media loading state: `.media-loading` styles + `MediaLoad.tsx`.
- Lightbox / zoom: `ZoomLightbox.tsx` (FLIP), opened from case studies and News Watch.
- Native `<details>`-free expandables: none; the site is scroll/tape driven rather than accordion driven.
- Sticky/pinned: `transformTo`, `canvas` and section styles exist in `globals.css`; correct pinning
  behaviour **UNVERIFIED**.

These are **present in code**; whether they *look and feel* right is out of reach without a browser
(report 06 §2).

---

## 5. Is this "a convincing homepage with incomplete secondary pages"?

**No.** The evidence contradicts that hypothesis:

- Secondary pages are not stubs: `/profile` renders 50 kB HTML, `/work/rumor` 91 kB
  (27 slides + 13 sections), `/work/depthfirst` 75 kB (20 slides + 10 sections).
- Every secondary route is statically prerendered with real copy in the payload.
- Content volume (88 slides, 36 sections, 68 pictures) is consistent with the documented inventory.
- No component is unused; no section was found to be an empty shell.

The only genuine content-completeness doubt is whether the three section-less case studies should have
copy (see §2), plus the missing `robots.txt`/`sitemap.xml`.

---

## 6. What could NOT be verified, and why

1. **Reference parity of every page.** `www.arcmarumo.com` is unreachable (DNS/egress blocked: `curl` →
   HTTP 000). I did not substitute memory or the repo's own `ROUTE_MATRIX.md` as proof of parity; those
   are *claims by the previous author* and are labelled as such.
2. **Original status codes.** Taken from `ROUTE_MATRIX.md`, not measured against the live origin.
3. **Interactive states** (hover, drag, wheel, Keyboard, page transitions, video playback, cursor
   caption). No browser engine exists in this sandbox (`chromium`, `firefox`, `playwright` all absent;
   `node_modules/.bin` contains no browser). Playwright **cannot** be installed because package egress is
   restricted to the already-installed registry cache and no browser binaries are downloadable.
4. **Mobile redirect at ≤700 px.** Code path exists (`NewsWatchClient` `DESKTOP_QUERY`,
   `src/lib/gpu.ts`); behaviour **UNVERIFIED**.
5. **Screen-reader and keyboard traversal.** Source shows 28 `aria-hidden`, 18 `aria-label`, 2 `aria-live`,
   `aria-modal`, `aria-checked`, `aria-pressed` etc., but real traversal was not executed.

---

## 7. Phase score

**Route completeness 98/100** — every documented visitor route exists and resolves correctly; only
`robots.txt`/`sitemap.xml` absent, and the CMS authoring route is intentionally omitted.

**Content completeness 90/100** — inventory is large, internally consistent and placeholder-free; −10 for
the unverifiable question of copy on three case studies and for absent SEO support files.
