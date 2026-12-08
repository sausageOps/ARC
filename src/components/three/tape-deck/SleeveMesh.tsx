"use client";

/**
 * The sleeve plane that sits behind the cassette.
 *
 * Split out of TapeDeck3D.tsx during Phase 6. Still rendered inside <Canvas>
 * (it creates geometries and materials with R3F hooks), and it still reads the
 * shared shadow/back-print caches from ./textures.
 */
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { type TapeDrive } from "@/components/three/ClearTape";
import { whenIdle } from "@/components/three/SafeLoaders";
import type { FocusPoint } from "@/data/content";
import { CASE, PEEK } from "@/lib/tape-dims";
import { drawWear, fontFamily } from "@/lib/wear";
import { loadAllMarks } from "./loaders";
import {
  getBackSleeveTexture,
  getShadowGeo,
  getShadowTexture,
} from "./textures";

const easeInOutQuad = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);


const SleeveMesh = memo(function SleeveMesh({
  image,
  focus,
  design,
  index,
  quarter = false,
  drive,
  priority = 0,
}: {
  image: THREE.Texture;
  focus?: FocusPoint | null;
  design?: HTMLImageElement;
  index: number;
  quarter?: boolean;
  drive: TapeDrive;
  priority?: number;
}) {
  const groupRef = useRef<THREE.Group | null>(null);
  const shadowRef = useRef<THREE.Mesh | null>(null);
  const gl = useThree((s) => s.gl);

  const shadowMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: getShadowTexture(),
        color: 0x000000,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  );
  useEffect(() => () => shadowMat.dispose(), [shadowMat]);

  const [coverTex, setCoverTex] = useState<THREE.CanvasTexture | null>(null);
  const fx = focus?.x;
  const fy = focus?.y;

  useEffect(() => {
    let tex: THREE.CanvasTexture | null = null;
    let alive = true;
    let cancelIdle = () => {};
    const isSmall = window.matchMedia("(max-width: 700px)").matches;

    loadAllMarks().then((marks) => {
      if (!alive) return;
      cancelIdle = whenIdle(priority, () => {
        const longSide = isSmall ? 512 : 1024;
        const shortSide = Math.round((longSide * CASE.h) / CASE.w);
        const [cw, ch] = quarter ? [shortSide, longSide] : [longSide, shortSide];
        const drawCanvas = document.createElement("canvas");
        drawCanvas.width = cw;
        drawCanvas.height = ch;
        const ctx = drawCanvas.getContext("2d")!;

        if (design) {
          ctx.save();
          ctx.fillStyle = "#000";
          ctx.fillRect(0, 0, cw, ch);
          const sc = Math.min(cw / design.width, ch / design.height);
          const dw = design.width * sc;
          const dh = design.height * sc;
          ctx.drawImage(design, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
          ctx.restore();
          drawWear(ctx, cw, ch, 4001 + 7919 * index);
        } else if (image?.image) {
          const img = image.image as HTMLImageElement;
          const mono = fontFamily("--font-mono", "ui-monospace, monospace");
          ctx.save();
          ctx.fillStyle = "#101010";
          ctx.fillRect(0, 0, cw, ch);
          const ia = img.width / img.height;
          const ca = cw / ch;
          let sw = img.width;
          let sh = img.height;
          if (ia > ca) sw = img.height * ca;
          else sh = img.width / ca;
          const cx = fx ?? 0.5;
          const cy = fy ?? 0.5;
          const sx = Math.min(Math.max(cx * img.width - sw / 2, 0), img.width - sw);
          const sy = Math.min(Math.max(cy * img.height - sh / 2, 0), img.height - sh);
          ctx.filter = "saturate(0.88) contrast(1.08) brightness(0.9)";
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
          ctx.filter = "none";

          const gTop = ctx.createLinearGradient(0, 0, 0, 0.32 * ch);
          gTop.addColorStop(0, "rgba(8,8,8,0.78)");
          gTop.addColorStop(1, "rgba(8,8,8,0)");
          ctx.fillStyle = gTop;
          ctx.fillRect(0, 0, cw, 0.32 * ch);

          const gBot = ctx.createLinearGradient(0, 0.45 * ch, 0, ch);
          gBot.addColorStop(0, "rgba(8,8,8,0)");
          gBot.addColorStop(1, "rgba(8,8,8,0.88)");
          ctx.fillStyle = gBot;
          ctx.fillRect(0, 0.45 * ch, cw, 0.55 * ch);

          const u = Math.min(cw, ch) / 100;
          ctx.textAlign = "center";
          ctx.textBaseline = "alphabetic";
          ctx.fillStyle = "#ece9e1";
          const markH = 5.2 * u;
          if (marks.arc) {
            const markW = markH * (marks.arc.width / marks.arc.height || 3.4);
            ctx.drawImage(marks.arc, cw / 2 - markW / 2, 5 * u, markW, markH);
          }
          ctx.font = `500 ${3.6 * u}px ${mono}`;
          ctx.fillText("HOME VIDEO", cw / 2, 5 * u + markH + 5 * u);

          const pad = 5 * u;
          const vhsH = 6 * u;
          if (marks.vhs) {
            const vhsW = vhsH * (marks.vhs.width / marks.vhs.height || 1.9);
            ctx.drawImage(marks.vhs, pad, ch - pad - vhsH, vhsW, vhsH);
          }
          const mpaH = 9 * u;
          if (marks.mpa) {
            const mpaW = mpaH * (marks.mpa.width / marks.mpa.height || 1.4);
            ctx.drawImage(marks.mpa, cw - pad - mpaW, ch - pad - mpaH, mpaW, mpaH);
          }
          ctx.restore();
          drawWear(ctx, cw, ch, 4001 + 7919 * index);
        }

        const outCanvas = document.createElement("canvas");
        outCanvas.width = longSide;
        outCanvas.height = shortSide;
        const outCtx = outCanvas.getContext("2d")!;
        if (quarter) outCtx.setTransform(0, 1, -1, 0, longSide, 0);
        outCtx.drawImage(drawCanvas, 0, 0);

        tex = new THREE.CanvasTexture(outCanvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        gl.initTexture(tex);
        setCoverTex(tex);
      });
    });

    return () => {
      alive = false;
      cancelIdle();
      tex?.dispose();
    };
  }, [image, fx, fy, design, index, quarter, priority, gl]);

  const mats = useMemo(() => {
    const base = { roughness: 0.62, metalness: 0 };
    const set = {
      cover: new THREE.MeshStandardMaterial(
        coverTex ? { ...base, map: coverTex, roughness: 0.48 } : { ...base, color: "#1c1c1c" },
      ),
      back: new THREE.MeshStandardMaterial({
        ...base,
        map: getBackSleeveTexture(),
      }),
      edge: new THREE.MeshStandardMaterial({
        ...base,
        color: "#161616",
        roughness: 0.8,
      }),
    };
    for (const m of Object.values(set)) {
      m.userData.base = m.color.clone();
    }
    return set;
  }, [coverTex]);

  const geos = useMemo(() => {
    const { w, h, t, wall } = CASE;
    const facePlate = (z: number) => {
      const g = new THREE.BoxGeometry(w, h, wall);
      g.translate(0, 0, z);
      return g;
    };
    const innerT = t - 2 * wall;
    const sideWall = (x: number) => {
      const g = new THREE.BoxGeometry(wall, h, innerT);
      g.translate(x, 0, 0);
      return g;
    };
    const capWall = (y: number) => {
      const g = new THREE.BoxGeometry(w - 2 * wall, wall, innerT);
      g.translate(0, y, 0);
      return g;
    };
    const walls = quarter
      ? [sideWall(-w / 2 + wall / 2), capWall(-h / 2 + wall / 2), capWall(h / 2 - wall / 2)]
      : [sideWall(-w / 2 + wall / 2), sideWall(w / 2 - wall / 2), capWall(-h / 2 + wall / 2)];
    const parts = [facePlate(t / 2 - wall / 2), facePlate(-t / 2 + wall / 2), ...walls];
    const nonIdx = parts.map((g) => g.toNonIndexed());
    const count = nonIdx.reduce((s, g) => s + g.attributes.position.count, 0);
    const card = new THREE.BufferGeometry();
    for (const attrName of ["position", "normal", "uv"]) {
      const itemSize = nonIdx[0].attributes[attrName].itemSize;
      const buf = new Float32Array(count * itemSize);
      let off = 0;
      for (const g of nonIdx) {
        const arr = (g.attributes[attrName] as THREE.BufferAttribute).array as Float32Array;
        buf.set(arr, off);
        off += arr.length;
      }
      card.setAttribute(attrName, new THREE.BufferAttribute(buf, itemSize));
    }
    parts.forEach((g) => g.dispose());
    nonIdx.forEach((g) => g.dispose());

    const front = new THREE.PlaneGeometry(w, h);
    front.translate(0, 0, t / 2 + 0.05);
    const back = new THREE.PlaneGeometry(w, h);
    back.rotateY(Math.PI);
    back.translate(0, 0, -t / 2 - 0.05);
    return { front, back, card };
  }, [quarter]);

  useEffect(
    () => () => {
      mats.cover.dispose();
      mats.back.dispose();
      mats.edge.dispose();
    },
    [mats],
  );
  useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos]);

  useFrame(() => {
    const grp = groupRef.current;
    if (!grp) return;
    const shift = -(easeInOutQuad(drive.out) * (quarter ? PEEK.quarter : PEEK.wide)) / 2;
    grp.position.set(quarter ? shift : 0, quarter ? 0 : shift, 0);
    const colorScale = 0.14 + 0.98 * drive.lit;
    const envScale = 0.08 + 1.37 * drive.lit;
    for (const child of grp.children) {
      const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
      const base = mat.userData?.base as THREE.Color | undefined;
      if (base) {
        mat.color.copy(base).multiplyScalar(colorScale);
        mat.envMapIntensity = envScale;
      }
    }
    const sh = shadowRef.current;
    if (sh) {
      shadowMat.opacity = 0.8 * drive.lit;
      sh.visible = shadowMat.opacity > 0.004;
    }
  });

  // The geometry is created lazily inside getShadowGeo() (unchanged timing).
  getShadowGeo();

  return (
    <group ref={groupRef}>
      <mesh geometry={geos.front} material={mats.cover} renderOrder={-1} />
      <mesh geometry={geos.back} material={mats.back} renderOrder={-1} />
      <mesh geometry={geos.card} material={mats.edge} renderOrder={-1} />
      <mesh
        ref={shadowRef}
        geometry={getShadowGeo()}
        material={shadowMat}
        position={[quarter ? -8 : 0, quarter ? 0 : -8, -CASE.t / 2 - 4]}
        visible={false}
      />
    </group>
  );
});

export { SleeveMesh };
