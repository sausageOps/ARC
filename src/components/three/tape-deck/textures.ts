"use client";

/**
 * Cached canvas textures for the deck: the contact shadow and the back sleeve
 * print.
 *
 * Split out of TapeDeck3D.tsx during Phase 6. Both module-level caches
 * (cachedShadowTex / cachedBackTex / cachedShadowGeo) live here with their
 * readers, so each texture is painted once and shared by every deck instance.
 */
import * as THREE from "three";
import { CASE } from "@/lib/tape-dims";
import { drawWear } from "@/lib/wear";

let cachedShadowTex: THREE.CanvasTexture | null = null;
let cachedBackTex: THREE.CanvasTexture | null = null;
let cachedShadowGeo: THREE.PlaneGeometry | null = null;

function getShadowTexture(): THREE.CanvasTexture {
  if (cachedShadowTex) return cachedShadowTex;
  const scale = 256 / (CASE.w + 52);
  const ch = Math.round((CASE.h + 52) * scale);
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = ch;
  const ctx = canvas.getContext("2d")!;
  const rw = CASE.w * scale;
  const rh = CASE.h * scale;
  ctx.shadowColor = "#000";
  ctx.shadowBlur = 26 * scale * 0.9;
  ctx.shadowOffsetX = 512;
  ctx.fillStyle = "#000";
  ctx.fillRect((256 - rw) / 2 - 512, (ch - rh) / 2, rw, rh);
  cachedShadowTex = new THREE.CanvasTexture(canvas);
  return cachedShadowTex;
}

function getBackSleeveTexture(): THREE.CanvasTexture {
  if (cachedBackTex) return cachedBackTex;
  const canvas = document.createElement("canvas");
  canvas.width = 700;
  canvas.height = Math.round((700 * CASE.h) / CASE.w);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#121212";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawWear(ctx, canvas.width, canvas.height, 777);
  cachedBackTex = new THREE.CanvasTexture(canvas);
  cachedBackTex.colorSpace = THREE.SRGBColorSpace;
  return cachedBackTex;
}



/**
 * The contact-shadow plane geometry, created once and shared.
 * Same laziness as before: it is only built when a sleeve first needs it.
 */
export function getShadowGeo(): THREE.PlaneGeometry {
  if (!cachedShadowGeo) {
    cachedShadowGeo = new THREE.PlaneGeometry(CASE.w + 52, CASE.h + 52);
  }
  return cachedShadowGeo;
}

export { getShadowTexture, getBackSleeveTexture };
