"use client";

/**
 * The orbiting picture cards, their curved-card vertex shader, and the loader
 * that feeds them.
 *
 * Split out of NewsWatchScene3D.tsx during Phase 6. curvedCardVertex is
 * reproduced byte for byte (it is GLSL). The SafeImageLoader fallbacks and the
 * error-boundary relationship are unchanged.
 */
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import {bendPoint, canBend} from "@/lib/bend";
import {clamp01, easeOutCubic} from "./timeline";
import type { NewsWatchSceneProps, SpinState } from "./types";

function curvedCardVertex(
  u: number,
  v: number,
  w: number,
  h: number,
  r: number,
): [number, number, number] {
  const ax = (u * w) / r;
  const ay = (v * h) / r;
  return [
    (r * Math.sin(ax) * Math.cos(ay)) / w,
    (r * Math.sin(ay)) / h,
    r * (Math.cos(ax) * Math.cos(ay) - 1),
  ];
}

function SpherePictures({
  pictures,
  textures,
  onOpen,
  onHover,
  zoomed,
  placeRef,
  globe,
  clock,
  spin,
}: NewsWatchSceneProps & {
  textures: (THREE.Texture | null)[];
  globe: number;
  clock: MutableRefObject<number | null>;
  spin: MutableRefObject<SpinState>;
}) {
  const viewport = useThree((s) => s.viewport);
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const events = useThree((s) => s.events);
  const shellR = 1.85 * globe;

  const cards = useMemo(() => {
    const valid = pictures.map((_, i) => i).filter((i) => textures[i]);
    const count = Math.min(84, Math.max(48, Math.ceil(48 / valid.length) * valid.length));
    const golden = Math.PI * (3 - Math.sqrt(5));
    const baseSize = 0.42 * globe;
    return Array.from({ length: count }, (_, idx) => {
      const yNorm = 1 - (2 * idx) / (count - 1);
      const ring = Math.sqrt(1 - yNorm * yNorm);
      const theta = golden * idx;
      const texIdx = valid[idx % valid.length];
      const aspect = pictures[texIdx].width / pictures[texIdx].height || 1;
      return {
        pos: new THREE.Vector3(
          Math.cos(theta) * ring * shellR,
          yNorm * shellR * 0.92,
          Math.sin(theta) * ring * shellR,
        ),
        tex: texIdx,
        w: baseSize * Math.sqrt(aspect),
        h: baseSize / Math.sqrt(aspect),
        delay: 4 + ((0.618034 * idx) % 1) * 1.5,
        aside: theta,
      };
    });
  }, [pictures, textures, globe, shellR]);

  const geos = useMemo(
    () =>
      cards.map((c) => {
        const g = new THREE.PlaneGeometry(1, 1, 24, 16);
        const pos = g.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          pos.setXYZ(
            i,
            ...curvedCardVertex(pos.getX(i), pos.getY(i), c.w, c.h, shellR / 2.6),
          );
        }
        pos.needsUpdate = true;
        g.computeBoundingSphere();
        g.computeBoundingBox();
        return g;
      }),
    [cards, shellR],
  );

  const mats = useMemo(
    () =>
      cards.map(
        (c) =>
          new THREE.MeshBasicMaterial({
            map: textures[c.tex],
            toneMapped: false,
            transparent: true,
            opacity: 0,
            side: THREE.FrontSide,
          }),
      ),
    [cards, textures],
  );

  useEffect(() => () => [...geos, ...mats].forEach((d) => d.dispose()), [geos, mats]);

  const groupRef = useRef<THREE.Group | null>(null);
  const meshRefs = useRef<(THREE.Mesh | null)[]>([]);
  const zoomedRef = useRef(zoomed);
  const openedSlotRef = useRef<number | null>(null);

  useEffect(() => {
    zoomedRef.current = zoomed;
    if (!zoomed) openedSlotRef.current = null;
  }, [zoomed]);

  const uninitTexRef = useRef<THREE.Texture[]>([]);
  useEffect(() => {
    const valid = textures.filter((t): t is THREE.Texture => Boolean(t));
    for (const t of valid) t.colorSpace = THREE.SRGBColorSpace;
    uninitTexRef.current = [...valid];
  }, [textures]);

  const hoveredIdxRef = useRef<number | null>(null);
  const setHoverState = (on: boolean) => {
    spin.current.hovered = on;
    onHover(on);
    document.documentElement.classList.toggle("nw-over", on);
  };
  const clearHover = () => {
    hoveredIdxRef.current = null;
    setHoverState(false);
  };

  const tmpV1 = useMemo(() => new THREE.Vector3(), []);
  const tmpV2 = useMemo(() => new THREE.Vector3(), []);
  const invQuat = useMemo(() => new THREE.Quaternion(), []);
  const flyAngles = useRef<(number | undefined)[]>([]);
  const tmpCamDir = useMemo(() => new THREE.Vector3(), []);

  const facingDot = (idx: number): number => {
    const grp = groupRef.current;
    if (!grp) return -1;
    const toCam = tmpCamDir
      .copy(cards[idx].pos)
      .applyMatrix4(grp.matrixWorld)
      .sub(camera.position)
      .negate()
      .normalize();
    return tmpV2
      .copy(cards[idx].pos)
      .normalize()
      .transformDirection(grp.matrixWorld)
      .dot(toCam);
  };

  useFrame(() => {
    const t = clock.current ?? 0;
    const grp = groupRef.current;
    if (!grp) return;
    uninitTexRef.current.splice(0, 3).forEach((tx) => gl.initTexture(tx));
    grp.rotation.set(spin.current.pitch, spin.current.yaw, 0);
    grp.updateMatrixWorld();
    invQuat.copy(grp.quaternion).invert();

    meshRefs.current.forEach((mesh, idx) => {
      if (!mesh) return;
      const card = cards[idx];
      const enter = easeOutCubic(clamp01((t - card.delay) / 1.2));
      mesh.position.copy(card.pos);
      if (enter < 1 && t >= card.delay) {
        const worldPos = tmpV1.copy(card.pos).applyMatrix4(grp.matrixWorld);
        if (flyAngles.current[idx] === undefined) {
          flyAngles.current[idx] =
            Math.hypot(worldPos.x, worldPos.y) > 0.2 * shellR
              ? Math.atan2(worldPos.y, worldPos.x)
              : card.aside;
        }
        const cosA = Math.cos(flyAngles.current[idx]!);
        const sinA = Math.sin(flyAngles.current[idx]!);
        const depthScale = (10 - worldPos.z) / 10;
        const diag = Math.hypot(card.w, card.h);
        const boundX = (viewport.width / 2) * depthScale + diag;
        const boundY = (viewport.height / 2) * depthScale + diag;
        const dist = Math.min(
          Math.abs(cosA) > 0.001 ? (Math.sign(cosA) * boundX - worldPos.x) / cosA : Infinity,
          Math.abs(sinA) > 0.001 ? (Math.sign(sinA) * boundY - worldPos.y) / sinA : Infinity,
        );
        mesh.position.add(
          tmpV1
            .set(cosA, sinA, 0)
            .multiplyScalar(Math.max(0, dist) * (1 - enter))
            .applyQuaternion(invQuat),
        );
      }
      mesh.scale.set(
        card.w * (0.7 + 0.3 * enter),
        card.h * (0.7 + 0.3 * enter),
        1,
      );
      mesh.lookAt(tmpV1.copy(card.pos).multiplyScalar(2).applyMatrix4(grp.matrixWorld));

      const vis = THREE.MathUtils.smoothstep(facingDot(idx), 0.05, 0.4);
      const notOpened = openedSlotRef.current !== idx ? 1 : 0;
      const alpha = enter * vis * notOpened;
      mats[idx].opacity = alpha;
      mesh.visible = alpha > 0.002;
    });

    if (hoveredIdxRef.current !== null) {
      if (mats[hoveredIdxRef.current].opacity < 0.5) clearHover();
      else events.update?.();
    }
  });

  const measureScreenRect = (idx: number): DOMRect | undefined => {
    const mesh = meshRefs.current[idx];
    if (!mesh) return undefined;
    const canvasRect = gl.domElement.getBoundingClientRect();
    const corners = [
      [-0.5, 0.5],
      [0.5, 0.5],
      [-0.5, -0.5],
      [0.5, -0.5],
    ].map(([u, v]) => {
      const p = tmpV1
        .set(...curvedCardVertex(u, v, cards[idx].w, cards[idx].h, shellR / 2.6))
        .applyMatrix4(mesh.matrixWorld)
        .project(camera);
      const sx = canvasRect.left + ((p.x + 1) / 2) * canvasRect.width;
      const sy = canvasRect.top + ((1 - p.y) / 2) * canvasRect.height;
      return canBend() ? { x: sx, y: sy } : bendPoint(sx, sy, canvasRect);
    });
    const xs = corners.map((c) => c.x);
    const ys = corners.map((c) => c.y);
    const left = Math.min(...xs);
    const top = Math.min(...ys);
    return new DOMRect(left, top, Math.max(...xs) - left, Math.max(...ys) - top);
  };

  useEffect(() => {
    if (!placeRef) return;
    placeRef.current = (texIdx: number) => {
      let best = -1;
      if (openedSlotRef.current !== null && cards[openedSlotRef.current].tex === texIdx) {
        best = openedSlotRef.current;
      } else {
        cards.forEach((c, idx) => {
          if (c.tex === texIdx && (best < 0 || facingDot(idx) > facingDot(best))) {
            best = idx;
          }
        });
      }
      return best >= 0 && facingDot(best) > 0.3 ? measureScreenRect(best) : undefined;
    };
    return () => {
      placeRef.current = null;
    };
  });

  useEffect(
    () => () => {
      document.documentElement.classList.remove("nw-over");
    },
    [],
  );

  return (
    <group ref={groupRef}>
      {cards.map((card, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            meshRefs.current[idx] = el;
          }}
          geometry={geos[idx]}
          material={mats[idx]}
          onPointerMove={(e) => {
            if (
              e.pointerType !== "mouse" ||
              zoomedRef.current ||
              mats[idx].opacity <= 0.5
            ) {
              return;
            }
            e.stopPropagation();
            hoveredIdxRef.current = idx;
            setHoverState(true);
          }}
          onPointerOut={() => {
            if (hoveredIdxRef.current === idx) clearHover();
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (e.delta > 6 || zoomedRef.current || mats[idx].opacity < 0.5) return;
            const rect = measureScreenRect(idx);
            if (rect) {
              openedSlotRef.current = idx;
              clearHover();
              onOpen(card.tex, rect);
            }
          }}
        />
      ))}
    </group>
  );
}

