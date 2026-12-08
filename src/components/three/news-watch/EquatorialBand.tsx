"use client";

/**
 * The equatorial band and its painted title artwork.
 *
 * Split out of NewsWatchScene3D.tsx during Phase 6. The canvas title painting is
 * unchanged; it stays here because the artwork only exists to be mapped onto
 * this band.
 */
import {useEffect, useMemo, useRef, type MutableRefObject} from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { makeBandMaterial } from "./bandMaterial";
import {T_BEND, T_GLOW_IN, T_ORBIT, T_RISE, T_TRAIL_FADE, TRAIL_COLORS, easeInOutCubic, easeOutCubic, window01} from "./timeline";
import type { SpinState, TitleArt } from "./types";

function EquatorialBand({
  art,
  globe,
  clock,
  spin,
}: {
  art: TitleArt;
  globe: number;
  clock: MutableRefObject<number | null>;
  spin: MutableRefObject<SpinState>;
}) {
  const viewport = useThree((s) => s.viewport);
  const w = (1.92 * globe) / art.textShare;
  const h = w / art.aspect;
  const ringR = 1.08 * globe;
  const copies = Math.max(
    1,
    Math.floor((2 * Math.PI) / (((w * art.textShare) / ringR) * 1.12)),
  );
  const angleStep = (2 * Math.PI) / copies;

  const geo = useMemo(() => new THREE.PlaneGeometry(w, h, 96, 1), [w, h]);
  const mainMat = useMemo(() => makeBandMaterial(art.map, "#ffffff"), [art]);
  const glowMat = useMemo(() => makeBandMaterial(art.glow, "#fff6e6", true), [art]);
  const trailMats = useMemo(
    () => TRAIL_COLORS.map((c) => makeBandMaterial(art.map, c)),
    [art],
  );
  const copyMat = useMemo(() => makeBandMaterial(art.map, "#ffffff"), [art]);
  const copyGlowMat = useMemo(() => makeBandMaterial(art.glow, "#fff6e6", true), [art]);
  const allMats = useMemo(
    () => [mainMat, glowMat, ...trailMats, copyMat, copyGlowMat],
    [mainMat, glowMat, trailMats, copyMat, copyGlowMat],
  );

  useEffect(
    () => () => {
      geo.dispose();
      allMats.forEach((m) => m.dispose());
    },
    [geo, allMats],
  );

  const groupRef = useRef<THREE.Group | null>(null);
  const meshRefs = useRef<(THREE.Mesh | null)[]>([]);
  const orbitAngleRef = useRef(0);
  const quats = useMemo(
    () => ({
      cancel: new THREE.Quaternion(),
      orbit: new THREE.Quaternion(),
      up: new THREE.Vector3(0, 1, 0),
    }),
    [],
  );

  useFrame((_, rawDelta) => {
    const t = clock.current ?? 0;
    const dt = Math.min(rawDelta, 0.1);
    const riseAt = (delay: number) => {
      const k = 1 - Math.pow(1 - window01(t - delay, T_RISE), 4);
      return {
        y: -(0.4 * viewport.height) * (1 - k),
        s: 0.04 + 0.96 * k,
        tilt: -0.5 * (1 - k),
      };
    };

    const bend = easeInOutCubic(window01(t, T_BEND));
    for (const m of allMats) {
      m.uniforms.uBend.value = bend;
      m.uniforms.uRadius.value = ringR;
      m.uniforms.uBack.value = 0.2 * bend;
    }

    const glowAmt = 0.55 * window01(t, T_GLOW_IN) * (1 - 0.35 * bend);
    const copyAmt = window01(t, [T_BEND[0] + 0.5, T_BEND[1] + 0.2]);
    mainMat.uniforms.uOpacity.value = window01(t, [0, 0.45]);
    glowMat.uniforms.uOpacity.value = glowAmt;
    copyMat.uniforms.uOpacity.value = copyAmt;
    copyGlowMat.uniforms.uOpacity.value = glowAmt * copyAmt;

    const trailFade = 1 - window01(t, T_TRAIL_FADE);
    trailMats.forEach((m, idx) => {
      m.uniforms.uOpacity.value =
        0.85 *
        (1 - idx / (TRAIL_COLORS.length + 1)) *
        trailFade *
        window01(t - 0.035 * idx, [0.05, 0.4]);
    });

    const mainPose = riseAt(0);
    meshRefs.current.forEach((mesh, idx) => {
      if (!mesh) return;
      const pose = idx < 2 ? mainPose : riseAt((idx - 1) * 0.035);
      mesh.position.set(0, pose.y, 0);
      mesh.scale.setScalar(pose.s);
      mesh.rotation.x = pose.tilt;
      mesh.renderOrder = idx < 2 ? 10 - idx : 1;
    });

    const grp = groupRef.current;
    const parent = grp?.parent;
    if (grp && parent) {
      orbitAngleRef.current -=
        0.22 *
        spin.current.dir *
        spin.current.rest *
        easeOutCubic(window01(t, T_ORBIT)) *
        dt *
        spin.current.slow;
      quats.cancel.copy(parent.quaternion).invert();
      quats.orbit.setFromAxisAngle(quats.up, orbitAngleRef.current);
      grp.quaternion.slerpQuaternions(quats.cancel, quats.orbit, bend);
    }
  });

  return (
    <group ref={groupRef}>
      {[mainMat, glowMat, ...trailMats].map((m, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            meshRefs.current[idx] = el;
          }}
          geometry={geo}
          material={m}
        />
      ))}
      {Array.from({ length: copies - 1 }, (_, idx) => (
        <group key={`c${idx}`} rotation={[0, (idx + 1) * angleStep, 0]}>
          <mesh geometry={geo} material={copyMat} renderOrder={8} />
          <mesh geometry={geo} material={copyGlowMat} renderOrder={7} />
        </group>
      ))}
    </group>
  );
}

export { EquatorialBand };
