import type { HomeProject } from "./content";

export type HomeJewelCaseArtworkSource = "cover" | "sleeve";

/** Optional per-project adjustments to the shared deterministic scratch mask. */
export interface HomeJewelCaseScratchVariation {
  /** Scale the number of scratch marks without changing their seeded positions. */
  densityScale?: number;
  /** Add a small directional bias in radians. */
  directionBias?: number;
  /** Scale scratch opacity. */
  opacityScale?: number;
}

/** Values shared by the 3D and FlatDeck jewel-case renderers. */
export interface HomeJewelCaseRenderConfig {
  projectId: HomeJewelCaseId;
  /** Print-only brand spelling; titles and metadata remain canonical in site-data.json. */
  caseLabel: string;
  caseArtwork: string;
  cdArtwork: string;
  scratchSeed: number;
  scratchVariation?: HomeJewelCaseScratchVariation;
}

interface HomeJewelCaseDefinition {
  projectId: string;
  /** Overrides the typography on the printed rear/spine only, not site metadata. */
  caseLabel?: string;
  caseArtwork: HomeJewelCaseArtworkSource;
  cdArtwork: HomeJewelCaseArtworkSource;
  /** Stable identity for both the 3D texture and FlatDeck SVG scratch mask. */
  scratchSeed: number;
  scratchVariation?: HomeJewelCaseScratchVariation;
}

/**
 * HOME jewel-case lineup and renderer-specific artwork choices.
 * Artwork fields name canonical HomeProject assets; image paths remain owned by
 * src/data/site-data.json. Seeds preserve the approved masks from the migration.
 */
export const HOME_JEWEL_CASES = [
  {
    projectId: "remyshoots",
    caseLabel: "Remy Shoots",
    caseArtwork: "sleeve",
    cdArtwork: "sleeve",
    scratchSeed: 2_210_138_699,
  },
  {
    projectId: "depthfirst",
    caseArtwork: "sleeve",
    cdArtwork: "sleeve",
    scratchSeed: 203_435_361,
  },
  {
    projectId: "makereign-academy",
    caseArtwork: "sleeve",
    cdArtwork: "sleeve",
    scratchSeed: 300_197_044,
  },
  {
    projectId: "refresh",
    caseArtwork: "sleeve",
    cdArtwork: "sleeve",
    scratchSeed: 2_326_458_059,
  },
  {
    projectId: "scza",
    caseLabel: "STARTUP CLUB ZA",
    caseArtwork: "sleeve",
    cdArtwork: "sleeve",
    scratchSeed: 2_510_131_479,
  },
  {
    projectId: "rumor",
    caseLabel: "RUMOR",
    caseArtwork: "sleeve",
    cdArtwork: "sleeve",
    scratchSeed: 27_182_818,
  },
  {
    projectId: "pollen",
    caseArtwork: "sleeve",
    cdArtwork: "sleeve",
    scratchSeed: 1_163_209_186,
  },
] as const satisfies readonly HomeJewelCaseDefinition[];

export type HomeJewelCaseId = (typeof HOME_JEWEL_CASES)[number]["projectId"];

export interface HomeJewelCaseProject extends HomeProject {
  jewelCase: HomeJewelCaseRenderConfig;
}

/** Join the editable collection to canonical project metadata and artwork. */
export function resolveHomeJewelCases(
  projects: readonly HomeProject[],
): HomeJewelCaseProject[] {
  const projectsById = new Map(projects.map((project) => [project.slug, project]));

  return HOME_JEWEL_CASES.map((definition) => {
    const project = projectsById.get(definition.projectId);
    if (!project) {
      throw new Error(`HOME jewel-case project missing from site data: ${definition.projectId}`);
    }

    const resolveArtwork = (source: HomeJewelCaseArtworkSource): string => {
      const asset = project[source];
      if (!asset?.src) {
        throw new Error(`HOME jewel-case ${definition.projectId} has no ${source} artwork`);
      }
      return asset.src;
    };

    const caseLabel = "caseLabel" in definition ? definition.caseLabel : undefined;
    const scratchVariation = "scratchVariation" in definition
      ? definition.scratchVariation
      : undefined;

    return {
      ...project,
      jewelCase: {
        projectId: definition.projectId,
        caseLabel: caseLabel ?? project.title,
        caseArtwork: resolveArtwork(definition.caseArtwork),
        cdArtwork: resolveArtwork(definition.cdArtwork),
        scratchSeed: definition.scratchSeed,
        ...(scratchVariation ? { scratchVariation } : {}),
      },
    };
  });
}
