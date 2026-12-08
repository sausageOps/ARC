"use client";

/**
 * The in-Canvas scene graph: lights, globe, band, title and pictures, plus the
 * drag/spin state that ties them together.
 *
 * Split out of NewsWatchScene3D.tsx during Phase 6, moved verbatim. It stays
 * inside <Canvas> (it renders useFrame consumers and reads the R3F store).
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useThree } from "@react-three/fiber";
import { useScreenReady } from "@/lib/screen";
import { useTransitionRunning } from "@/lib/transitions";
import { NewsWatchTitle } from "./NewsWatchTitle";
import { PicturesErrorBoundary } from "./PicturesErrorBoundary";
import {LoadedPictures} from "./SpherePictures";
import { WireGlobe } from "./WireGlobe";
import { DRAG_SENS } from "./timeline";
import type { NewsWatchSceneProps, SpinState } from "./types";

function NewsWatchWorld(props: NewsWatchSceneProps) {
  const screenReady = useScreenReady();
  const transitionRunning = useTransitionRunning();
  const active = screenReady && !transitionRunning;
  const viewport = useThree((s) => s.viewport);
  const gl = useThree((s) => s.gl);
  const radius = Math.min(0.319 * viewport.height, 0.2 * viewport.width);
  const clockRef = useRef<number | null>(null);
  const reduced = useMemo(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );

  const spinRef = useRef<SpinState>({
    yaw: 0,
    pitch: 0,
    vYaw: 0,
    vPitch: 0,
    slow: 1,
    hovered: false,
    dragging: false,
    settled: 0,
    dir: 1,
    rest: reduced ? 0 : 1,
  });

  useFrame((_, delta) => {
    if (active) {
      clockRef.current = reduced ? 100 : (clockRef.current ?? 0) + Math.min(delta, 0.1);
    }
  });

  const zoomedRef = useRef(props.zoomed);
  useEffect(() => {
    zoomedRef.current = props.zoomed;
  }, [props.zoomed]);

  useEffect(() => {
    if (!gl.domElement.parentElement) return;
    const sp = spinRef.current;
    let dragPt: { x: number; y: number } | null = null;

    const onWheel = (e: WheelEvent) => {
      if (zoomedRef.current || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      const d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (d) {
        sp.dir = Math.sign(d);
        sp.vYaw += (e.deltaMode === 1 ? 16 * d : d) * 0.004;
      }
    };

    const onDown = (e: PointerEvent) => {
      if (
        zoomedRef.current ||
        e.button > 0 ||
        (e.target instanceof Element &&
          e.target.closest("a, button, [role='dialog']"))
      ) {
        return;
      }
      dragPt = { x: e.clientX, y: e.clientY };
      sp.dragging = true;
    };

    const onMove = (e: PointerEvent) => {
      if (!dragPt) return;
      sp.vYaw += (e.clientX - dragPt.x) * DRAG_SENS;
      sp.vPitch += (e.clientY - dragPt.y) * DRAG_SENS;
      dragPt = { x: e.clientX, y: e.clientY };
    };

    const onUp = () => {
      dragPt = null;
      sp.dragging = false;
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [gl]);

  useFrame((_, rawDelta) => {
    if (zoomedRef.current) return;
    const sp = spinRef.current;
    const dt = Math.min(rawDelta, 0.1);
    const decay = Math.pow(0.92, 60 * dt);
    const rate = sp.dragging ? 1 : sp.slow;
    sp.vYaw = Math.max(-3, Math.min(3, sp.vYaw * decay));
    sp.vPitch *= decay;
    sp.slow += ((sp.hovered ? 0.35 : 1) - sp.slow) * (1 - Math.pow(0.88, 60 * dt));
    const flip = Math.cos(sp.pitch) < 0 ? -1 : 1;
    sp.yaw += (sp.vYaw + 0.08 * sp.dir * sp.rest) * dt * rate * flip;
    sp.pitch += sp.vPitch * dt * rate;
    if (sp.pitch > Math.PI) sp.pitch -= 2 * Math.PI;
    else if (sp.pitch < -Math.PI) sp.pitch += 2 * Math.PI;
    const quiet = !sp.dragging && Math.abs(sp.vPitch) < 0.05;
    sp.settled = quiet ? sp.settled + dt : 0;
    if (sp.settled > 0.8) sp.pitch *= Math.exp(-3 * dt);
  });

  return (
    <>
      <WireGlobe radius={radius} clock={clockRef} spin={spinRef}>
        <NewsWatchTitle globe={radius} clock={clockRef} spin={spinRef} />
      </WireGlobe>
      <PicturesErrorBoundary>
        {props.pictures.length > 0 && (
          <LoadedPictures
            {...props}
            globe={radius}
            clock={clockRef}
            spin={spinRef}
          />
        )}
      </PicturesErrorBoundary>
    </>
  );
}

export { NewsWatchWorld };
