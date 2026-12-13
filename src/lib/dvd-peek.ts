/** Shared DVD reveal sizing and the original VHS peek timing. */
export const DVD_PEEK_OPEN_DAMP = 2.2;
export const DVD_PEEK_CLOSE_DAMP = 4;
export const DVD_PEEK_MAX_DT = 0.1;
export const DVD_PEEK_SETTLE_EPSILON = 0.001;

/** Slightly deeper than VHS's half-separation to expose a recognizable disc arc. */
export const DVD_PEEK_REVEAL_RATIO = 35 / 190;
export const dvdPeekDistance = (dvdLongSide: number) => dvdLongSide * DVD_PEEK_REVEAL_RATIO;

export function easeDvdPeek(t: number): number {
  const value = Math.min(1, Math.max(0, t));
  return value < 0.5
    ? 2 * value * value
    : 1 - (-2 * value + 2) ** 2 / 2;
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
