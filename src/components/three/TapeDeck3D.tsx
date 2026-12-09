"use client";

/**
 * The CRT home deck: the React Three Fiber canvas that hosts the cassette
 * carousel.
 *
 * Phase 6 split the 1,091-line original into cohesive modules:
 *
 *   tape-deck/types.ts          DeckProjectItem / DeckStageProps contracts
 *   tape-deck/loaders.ts        progress manager + mark preloading
 *   tape-deck/assets.ts         deduplicated cover/sleeve requests
 *   tape-deck/textures.ts       cached shadow and back-sleeve prints
 *   tape-deck/SleeveMesh.tsx    the sleeve plane
 *   tape-deck/DeckCarousel.tsx  tape placement, drag/fling physics, per-frame
 *                               drive updates
 *   tape-deck/Rig.tsx           texture prewarmer + adaptive DPR
 *
 * What remains here is the Canvas entry: dpr/frameloop/gl/camera configuration
 * and the scene composition order, which are unchanged.
 *
 * The public surface remains `default`, plus `DeckStageProps` and
 * `DeckProjectItem` re-exported below for existing importers.
 */
import { memo, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import BentPostProcess, { BENT_CANVAS } from "@/components/three/BentPostProcess";
import TapeStudioEnv from "@/components/three/TapeStudioEnv";
import { setLoadProgress } from "@/lib/screen";
import { DeckCarousel } from "./tape-deck/DeckCarousel";
import { AdaptiveDpr, TexturePrewarmer } from "./tape-deck/Rig";
import { useThreeProgress } from "./tape-deck/loaders";
import type { DeckProjectItem, DeckStageProps } from "./tape-deck/types";

export type { DeckProjectItem, DeckStageProps };

const TapeDeck3D = memo(function TapeDeck3D(props: DeckStageProps) {
  const { onReady, onLeadReady, paused = false, ...rest } = props;
  const progress = useThreeProgress();
  useEffect(() => {
    setLoadProgress(progress);
  }, [progress]);

  const maxDpr = useMemo(
    () => (window.matchMedia("(pointer: coarse)").matches ? 1.25 : 1.5),
    [],
  );
  const [dprCap, setDprCap] = useState(maxDpr);
  const [assetsReady, setAssetsReady] = useState(false);
  const [leadPresented, setLeadPresented] = useState(false);
  const handleAssetsReady = useCallback(() => setAssetsReady(true), []);
  const handleLeadPresented = useCallback(() => {
    onLeadReady?.();
    setLeadPresented(true);
  }, [onLeadReady]);
  const keepSceneVisible = !rest.entered && rest.arrivalPhase !== undefined;

  return (
    <Canvas
      dpr={[1, dprCap]}
      frameloop={paused ? "never" : "demand"}
      gl={BENT_CANVAS}
      camera={{ fov: 14, position: [0, 0, 10], near: 0.1, far: 100 }}
    >
      <AdaptiveDpr
        high={dprCap === maxDpr}
        onChange={(hi) => setDprCap(hi ? maxDpr : 1)}
      />
      <BentPostProcess />
      <TapeStudioEnv />
      <Suspense fallback={null}>
        <DeckCarousel
          {...rest}
          hidden={rest.hidden || paused}
          onAssetsReady={handleAssetsReady}
          onLeadReady={handleLeadPresented}
        />
        {/* DeckCarousel reports assetsReady only after every final sleeve
            CanvasTexture is material-bound; the prewarmer's snapshot therefore
            cannot miss artwork that is still waiting in an idle callback. */}
        <TexturePrewarmer
          active={assetsReady && leadPresented}
          onReady={onReady}
          hideScene={!keepSceneVisible}
        />
      </Suspense>
    </Canvas>
  );
});

export default TapeDeck3D;
