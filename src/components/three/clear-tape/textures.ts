/**
 * Canvas-painted textures for the cassette: shell normal map, floor, pack and
 * turned-reel prints, and the credit sticker.
 *
 * Split out of ClearTape.tsx during Phase 6. All four module-level texture
 * caches (cachedShellMaps / cachedFloorTex / cachedPackTex / cachedTurnedTex)
 * moved here together with their readers, so no cache can be duplicated across
 * modules and no texture can be built twice.
 *
 * Every paint routine is unchanged; these are pure drawing functions.
 */
import * as THREE from "three";
import { SCREWS, TAPE, WINDOWS } from "@/lib/tape-dims";
import { fontFamily } from "@/lib/wear";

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

