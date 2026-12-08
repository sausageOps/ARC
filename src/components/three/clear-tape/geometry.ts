/**
 * Cassette geometry: the maths and BufferGeometry construction for the clear
 * tape shell, flanges, hubs and the tape ribbon.
 *
 * Split out of ClearTape.tsx during Phase 6. Every function body is unchanged;
 * only the file it lives in. Layering: this module imports nothing but three
 * and the shared tape dimensions, so it can never import back into the
 * component.
 */
import * as THREE from "three";
import { TAPE } from "@/lib/tape-dims";

export const [TAPE_Z0, TAPE_Z1] = TAPE.tapeZ;
export const TAPE_WIDTH_Z = TAPE_Z1 - TAPE_Z0;
export const SHIELD_Z = TAPE.t / 2 - 1.6;
export const HUB_TOP_Z = TAPE_Z1 + 4.3;

function addRoundedRect<T extends THREE.Shape | THREE.Path>(
  path: T,
  w: number,
  h: number,
  r: number,
  cx = 0,
  cy = 0,
): T {
  const x0 = cx - w / 2;
  const x1 = cx + w / 2;
  const y0 = cy - h / 2;
  const y1 = cy + h / 2;
  path.moveTo(x0 + r, y0);
  path.lineTo(x1 - r, y0);
  path.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false);
  path.lineTo(x1, y1 - r);
  path.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false);
  path.lineTo(x0 + r, y1);
  path.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false);
  path.lineTo(x0, y0 + r);
  path.absarc(x0 + r, y0 + r, r, Math.PI, 1.5 * Math.PI, false);
  return path;
}

function mergeNonIndexed(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const nonIndexed = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  const attrNames = Object.keys(nonIndexed[0].attributes);
  const out = new THREE.BufferGeometry();

  for (const name of attrNames) {
    const first = nonIndexed[0].attributes[name] as THREE.BufferAttribute;
    const itemSize = first.itemSize;
    const normalized = first.normalized;
    const totalCount = nonIndexed.reduce(
      (sum, g) => sum + g.attributes[name].count,
      0,
    );
    const merged = new Float32Array(totalCount * itemSize);
    let offset = 0;
    for (const g of nonIndexed) {
      const attr = g.attributes[name] as THREE.BufferAttribute;
      merged.set(attr.array as ArrayLike<number>, offset);
      offset += attr.count * itemSize;
    }
    out.setAttribute(name, new THREE.BufferAttribute(merged, itemSize, normalized));
  }
  return out;
}

function makeFlangeGeo(
  outerR: number,
  innerR: number,
  rim: number,
  spokes: number,
  spokeW: number,
  depth: number,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerR, 0, 2 * Math.PI, false);
  const holeOuter = outerR - rim;
  for (let i = 0; i < spokes; i++) {
    const center = ((i + 0.5) / spokes) * Math.PI * 2;
    const half = Math.PI / spokes;
    const a0 = center - half + spokeW / 2 / holeOuter;
    const a1 = center + half - spokeW / 2 / holeOuter;
    const b0 = center - half + spokeW / 2 / innerR;
    const b1 = center + half - spokeW / 2 / innerR;
    const hole = new THREE.Path();
    hole.absarc(0, 0, holeOuter, a0, a1, false);
    hole.lineTo(Math.cos(b1) * innerR, Math.sin(b1) * innerR);
    hole.absarc(0, 0, innerR, b1, b0, true);
    hole.closePath();
    shape.holes.push(hole);
  }
  shape.holes.push(
    new THREE.Path().absarc(0, 0, TAPE.hubR - 0.2, 0, 2 * Math.PI, true),
  );
  return new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 48,
  });
}

function makeZCy(
  rt: number,
  rb: number,
  height: number,
  segs: number,
  openEnded = false,
): THREE.CylinderGeometry {
  const g = new THREE.CylinderGeometry(rt, rb, height, segs, 1, openEnded);
  g.rotateX(Math.PI / 2);
  return g;
}

