"use client";

/**
 * Two small in-Canvas helpers for the deck: the texture prewarmer that signals
 * readiness, and the adaptive DPR governor.
 *
 * Split out of TapeDeck3D.tsx during Phase 6. Both call R3F hooks (useThree),
 * so they must keep being rendered inside <Canvas> — TapeDeck3D renders them in
 * the same positions as before.
 */
import { useLayoutEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

function TexturePrewarmer({
  active,
  onReady,
  hideScene = true,
}: {
  active: boolean;
  onReady: () => void;
  hideScene?: boolean;
}) {
  const get = useThree((s) => s.get);
  const queueRef = useRef<THREE.Texture[] | null>(null);
  const finishedRef = useRef(false);

  useLayoutEffect(() => {
    if (!active) return;
    // The caller activates only after every final sleeve CanvasTexture is
    // material-bound, so this traversal sees the complete render-ready set.
    finishedRef.current = false;
    const { scene, invalidate } = get();
    const set = new Set<THREE.Texture>();
    scene.traverse((obj) => {
      const mat = (obj as THREE.Mesh).material;
      if (mat) {
        for (const m of Array.isArray(mat) ? mat : [mat]) {
          for (const val of Object.values(m)) {
            if (val instanceof THREE.Texture && val.image) {
              set.add(val);
            }
          }
        }
      }
    });
    queueRef.current = [...set];
    if (hideScene) scene.visible = false;
    invalidate();
    return () => {
      if (hideScene) get().scene.visible = true;
    };
  }, [active, get, hideScene]);

  useFrame(() => {
    if (!active) return;
    const q = queueRef.current;
    if (!q || finishedRef.current) return;
    const { gl, scene, invalidate } = get();
    for (const tex of q.splice(0, 2)) {
      gl.initTexture(tex);
    }
    if (q.length) {
      invalidate();
    } else {
      finishedRef.current = true;
      scene.visible = true;
      invalidate();
      onReady();
    }
  });

  return null;
}

function AdaptiveDpr({
  high,
  onChange,
}: {
  high: boolean;
  onChange: (high: boolean) => void;
}) {
  const stats = useRef({ sum: 0, n: 0, bad: 0, good: 0 });
  useFrame(({ clock }, delta) => {
    const s = stats.current;
    if (clock.elapsedTime < 6 || document.hidden || delta > 0.25) return;
    s.sum += delta;
    s.n += 1;
    if (s.sum < 1) return;
    const fps = s.n / s.sum;
    s.sum = 0;
    s.n = 0;
    s.bad = fps < 45 ? s.bad + 1 : 0;
    s.good = fps > 57 ? s.good + 1 : 0;
    if (high && s.bad >= 2) {
      s.bad = 0;
      onChange(false);
    } else if (!high && s.good >= 5) {
      s.good = 0;
      onChange(true);
    }
  });
  return null;
}

export { TexturePrewarmer, AdaptiveDpr };
