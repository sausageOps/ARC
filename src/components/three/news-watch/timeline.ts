/**
 * The scene's animation clock.
 *
 * Split out of NewsWatchScene3D.tsx during Phase 6. These are the reveal
 * windows (T_*) and the easings that drive them, moved verbatim: every number,
 * exponent and denominator is unchanged, so the intro plays at exactly the same
 * speed and order as before.
 */
export const T_RISE: [number, number] = [0, 2.2];
export const T_TRAIL_FADE: [number, number] = [1.9, 2.6];
export const T_GLOW_IN: [number, number] = [1.5, 2.4];
export const T_FLARE: [number, number] = [1.8, 2.5];
export const T_MERIDIANS: [number, number] = [1.9, 3.1];
export const T_LATITUDES: [number, number] = [3, 3.9];
export const T_BEND: [number, number] = [3.6, 4.6];
export const T_ORBIT: [number, number] = [4.3, 5.8];

export const TRAIL_COLORS = [
  "#8ff0ff",
  "#a6f7a0",
  "#fff38a",
  "#ffc58a",
  "#ffb3d9",
  "#c7a8ff",
];

export const DRAG_SENS = 0.18 * 0.08;
export const LATITUDE_DEGS = [-60, -36, -12, 12, 36, 58, 75];
export const TITLE_TEXT = "NEWS WATCH";

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const window01 = (t: number, [a, b]: [number, number]) => clamp01((t - a) / (b - a));
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export function invertEaseInOut(target: number): number {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (easeInOutCubic(mid) < target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export const linePulse = (t: number, start: number) =>
  t < start ? 0 : 0.22 + 0.78 * Math.exp(-(t - start) / 0.45);
