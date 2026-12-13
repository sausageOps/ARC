/** Shared DVD reveal sizing and the original VHS peek timing. */
export const DVD_PEEK_OPEN_DAMP = 2.2;
export const DVD_PEEK_CLOSE_DAMP = 4;
export const DVD_PEEK_MAX_DT = 0.1;
export const DVD_PEEK_SETTLE_EPSILON = 0.001;

/** Slightly deeper than VHS's half-separation to expose a recognizable disc arc. */
export const DVD_PEEK_REVEAL_RATIO = 35 / 190;
export const dvdPeekDistance = (dvdLongSide: number) => dvdLongSide * DVD_PEEK_REVEAL_RATIO;

/** Source geometry: MasterARC's preview cassette is a 102.5 x 187.5 unit case. */
export const NEXT_TAPE_SLEEVE = { width: 762, height: 1150 } as const;
export const NEXT_TAPE_CASSETTE = { width: 102.5, height: 187.5 } as const;
export const NEXT_TAPE_CASSETTE_VIEW_HEIGHT = NEXT_TAPE_CASSETTE.height + 12;
export const NEXT_TAPE_WRAPPER_WIDTH_RATIO = 0.86;
export const NEXT_TAPE_WRAPPER_HEIGHT_RATIO = 0.99;
export const NEXT_TAPE_CENTER_SHIFT_RATIO = 0.22;

/**
 * Source CSS moves the centered wrapper 22% of its width. The actual cassette
 * footprint is derived from its geometry and the orthographic camera's unit height.
 */
export const NEXT_TAPE_CASSETTE_VISIBLE_WIDTH_RATIO =
  (NEXT_TAPE_CASSETTE.width / NEXT_TAPE_CASSETTE_VIEW_HEIGHT) *
  NEXT_TAPE_WRAPPER_HEIGHT_RATIO /
  (NEXT_TAPE_SLEEVE.width / NEXT_TAPE_SLEEVE.height);
export const NEXT_TAPE_INSERT_TRANSLATION_RATIO =
  NEXT_TAPE_WRAPPER_WIDTH_RATIO * NEXT_TAPE_CENTER_SHIFT_RATIO;
export const NEXT_TAPE_VISIBLE_PROTRUSION_RATIO =
  NEXT_TAPE_INSERT_TRANSLATION_RATIO -
  (1 - NEXT_TAPE_CASSETTE_VISIBLE_WIDTH_RATIO) / 2;
export const NEXT_TAPE_VISIBLE_PROTRUSION_OF_INSERT =
  NEXT_TAPE_VISIBLE_PROTRUSION_RATIO / NEXT_TAPE_CASSETTE_VISIBLE_WIDTH_RATIO;

/** Translate the centered DVD by its starting edge inset plus source-relative protrusion. */
export function dvdNextProjectPeekDistance(caseShortSide: number, discRadius: number): number {
  const inset = caseShortSide / 2 - discRadius;
  const referenceProtrusion = 2 * discRadius * NEXT_TAPE_VISIBLE_PROTRUSION_OF_INSERT;
  return Math.max(0, inset + referenceProtrusion);
}

export function dvdNextProjectPeekPercent(caseShortSide: number, discRadius: number): number {
  return (dvdNextProjectPeekDistance(caseShortSide, discRadius) / (2 * discRadius)) * 100;
}

/** Keep the full rightward disc and left case edge inside the viewport. */
export function dvdProjectPreviewFitScale(
  previewHeight: number,
  viewportWidth: number,
  centerX: number,
  safeInset: number,
  caseShortSide: number,
  discRadius: number,
  peekDistance: number,
  modelScale = 0.01,
): number {
  const projectedUnit = modelScale * (previewHeight / 2);
  const rightExtent = (peekDistance + discRadius) * projectedUnit;
  const leftExtent = (caseShortSide / 2) * projectedUnit;
  const fitRight = (viewportWidth - safeInset - centerX) / rightExtent;
  const fitLeft = (centerX - safeInset) / leftExtent;
  return Math.max(0, Math.min(1, fitRight, fitLeft));
}

/** Bounds the quarter-turned case and disc across their opposing half-separation. */
export function dvdAssemblyLongSide(
  caseLongSide: number,
  discCenter: number,
  discRadius: number,
  totalSeparation: number,
): number {
  const halfSeparation = totalSeparation / 2;
  const min = Math.min(-caseLongSide / 2 - halfSeparation, discCenter - discRadius + halfSeparation);
  const max = Math.max(caseLongSide / 2 - halfSeparation, discCenter + discRadius + halfSeparation);
  return max - min;
}

export function easeDvdPeek(t: number): number {
  const value = Math.min(1, Math.max(0, t));
  return value < 0.5
    ? 2 * value * value
    : 1 - (-2 * value + 2) ** 2 / 2;
}

/** Opposing local offsets: outer case retreats, inner disc emerges. */
export function dvdPeekOffsets(progress: number, totalSeparation: number): {
  caseOffset: number;
  discOffset: number;
} {
  const halfMove = (totalSeparation / 2) * easeDvdPeek(progress);
  return { caseOffset: halfMove === 0 ? 0 : -halfMove, discOffset: halfMove };
}

/** Mirrors MasterARC's centre gate, without allocating a gate object per item/frame. */
export function shouldDvdPeek(
  finalState: boolean,
  prepared: boolean,
  visible: boolean,
  absAlong: number,
  spacing: number,
  dragging: boolean,
  squash: number,
  entered: number,
  sink: number,
): boolean {
  return (
    finalState &&
    prepared &&
    visible &&
    absAlong < 0.12 * spacing &&
    !dragging &&
    squash < 0.35 &&
    entered > 0.98 &&
    sink < 0.05
  );
}

/** Frame-rate independent form of THREE.MathUtils.damp with VHS rates and snap. */
export function advanceDvdPeek(
  current: number,
  target: number,
  deltaSeconds: number,
  reducedMotion: boolean,
): number {
  if (reducedMotion) return target;
  const dt = Math.max(0, Math.min(DVD_PEEK_MAX_DT, deltaSeconds));
  const lambda = target ? DVD_PEEK_OPEN_DAMP : DVD_PEEK_CLOSE_DAMP;
  const next = current + (target - current) * (1 - Math.exp(-lambda * dt));
  return Math.abs(next - target) < DVD_PEEK_SETTLE_EPSILON ? target : next;
}
