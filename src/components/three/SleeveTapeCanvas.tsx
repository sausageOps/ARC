"use client";

import { Suspense, useEffect, useRef } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import * as THREE from "three";
import ClearTape, { type TapeDrive } from "@/components/three/ClearTape";
import { SafeTextureLoader } from "@/components/three/SafeLoaders";
import TapeStudioEnv from "@/components/three/TapeStudioEnv";
import { TAPE } from "@/lib/tape-dims";

const UNIT_HEIGHT = (TAPE.w + 12) * 0.01;

function CassetteRig({ out, portrait }: { out: boolean; portrait: string }) {
  const tex = useLoader(SafeTextureLoader, portrait);
  const groupRef = useRef<THREE.Group | null>(null);
  const driveRef = useRef<TapeDrive>({ speed: 0, out: 0, lit: 1 });
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => {
    invalidate();
  }, [out, invalidate]);

  useFrame(({ camera, size, invalidate: inv }, delta) => {
    const zoom = size.height / UNIT_HEIGHT;
    if (camera.zoom !== zoom) {
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
    }
    const dt = Math.min(delta, 0.1);
    const drive = driveRef.current;
    drive.speed = THREE.MathUtils.damp(drive.speed, out ? 55 : 0, 3, dt);
    const grp = groupRef.current;
    if (!grp) return;
    const targetRot = out ? -0.32 : 0;
    grp.rotation.y = THREE.MathUtils.damp(grp.rotation.y, targetRot, 5, dt);
    const moving =
      Math.abs(drive.speed) > 0.01 || Math.abs(grp.rotation.y - targetRot) > 0.001;
    if (!out && !moving) {
      drive.speed = 0;
      grp.rotation.y = targetRot;
    }
    if (out || moving) inv();
  });

  return (
    <group ref={groupRef} scale={0.01}>
      <group rotation-z={Math.PI / 2}>
        <ClearTape
          image={tex}
          focus={{ x: 0.5, y: 0.35 }}
          index={3}
          progress={0.4}
          quarter={true}
          drive={driveRef.current}
        />
      </group>
    </group>
  );
}

export default function SleeveTapeCanvas({
  out,
  portrait,
}: {
  out: boolean;
  portrait: string;
}) {
  return (
    <Canvas
      frameloop="demand"
      resize={{ offsetSize: true }}
      orthographic
      dpr={[1, 1.5]}
      gl={{ antialias: true, alpha: true }}
      camera={{ position: [0, 0, 10], near: 0.1, far: 100 }}
    >
      <TapeStudioEnv />
      <Suspense fallback={null}>
        <CassetteRig out={out} portrait={portrait} />
      </Suspense>
    </Canvas>
  );
}
