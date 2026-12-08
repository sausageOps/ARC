"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { whenIdle } from "@/components/three/SafeLoaders";
import { CARD, PEEK, SCREWS, TAPE, WINDOWS } from "@/lib/tape-dims";
import { fontFamily } from "@/lib/wear";

export interface TapeDrive {
  speed: number;
  out: number;
  lit: number;
}

function makeTapeCanvas(scale = 10) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(TAPE.w * scale);
  canvas.height = Math.round(TAPE.h * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(scale, 0, 0, -scale, canvas.width / 2, canvas.height / 2);
  return { canvas, ctx, scale };
}

function heightToNormalCanvas(
  src: HTMLCanvasElement,
  strength: number,
): HTMLCanvasElement {
  const { width: w, height: h } = src;
  const srcData = src.getContext("2d")!.getImageData(0, 0, w, h).data;
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const ctx = out.getContext("2d")!;
  const imgData = ctx.createImageData(w, h);
  const dst = imgData.data;

  const sample = (x: number, y: number) => {
    const cx = Math.min(w - 1, Math.max(0, x));
    const cy = Math.min(h - 1, Math.max(0, y));
    return srcData[(cy * w + cx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = sample(x + 1, y) - sample(x - 1, y);
      const dy = sample(x, y - 1) - sample(x, y + 1);
      let nx = -dx * strength;
      let ny = -dy * strength;
      let nz = 1;
      const len = Math.hypot(nx, ny, 1);
      nx /= len;
      ny /= len;
      nz /= len;
      const idx = (y * w + x) * 4;
      dst[idx] = (0.5 * nx + 0.5) * 255;
      dst[idx + 1] = (0.5 * ny + 0.5) * 255;
      dst[idx + 2] = (0.5 * nz + 0.5) * 255;
      dst[idx + 3] = 255;
    }
  }
  ctx.putImageData(imgData, 0, 0);
  return out;
}

let cachedShellMaps: { normal: THREE.CanvasTexture } | null = null;

export function shellMaps(): { normal: THREE.CanvasTexture } {
  if (cachedShellMaps) return cachedShellMaps;
  const { canvas, ctx } = makeTapeCanvas(9);
  const { w, h } = TAPE;
  ctx.fillStyle = "rgb(128,128,128)";
  ctx.fillRect(-w / 2, -h / 2, w, h);

  const drawRibs = (y0: number, y1: number, step: number) => {
    ctx.fillStyle = "rgb(70,70,70)";
    for (let y = y0 + step / 2; y < y1; y += step) {
      ctx.fillRect(-w / 2 + 3.2, y - 0.16, w - 6.4, 0.32);
    }
  };
  drawRibs(TAPE.plateau[0], TAPE.plateau[1], 0.85);
  drawRibs(TAPE.grip[0], TAPE.grip[1], 0.85);

  ctx.fillStyle = "rgb(40,40,40)";
  for (const ry of [
    TAPE.plateau[0] - 0.6,
    TAPE.plateau[1] + 0.5,
    TAPE.grip[1] + 0.6,
    TAPE.doorEdge,
  ]) {
    ctx.fillRect(-w / 2 + 1.6, ry - 0.25, w - 3.2, 0.5);
  }

  ctx.strokeStyle = "rgb(205,205,205)";
  ctx.lineWidth = 0.7;
  for (const win of WINDOWS) {
    ctx.beginPath();
    ctx.roundRect(win.x - win.w / 2, win.y - win.h / 2, win.w, win.h, win.r);
    ctx.stroke();
  }

  ctx.lineWidth = 0.5;
  ctx.strokeStyle = "rgb(60,60,60)";
  for (const [sx, sy] of SCREWS) {
    ctx.beginPath();
    ctx.arc(sx, sy, 3.6, 0, 2 * Math.PI);
    ctx.stroke();
  }

  const blurred = document.createElement("canvas");
  blurred.width = canvas.width;
  blurred.height = canvas.height;
  const bCtx = blurred.getContext("2d")!;
  bCtx.filter = "blur(1.2px)";
  bCtx.drawImage(canvas, 0, 0);

  const normal = new THREE.CanvasTexture(heightToNormalCanvas(blurred, 5));
  normal.colorSpace = THREE.NoColorSpace;
  normal.wrapS = normal.wrapT = THREE.ClampToEdgeWrapping;
  normal.repeat.set(1 / TAPE.w, 1 / TAPE.h);
  normal.offset.set(0.5, 0.5);
  normal.anisotropy = 8;

  cachedShellMaps = { normal };
  return cachedShellMaps;
}

const ENGRAVE_DARK = "rgba(0,0,0,0.16)";

function drawFlippedText(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  x: number,
  y: number,
  size: number,
  color: string,
  family: string,
  align: CanvasTextAlign = "left",
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = `${size}px ${family}`;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  lines.forEach((line, idx) => {
    ctx.save();
    ctx.translate(x, y - idx * size * 1.35);
    ctx.scale(1, -1);
    ctx.fillText(line, 0, 0);
    ctx.restore();
  });
  ctx.restore();
}

function drawEngravedPath(
  ctx: CanvasRenderingContext2D,
  pathFn: () => void,
  lineWidth = 0.35,
) {
  ctx.save();
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.translate(-0.25, 0.25);
  pathFn();
  ctx.stroke();
  ctx.translate(0.5, -0.5);
  ctx.strokeStyle = ENGRAVE_DARK;
  pathFn();
  ctx.stroke();
  ctx.restore();
}

let cachedFloorTex: THREE.CanvasTexture | null = null;

export function floorTexture(): THREE.CanvasTexture {
  if (cachedFloorTex) return cachedFloorTex;
  const { canvas, ctx } = makeTapeCanvas(10);
  const { w, h } = TAPE;

  const paint = () => {
    const mono = fontFamily("--font-mono", "ui-monospace, monospace");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-w / 2, -h / 2, w, h);

    let seed = 17;
    const rand = () => (seed = (16807 * seed) % 0x7fffffff) / 0x7fffffff;
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = `rgba(0,0,0,${0.015 + 0.03 * rand()})`;
      ctx.beginPath();
      ctx.arc((rand() - 0.5) * w, (rand() - 0.5) * h, 0.5 + 4 * rand(), 0, 2 * Math.PI);
      ctx.fill();
    }

    for (const reel of TAPE.reels) {
      for (const r of [TAPE.flangeR + 1.2, 16.5]) {
        drawEngravedPath(
          ctx,
          () => {
            ctx.beginPath();
            ctx.arc(reel.x, reel.y, r, 0, 2 * Math.PI);
          },
          0.45,
        );
      }
    }

    ctx.fillStyle = "rgba(0,0,0,0.08)";
    for (let x = -60; x <= 60; x += 1.1) {
      for (let y = -49; y <= -38; y += 1.1) {
        ctx.fillRect(x, y, 0.5, 0.5);
      }
    }

    drawEngravedPath(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(-66, -50);
        ctx.lineTo(-62, -36.5);
        ctx.lineTo(62, -36.5);
        ctx.lineTo(66, -50);
      },
      0.5,
    );

    ctx.fillStyle = "rgba(0,0,0,0.75)";
    for (const [cx, cy, cr] of [
      [-34, -46, 1.6],
      [-20, -46, 1.6],
      [20, -46, 1.6],
      [34, -46, 1.6],
      [0, -40, 1.2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, 2 * Math.PI);
      ctx.fill();
    }

    for (let x = -64; x <= 64; x += 16) {
      drawEngravedPath(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(x, 27);
        ctx.lineTo(x, 36);
      });
    }

    drawEngravedPath(
      ctx,
      () => {
        ctx.beginPath();
        ctx.roundRect(-70, 25.5, 140, 12.5, 1.2);
      },
      0.45,
    );

    drawFlippedText(ctx, ["SIDE A"], -86, 28, 2, ENGRAVE_DARK, mono);
    drawFlippedText(ctx, ["▲ THIS SIDE UP"], 86, 28, 1.6, ENGRAVE_DARK, mono, "right");
    drawFlippedText(ctx, ["RECORD ◄"], -72, -32.5, 1.5, ENGRAVE_DARK, mono);
    drawFlippedText(
      ctx,
      ["ARC ©'26 · VIDEO CASSETTE"],
      72,
      -32.5,
      1.5,
      ENGRAVE_DARK,
      mono,
      "right",
    );
  };

  paint();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  document.fonts?.ready.then(() => {
    paint();
    tex.needsUpdate = true;
  });
  cachedFloorTex = tex;
  return tex;
}

