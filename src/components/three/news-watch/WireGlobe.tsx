"use client";

/**
 * The wireframe globe: meridians, latitudes, drag spin and the orbit reveal.
 *
 * Split out of NewsWatchScene3D.tsx during Phase 6. Still an in-Canvas
 * component (useFrame), moved verbatim.
 */
import {
  useEffect,
  useMemo,
  useRef,
  type MutableRefObject,
  type ReactNode,
} from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {LATITUDE_DEGS, T_FLARE, T_LATITUDES, T_MERIDIANS, clamp01, easeInOutCubic, easeOutCubic, invertEaseInOut, linePulse, window01} from "./timeline";
import type { SpinState } from "./types";

function WireGlobe({
  radius,
  clock,
  spin,
  children,
}: {
  radius: number;
  clock: MutableRefObject<number | null>;
  spin: MutableRefObject<SpinState>;
  children: ReactNode;
}) {
  const outerRef = useRef<THREE.Group | null>(null);
  const sphereRef = useRef<THREE.Group | null>(null);
  const brushRefs = useRef<(THREE.LineLoop | null)[]>([]);
  const sweepRefs = useRef<(THREE.Group | null)[]>([]);
  const flareRef = useRef<THREE.Sprite | null>(null);

  const { great, ring, axis } = useMemo(() => {
    const gp: number[] = [];
    const rp: number[] = [];
    for (let i = 0; i < 128; i++) {
      const a = (i / 128) * Math.PI * 2;
      gp.push(Math.sin(a), Math.cos(a), 0);
      rp.push(Math.cos(a), 0, Math.sin(a));
    }
    return {
      great: new THREE.BufferGeometry().setAttribute(
        "position",
        new THREE.Float32BufferAttribute(gp, 3),
      ),
      ring: new THREE.BufferGeometry().setAttribute(
        "position",
        new THREE.Float32BufferAttribute(rp, 3),
      ),
      axis: new THREE.BufferGeometry().setAttribute(
        "position",
        new THREE.Float32BufferAttribute([0, -1.08, 0, 0, 1.08, 0], 3),
      ),
    };
  }, []);

  const mats = useMemo(() => {
    const makeLine = (additive = false, color = "#ffffff") =>
      new THREE.LineBasicMaterial({
        color,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        toneMapped: false,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      });

    const flareCanvas = document.createElement("canvas");
    flareCanvas.width = 256;
    flareCanvas.height = 256;
    const ctx = flareCanvas.getContext("2d")!;
    const rg = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    rg.addColorStop(0, "rgba(255,255,255,1)");
    rg.addColorStop(0.12, "rgba(255,248,235,0.55)");
    rg.addColorStop(0.45, "rgba(255,240,220,0.08)");
    rg.addColorStop(1, "rgba(255,240,220,0)");
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, 256, 256);
    ctx.globalCompositeOperation = "lighter";
    for (const [thickness, halfLen, alpha] of [
      [2, 128, 0.9],
      [6, 76.8, 0.35],
    ]) {
      const lg = ctx.createLinearGradient(0, 128, 256, 128);
      lg.addColorStop(0, "rgba(255,255,255,0)");
      lg.addColorStop(0.5, `rgba(255,255,255,${alpha})`);
      lg.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = lg;
      ctx.fillRect(128 - halfLen, 128 - thickness / 2, 2 * halfLen, thickness);
      ctx.save();
      ctx.translate(128, 128);
      ctx.rotate(Math.PI / 2);
      ctx.translate(-128, -128);
      ctx.fillRect(128 - halfLen, 128 - thickness / 2, 2 * halfLen, thickness);
      ctx.restore();
    }
    const flareTex = new THREE.CanvasTexture(flareCanvas);
    flareTex.colorSpace = THREE.SRGBColorSpace;

    return {
      meridians: Array.from({ length: 12 }, () => makeLine()),
      latitudes: LATITUDE_DEGS.map(() => makeLine()),
      brush: Array.from({ length: 6 }, () => makeLine(true)),
      sweep: Array.from({ length: 6 }, () => makeLine(true)),
      beam: makeLine(true, "#cfe9ff"),
      flare: new THREE.SpriteMaterial({
        map: flareTex,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        blending: THREE.AdditiveBlending,
        opacity: 0,
      }),
    };
  }, []);

  useEffect(
    () => () => {
      [great, ring, axis].forEach((g) => g.dispose());
      [
        ...mats.meridians,
        ...mats.latitudes,
        ...mats.brush,
        ...mats.sweep,
        mats.beam,
      ].forEach((m) => m.dispose());
      mats.flare.map?.dispose();
      mats.flare.dispose();
    },
    [great, ring, axis, mats],
  );

  useFrame(() => {
    const t = clock.current ?? 0;
    const fl = window01(t, T_FLARE);
    mats.flare.opacity = (fl < 1 ? 1 : 0) * Math.sin(Math.PI * fl);
    flareRef.current?.scale.setScalar(0.25 + 0.9 * easeOutCubic(fl));

    const mProg = window01(t, T_MERIDIANS);
    const mSweep = easeInOutCubic(clamp01((mProg - 0.15) / 0.85));
    const mOn = mProg > 0 && mProg < 1 ? 1 : 0;
    brushRefs.current.forEach((b, idx) => {
      if (!b) return;
      b.rotation.y = Math.PI / 2 + mSweep * Math.PI - 0.05 * idx * Math.min(1, 8 * mSweep);
      b.scale.setScalar(easeOutCubic(clamp01(mProg / 0.25)));
      mats.brush[idx].opacity = mOn * Math.pow(1 - idx / 6, 1.6);
    });
    mats.beam.opacity = 0.9 * Math.sin(Math.PI * clamp01((mProg - 0.1) / 0.9));

    const mSpan = T_MERIDIANS[1] - T_MERIDIANS[0];
    mats.meridians.forEach((m, idx) => {
      m.opacity = linePulse(
        t,
        T_MERIDIANS[0] +
          mSpan * (0.15 + 0.85 * invertEaseInOut(idx / 12)) +
          (idx === 0 ? 0.1 * mSpan : 0),
      );
    });

    const lProg = window01(t, T_LATITUDES);
    const lY = 1 - 2 * easeInOutCubic(lProg);
    const lOn = lProg > 0 && lProg < 1 ? 1 : 0;
    sweepRefs.current.forEach((sw, idx) => {
      if (!sw) return;
      const py = Math.min(1, lY + 0.025 * idx);
      sw.position.y = py;
      const rScale = Math.sqrt(Math.max(0, 1 - py * py));
      sw.scale.set(rScale, 1, rScale);
      mats.sweep[idx].opacity = lOn * Math.pow(1 - idx / 6, 1.6);
    });

    const lSpan = T_LATITUDES[1] - T_LATITUDES[0];
    mats.latitudes.forEach((m, idx) => {
      const sinLat = Math.sin(THREE.MathUtils.degToRad(LATITUDE_DEGS[idx]));
      m.opacity = linePulse(
        t,
        T_LATITUDES[0] + lSpan * invertEaseInOut((1 - sinLat) / 2),
      );
    });

    sphereRef.current?.scale.setScalar(radius);
    outerRef.current?.rotation.set(0.14 + spin.current.pitch, -spin.current.yaw, 0);
  });

  return (
    <group ref={outerRef}>
      <group ref={sphereRef}>
        {mats.meridians.map((m, i) => (
          <lineLoop
            key={`m${i}`}
            geometry={great}
            material={m}
            rotation={[0, Math.PI / 2 + (i * Math.PI) / 12, 0]}
          />
        ))}
        {LATITUDE_DEGS.map((deg, i) => {
          const rad = THREE.MathUtils.degToRad(deg);
          return (
            <group
              key={`l${i}`}
              position={[0, Math.sin(rad), 0]}
              scale={[Math.cos(rad), 1, Math.cos(rad)]}
            >
              <lineLoop geometry={ring} material={mats.latitudes[i]} />
            </group>
          );
        })}
        {mats.brush.map((m, i) => (
          <lineLoop
            key={`b${i}`}
            ref={(el) => {
              brushRefs.current[i] = el;
            }}
            geometry={great}
            material={m}
          />
        ))}
        {mats.sweep.map((m, i) => (
          <group
            key={`s${i}`}
            ref={(el) => {
              sweepRefs.current[i] = el;
            }}
          >
            <lineLoop geometry={ring} material={m} />
          </group>
        ))}
        <lineSegments geometry={axis} material={mats.beam} />
        <sprite ref={flareRef} material={mats.flare} />
      </group>
      {children}
    </group>
  );
}

export { WireGlobe };
