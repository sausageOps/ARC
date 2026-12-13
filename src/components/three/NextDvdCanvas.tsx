"use client";

import { Suspense, useEffect, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import DvdCase, { DVD_CASE_DIMENSIONS } from "@/components/three/tape-deck/DvdCase";
import type { TapeDrive } from "@/components/three/ClearTape";
import TapeStudioEnv from "@/components/three/TapeStudioEnv";
import { dvdNextProjectPeekDistance, advanceDvdPeek } from "@/lib/dvd-peek";

const PROJECT_PEEK_DISTANCE = dvdNextProjectPeekDistance(
  DVD_CASE_DIMENSIONS.height,
  60,
);

function NextCaseRig({
  image,
  title,
  discipline,
  hovered,
  fitScale,
}: {
  image: HTMLImageElement;
  title: string;
  discipline?: string;
  hovered: boolean;
  fitScale: number;
}) {
  const driveRef = useRef<TapeDrive>({ speed: 0, out: 0, lit: 1 });
  const invalidate = useThree((state) => state.invalidate);
  const { size, camera } = useThree();

  useEffect(() => invalidate(), [hovered, invalidate]);

  useFrame((_, delta) => {
    const drive = driveRef.current;
    const target = hovered ? 1 : 0;
    const next = advanceDvdPeek(drive.out, target, delta, false);
    if (next !== drive.out) {
      drive.out = next;
      invalidate();
    }
  });

  useEffect(() => {
    const zoom = size.height / 2;
    if (camera instanceof THREE.OrthographicCamera && camera.zoom !== zoom) {
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
      invalidate();
    }
  }, [camera, invalidate, size.height]);

  return (
    <group scale={0.01 * fitScale} rotation-z={Math.PI / 2}>
      <DvdCase
        image={image}
        title={title}
        discipline={discipline}
        drive={driveRef.current}
        sourceReady
        peekAxis="right"
        horizontalPeekDistance={PROJECT_PEEK_DISTANCE}
        onPrepared={() => invalidate()}
      />
    </group>
  );
}

export default function NextDvdCanvas({
  image,
  title,
  discipline,
  hovered,
  fitScale,
}: {
  image: HTMLImageElement;
  title: string;
  discipline?: string;
  hovered: boolean;
  fitScale: number;
}) {
  return (
    <Canvas
      className="pj-next-dvd-canvas"
      frameloop="demand"
      resize={{ offsetSize: true }}
      orthographic
      dpr={[1, 1.5]}
      gl={{ antialias: true, alpha: true }}
      camera={{ position: [0, 0, 10], near: 0.1, far: 100 }}
    >
      <TapeStudioEnv />
      <Suspense fallback={null}>
        <NextCaseRig
          image={image}
          title={title}
          discipline={discipline}
          hovered={hovered}
          fitScale={fitScale}
        />
      </Suspense>
    </Canvas>
  );
}
