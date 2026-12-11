/**
 * Shared physical, print, material, and motion settings for HOME jewel cases.
 * Geometry coordinates are authored in millimetres, converted by MM, and
 * restored by the root group scale.
 */
export const MM = 1 / 60;
export const SCENE_UNITS_PER_MM = 60;

export const D = {
  // Approved outer bounds.
  caseWidth: 196,
  caseHeight: 130,
  caseDepth: 30,

  // Shell, paper, tray and hinge dimensions.
  lidPlate: 1.5,
  lidFlange: 8,
  basePlate: 1,
  caseWall: 1,
  hingeInset: 1,
  hingeKnuckleRadius: 1,
  // Approved master insert proportions after quarter-turn. Other source ratios
  // are contained inside this shared frame without cropping.
  bookletHeight: 130 - 10,
  bookletWidth: (130 - 10) * 3622 / 2400,
  bookletThickness: 1.2,
  insertWidth: 196 - 3.4,
  insertHeight: 130 - 4,
  paperGauge: 0.28,
  trayWidth: 196 - 6,
  trayHeight: 130 - 4,
  trayDepth: 5,
  hingeStrip: 14,
  hingeRibs: 18,
  lidTabInset: 16,
  lidTabRadius: 5,
  lidStopY: [16, 40] as const,
  trayClipSpread: 37,
  trayClipRadius: 4.5,

  // CD position is the calibrated HOME-rail-aligned center; radius/thickness
  // are millimetres, and the disc mesh itself is normalized to a 1 mm radius.
  discRadius: 60,
  discOffsetX: 26.25,
  discThickness: 0.6,

  // Clear-shell shader and appearance.
  plasticTint: "#b9bcc0",
  plasticOpacity: 0.04,
  plasticEdge: 0.45,
  caseSheen: 0.12,
  caseSheenWidth: 0.1,
  caseSheenDir: [0, 0.75, 0.66] as const,
  caseEdgeAlpha: 0.15,
  plasticScratchGlint: 5.0,
  plasticScratchClearcoatRoughness: 0.35,
  plasticScratchNormalScale: 0.6,
  plasticScratchClearcoatReflection: 0.85,
  caseScratches: 0.32,
  caseSmudges: 0.8,
  trayColor: "#151518",
} as const;

/** Derived depth planes shared by the shell, tray, paper inserts, and CD. */
export const CASE = (() => {
  const back = -D.caseDepth / 2;
  const insert = back + D.basePlate + 0.05;
  const lidInner = D.caseDepth / 2 - D.lidPlate;
  const trayFront = lidInner - 2.8;
  return {
    back,
    insert,
    trayFront,
    lidInner,
    booklet: lidInner - D.bookletThickness / 2 - 0.1,
    hingeX: -D.caseWidth / 2 + D.hingeInset,
    bookletX: 0,
  };
})();

export const EXTRACTION = {
  discPeekFrontOffset: 0.55,
  discTravel: 19.2,
  discRecessDepth: 1.2,
  caseTravelRatio: 0.5,
  ease: (t: number) =>
    t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2,
} as const;

export const PAPER_ART = {
  textureAnisotropy: 8,
  printRoughness: 0.62,
} as const;

export const REAR_PRINT_TEXTURE_URL = "/work/rumor/rumor-rear-print-texture.png";
export const SHADOW_MAX_OPACITY = 0.8;
