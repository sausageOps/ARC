import * as THREE from "three";
import type { HomeJewelCaseScratchVariation } from "@/data/home-jewel-cases";
import { D, MM, PAPER_ART } from "./config";
import { generatePlasticScratchPattern } from "./scratch-pattern";

export function makeRearPrintTexture(
  source: THREE.Texture,
  maxAnisotropy: number,
  quarter: boolean,
  projectLabel: string,
) {
  const width = 1200;
  const height = Math.round(width * D.insertHeight / D.insertWidth);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return new THREE.CanvasTexture(canvas);

  const designWidth = quarter ? height : width;
  const designHeight = quarter ? width : height;
  context.save();
  if (quarter) {
    context.translate(width / 2, height / 2);
    context.rotate(-Math.PI / 2);
    context.translate(-designWidth / 2, -designHeight / 2);
  }
  context.fillStyle = "#111114";
  context.fillRect(0, 0, designWidth, designHeight);
  if (source.image) {
    const image = source.image as CanvasImageSource & { width?: number; height?: number; naturalWidth?: number; naturalHeight?: number };
    const imageWidth = image.naturalWidth || image.width || width;
    const imageHeight = image.naturalHeight || image.height || height;
    const scale = Math.max(designWidth / imageWidth, designHeight / imageHeight);
    const drawWidth = imageWidth * scale;
    const drawHeight = imageHeight * scale;
    context.drawImage(image, (designWidth - drawWidth) / 2, (designHeight - drawHeight) / 2, drawWidth, drawHeight);
  }

  const unit = Math.min(designWidth / 1200, designHeight / 800);
  const padX = designWidth * 0.075;
  const padY = designHeight * 0.07;
  context.strokeStyle = "rgba(180, 168, 157, 0.18)";
  context.lineWidth = 2 * unit;
  context.strokeRect(padX, padY, designWidth - padX * 2, designHeight - padY * 2);
  context.fillStyle = "rgba(155, 36, 48, 0.76)";
  context.fillRect(padX, padY, 5 * unit, designHeight - padY * 2);
  context.fillStyle = "rgba(212, 205, 196, 0.76)";
  context.font = `600 ${Math.round(25 * unit)}px Arial, sans-serif`;
  context.letterSpacing = `${4 * unit}px`;
  context.fillText("ARC  /  HOME VIDEO", padX + 30 * unit, padY + 48 * unit);
  context.fillStyle = "rgba(219, 213, 204, 0.9)";
  context.font = `600 ${Math.round(89 * unit)}px Georgia, 'Times New Roman', serif`;
  context.letterSpacing = `${2 * unit}px`;
  context.fillText(
    projectLabel.toUpperCase(),
    padX + 26 * unit,
    padY + 164 * unit,
    designWidth - padX * 2 - 52 * unit,
  );
  context.fillStyle = "rgba(159, 41, 52, 0.82)";
  context.fillRect(padX + 30 * unit, padY + 196 * unit, 106 * unit, 5 * unit);
  context.fillStyle = "rgba(198, 191, 181, 0.7)";
  context.font = `500 ${Math.round(23 * unit)}px Arial, sans-serif`;
  context.letterSpacing = `${3 * unit}px`;
  context.fillText("EVENT INFRASTRUCTURE", padX + 30 * unit, padY + 242 * unit);
  context.font = `400 ${Math.round(17 * unit)}px Arial, sans-serif`;
  context.letterSpacing = `${2 * unit}px`;
  context.fillStyle = "rgba(185, 178, 169, 0.6)";
  context.fillText("POWERING 1,000+ OF THE MOST EXCLUSIVE EVENTS", padX + 30 * unit, padY + 282 * unit);

  const lowerY = designHeight - padY - 43 * unit;
  context.strokeStyle = "rgba(198, 191, 181, 0.26)";
  context.lineWidth = unit;
  context.beginPath();
  context.moveTo(padX + 30 * unit, lowerY - 35 * unit);
  context.lineTo(designWidth - padX - 30 * unit, lowerY - 35 * unit);
  context.stroke();
  context.fillStyle = "rgba(198, 191, 181, 0.68)";
  context.font = `500 ${Math.round(16 * unit)}px Arial, sans-serif`;
  context.letterSpacing = `${2 * unit}px`;
  context.fillText("ARC  •  2026", padX + 30 * unit, lowerY);
  context.textAlign = "right";
  context.fillText(
    `${projectLabel.toUpperCase()}  /  NO. 01`,
    designWidth - padX - 30 * unit,
    lowerY,
    designWidth - padX * 2 - 60 * unit,
  );
  context.textAlign = "left";

  let barcodeX = designWidth - padX - 190 * unit;
  const barcodeY = lowerY - 150 * unit;
  for (let i = 0; i < 38; i++) {
    const barWidth = (i % 5 === 0 ? 5 : (i % 2 === 0 ? 3 : 2)) * unit;
    const barHeight = (62 + (i % 4) * 7) * unit;
    context.fillStyle = `rgba(184, 176, 166, ${i % 3 === 0 ? 0.5 : 0.28})`;
    context.fillRect(barcodeX, barcodeY + (88 * unit - barHeight), barWidth, barHeight);
    barcodeX += barWidth + (i % 4 === 0 ? 4 : 2) * unit;
  }
  context.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function makeSpinePrintTexture(maxAnisotropy: number, projectLabel: string) {
  const width = 512;
  const height = 2048;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return new THREE.CanvasTexture(canvas);
  context.fillStyle = "#242227";
  context.fillRect(0, 0, width, height);
  context.strokeStyle = "rgba(174, 43, 56, 0.9)";
  context.lineWidth = 4;
  context.beginPath();
  context.moveTo(46, 80);
  context.lineTo(46, height - 80);
  context.moveTo(width - 46, 80);
  context.lineTo(width - 46, height - 80);
  context.stroke();
  context.strokeStyle = "rgba(205, 197, 187, 0.18)";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(78, 80);
  context.lineTo(78, height - 80);
  context.moveTo(width - 78, 80);
  context.lineTo(width - 78, height - 80);
  context.stroke();
  context.save();
  context.translate(width / 2, height / 2);
  context.rotate(-Math.PI / 2);
  context.textAlign = "center";
  context.fillStyle = "rgba(231, 224, 215, 0.98)";
  context.font = "600 118px Georgia, 'Times New Roman', serif";
  context.letterSpacing = "7px";
  context.fillText(projectLabel.toUpperCase(), 0, 18, height * 0.86);
  context.fillStyle = "rgba(193, 185, 175, 0.5)";
  context.font = "500 31px Arial, sans-serif";
  context.letterSpacing = "7px";
  context.fillText("ARC  /  HOME VIDEO", 0, 83);
  context.restore();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function makeCaseWearTexture(projectId: string, seed: number) {
  let state = seed >>> 0;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(canvas);
  ctx.fillStyle = "rgb(0, 110, 0)";
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  const line = (x: number, y: number, angle: number, length: number, alpha: number, width: number) => {
    ctx.strokeStyle = `rgba(255, 0, 0, ${alpha})`;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
    ctx.stroke();
  };
  for (let n = 0; n < 70; n++) line(random() * size, random() * size, random() * Math.PI, size * (0.008 + random() * 0.035), 0.2 + random() * 0.4, 0.5 + random() * 0.4);
  for (let n = 0; n < 4; n++) line(random() * size, random() * size, random() * Math.PI, size * (0.15 + random() * 0.25), 0.15 + random() * 0.2, 0.7);
  for (let n = 0; n < 4; n++) {
    const x = random() * size;
    const y = random() * size;
    for (let k = 0; k < 14; k++) {
      const radius = size * (0.05 + random() * 0.12);
      const start = random() * Math.PI * 2;
      ctx.strokeStyle = `rgba(255, 0, 0, ${0.1 + random() * 0.15})`;
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.arc(x, y, radius, start, start + 0.3 + random() * 0.6);
      ctx.stroke();
    }
  }
  for (let n = 0; n < 26; n++) {
    const x = random() * size;
    const y = random() * size;
    const radius = size * (0.03 + random() * 0.08);
    const blot = ctx.createRadialGradient(x, y, 0, x, y, radius);
    blot.addColorStop(0, `rgba(0, 255, 0, ${0.15 + random() * 0.2})`);
    blot.addColorStop(1, "rgba(0, 255, 0, 0)");
    ctx.fillStyle = blot;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** Independent, project-seeded alpha mask for the lid's outer front face. */
export function makePlasticScratchTexture(
  maxAnisotropy: number,
  projectId: string,
  seed: number,
  variation?: HomeJewelCaseScratchVariation,
) {
  const size = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return new THREE.CanvasTexture(canvas);

  context.lineCap = "round";
  for (const stroke of generatePlasticScratchPattern(
    projectId,
    seed,
    size,
    variation,
  )) {
    const half = stroke.length / 2;
    context.strokeStyle = `rgba(255, 255, 255, ${stroke.opacity})`;
    context.lineWidth = stroke.width;
    context.beginPath();
    context.moveTo(
      stroke.x - Math.cos(stroke.angle) * half,
      stroke.y - Math.sin(stroke.angle) * half,
    );
    context.quadraticCurveTo(
      stroke.x,
      stroke.y,
      stroke.x + Math.cos(stroke.angle + stroke.bend) * half,
      stroke.y + Math.sin(stroke.angle + stroke.bend) * half,
    );
    context.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = maxAnisotropy;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export function makeOriginalArtworkTexture(image: HTMLImageElement | null) {
  if (!image) return null;
  const texture = new THREE.Texture(image);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = PAPER_ART.textureAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function makePaperArtGeometry(
  image: HTMLImageElement | null,
  quarter: boolean,
) {
  const imageWidth = image?.naturalWidth || image?.width || 1;
  const imageHeight = image?.naturalHeight || image?.height || 1;
  const localAspect = quarter
    ? imageHeight / imageWidth
    : imageWidth / imageHeight;
  const frameWidth = D.bookletWidth;
  const frameHeight = D.bookletHeight;
  let width = frameWidth;
  let height = frameHeight;
  const frameAspect = frameWidth / frameHeight;

  // Contain each original project source inside the common RUMOR-master frame;
  // preserve full artwork and proportions without cropping or stretching.
  if (frameAspect > localAspect) {
    width = frameHeight * localAspect;
  } else {
    height = frameWidth / localAspect;
  }

  // Quarter-turn slots rotate UVs instead of resampling/rotating the JPEG.
  const geometry = new THREE.PlaneGeometry(width * MM, height * MM);
  if (quarter) {
    const position = geometry.attributes.position;
    const uv = geometry.attributes.uv;
    for (let i = 0; i < position.count; i += 1) {
      uv.setXY(
        i,
        0.5 - position.getY(i) / (height * MM),
        0.5 + position.getX(i) / (width * MM),
      );
    }
    uv.needsUpdate = true;
  }
  return geometry;
}

export function makeShadowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  if (!context) return new THREE.CanvasTexture(canvas);
  const gradient = context.createRadialGradient(128, 128, 20, 128, 128, 128);
  gradient.addColorStop(0, "rgba(0,0,0,0.36)");
  gradient.addColorStop(0.56, "rgba(0,0,0,0.17)");
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}
