# HOME jewel-case collection

`src/data/home-jewel-cases.ts` is the single editable lineup for the HOME rail. It associates a `projectId` with canonical `cover`/`sleeve` artwork selectors, a stable scratch seed, and optional scratch tuning. The resolver joins those choices to titles, descriptions, years, artwork paths, and other metadata from `src/data/site-data.json`; do not copy project metadata or image paths into the renderer.

## Add or change a case

1. Add the project and its canonical `cover` and `sleeve` assets to `src/data/site-data.json` (as for any HOME project).
2. Add one `HOME_JEWEL_CASES` entry in `src/data/home-jewel-cases.ts` with its slug, `caseArtwork` and `cdArtwork` source (`"sleeve"` or `"cover"`), and a unique, stable numeric `scratchSeed`.
3. Keep `caseLabel` only for a print-specific spelling that differs from the canonical project title. Project metadata and captions still come from site data.
4. Optionally set `scratchVariation` (`densityScale`, `directionBias`, or `opacityScale`) when a case genuinely needs a mask adjustment. With no variation, the seed reproduces the approved mask exactly.

`resolveHomeJewelCases()` validates and joins the collection to site data. HOME derives its ordered caption, route, and deck projects from that resolved list.

## Rendering and tuning

Both renderers receive the same resolved `HomeJewelCaseRenderConfig`:

- 3D: `src/components/three/tape-deck/DeckCarousel.tsx` mounts the shared `src/components/jewel-case/JewelCase.tsx` assembly and `A24CompactDisc.tsx`.
- Flat fallback: `src/components/FlatDeck.tsx` uses the same artwork URLs, seed, optional scratch variation, ordering, and selected-disc state.
- Scratch generation lives in `src/components/jewel-case/scratch-pattern.ts`; 3D texture creation and other case textures are in `src/components/jewel-case/textures.ts`.
- Case dimensions, shell/material response, disc seating, extraction travel, and global peek calibration live in `src/components/jewel-case/config.ts` and `src/lib/tape-dims.ts`. Carousel spacing, camera, and arrival choreography remain owned by the tape-deck modules and `src/lib/arrival-motion.ts`.

The A24-derived compact-disc model is retained in `src/components/jewel-case/A24CompactDisc.tsx`; its attribution and license notice are preserved in `src/components/jewel-case/LICENSE.md`.
