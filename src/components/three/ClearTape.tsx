"use client";

/**
 * A single clear cassette, rendered from the shared cached mesh graph.
 *
 * Phase 6 split the 1,253-line original into cohesive modules:
 *
 *   clear-tape/geometry.ts   shape + BufferGeometry maths (pure)
 *   clear-tape/textures.ts   canvas-painted maps and the credit sticker
 *                            (owns all four texture caches)
 *   clear-tape/cassette.ts   the cached mesh graph and material set
 *
 * What remains here is the React Three Fiber component: the ribbon memo, the
 * idle-scheduled sticker build, useFrame and the reel/group refs. Those must
 * stay inside the Canvas tree, so they were not moved.
 */
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { whenIdle } from "@/components/three/SafeLoaders";
import { CARD, PEEK, TAPE } from "@/lib/tape-dims";
import { getCassetteCore, getOuterMats } from "./clear-tape/cassette";
import { buildTapeRibbonGeometry, packRadius } from "./clear-tape/geometry";
import { stickerTexture } from "./clear-tape/textures";

export interface TapeDrive {
  speed: number;
  out: number;
  lit: number;
}


const ClearTape = memo(function ClearTape({
  image,
  focus,
  index,
  progress,
  quarter = false,
  drive,
  priority = 0,
  lite = false,
}: {
  image: THREE.Texture;
  focus?: { x: number; y: number } | null;
  index: number;
  progress: number;
  quarter?: boolean;
  drive: TapeDrive;
  priority?: number;
  lite?: boolean;
}) {
  const { geo, mat } = getCassetteCore();
  const outer = getOuterMats();
  const reelsRef = useRef<(THREE.Group | null)[]>([]);

  const rSupply = packRadius(1 - progress);
  const rTakeup = packRadius(progress);

  const ribbonGeo = useMemo(
    () => buildTapeRibbonGeometry(rSupply, rTakeup),
    [rSupply, rTakeup],
  );
  useEffect(() => () => ribbonGeo.dispose(), [ribbonGeo]);

  const [sticker, setSticker] = useState<{
    map: THREE.CanvasTexture;
    normal: THREE.CanvasTexture;
  } | null>(null);

  const fx = focus?.x;
  const fy = focus?.y;

  useEffect(() => {
    if (lite || !image?.image) return;
    let built: { map: THREE.CanvasTexture; normal: THREE.CanvasTexture } | null = null;
    const cancel = whenIdle(priority, () => {
      built = stickerTexture({
        image: image.image as HTMLImageElement,
        focus: fx === undefined || fy === undefined ? undefined : { x: fx, y: fy },
        index,
        quarter,
        w: CARD.w,
        h: CARD.h,
      });
      setSticker(built);
    });
    return () => {
      cancel();
      built?.map.dispose();
      built?.normal.dispose();
    };
  }, [image, fx, fy, index, quarter, priority, lite]);

  const groupRef = useRef<THREE.Group | null>(null);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const radii = [rSupply, rTakeup];
    reelsRef.current.forEach((rg, idx) => {
      if (rg) rg.rotation.z -= (drive.speed / radii[idx]) * dt;
    });

    const grp = groupRef.current;
    if (grp) {
      const e = drive.out;
      const eased = e < 0.5 ? 2 * e * e : 1 - (-2 * e + 2) ** 2 / 2;
      const slide = (eased * (quarter ? PEEK.quarter : PEEK.wide)) / 2;
      grp.position.set(quarter ? slide : 0, quarter ? 0 : slide, 0);
      grp.visible = !lite || drive.out > 5e-4;
    }
  });

  const showInternals = !lite || quarter;
  const showFullDetail = !lite;

  return (
    <group ref={groupRef}>
      {showInternals && <mesh geometry={geo.floor} material={mat.floor} />}
      {showInternals &&
        TAPE.reels.map((reel, idx) => {
          const rPack = idx === 0 ? rSupply : rTakeup;
          return (
            <group
              key={idx}
              position={[reel.x, reel.y, 0]}
              rotation-z={1.3 * idx + 0.7 * index}
              ref={(el) => {
                reelsRef.current[idx] = el;
              }}
            >
              <mesh geometry={geo.flangeBottom} material={mat.flange} />
              <mesh
                geometry={geo.packWall}
                material={mat.tape}
                scale={[rPack, rPack, 1]}
              />
              <mesh
                geometry={geo.packTop}
                material={mat.pack}
                scale={[rPack, rPack, 1]}
              />
              <mesh geometry={geo.flangeTop} material={mat.flange} />
              <mesh geometry={geo.hubBody} material={mat.hub} />
              <mesh geometry={geo.hubCap} material={mat.hub} />
              <mesh geometry={geo.hubBlack} material={mat.black} />
            </group>
          );
        })}

      {showFullDetail && (
        <>
          <mesh geometry={ribbonGeo} material={mat.tape} />
          <mesh geometry={geo.nylon} material={mat.nylon} />
          <mesh geometry={geo.chrome} material={mat.chrome} />
          <mesh geometry={geo.steel} material={mat.steel} />
          <mesh geometry={geo.molded} material={outer.molded} />
          <mesh geometry={geo.black} material={mat.black} />
        </>
      )}

      <mesh geometry={geo.screws} material={mat.screws} />
      <mesh geometry={geo.shell} material={outer.shell} />
      {showInternals && <mesh geometry={geo.panes} material={outer.glass} />}
      {showInternals && <mesh geometry={geo.back} material={mat.black} />}

      {showFullDetail && (
        <mesh geometry={geo.card}>
          <meshStandardMaterial
            key={sticker ? "print" : "blank"}
            color={sticker ? "#ffffff" : "#e6dfcf"}
            map={sticker?.map ?? null}
            normalMap={sticker?.normal ?? null}
            normalScale={[0.8, 0.8]}
            roughness={0.7}
            alphaTest={sticker ? 0.5 : 0}
          />
        </mesh>
      )}
    </group>
  );
});

export default ClearTape;
