import type { HomeJewelCaseScratchVariation } from "../../data/home-jewel-cases";

export interface PlasticScratchStroke {
  x: number;
  y: number;
  length: number;
  angle: number;
  width: number;
  opacity: number;
  bend: number;
}

/** Pure seeded pattern data; independent of canvas, React, and render frames. */
export function generatePlasticScratchPattern(
  projectId: string,
  seed: number,
  size = 1024,
  variation?: HomeJewelCaseScratchVariation,
): PlasticScratchStroke[] {
  let state = seed >>> 0;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
  const isRumorMaster = projectId === "rumor";
  // RUMOR keeps the approved mask proportions. Other projects receive stable
  // per-id changes in density, dominant direction, feature size and clustering.
  const profile = isRumorMaster
    ? {
        hairlineCount: 150,
        scuffCount: 12,
        edgeCount: 36,
        clusterCount: 7,
        prominentHairlineChance: 0.25,
        prominentScuffChance: 0.25,
        directionBias: 0,
        hairlineLengthScale: 1,
        scuffLengthScale: 1,
        fineWidthScale: 1,
        broadWidthScale: 1,
        opacityScale: 1,
      }
    : {
        hairlineCount: 126 + Math.floor(random() * 47),
        scuffCount: 9 + Math.floor(random() * 6),
        edgeCount: 30 + Math.floor(random() * 15),
        clusterCount: 5 + Math.floor(random() * 5),
        prominentHairlineChance: 0.18 + random() * 0.13,
        prominentScuffChance: 0.18 + random() * 0.18,
        directionBias: (random() - 0.5) * 0.65,
        hairlineLengthScale: 0.78 + random() * 0.42,
        scuffLengthScale: 0.8 + random() * 0.45,
        fineWidthScale: 0.88 + random() * 0.3,
        broadWidthScale: 0.84 + random() * 0.35,
        opacityScale: 0.88 + random() * 0.25,
      };
  if (variation) {
    const densityScale = Math.max(0, variation.densityScale ?? 1);
    profile.hairlineCount = Math.round(profile.hairlineCount * densityScale);
    profile.scuffCount = Math.round(profile.scuffCount * densityScale);
    profile.edgeCount = Math.round(profile.edgeCount * densityScale);
    profile.clusterCount = Math.round(profile.clusterCount * densityScale);
    profile.directionBias += variation.directionBias ?? 0;
    profile.opacityScale *= variation.opacityScale ?? 1;
  }
  const strokes: PlasticScratchStroke[] = [];
  const line = (
    x: number,
    y: number,
    length: number,
    angle: number,
    width: number,
    opacity: number,
  ) => {
    strokes.push({ x, y, length, angle, width, opacity, bend: (random() - 0.5) * 0.035 });
  };

  for (let index = 0; index < profile.hairlineCount; index += 1) {
    const displayScale = isRumorMaster
      ? index % 4 === 0
      : random() < profile.prominentHairlineChance;
    line(
      18 + random() * (size - 36),
      18 + random() * (size - 36),
      (9 + random() * 74) * profile.hairlineLengthScale,
      random() * Math.PI + profile.directionBias,
      (displayScale ? 5.5 + random() * 1.5 : 0.55 + random() * 0.7) *
        (displayScale ? profile.broadWidthScale : profile.fineWidthScale),
      (displayScale ? 0.18 + random() * 0.12 : 0.075 + random() * 0.165) *
        profile.opacityScale,
    );
  }

  for (let index = 0; index < profile.scuffCount; index += 1) {
    const displayScale = isRumorMaster
      ? index % 4 === 0
      : random() < profile.prominentScuffChance;
    line(
      20 + random() * (size - 40),
      20 + random() * (size - 40),
      (displayScale ? 145 + random() * 100 : 78 + random() * 140) *
        profile.scuffLengthScale,
      random() * Math.PI + profile.directionBias,
      (displayScale ? 4.2 + random() * 1.4 : 0.7 + random() * 0.8) *
        (displayScale ? profile.broadWidthScale : profile.fineWidthScale),
      (displayScale ? 0.18 + random() * 0.12 : 0.055 + random() * 0.11) *
        profile.opacityScale,
    );
  }

  for (let index = 0; index < profile.edgeCount; index += 1) {
    const side = Math.floor(random() * 4);
    const inset = 10 + random() * 84;
    const x = side < 2
      ? (side === 0 ? inset : size - inset)
      : 20 + random() * (size - 40);
    const y = side >= 2
      ? (side === 2 ? inset : size - inset)
      : 20 + random() * (size - 40);
    const edgeAngle = side < 2
      ? (random() - 0.5) * 0.5
      : Math.PI / 2 + (random() - 0.5) * 0.5;
    line(
      x,
      y,
      9 + random() * 55,
      edgeAngle + profile.directionBias,
      (0.55 + random() * 0.7) * profile.fineWidthScale,
      (0.07 + random() * 0.11) * profile.opacityScale,
    );
  }

  for (let cluster = 0; cluster < profile.clusterCount; cluster += 1) {
    const x = 24 + random() * (size - 48);
    const y = 24 + random() * (size - 48);
    const strokesInCluster = 2 + Math.floor(random() * 3);
    for (let index = 0; index < strokesInCluster; index += 1) {
      line(
        x + (random() - 0.5) * 22,
        y + (random() - 0.5) * 22,
        (5 + random() * 19) * profile.hairlineLengthScale,
        random() * Math.PI + profile.directionBias,
        (0.55 + random() * 0.7) * profile.fineWidthScale,
        (0.055 + random() * 0.11) * profile.opacityScale,
      );
    }
  }

  return strokes;
}

/** Same per-project scratch mask as the 3D lid, serialized for FlatDeck's lid layer. */
export function plasticScratchSvgDataUrl(
  projectId: string,
  seed: number,
  variation?: HomeJewelCaseScratchVariation,
): string {
  const size = 1024;
  const strokes = generatePlasticScratchPattern(projectId, seed, size, variation);
  const paths = strokes.map((stroke) => {
    const half = stroke.length / 2;
    const x1 = stroke.x - Math.cos(stroke.angle) * half;
    const y1 = stroke.y - Math.sin(stroke.angle) * half;
    const x2 = stroke.x + Math.cos(stroke.angle + stroke.bend) * half;
    const y2 = stroke.y + Math.sin(stroke.angle + stroke.bend) * half;
    return `<path d="M${x1.toFixed(2)} ${y1.toFixed(2)} Q${stroke.x.toFixed(2)} ${stroke.y.toFixed(2)} ${x2.toFixed(2)} ${y2.toFixed(2)}" stroke="white" stroke-opacity="${stroke.opacity.toFixed(3)}" stroke-width="${stroke.width.toFixed(2)}" stroke-linecap="round" fill="none"/>`;
  }).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">${paths}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
