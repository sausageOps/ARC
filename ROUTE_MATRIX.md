# Route, Redirect & Metadata Matrix

All public visitor routes of `https://www.arcmarumo.com/` are mapped below against the local Next.js App
Router build.

> **Corrected (Phase 0, 2026-12-08):** an earlier revision stated these routes had been "verified" against
> the live original. **No comparison against `arcmarumo.com` was ever recorded, and the origin is not
> reachable from the audit environment.** The HTTP statuses, redirects, titles and descriptions in the
> tables below *are* reproducible locally and were re-measured in Phase 0. The **original-site** statuses in
> the "Build Mode" column are claimed, not independently confirmed — treat them as expectations, not proof
> of parity. Browser-dependent behaviour (scroll, pointer, 3D, mobile redirect) is **UNVERIFIED**; see
> `06_VISUAL_AND_FUNCTIONAL_PARITY_AUDIT.md`.

## 1. Public Routes & Redirects

| Route Path | Build Mode | HTTP Status | `<title>` | Meta Description | Key Runtime Behavior |
| --- | --- | :---: | --- | --- | --- |
| `/` | Static (`○`) | `200` | `Arc ©'26` | `Arc: a multi-disciplinary designer and Awwwards Juror with over 7 years of experience crafting digital products for agencies, studios and startups.` | Boots `VhsLoader` + year count-up (`2000 -> 2026`) on first visit; mounts `TapeDeck3D` (hardware GPU) or `FlatDeck` (software fallback) for 7 projects; persists active slug in `sessionStorage["arc:tape"]`. |
| `/profile` | Static (`○`) | `200` | `Profile — Arc ©'26` | `Arc: a multi-disciplinary designer and Awwwards Juror with over 7 years of experience crafting digital products for agencies, studios and startups.` | Infinite 3-copy parting credits loop, 3D-spinning VHS sleeve (`ARC` color-dodge portrait + procedural wear + barcode back cover), click-to-eject `SleeveTapeCanvas`, and desktop waving-cloth certificates (`[data-cert]`). |
| `/news-watch` | Static (`○`) | `200` | `News Watch — Arc ©'26` | `News Watch: pictures from every project on a spinning globe, and the latest news, from DepthFirst's $80M Series B to RemyShoots' CSSDA awards.` | Mounts `NewsWatchScene3D` (68 sphere cards + globe + rotating cylinder banners) or `/brand/news-watch-still.webp` fallback + `118.6s` marquee of 11 headlines. Client-side redirects to `/` when viewport `<= 700px`. |
| `/gallery` | Config Redirect | `308` | *(Redirects to `/news-watch`)* | *(Redirects to `/news-watch`)* | Permanent HTTP `308` redirect configured in `next.config.mjs` matching live `arcmarumo.com/gallery`. |
| `/work/remyshoots` | SSG (`●`) | `200` | `RemyShoots — Arc ©'26` | `RemyShoots, 2026: an image-first photography website, designed and built to be found, and winner of four CSSDA awards including Best UI and Best UX.` | 9 media slides (3 images, 6 videos), 7 editorial sections, live link `https://www.remyshoots.co.za/`, `[Next tape]: DepthFirst`. |
| `/work/depthfirst` | SSG (`●`) | `200` | `DepthFirst — Arc ©'26` | `DepthFirst, 2025: brand, product and web design for an AI security startup that went on to raise an $80M Series B.` | 20 media slides (19 images, 1 video, 1 paired run), 10 editorial sections, `[Next tape]: MakeReign Academy`. |
| `/work/makereign-academy` | SSG (`●`) | `200` | `MakeReign Academy — Arc ©'26` | `MakeReign Academy, 2022: a bold, motion-led graduate recruitment microsite designed to attract South Africa's top emerging digital design talent.` | 7 media slides (2 images, 5 videos), `[Next tape]: Refresh`. |
| `/work/refresh` | SSG (`●`) | `200` | `Refresh — Arc ©'26` | `Refresh, 2024: repositioning and redesigning a Cape Town digital product studio around clarity, craft and measurable client outcomes.` | 8 media slides (5 images, 3 videos), 6 editorial sections, `[Next tape]: SCZA`. |
| `/work/scza` | SSG (`●`) | `200` | `SCZA — Arc ©'26` | `SCZA, 2023: an editorial automotive community and events platform celebrating car culture in South Africa.` | 7 media slides (3 images, 4 videos), `[Next tape]: Rumor`. |
| `/work/rumor` | SSG (`●`) | `200` | `Rumor — Arc ©'26` | `Rumor, 2024: end-to-end mobile app and host dashboard design for an invite-only event platform backed by a $3M investment.` | 27 media slides (23 images, 4 videos, 2 paired runs), 13 editorial sections, `[Next tape]: Pollen`. |
| `/work/pollen` | SSG (`●`) | `200` | `Pollen — Arc ©'26` | `Pollen, 2023: design system and digital product foundations built for multi-brand scale.` | 10 media slides (10 images, 3 paired runs), `[Next tape]: RemyShoots` (completing circular tape loop). |
| `/*` (e.g. `/work`, `/about`, `/robots.txt`, `/404-nonexistent`) | Static `404` | `404` | `404 — Arc ©'26` | `This page isn't on the tape. Head back to Arc's selected work.` | `dynamicParams = false` on `/work/[slug]` ensures unknown slugs also render the custom CRT `404` screen (`noindex, nofollow`). |

---

## 2. Excluded CMS Authoring Route

- `/studio` (`[[...tool]]`): On the live origin, `/studio` mounts the Sanity Studio CMS admin login wall (`ngr7c3v4 / production`) for the site owner. Because this repository is a self-hosted, zero-external-dependency visitor clone with all published Sanity documents baked into `src/data/site-data.json`, `/studio` is intentionally omitted and falls through cleanly to the custom `404` tape screen.