let cachedPackTex: THREE.CanvasTexture | null = null;

export function packTexture(): THREE.CanvasTexture {
  if (cachedPackTex) return cachedPackTex;
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;
  let seed = 3;
  const rand = () => (seed = (16807 * seed) % 0x7fffffff) / 0x7fffffff;
  for (let r = 512; r > 0; r -= 1.5) {
    const v = 22 + 16 * rand();
    ctx.fillStyle = `rgb(${v + 10},${v + 4},${v})`;
    ctx.beginPath();
    ctx.arc(512, 512, r, 0, 2 * Math.PI);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  cachedPackTex = tex;
  return tex;
}

let cachedTurnedTex: THREE.CanvasTexture | null = null;

export function turnedTexture(): THREE.CanvasTexture {
  if (cachedTurnedTex) return cachedTurnedTex;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  let seed = 5;
  const rand = () => (seed = (16807 * seed) % 0x7fffffff) / 0x7fffffff;
  for (let r = 256; r > 0; r -= 1) {
    const v = 90 + 90 * rand();
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.beginPath();
    ctx.arc(256, 256, r, 0, 2 * Math.PI);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  cachedTurnedTex = tex;
  return tex;
}

export function stickerTexture({
  image,
  focus,
  index,
  w,
  h,
  quarter = false,
}: {
  image: HTMLImageElement | HTMLCanvasElement;
  focus?: { x: number; y: number };
  index: number;
  w: number;
  h: number;
  quarter?: boolean;
}): { map: THREE.CanvasTexture; normal: THREE.CanvasTexture } {
  const shortSide = Math.round((1024 * h) / w);
  const [cw, ch] = quarter ? [shortSide, 1024] : [1024, shortSide];
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d")!;

  let seed = 1 + 7919 * index;
  const rand = () => (seed = (16807 * seed) % 0x7fffffff) / 0x7fffffff;

  ctx.globalCompositeOperation = "source-over";
  ctx.clearRect(0, 0, cw, ch);
  ctx.fillStyle = "#ece5d5";
  ctx.fillRect(0, 0, cw, ch);

  const pad = 0.059 * Math.min(cw, ch);
  const innerW = cw - 2 * pad;
  const innerH = ch - 2 * pad;
  const imgAspect = image.width / image.height;
  const boxAspect = innerW / innerH;
  let sw = image.width;
  let sh = image.height;
  if (imgAspect > boxAspect) sw = image.height * boxAspect;
  else sh = image.width / boxAspect;

  const fx = focus?.x ?? 0.5;
  const fy = focus?.y ?? 0.5;
  const sx = Math.min(Math.max(fx * image.width - sw / 2, 0), image.width - sw);
  const sy = Math.min(Math.max(fy * image.height - sh / 2, 0), image.height - sh);

  ctx.drawImage(image, sx, sy, sw, sh, pad, pad, innerW, innerH);
  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = "rgba(60,48,32,0.35)";
  ctx.fillRect(pad, pad, innerW, innerH);
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = "rgba(244,226,190,0.55)";
  ctx.fillRect(0, 0, cw, ch);
  ctx.globalCompositeOperation = "saturation";
  ctx.fillStyle = "rgba(128,128,128,0.25)";
  ctx.fillRect(pad, pad, innerW, innerH);
  ctx.globalCompositeOperation = "source-over";

  for (let i = 0; i < 9000; i++) {
    const shade = rand() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${shade},${shade},${shade},${0.03 + 0.05 * rand()})`;
    ctx.fillRect(rand() * cw, rand() * ch, 1 + 2 * rand(), 1 + 2 * rand());
  }

  for (let i = 0; i < 70; i++) {
    const horiz = rand() < 0.75;
    const ex = horiz
      ? rand() < 0.5
        ? rand() * cw * 0.12
        : cw - rand() * cw * 0.12
      : rand() * cw;
    const ey = horiz
      ? rand() * ch
      : rand() < 0.5
        ? rand() * ch * 0.15
        : ch - rand() * ch * 0.15;
    ctx.fillStyle = `rgba(236,229,213,${0.25 + 0.5 * rand()})`;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 4 + 26 * rand(), 2 + 9 * rand(), rand() * Math.PI, 0, 2 * Math.PI);
    ctx.fill();
  }

  for (let i = 0; i < 26; i++) {
    const x0 = rand() * cw;
    const y0 = rand() * ch;
    const ang = (rand() - 0.5) * 0.9;
    const len = 40 + 260 * rand();
    ctx.strokeStyle = `rgba(255,250,240,${0.18 + 0.35 * rand()})`;
    ctx.lineWidth = 0.6 + 1.4 * rand();
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(
      x0 + Math.cos(ang) * len * 0.5,
      y0 + Math.sin(ang) * len * 0.5 + (rand() - 0.5) * 20,
      x0 + Math.cos(ang) * len,
      y0 + Math.sin(ang) * len,
    );
    ctx.stroke();
  }

  const creaseX0 = cw * (0.15 + 0.3 * rand());
  const creaseX1 = creaseX0 + cw * (0.2 + 0.35 * rand());
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(40,30,20,0.28)";
  ctx.beginPath();
  ctx.moveTo(creaseX0, -5);
  ctx.lineTo(creaseX1, ch + 5);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(255,250,240,0.45)";
  ctx.beginPath();
  ctx.moveTo(creaseX0 + 4, -5);
  ctx.lineTo(creaseX1 + 4, ch + 5);
  ctx.stroke();

  for (let i = 0; i < 14; i++) {
    const rg = ctx.createRadialGradient(
      rand() * cw,
      rand() * ch,
      0,
      rand() * cw,
      rand() * ch,
      60 + 180 * rand(),
    );
    rg.addColorStop(0, `rgba(120,90,40,${0.06 + 0.1 * rand()})`);
    rg.addColorStop(1, "rgba(120,90,40,0)");
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, cw, ch);
  }

  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = `rgba(30,22,14,${0.2 + 0.5 * rand()})`;
    ctx.beginPath();
    ctx.arc(rand() * cw, rand() * ch, 0.6 + 2 * rand(), 0, 2 * Math.PI);
    ctx.fill();
  }

  ctx.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 420; i++) {
    const side = Math.floor(4 * rand());
    const t = rand();
    const d = 7 * rand();
    const ax = side === 0 ? t * cw : side === 1 ? cw - d : side === 2 ? t * cw : d;
    const ay = side === 0 ? d : side === 1 ? t * ch : side === 2 ? ch - d : t * ch;
    ctx.beginPath();
    ctx.arc(ax, ay, 1.5 + 5 * rand(), 0, 2 * Math.PI);
    ctx.fill();
  }

  const cornerIdx = Math.floor(4 * rand());
  const tearW = cw * (0.06 + 0.06 * rand());
  const tearH = ch * (0.1 + 0.12 * rand());
  const [tx, ty, sxSign, sySign] = [
    [0, 0, 1, 1],
    [cw, 0, -1, 1],
    [cw, ch, -1, -1],
    [0, ch, 1, -1],
  ][cornerIdx];
  ctx.beginPath();
  ctx.moveTo(tx - 2 * sxSign, ty - 2 * sySign);
  ctx.lineTo(tx + sxSign * tearW, ty - 2 * sySign);
  for (let s = 1; s < 7; s++) {
    const u = s / 7;
    ctx.lineTo(
      tx + sxSign * tearW * (1 - u) + (rand() - 0.5) * 10,
      ty + sySign * tearH * u + (rand() - 0.5) * 10,
    );
  }
  ctx.lineTo(tx - 2 * sxSign, ty + sySign * tearH);
  ctx.closePath();
  ctx.fill();
  ctx.globalCompositeOperation = "source-over";

  let finalCanvas = canvas;
  if (quarter) {
    finalCanvas = document.createElement("canvas");
    finalCanvas.width = 1024;
    finalCanvas.height = shortSide;
    const fCtx = finalCanvas.getContext("2d")!;
    fCtx.setTransform(0, 1, -1, 0, 1024, 0);
    fCtx.drawImage(canvas, 0, 0);
  }

  const map = new THREE.CanvasTexture(finalCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const heightCanvas = document.createElement("canvas");
  heightCanvas.width = 1024;
  heightCanvas.height = shortSide;
  const hCtx = heightCanvas.getContext("2d")!;
  hCtx.filter = "grayscale(1) blur(1.5px)";
  hCtx.clearRect(0, 0, 1024, shortSide);
  hCtx.drawImage(finalCanvas, 0, 0);

  const normal = new THREE.CanvasTexture(heightToNormalCanvas(heightCanvas, 2.2));
  normal.colorSpace = THREE.NoColorSpace;
  normal.anisotropy = 8;

  return { map, normal };
}

const [TAPE_Z0, TAPE_Z1] = TAPE.tapeZ;
const TAPE_WIDTH_Z = TAPE_Z1 - TAPE_Z0;
const SHIELD_Z = TAPE.t / 2 - 1.6;
const HUB_TOP_Z = TAPE_Z1 + 4.3;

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

function packRadius(fill: number): number {
  const hr = TAPE.hubR;
  return Math.sqrt(hr * hr + fill * (TAPE.packMax * TAPE.packMax - hr * hr));
}

function buildTapeRibbonGeometry(rLeft: number, rRight: number): THREE.BufferGeometry {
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

class SpringCurve extends THREE.Curve<THREE.Vector3> {
  constructor() {
    super();
  }
  override getPoint(t: number, optionalTarget = new THREE.Vector3()): THREE.Vector3 {
    const a = t * Math.PI * 18;
    return optionalTarget.set(
      -24 + 12 * t,
      29.2 + 1.5 * Math.cos(a),
      1.5 + 1.5 * Math.sin(a),
    );
  }
}

let cachedCore: {
  geo: Record<string, THREE.BufferGeometry>;
  mat: Record<string, THREE.Material>;
} | null = null;

let cachedOuterMats: {
  shell: THREE.MeshPhysicalMaterial;
  glass: THREE.MeshPhysicalMaterial;
  molded: THREE.MeshStandardMaterial;
} | null = null;

function getCassetteCore() {
  if (cachedCore) return cachedCore;
  const { w, h, t } = TAPE;

  const shellShape = addRoundedRect(new THREE.Shape(), w - 2.3, h - 2.3, 2.05);
  for (const win of WINDOWS.slice(0, 2)) {
    shellShape.holes.push(
      addRoundedRect(new THREE.Path(), win.w + 2.3, win.h + 2.3, win.r + 1.15, win.x, win.y),
    );
  }
  const shell = new THREE.ExtrudeGeometry(shellShape, {
    depth: t - 2.3,
    bevelEnabled: true,
    bevelThickness: 1.15,
    bevelSize: 1.15,
    bevelSegments: 5,
    curveSegments: 10,
  });
  shell.translate(0, 0, -(t - 2.3) / 2);

  const panes = mergeNonIndexed(
    WINDOWS.slice(0, 2).map((win) => {
      const g = new THREE.ExtrudeGeometry(
        addRoundedRect(new THREE.Shape(), win.w + 1, win.h + 1, win.r),
        { depth: 0.8, bevelEnabled: false, curveSegments: 10 },
      );
      g.translate(win.x, win.y, t / 2 - 1.6);
      return g;
    }),
  );

  const floor = new THREE.PlaneGeometry(w - 3, h - 3);
  floor.translate(0, 0, -t / 2 + 1.9);

  const flangeTop = makeFlangeGeo(TAPE.flangeR, 16, 1.8, 6, 3.2, 0.8);
  flangeTop.translate(0, 0, TAPE_Z1 + 0.1);

  const flangeBottom = makeFlangeGeo(TAPE.flangeR, 16, 2.4, 6, 4.2, 0.8);
  flangeBottom.rotateZ(Math.PI / 6);
  flangeBottom.translate(0, 0, TAPE_Z0 - 0.9);

  const packWall = makeZCy(1, 1, TAPE_WIDTH_Z, 128, true);
  packWall.translate(0, 0, (TAPE_Z0 + TAPE_Z1) / 2);

  const packTop = new THREE.CircleGeometry(1, 128);
  packTop.translate(0, 0, TAPE_Z1 + 0.02);

  const hubCyl = makeZCy(TAPE.hubR, TAPE.hubR, HUB_TOP_Z - (TAPE_Z0 - 1), 64, true);
  hubCyl.translate(0, 0, (HUB_TOP_Z + TAPE_Z0 - 1) / 2);

  const hubTorus = new THREE.TorusGeometry(TAPE.hubR - 0.35, 0.45, 10, 64);
  hubTorus.translate(0, 0, HUB_TOP_Z);

  const hubBody = mergeNonIndexed([
    hubCyl,
    hubTorus,
    ...Array.from({ length: 6 }, (_, i) => {
      const tooth = new THREE.BoxGeometry(2.4, 1.5, HUB_TOP_Z - TAPE_Z0 - 1.5);
      tooth.translate(5.7, 0, (HUB_TOP_Z + TAPE_Z0) / 2 - 0.4);
      tooth.rotateZ((i / 6) * Math.PI * 2);
      return tooth;
    }),
  ]);

  const hubCap = new THREE.RingGeometry(6.4, TAPE.hubR, 64, 2);
  hubCap.translate(0, 0, HUB_TOP_Z);

  const hubInner = makeZCy(6.4, 6.4, HUB_TOP_Z - TAPE_Z0, 48, true);
  hubInner.translate(0, 0, (HUB_TOP_Z + TAPE_Z0) / 2);
  const hubFloor = new THREE.CircleGeometry(6.4, 32);
  hubFloor.translate(0, 0, TAPE_Z0 + 1);
  const hubBlack = mergeNonIndexed([hubInner, hubFloor]);

  const nylonList: THREE.BufferGeometry[] = [];
  const chromeList: THREE.BufferGeometry[] = [];
  const steelList: THREE.BufferGeometry[] = [];

  for (const rl of TAPE.rollers) {
    const roller = makeZCy(TAPE.rollerR, TAPE.rollerR, TAPE_WIDTH_Z + 0.4, 36);
    roller.translate(rl.x, rl.y, (TAPE_Z0 + TAPE_Z1) / 2);
    nylonList.push(roller);
    for (const cz of [TAPE_Z0 - 0.55, TAPE_Z1 + 0.55]) {
      const collar = makeZCy(TAPE.rollerR + 1.1, TAPE.rollerR + 1.1, 0.7, 36);
      collar.translate(rl.x, rl.y, cz);
      steelList.push(collar);
    }
    const pin = makeZCy(1.05, 1.05, t - 4.6, 20);
    pin.translate(rl.x, rl.y, -0.6);
    steelList.push(pin);
  }

  const reelSpan = TAPE.reels[1].x;
  const leafSpring = new THREE.BoxGeometry(2 * reelSpan, 5.2, 0.3, 60, 1, 1);
  const sag = (x: number) => (x / reelSpan) ** 2 * 1.5;
  {
    const posAttr = leafSpring.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      posAttr.setZ(i, posAttr.getZ(i) - sag(posAttr.getX(i)));
    }
    leafSpring.computeVertexNormals();
  }
  const springZ = SHIELD_Z - 0.9;
  leafSpring.translate(0, TAPE.reels[0].y, springZ);
  steelList.push(leafSpring);
  for (const reel of TAPE.reels) {
    const pad = makeZCy(4.4, 4.4, 0.4, 40);
    pad.translate(reel.x, reel.y, springZ - sag(reel.x) - 0.1);
    steelList.push(pad);
  }

  chromeList.push(new THREE.TubeGeometry(new SpringCurve(), 220, 0.22, 6, false));

  const moldedList: THREE.BufferGeometry[] = [];
  const headBlock = new THREE.BoxGeometry(12, 9, 18.5);
  headBlock.translate(0, 33.2, -0.9);
  moldedList.push(headBlock);

  const bridgeShape = new THREE.Shape();
  bridgeShape.moveTo(-27.5, 19.2);
  bridgeShape.lineTo(-10, 22.2);
  bridgeShape.lineTo(10, 22.2);
  bridgeShape.lineTo(27.5, 19.2);
  bridgeShape.lineTo(28.5, 21.6);
  bridgeShape.lineTo(10.5, 24.4);
  bridgeShape.lineTo(-10.5, 24.4);
  bridgeShape.lineTo(-28.5, 21.6);
  bridgeShape.closePath();
  const bridge = new THREE.ExtrudeGeometry(bridgeShape, {
    depth: 1.6,
    bevelEnabled: false,
  });
  bridge.translate(0, 0, TAPE_Z1 + 1.4);
  moldedList.push(bridge);

  const latchShape = new THREE.Shape();
  latchShape.moveTo(86, 10);
  latchShape.lineTo(90.5, 10);
  latchShape.lineTo(90.5, 28);
  latchShape.lineTo(88.4, 28);
  latchShape.lineTo(88.4, 13);
  latchShape.lineTo(86, 13);
  latchShape.closePath();
  const latch = new THREE.ExtrudeGeometry(latchShape, {
    depth: 2.2,
    bevelEnabled: false,
  });
  latch.translate(0, 0, -4);
  moldedList.push(latch);

  const tabBox = new THREE.BoxGeometry(9, 3.2, 8);
  tabBox.translate(-80, -h / 2 + 3.2, -6.5);
  moldedList.push(tabBox);

  const blackList: THREE.BufferGeometry[] = [];
  const windowPad = new THREE.BoxGeometry(6.2, 4.6, 0.4);
  windowPad.translate(0, 33.2, 8.5);
  blackList.push(windowPad);

  const screwList: THREE.BufferGeometry[] = [];
  const screwZ = t / 2 - 1.25;
  for (const [sx, sy] of SCREWS) {
    const head = makeZCy(2.3, 2.3, 0.9, 32);
    head.translate(sx, sy, screwZ);
    const ring = new THREE.TorusGeometry(2.75, 0.34, 8, 40);
    ring.translate(sx, sy, screwZ);
    screwList.push(head, ring);
    const slotH = new THREE.BoxGeometry(3, 0.5, 0.3);
    slotH.translate(sx, sy, screwZ + 0.35);
    const slotV = new THREE.BoxGeometry(0.5, 3, 0.3);
    slotV.translate(sx, sy, screwZ + 0.35);
    blackList.push(slotH, slotV);
  }

  const card = new THREE.PlaneGeometry(CARD.w, CARD.h, 1, 1);
  {
    const p = card.attributes.position;
    const uvs = new Float32Array(2 * p.count);
    for (let i = 0; i < p.count; i++) {
      uvs[2 * i] = (p.getX(i) + CARD.w / 2) / CARD.w;
      uvs[2 * i + 1] = (p.getY(i) + CARD.h / 2) / CARD.h;
    }
    card.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  }
  card.translate(CARD.x, CARD.y, t / 2 + 0.06);

  const back = mergeNonIndexed(
    WINDOWS.slice(0, 2).map((win) => {
      const g = new THREE.ShapeGeometry(
        addRoundedRect(
          new THREE.Shape(),
          win.w + 3.3,
          win.h + 3.3,
          win.r + 1.15,
          win.x,
          win.y,
        ),
        10,
      );
      g.rotateY(Math.PI);
      g.translate(0, 0, -t / 2 + 0.6);
      return g;
    }),
  );

  const floorMap = floorTexture();
  floorMap.repeat.set((TAPE.w - 3) / TAPE.w, (TAPE.h - 3) / TAPE.h);
  floorMap.offset.set(1.5 / TAPE.w, 1.5 / TAPE.h);

  cachedCore = {
    geo: {
      shell,
      floor,
      flangeTop,
      flangeBottom,
      packWall,
      packTop,
      hubBody,
      hubCap,
      hubBlack,
      nylon: mergeNonIndexed(nylonList),
      chrome: mergeNonIndexed(chromeList),
      steel: mergeNonIndexed(steelList),
      molded: mergeNonIndexed(moldedList),
      black: mergeNonIndexed(blackList),
      screws: mergeNonIndexed(screwList),
      card,
      panes,
      back,
    },
    mat: {
      floor: new THREE.MeshStandardMaterial({
        color: 0x26272a,
        map: floorMap,
        roughness: 0.6,
      }),
      flange: new THREE.MeshPhysicalMaterial({
        color: 0x2c2e31,
        roughness: 0.25,
        clearcoat: 0.6,
      }),
      hub: new THREE.MeshStandardMaterial({
        color: 0xe6e3dc,
        roughness: 0.5,
        roughnessMap: turnedTexture(),
      }),
      chrome: new THREE.MeshStandardMaterial({
        color: 0xe4e6ea,
        metalness: 1,
        roughness: 0.14,
      }),
      steel: new THREE.MeshStandardMaterial({
        color: 0xb9bdc3,
        metalness: 1,
        roughness: 0.4,
      }),
      nylon: new THREE.MeshStandardMaterial({
        color: 0xe8e4da,
        metalness: 0,
        roughness: 0.55,
      }),
      black: new THREE.MeshStandardMaterial({
        color: 0x0b0b0c,
        metalness: 0.2,
        roughness: 0.6,
      }),
      screws: new THREE.MeshStandardMaterial({
        color: 0x1b1b1d,
        metalness: 0.7,
        roughness: 0.35,
      }),
      tape: new THREE.MeshPhysicalMaterial({
        color: 0x2b2018,
        metalness: 0.35,
        roughness: 0.3,
        clearcoat: 0.4,
        side: THREE.DoubleSide,
      }),
      pack: new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: packTexture(),
        metalness: 0.3,
        roughness: 0.34,
        clearcoat: 0.5,
        clearcoatRoughness: 0.2,
      }),
    },
  };
  return cachedCore;
}

function getOuterMats() {
  if (cachedOuterMats) return cachedOuterMats;
  const maps = shellMaps();
  cachedOuterMats = {
    shell: new THREE.MeshPhysicalMaterial({
      color: 0x141416,
      metalness: 0,
      roughness: 0.5,
      normalMap: maps.normal,
      normalScale: new THREE.Vector2(1.4, 1.4),
      clearcoat: 0.25,
      clearcoatRoughness: 0.35,
      envMapIntensity: 0.9,
    }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.1,
      depthWrite: false,
      roughness: 0.04,
      clearcoat: 0.5,
      envMapIntensity: 1.4,
    }),
    molded: new THREE.MeshStandardMaterial({
      color: 0x1f1fd3 & 0xffffff ? 2039843 : 0x1f2023,
      roughness: 0.45,
    }),
  };
  return cachedOuterMats;
}

const ClearTape = memo(function ClearTape({
  image,
  focus,
  index,
  progress,
  quarter = false,
  drive,
  priority = 0,
  lite = false,
}: {
  image: THREE.Texture;
  focus?: { x: number; y: number } | null;
  index: number;
  progress: number;
  quarter?: boolean;
  drive: TapeDrive;
  priority?: number;
  lite?: boolean;
}) {
  const { geo, mat } = getCassetteCore();
  const outer = getOuterMats();
  const reelsRef = useRef<(THREE.Group | null)[]>([]);

  const rSupply = packRadius(1 - progress);
  const rTakeup = packRadius(progress);

  const ribbonGeo = useMemo(
    () => buildTapeRibbonGeometry(rSupply, rTakeup),
    [rSupply, rTakeup],
  );
  useEffect(() => () => ribbonGeo.dispose(), [ribbonGeo]);

  const [sticker, setSticker] = useState<{
    map: THREE.CanvasTexture;
    normal: THREE.CanvasTexture;
  } | null>(null);

  const fx = focus?.x;
  const fy = focus?.y;

  useEffect(() => {
    if (lite || !image?.image) return;
    let built: { map: THREE.CanvasTexture; normal: THREE.CanvasTexture } | null = null;
    const cancel = whenIdle(priority, () => {
      built = stickerTexture({
        image: image.image as HTMLImageElement,
        focus: fx === undefined || fy === undefined ? undefined : { x: fx, y: fy },
        index,
        quarter,
        w: CARD.w,
        h: CARD.h,
      });
      setSticker(built);
    });
    return () => {
      cancel();
      built?.map.dispose();
      built?.normal.dispose();
    };
  }, [image, fx, fy, index, quarter, priority, lite]);

  const groupRef = useRef<THREE.Group | null>(null);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const radii = [rSupply, rTakeup];
    reelsRef.current.forEach((rg, idx) => {
      if (rg) rg.rotation.z -= (drive.speed / radii[idx]) * dt;
    });

    const grp = groupRef.current;
    if (grp) {
      const e = drive.out;
      const eased = e < 0.5 ? 2 * e * e : 1 - (-2 * e + 2) ** 2 / 2;
      const slide = (eased * (quarter ? PEEK.quarter : PEEK.wide)) / 2;
      grp.position.set(quarter ? slide : 0, quarter ? 0 : slide, 0);
      grp.visible = !lite || drive.out > 5e-4;
    }
  });

  const showInternals = !lite || quarter;
  const showFullDetail = !lite;

  return (
    <group ref={groupRef}>
      {showInternals && <mesh geometry={geo.floor} material={mat.floor} />}
      {showInternals &&
        TAPE.reels.map((reel, idx) => {
          const rPack = idx === 0 ? rSupply : rTakeup;
          return (
            <group
              key={idx}
              position={[reel.x, reel.y, 0]}
              rotation-z={1.3 * idx + 0.7 * index}
              ref={(el) => {
                reelsRef.current[idx] = el;
              }}
            >
              <mesh geometry={geo.flangeBottom} material={mat.flange} />
              <mesh
                geometry={geo.packWall}
                material={mat.tape}
                scale={[rPack, rPack, 1]}
              />
              <mesh
                geometry={geo.packTop}
                material={mat.pack}
                scale={[rPack, rPack, 1]}
              />
              <mesh geometry={geo.flangeTop} material={mat.flange} />
              <mesh geometry={geo.hubBody} material={mat.hub} />
              <mesh geometry={geo.hubCap} material={mat.hub} />
              <mesh geometry={geo.hubBlack} material={mat.black} />
            </group>
          );
        })}

      {showFullDetail && (
        <>
          <mesh geometry={ribbonGeo} material={mat.tape} />
          <mesh geometry={geo.nylon} material={mat.nylon} />
          <mesh geometry={geo.chrome} material={mat.chrome} />
          <mesh geometry={geo.steel} material={mat.steel} />
          <mesh geometry={geo.molded} material={outer.molded} />
          <mesh geometry={geo.black} material={mat.black} />
        </>
      )}

      <mesh geometry={geo.screws} material={mat.screws} />
      <mesh geometry={geo.shell} material={outer.shell} />
      {showInternals && <mesh geometry={geo.panes} material={outer.glass} />}
      {showInternals && <mesh geometry={geo.back} material={mat.black} />}

      {showFullDetail && (
        <mesh geometry={geo.card}>
          <meshStandardMaterial
            key={sticker ? "print" : "blank"}
            color={sticker ? "#ffffff" : "#e6dfcf"}
            map={sticker?.map ?? null}
            normalMap={sticker?.normal ?? null}
            normalScale={[0.8, 0.8]}
            roughness={0.7}
            alphaTest={sticker ? 0.5 : 0}
          />
        </mesh>
      )}
    </group>
  );
});

export default ClearTape;