function LoadedPictures(
  props: NewsWatchSceneProps & {
    globe: number;
    clock: MutableRefObject<number | null>;
    spin: MutableRefObject<SpinState>;
  },
) {
  const urls = useMemo(
    () =>
      props.pictures.map((p) =>
        p.src.startsWith("/")
          ? `/_next/image?url=${encodeURIComponent(p.src)}&w=640&q=75`
          : p.src,
      ),
    [props.pictures],
  );

  const [loaded, setLoaded] = useState<{
    srcs: string[];
    textures: (THREE.Texture | null)[];
  } | null>(null);

  useEffect(() => {
    let alive = true;
    const loader = new THREE.TextureLoader();
    const disposables: THREE.Texture[] = [];

    Promise.all(
      urls.map(async (u) => {
        try {
          const tex = await loader.loadAsync(u);
          disposables.push(tex);
          await (tex.image as HTMLImageElement | undefined)?.decode?.().catch(() => {});
          return tex;
        } catch (err) {
          console.warn("[news watch] a picture didn't load:", u, err);
          return null;
        }
      }),
    ).then((textures) => {
      if (alive) setLoaded({ srcs: urls, textures });
    });

    return () => {
      alive = false;
      disposables.forEach((t) => t.dispose());
    };
  }, [urls]);

  const textures = loaded?.srcs === urls ? loaded.textures : null;
  return textures?.some(Boolean) ? (
    <SpherePictures {...props} textures={textures} />
  ) : null;
}

export { SpherePictures, LoadedPictures };
