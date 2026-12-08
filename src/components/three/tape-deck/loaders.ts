"use client";

/**
 * Deck progress plumbing and mark (image) preloading.
 *
 * Split out of TapeDeck3D.tsx during Phase 6. This module owns the three
 * module-level progress variables (mgrProgress / mgrBaseline / mgrBound) and
 * the markCache map, so there is exactly one progress manager and exactly one
 * deduplicating image cache for the whole app — same as before the split.
 */
import { useSyncExternalStore } from "react";
import * as THREE from "three";

// Track THREE.DefaultLoadingManager progress
let mgrProgress = 0;
let mgrBaseline = 0;
const mgrSubs = new Set<() => void>();
let mgrBound = false;

function ensureManagerBound() {
  if (mgrBound || typeof window === "undefined") return;
  mgrBound = true;
  const notify = () => mgrSubs.forEach((fn) => fn());
  THREE.DefaultLoadingManager.onStart = (_url, loaded, total) => {
    mgrProgress = ((loaded - mgrBaseline) / Math.max(1, total - mgrBaseline)) * 100;
    notify();
  };
  THREE.DefaultLoadingManager.onProgress = (_url, loaded, total) => {
    if (loaded === total) mgrBaseline = total;
    mgrProgress =
      ((loaded - mgrBaseline) / Math.max(1, total - mgrBaseline)) * 100 || 100;
    notify();
  };
}

function useThreeProgress(): number {
  ensureManagerBound();
  return useSyncExternalStore(
    (cb) => {
      mgrSubs.add(cb);
      return () => {
        mgrSubs.delete(cb);
      };
    },
    () => mgrProgress,
    () => 0,
  );
}

const markCache = new Map<string, Promise<HTMLImageElement | null>>();

function loadMark(src: string): Promise<HTMLImageElement | null> {
  let p = markCache.get(src);
  if (!p) {
    p = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
    markCache.set(src, p);
  }
  return p;
}

async function loadAllMarks() {
  const [, arc, vhs, mpa] = await Promise.all([
    document.fonts?.ready,
    loadMark("/about/arc-mark.svg"),
    loadMark("/about/vhs-logo.svg"),
    loadMark("/about/mpa.svg"),
  ]);
  return { arc, vhs, mpa };
}

export { ensureManagerBound, useThreeProgress, loadMark, loadAllMarks };
