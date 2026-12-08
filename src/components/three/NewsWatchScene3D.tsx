"use client";

/**
 * The News Watch scene: a wire globe, an equatorial band and orbiting picture
 * cards.
 *
 * Phase 6 split the 1,111-line original into cohesive modules:
 *
 *   news-watch/timeline.ts               reveal windows (T_*) and easings
 *   news-watch/types.ts                  SpinState / props / TitleArt
 *   news-watch/bandMaterial.ts           the equatorial band GLSL
 *   news-watch/WireGlobe.tsx             meridians, latitudes, drag spin
 *   news-watch/EquatorialBand.tsx        band + its painted title artwork
 *   news-watch/NewsWatchTitle.tsx        the billboarded title plate
 *   news-watch/SpherePictures.tsx        curved-card shader + picture loaders
 *   news-watch/PicturesErrorBoundary.tsx loader failure containment
 *   news-watch/NewsWatchWorld.tsx        the scene graph
 *
 * What remains here is the Canvas: dpr/frameloop/gl/camera, the pointer-event
 * adapter and the Suspense boundary. The default export is unchanged.
 */
import {useEffect, useState} from "react";
import { Canvas, events as createPointerEvents } from "@react-three/fiber";
import BentPostProcess, { BENT_CANVAS } from "@/components/three/BentPostProcess";
import { unbendPoint } from "@/lib/bend";
import { useScreenReady } from "@/lib/screen";
import { useTransitionRunning } from "@/lib/transitions";
import { NewsWatchWorld } from "./news-watch/NewsWatchWorld";
import type { NewsWatchSceneProps } from "./news-watch/types";

export type { NewsWatchSceneProps };

export default function NewsWatchScene3D(props: NewsWatchSceneProps) {
  const screenReady = useScreenReady();
  const transitionRunning = useTransitionRunning();
  const [freezeLoop, setFreezeLoop] = useState(false);

  useEffect(() => {
    if (!props.zoomed) return;
    const id = window.setTimeout(() => setFreezeLoop(true), 900);
    return () => {
      window.clearTimeout(id);
      setFreezeLoop(false);
    };
  }, [props.zoomed]);

  return (
    <Canvas
      frameloop={props.zoomed && freezeLoop ? "never" : "always"}
      flat
      dpr={[1, 1.5]}
      gl={BENT_CANVAS}
      camera={{ fov: 40, near: 0.1, far: 100, position: [0, 0, 10] }}
      events={(store) => ({
        ...createPointerEvents(store),
        compute(event, state) {
          const rect = state.gl.domElement.getBoundingClientRect();
          const flat = unbendPoint(event.clientX, event.clientY, rect);
          state.pointer.set(
            ((flat.x - rect.left) / rect.width) * 2 - 1,
            -(2 * ((flat.y - rect.top) / rect.height)) + 1,
          );
          state.raycaster.setFromCamera(state.pointer, state.camera);
        },
      })}
    >
      <BentPostProcess paused={!(screenReady && !transitionRunning)} />
      <NewsWatchWorld {...props} />
    </Canvas>
  );
}
