export const CARD = { x: 0, y: -4.9, w: 79.6, h: 47.4, r: 2.2 } as const;
export const CASE = { w: 196, h: 130, t: 30, wall: 1 } as const;
export const PEEK = { wide: 22, quarter: 22 } as const;

export const SCREWS: [number, number][] = [
  [-86.5, 46.2],
  [86.5, 46.2],
  [-86.5, -46.2],
  [86.5, -46.2],
];

export const TAPE = {
  w: 187.5,
  h: 102.5,
  t: 25,
  plateau: [24.4, 40.6] as const,
  grip: [-49.6, -31.3] as const,
  doorEdge: 41.5,
  reels: [
    { x: -53.5, y: -4.5, supply: true },
    { x: 53.5, y: -4.5, supply: false },
  ] as const,
  hubR: 13,
  packMax: 35.2,
  flangeR: 37.2,
  tapeZ: [-9.2, 3.5] as const,
  rollers: [
    { x: -81, y: 38 },
    { x: 81, y: 38 },
  ] as const,
  rollerR: 3.6,
};

export const WINDOWS = [
  { x: -67.4, y: -4.4, w: 43, h: 48.8, r: 8 },
  { x: 67.4, y: -4.4, w: 43, h: 48.8, r: 8 },
  { x: 0, y: -4.9, w: 80.6, h: 48.4, r: 2.8 },
] as const;

export { ARRIVAL_ENTRANCE_SECONDS as ENTER_SECONDS } from "./arrival-motion";
export const FLING_MAX = 5200;
export const WHEEL_IDLE_MS = 140;

export interface DeckLayout {
  tapeW: number;
  quarter: boolean;
  shownW: number;
  shownH: number;
  spacing: number;
  arcR: number;
  centerY: number;
}

export function measure(
  w: number,
  h: number,
  longSide: number = CASE.w,
  shortSide: number = CASE.h,
  peekDistance: number = PEEK.quarter,
  assemblyLongSide: number = longSide + peekDistance,
): DeckLayout {
  const u = Math.min(w / 1728, h / 1117);
  const canvasTop =
    typeof document !== "undefined"
      ? (document.querySelector(".vhs-canvas")?.getBoundingClientRect().top ?? 0)
      : 0;
  const topEdge =
    (typeof document !== "undefined"
      ? (document.querySelector("[data-tape-top]")?.getBoundingClientRect().bottom ??
        canvasTop + 0.3 * h)
      : 0.3 * h) - canvasTop;
  const bottomEdge =
    (typeof document !== "undefined"
      ? (document.querySelector("[data-tape-bottom]")?.getBoundingClientRect().top ??
        canvasTop + 0.85 * h)
      : 0.85 * h) - canvasTop;

  const isMobile = w < 700;
  const minTop = topEdge + (isMobile ? 28 : 39 * u);
  const maxBottom = bottomEdge - (isMobile ? 36 : 73 * u);
  const maxTapeW = Math.max(80, maxBottom - minTop) / (assemblyLongSide / TAPE.w);
  const shownWidthFor = (tw: number) => (shortSide / TAPE.w) * tw;
  const shownHeightFor = (tw: number) => (longSide / TAPE.w) * tw;

  if (isMobile) {
    const tapeW = Math.min(maxTapeW, (0.72 * w * TAPE.w) / shortSide);
    const spacing = 1.24 * shownWidthFor(tapeW);
    return {
      tapeW,
      quarter: true,
      shownW: shownWidthFor(tapeW),
      shownH: shownHeightFor(tapeW),
      spacing,
      arcR: 4 * spacing,
      centerY: (minTop + maxBottom) / 2,
    };
  }

  const tapeW = Math.min(maxTapeW, (0.3 * w * TAPE.w) / shortSide);
  const spacing = 1.3 * shownWidthFor(tapeW);
  const arcR = 4 * spacing;
  const dropAtNeighbor = arcR * (1 - Math.cos(spacing / arcR));
  return {
    tapeW,
    quarter: true,
    shownW: shownWidthFor(tapeW),
    shownH: shownHeightFor(tapeW),
    spacing,
    arcR,
    centerY: (minTop + maxBottom) / 2 - dropAtNeighbor / 2,
  };
}

export const mod = (a: number, n: number): number => ((a % n) + n) % n;

export function onArc(
  along: number,
  arcR: number,
): { x: number; drop: number; angle: number } {
  const angle = along / arcR;
  return {
    x: arcR * Math.sin(angle),
    drop: arcR * (1 - Math.cos(angle)),
    angle,
  };
}

export function sized(src: string): string {
  if (typeof window === "undefined") return src;
  const mobile = window.matchMedia("(max-width: 700px)").matches;
  if (!mobile) return src;
  if (src.startsWith("/")) {
    return `/_next/image?url=${encodeURIComponent(src)}&w=640&q=75`;
  }
  return src;
}
