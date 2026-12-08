"use client";

import { useCallback, useEffect, useRef, type RefObject } from "react";

export const K = 0.16;

let filterSeq = 0;
let sharedDefs: SVGDefsElement | null = null;
const SVG_NS = "http://www.w3.org/2000/svg";

export function canBend(): boolean {
  if (typeof navigator === "undefined" || typeof window === "undefined") return false;
  const ua = navigator.userAgent;
  const isPureSafari =
    /safari/i.test(ua) && !/chrome|chromium|crios|fxios|edg|android/i.test(ua);
  return !isPureSafari && !window.matchMedia("(pointer: coarse)").matches;
}

export function bendPoint(
  clientX: number,
  clientY: number,
  rect: DOMRect,
): { x: number; y: number } {
  const hw = rect.width / 2;
  const hh = rect.height / 2;
  const nx = (clientX - rect.left - hw) / hw;
  const ny = (clientY - rect.top - hh) / hh;
  let sx = nx;
  let sy = ny;
  for (let i = 0; i < 5; i++) {
    sx = nx / (1 + K * sy * sy);
    sy = ny / (1 + K * sx * sx);
  }
  return { x: rect.left + hw + sx * hw, y: rect.top + hh + sy * hh };
}

export function unbendPoint(
  clientX: number,
  clientY: number,
  rect: DOMRect,
): { x: number; y: number } {
  const hw = rect.width / 2;
  const hh = rect.height / 2;
  const nx = (clientX - rect.left - hw) / hw;
  const ny = (clientY - rect.top - hh) / hh;
  return {
    x: rect.left + hw + nx * (1 + K * ny * ny) * hw,
    y: rect.top + hh + ny * (1 + K * nx * nx) * hh,
  };
}

function getSharedSvgDefs(): SVGDefsElement {
  if (sharedDefs?.isConnected) return sharedDefs;
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  svg.style.position = "absolute";
  sharedDefs = document.createElementNS(SVG_NS, "defs");
  svg.appendChild(sharedDefs);
  document.body.appendChild(svg);
  return sharedDefs;
}

function buildDisplacementDataUrl(w: number, h: number, maxScale: number): string {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(128, 128);
  for (let row = 0; row < 128; row++) {
    const py = ((row + 0.5) / 128) * 2 - 1;
    for (let col = 0; col < 128; col++) {
      const px = ((col + 0.5) / 128) * 2 - 1;
      const dx = K * px * py * py * (w / 2);
      const dy = K * py * px * px * (h / 2);
      const idx = (row * 128 + col) * 4;
      img.data[idx] = Math.round((0.5 + dx / maxScale) * 255);
      img.data[idx + 1] = Math.round((0.5 + dy / maxScale) * 255);
      img.data[idx + 2] = 128;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL();
}

export function useBend(ref: RefObject<HTMLElement | null>): (amount: number) => void {
  const amountRef = useRef(1);
  const applyRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !canBend()) return;

    const filterId = `crt-bend-${++filterSeq}`;
    const filter = document.createElementNS(SVG_NS, "filter");
    filter.id = filterId;
    filter.setAttribute("x", "0");
    filter.setAttribute("y", "0");
    filter.setAttribute("width", "1");
    filter.setAttribute("height", "1");
    filter.setAttribute("primitiveUnits", "userSpaceOnUse");
    filter.setAttribute("color-interpolation-filters", "sRGB");

    const feImage = document.createElementNS(SVG_NS, "feImage");
    feImage.setAttribute("preserveAspectRatio", "none");
    feImage.setAttribute("result", "map");

    const feDisplacement = document.createElementNS(SVG_NS, "feDisplacementMap");
    feDisplacement.setAttribute("in", "SourceGraphic");
    feDisplacement.setAttribute("in2", "map");
    feDisplacement.setAttribute("xChannelSelector", "R");
    feDisplacement.setAttribute("yChannelSelector", "G");

    filter.append(feImage, feDisplacement);
    getSharedSvgDefs().appendChild(filter);

    let lastSize = "";
    let scaleMax = 0;

    const syncFilter = () => {
      feDisplacement.setAttribute("scale", String(scaleMax * amountRef.current));
      el.style.filter = amountRef.current > 0.001 ? `url(#${filterId})` : "";
    };
    applyRef.current = syncFilter;

    const rebuild = () => {
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      if (!w || !h || `${w}x${h}` === lastSize) return;
      lastSize = `${w}x${h}`;
      const maxDisp = K * Math.max(w, h);
      feImage.setAttribute("x", "0");
      feImage.setAttribute("y", "0");
      feImage.setAttribute("width", String(w));
      feImage.setAttribute("height", String(h));
      feImage.setAttribute("href", buildDisplacementDataUrl(w, h, maxDisp));
      scaleMax = maxDisp;
      syncFilter();
    };

    rebuild();
    const ro = new ResizeObserver(rebuild);
    ro.observe(el);

    return () => {
      ro.disconnect();
      applyRef.current = null;
      filter.remove();
      el.style.filter = "";
    };
  }, [ref]);

  return useCallback((amount: number) => {
    amountRef.current = amount;
    applyRef.current?.();
  }, []);
}