function outerTangent(
  c1: THREE.Vector2,
  r1: number,
  c2: THREE.Vector2,
  r2: number,
  side: number,
) {
  const dir = new THREE.Vector2().subVectors(c2, c1);
  const dist = dir.length();
  dir.divideScalar(dist);
  const perp = new THREE.Vector2(-dir.y, dir.x);
  const cosA = (r1 - r2) / dist;
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA)) * side;
  const n = new THREE.Vector2(dir.x * cosA + perp.x * sinA, dir.y * cosA + perp.y * sinA);
  return {
    p1: c1.clone().addScaledVector(n, r1),
    p2: c2.clone().addScaledVector(n, r2),
    angle: Math.atan2(n.y, n.x),
  };
}

function arcPoints(
  center: { x: number; y: number },
  r: number,
  a0: number,
  a1: number,
  steps: number,
): THREE.Vector2[] {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    pts.push(new THREE.Vector2(center.x + Math.cos(a) * r, center.y + Math.sin(a) * r));
  }
  return pts;
}

export function packRadius(fill: number): number {
  const hr = TAPE.hubR;
  return Math.sqrt(hr * hr + fill * (TAPE.packMax * TAPE.packMax - hr * hr));
}

export function buildTapeRibbonGeometry(rLeft: number, rRight: number): THREE.BufferGeometry {
  const [rollerL, rollerR] = TAPE.rollers;
  const [reelL, reelR] = TAPE.reels;
  const rr = TAPE.rollerR + 0.25;
  const tL = outerTangent(
    new THREE.Vector2(reelL.x, reelL.y),
    rLeft + 0.25,
    new THREE.Vector2(rollerL.x, rollerL.y),
    rr,
    1,
  );
  const tR = outerTangent(
    new THREE.Vector2(reelR.x, reelR.y),
    rRight + 0.25,
    new THREE.Vector2(rollerR.x, rollerR.y),
    rr,
    -1,
  );
  let aL = tL.angle;
  if (aL < Math.PI / 2) aL += 2 * Math.PI;

  const path = [
    tL.p1,
    ...arcPoints(rollerL, rr, aL, Math.PI / 2, 18),
    ...arcPoints(rollerR, rr, Math.PI / 2, tR.angle, 18),
    tR.p1,
  ];

  const pos: number[] = [];
  const norm: number[] = [];
  const idx: number[] = [];
  const n = path.length;
  const normals2D = path.map((_, i) => {
    const prev = path[Math.max(0, i - 1)];
    const next = path[Math.min(n - 1, i + 1)];
    const tang = new THREE.Vector2().subVectors(next, prev).normalize();
    return new THREE.Vector2(-tang.y, tang.x);
  });

  for (const side of [1, -1]) {
    const base = pos.length / 3;
    path.forEach((pt, i) => {
      const nm = normals2D[i];
      const px = pt.x + 0.25 * nm.x * side;
      const py = pt.y + 0.25 * nm.y * side;
      pos.push(px, py, TAPE_Z0, px, py, TAPE_Z1);
      norm.push(nm.x * side, nm.y * side, 0, nm.x * side, nm.y * side, 0);
    });
    for (let i = 0; i < n - 1; i++) {
      const a = base + 2 * i;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      if (side === 1) idx.push(a, b, c, b, d, c);
      else idx.push(a, c, b, b, c, d);
    }
  }

  const topBase = pos.length / 3;
  path.forEach((pt, i) => {
    const nm = normals2D[i];
    pos.push(
      pt.x + 0.25 * nm.x,
      pt.y + 0.25 * nm.y,
      TAPE_Z1,
      pt.x - 0.25 * nm.x,
      pt.y - 0.25 * nm.y,
      TAPE_Z1,
    );
    norm.push(0, 0, 1, 0, 0, 1);
  });
  for (let i = 0; i < n - 1; i++) {
    const a = topBase + 2 * i;
    const b = a + 1;
    idx.push(b, b + 2, a, a, b + 2, a + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3));
  geo.setIndex(idx);
  return geo;
}


export { addRoundedRect, mergeNonIndexed, makeFlangeGeo, makeZCy, outerTangent, arcPoints };
