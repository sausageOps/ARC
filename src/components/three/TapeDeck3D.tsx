"use client";

import {
  memo,
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import * as THREE from "three";
import BentPostProcess, { BENT_CANVAS } from "@/components/three/BentPostProcess";
import ClearTape, { type TapeDrive } from "@/components/three/ClearTape";
import {
  SafeImageLoader,
  SafeTextureLoader,
  whenIdle,
} from "@/components/three/SafeLoaders";
import TapeStudioEnv from "@/components/three/TapeStudioEnv";
import type { FocusPoint } from "@/data/content";
import { unbendPoint } from "@/lib/bend";
import { releaseSpeed, SETTLE, settleSlot, springTo } from "@/lib/physics";
import { setLoadProgress } from "@/lib/screen";
import {
  CASE,
  ENTER_SECONDS,
  FLING_MAX,
  measure,
  mod,
  onArc,
  PEEK,
  sized,
  TAPE,
  WHEEL_IDLE_MS,
} from "@/lib/tape-dims";
import { onTilt } from "@/lib/tilt";
import { drawWear, fontFamily } from "@/lib/wear";

export interface DeckProjectItem {
  slug: string;
  title: string;
  year?: number;
  cover: {
    src: string;
    focus?: FocusPoint | null;
  };
  sleeve?: string;
}

export interface DeckStageProps {
  projects: DeckProjectItem[];
  intro: boolean;
  entered?: boolean;
  hidden: boolean;
  paused?: boolean;
  focusIndex: number;
  onReady: () => void;
  onActive: (idx: number) => void;
  onOpen: (idx: number) => void;
  onHover: (idx: number | null) => void;
  onSettle: (idx: number) => void;
  onLayout: (layout: { centerY: number; width: number; height: number }) => void;
}

// Track THREE.DefaultLoadingManager progress
let mgrProgress = 0;
let mgrBaseline = 0;
const mgrSubs = new Set<() => void>();
let mgrBound = false;

function ensureManagerBound() {
  if (mgrBound || typeof window === "undefined") return;
  mgrBound = true;
  const notify = () => mgrSubs.forEach((fn) => fn());
  THREE.DefaultLoadingManager.onStart = (_url, loaded, total) => {
    mgrProgress = ((loaded - mgrBaseline) / Math.max(1, total - mgrBaseline)) * 100;
    notify();
  };
  THREE.DefaultLoadingManager.onProgress = (_url, loaded, total) => {
    if (loaded === total) mgrBaseline = total;
    mgrProgress =
      ((loaded - mgrBaseline) / Math.max(1, total - mgrBaseline)) * 100 || 100;
    notify();
  };
}

function useThreeProgress(): number {
  ensureManagerBound();
  return useSyncExternalStore(
    (cb) => {
      mgrSubs.add(cb);
      return () => {
        mgrSubs.delete(cb);
      };
    },
    () => mgrProgress,
    () => 0,
  );
}

const markCache = new Map<string, Promise<HTMLImageElement | null>>();

function loadMark(src: string): Promise<HTMLImageElement | null> {
  let p = markCache.get(src);
  if (!p) {
    p = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
    markCache.set(src, p);
  }
  return p;
}

async function loadAllMarks() {
  const [, arc, vhs, mpa] = await Promise.all([
    document.fonts?.ready,
    loadMark("/about/arc-mark.svg"),
    loadMark("/about/vhs-logo.svg"),
    loadMark("/about/mpa.svg"),
  ]);
  return { arc, vhs, mpa };
}

let cachedShadowTex: THREE.CanvasTexture | null = null;
let cachedBackTex: THREE.CanvasTexture | null = null;
let cachedShadowGeo: THREE.PlaneGeometry | null = null;

function getShadowTexture(): THREE.CanvasTexture {
  if (cachedShadowTex) return cachedShadowTex;
  const scale = 256 / (CASE.w + 52);
  const ch = Math.round((CASE.h + 52) * scale);
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = ch;
  const ctx = canvas.getContext("2d")!;
  const rw = CASE.w * scale;
  const rh = CASE.h * scale;
  ctx.shadowColor = "#000";
  ctx.shadowBlur = 26 * scale * 0.9;
  ctx.shadowOffsetX = 512;
  ctx.fillStyle = "#000";
  ctx.fillRect((256 - rw) / 2 - 512, (ch - rh) / 2, rw, rh);
  cachedShadowTex = new THREE.CanvasTexture(canvas);
  return cachedShadowTex;
}

function getBackSleeveTexture(): THREE.CanvasTexture {
  if (cachedBackTex) return cachedBackTex;
  const canvas = document.createElement("canvas");
  canvas.width = 700;
  canvas.height = Math.round((700 * CASE.h) / CASE.w);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#121212";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawWear(ctx, canvas.width, canvas.height, 777);
  cachedBackTex = new THREE.CanvasTexture(canvas);
  cachedBackTex.colorSpace = THREE.SRGBColorSpace;
  return cachedBackTex;
}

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

  if (!cachedShadowGeo) {
    cachedShadowGeo = new THREE.PlaneGeometry(CASE.w + 52, CASE.h + 52);
  }

  return (
    <group ref={groupRef}>
      <mesh geometry={geos.front} material={mats.cover} renderOrder={-1} />
      <mesh geometry={geos.back} material={mats.back} renderOrder={-1} />
      <mesh geometry={geos.card} material={mats.edge} renderOrder={-1} />
      <mesh
        ref={shadowRef}
        geometry={cachedShadowGeo}
        material={shadowMat}
        position={[quarter ? -8 : 0, quarter ? 0 : -8, -CASE.t / 2 - 4]}
        visible={false}
      />
    </group>
  );
});

const EMPTY_TEX = new THREE.Texture();
const drivesPool: TapeDrive[] = [];
const getDrive = (idx: number): TapeDrive =>
  (drivesPool[idx] ??= { speed: 0, out: 0, lit: 0 });

function DeckCarousel({
  projects,
  intro,
  entered = false,
  hidden,
  focusIndex,
  onActive,
  onOpen,
  onHover,
  onSettle,
  onLayout,
}: Omit<DeckStageProps, "onReady" | "paused">) {
  const size = useThree((s) => s.size);
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);

  const coverUrls = useMemo(
    () => projects.flatMap((p) => (p.sleeve ? [] : [sized(p.cover.src)])),
    [projects],
  );
  const loadedCoverTexs = useLoader(SafeTextureLoader, coverUrls);

  const coverTextures = useMemo(() => {
    let idx = 0;
    return projects.map((p) => (p.sleeve ? EMPTY_TEX : loadedCoverTexs[idx++]));
  }, [projects, loadedCoverTexs]);

  const sleeveUrls = useMemo(
    () => projects.flatMap((p) => (p.sleeve ? [sized(p.sleeve)] : [])),
    [projects],
  );
  const loadedSleeveImgs = useLoader(SafeImageLoader, sleeveUrls);

  const sleeveMap = useMemo(
    () => new Map(sleeveUrls.map((u, i) => [u, loadedSleeveImgs[i]])),
    [sleeveUrls, loadedSleeveImgs],
  );

  const slots = useMemo(
    () =>
      Array.from(
        {
          length: Math.ceil(Math.max(5, projects.length) / projects.length) * projects.length,
        },
        (_, i) => {
          const pIdx = i % projects.length;
          return {
            project: pIdx,
            progress: 0.12 + (((37 * pIdx) % 100) / 100) * 0.7,
          };
        },
      ),
    [projects],
  );

  const layout = useMemo(() => measure(size.width, size.height), [size.width, size.height]);
  const reducedMotion = useMemo(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );

  const worldPerPx = (20 * Math.tan(THREE.MathUtils.degToRad(7))) / size.height;
  const outerRefs = useRef<(THREE.Group | null)[]>([]);
  const innerRefs = useRef<(THREE.Group | null)[]>([]);
  const recheckHoverRef = useRef<(() => void) | null>(null);

  const stateRef = useRef({
    offset: 0,
    target: 0,
    vel: 0,
    prevOffset: 0,
    velocity: 0,
    dragging: false,
    moved: 0,
    lastX: 0,
    lastT: 0,
    dragV: 0,
    downAt: 0,
    from: 0,
    active: -1,
    announced: -1,
    hovered: null as number | null,
    pointer: null as { x: number; y: number } | null,
    squash: 0,
    mouse: new THREE.Vector2(),
    tilt: new THREE.Vector2(),
    enter: entered ? 1 : 0,
    sink: 0,
    idle: true,
  });

  useEffect(() => {
    onLayout({
      centerY: layout.centerY,
      width: layout.shownW,
      height: layout.shownH,
    });
  }, [layout, onLayout]);

  const [initialFocus] = useState(focusIndex);
  const startSlot = useMemo(
    () => Math.max(0, slots.findIndex((s) => s.project === initialFocus)),
    [slots, initialFocus],
  );
  const priorities = useMemo(
    () =>
      slots.map((_, i) =>
        Math.min(Math.abs(i - startSlot), slots.length - Math.abs(i - startSlot)),
      ),
    [slots, startSlot],
  );

  useEffect(() => {
    const s = stateRef.current;
    const slot = s.active >= 0 ? s.active : startSlot;
    s.offset = s.target = s.prevOffset = slot * layout.spacing;
    s.vel = 0;
    invalidate();
  }, [layout.spacing, startSlot, invalidate]);

  useEffect(() => {
    invalidate();
  }, [intro, hidden, invalidate]);

  const snapToSlot = useMemo(() => {
    const sp = layout.spacing;
    return (x: number) => Math.round(x / sp) * sp;
  }, [layout.spacing]);

  useEffect(() => {
    const s = stateRef.current;
    if (s.active < 0 || slots[s.active]?.project === focusIndex) return;
    const total = slots.length * layout.spacing;
    let best = Infinity;
    slots.forEach((sl, idx) => {
      if (sl.project !== focusIndex) return;
      const d = mod(idx * layout.spacing - s.offset + total / 2, total) - total / 2;
      if (Math.abs(d) < Math.abs(best)) best = d;
    });
    if (Number.isFinite(best)) {
      s.target = s.offset + best;
      if (hidden) s.offset = s.prevOffset = s.target;
      invalidate();
    }
  }, [focusIndex, hidden, slots, layout.spacing, invalidate]);

  useEffect(() => {
    const container = gl.domElement.parentElement;
    if (!container) return;
    const html = document.documentElement;
    const s = stateRef.current;
    const total = slots.length * layout.spacing;
    const distOf = (idx: number) =>
      mod(idx * layout.spacing - s.offset + total / 2, total) - total / 2;

    const hitTest = (cx: number, cy: number): number => {
      const rect = container.getBoundingClientRect();
      const { x, y } = unbendPoint(cx, cy, rect);
      const lx = x - rect.left - rect.width / 2;
      const ly = y - rect.top;
      const scale = layout.tapeW / TAPE.w;
      const peek = layout.quarter ? PEEK.quarter : PEEK.wide;
      const halfW = (layout.quarter ? CASE.h : CASE.w) / 2;
      const halfH = (layout.quarter ? CASE.w : CASE.h) / 2;

      for (let i = 0; i < slots.length; i++) {
        const arc = onArc(distOf(i), layout.arcR);
        if (Math.abs(arc.angle) > 1.2) continue;
        const dx = lx - arc.x;
        const dy = ly - (layout.centerY + arc.drop);
        const c = Math.cos(arc.angle);
        const sn = Math.sin(arc.angle);
        const rx = dx * c + dy * sn;
        const ry = -dx * sn + dy * c;
        const bw = halfW * scale;
        const bh =
          (halfH + (Math.abs(distOf(i)) < 0.25 * layout.spacing ? peek / 2 : 0)) * scale;
        if (Math.abs(rx) <= bw && Math.abs(ry) <= bh) return i;
      }
      return -1;
    };

    let lastTarget: EventTarget | null = null;
    const syncHover = (target: EventTarget | null) => {
      const p = s.pointer;
      const hit =
        !p ||
        hidden ||
        (target instanceof Element && target.closest("a, button, [role='dialog']"))
          ? -1
          : hitTest(p.x, p.y);
      html.classList.toggle("tape-over", hit >= 0);
      const proj = hit >= 0 ? slots[hit].project : null;
      if (proj !== s.hovered) {
        s.hovered = proj;
        onHover(proj);
      }
    };
    recheckHoverRef.current = () => syncHover(lastTarget);

    const stopDrag = () => {
      s.dragging = false;
      html.classList.remove("tape-dragging");
    };

    const onMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const flat = unbendPoint(e.clientX, e.clientY, rect);
      if (e.pointerType === "mouse") {
        s.mouse.set(
          ((flat.x - rect.left) / rect.width) * 2 - 1,
          -(((flat.y - rect.top) / rect.height) * 2 - 1),
        );
        invalidate();
      }
      if (s.dragging && e.pointerType === "mouse" && e.buttons === 0) {
        stopDrag();
      }
      s.pointer = e.pointerType === "mouse" ? { x: e.clientX, y: e.clientY } : null;
      lastTarget = e.target;
      syncHover(e.target);
      if (!s.dragging) return;

      const now = performance.now();
      const dx = e.clientX - s.lastX;
      const dt = Math.max(8, now - s.lastT) / 1000;
      s.offset -= dx;
      s.target = s.offset;
      s.moved += Math.abs(dx);
      s.dragV += (-dx / dt - s.dragV) * 0.35;
      s.lastX = e.clientX;
      s.lastT = now;
    };

    const onUp = (e: PointerEvent) => {
      if (!s.dragging) return;
      stopDrag();
      invalidate();
      const now = performance.now();
      if (s.moved < 6 && now - s.downAt < 450) {
        const hit = hitTest(e.clientX, e.clientY);
        if (hit >= 0) {
          const d = distOf(hit);
          if (Math.abs(d) < 0.25 * layout.spacing) {
            onOpen(slots[hit].project);
          } else {
            s.target = s.offset + d;
          }
          return;
        }
        s.target = snapToSlot(s.offset);
        return;
      }
      const rel = releaseSpeed(s.dragV, now - s.lastT, FLING_MAX);
      s.vel = rel;
      s.target = settleSlot(s.offset + rel / SETTLE, s.from, layout.spacing);
    };

    let wheelTimer = 0;
    const onWheel = (e: WheelEvent) => {
      if (hidden) return;
      e.preventDefault();
      const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (!wheelTimer) s.from = snapToSlot(s.target);
      s.target += 1.4 * delta;
      invalidate();
      window.clearTimeout(wheelTimer);
      wheelTimer = window.setTimeout(() => {
        wheelTimer = 0;
        s.target = settleSlot(s.target, s.from, layout.spacing);
        invalidate();
      }, WHEEL_IDLE_MS);
    };

    const onKey = (e: KeyboardEvent) => {
      if (hidden || e.target instanceof HTMLInputElement) return;
      if (e.key === "ArrowRight") {
        s.target = snapToSlot(s.target) + layout.spacing;
      } else if (e.key === "ArrowLeft") {
        s.target = snapToSlot(s.target) - layout.spacing;
      } else {
        return;
      }
      invalidate();
    };

    const onDown = (e: PointerEvent) => {
      if (
        e.target instanceof Element &&
        e.target.closest("a, button, [role='dialog']")
      ) {
        return;
      }
      if (hidden || e.button > 0) return;
      s.moved = 0;
      s.lastX = e.clientX;
      s.lastT = performance.now();
      s.downAt = s.lastT;
      s.from = snapToSlot(s.offset);
      s.dragV = 0;
      s.vel = 0;
      s.dragging = true;
      s.target = s.offset;
      html.classList.add("tape-dragging");
      invalidate();
    };

    const onLeave = () => {
      s.pointer = null;
      syncHover(null);
    };

    document.documentElement.addEventListener("pointerleave", onLeave);
    const offTilt = onTilt((tx, ty) => {
      s.mouse.set(tx, ty);
      invalidate();
    });

    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);

    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      offTilt();
      recheckHoverRef.current = null;
      window.clearTimeout(wheelTimer);
      stopDrag();
      html.classList.remove("tape-over");
      if (s.hovered !== null) {
        s.hovered = null;
        onHover(null);
      }
    };
  }, [gl, layout, slots, snapToSlot, hidden, onOpen, onHover, invalidate]);

  useFrame((state, rawDelta) => {
    const s = stateRef.current;
    const dt = s.idle ? 1 / 60 : Math.min(rawDelta, 0.1);
    const dtLong = s.idle ? 1 / 60 : Math.min(rawDelta, 3);

    if (intro) {
      s.enter = reducedMotion ? 1 : Math.min(1, s.enter + dtLong / ENTER_SECONDS);
    }
    s.sink = THREE.MathUtils.damp(s.sink, hidden ? 1 : 0, 4.5, dtLong);

    if (!s.dragging) {
      const sp = springTo(s.offset, s.vel, s.target, dt);
      s.offset = sp.x;
      s.vel = sp.v;
      if (Math.abs(s.target - s.offset) < 0.05 && Math.abs(s.vel) < 1) {
        s.offset = s.target;
        s.vel = 0;
      }
    }

    const instVel = dt > 0 ? (s.offset - s.prevOffset) / dt : 0;
    if (s.offset !== s.prevOffset && s.pointer) recheckHoverRef.current?.();
    s.prevOffset = s.offset;
    s.velocity = THREE.MathUtils.damp(s.velocity, instVel, 10, dt);
    if (Math.abs(s.velocity) < 1 && s.offset === s.target && !s.dragging) {
      s.velocity = 0;
    }

    const squashGoal = THREE.MathUtils.clamp(
      Math.abs(s.velocity) / 2600 + (s.dragging ? 0.25 : 0),
      0,
      1,
    );
    s.squash = THREE.MathUtils.damp(
      s.squash,
      reducedMotion ? 0 : squashGoal,
      squashGoal > s.squash ? 8 : 3,
      dt,
    );
    if (s.squash < 0.002 && squashGoal < 0.002) s.squash = 0;

    s.tilt.x = THREE.MathUtils.damp(s.tilt.x, s.mouse.x, 2.4, dt);
    s.tilt.y = THREE.MathUtils.damp(s.tilt.y, s.mouse.y, 2.4, dt);

    const total = slots.length * layout.spacing;
    const meshScale = (layout.tapeW * worldPerPx) / TAPE.w;
    const baseY = -(layout.centerY - size.height / 2) * worldPerPx;

    let closestSlot = 0;
    let closestDist = Infinity;
    let peekMoving = false;

    slots.forEach((_, idx) => {
      const along = mod(idx * layout.spacing - s.offset + total / 2, total) - total / 2;
      const absAlong = Math.abs(along);
      if (absAlong < closestDist) {
        closestDist = absAlong;
        closestSlot = idx;
      }
      const outer = outerRefs.current[idx];
      const inner = innerRefs.current[idx];
      if (!outer || !inner) return;

      const focusWeight = THREE.MathUtils.clamp(1 - absAlong / layout.spacing, 0, 1);
      const ringRank = Math.min(3, Math.round(absAlong / layout.spacing));
      const enterRaw = THREE.MathUtils.clamp(1.7 * s.enter - 0.22 * ringRank, 0, 1);
      const enterEased = 1 - (1 - enterRaw) ** 3;
      const squashedAlong = along * (1 - 0.1 * s.squash);
      const arc = onArc(squashedAlong, layout.arcR);

      outer.visible =
        enterRaw > 0.001 &&
        Math.abs(arc.angle) < 1.2 &&
        Math.abs(arc.x) < size.width / 2 + layout.shownW;

      outer.position.set(
        arc.x * worldPerPx,
        baseY -
          arc.drop * worldPerPx -
          (1 - enterEased) * size.height * 0.75 * worldPerPx -
          s.sink * size.height * worldPerPx,
        -Math.abs(squashedAlong) * worldPerPx * 0.45 * s.squash,
      );
      outer.scale.setScalar(meshScale);

      const motionMul = reducedMotion ? 0 : 1;
      inner.rotation.x =
        -(0.9 * (1 - enterEased)) -
        0.42 * s.squash -
        0.16 * s.tilt.y * focusWeight * motionMul +
        0.6 * s.sink;
      inner.rotation.y =
        THREE.MathUtils.clamp(-11e-5 * s.velocity, -0.55, 0.55) +
        0.22 * s.tilt.x * focusWeight * motionMul;
      inner.rotation.z = (layout.quarter ? Math.PI / 2 : 0) - arc.angle;

      const drive = getDrive(idx);
      const litT = THREE.MathUtils.clamp(1 - absAlong / (0.55 * layout.spacing), 0, 1);
      drive.lit = litT * litT * (3 - 2 * litT) * enterEased * (1 - s.sink);

      const shouldPeek =
        absAlong < 0.12 * layout.spacing &&
        !s.dragging &&
        s.squash < 0.35 &&
        enterEased > 0.98 &&
        s.sink < 0.05;
      const peekGoal = shouldPeek ? 1 : 0;
      drive.out = reducedMotion
        ? peekGoal
        : THREE.MathUtils.damp(drive.out, peekGoal, shouldPeek ? 2.2 : 4, dt);
      if (Math.abs(drive.out - peekGoal) < 0.001) {
        drive.out = peekGoal;
      } else {
        peekMoving = true;
      }
    });

    const activeProj = slots[closestSlot].project;
    if (closestSlot !== s.active) {
      s.active = closestSlot;
      onActive(activeProj);
    }
    if (
      closestDist < 0.5 &&
      s.offset === s.target &&
      !s.dragging &&
      s.enter > 0.95 &&
      s.sink < 0.05 &&
      s.announced !== closestSlot
    ) {
      s.announced = closestSlot;
      onSettle(activeProj);
    }

    const busy =
      s.dragging ||
      s.offset !== s.target ||
      s.velocity !== 0 ||
      s.squash !== 0 ||
      (intro && s.enter < 1) ||
      Math.abs(s.sink - (hidden ? 1 : 0)) > 0.001 ||
      Math.abs(s.tilt.x - s.mouse.x) > 5e-4 ||
      Math.abs(s.tilt.y - s.mouse.y) > 5e-4 ||
      peekMoving;

    s.idle = !busy;
    if (busy) state.invalidate();
  });

  return (
    <>
      {slots.map((slot, idx) => {
        const proj = projects[slot.project];
        return (
          <group
            key={idx}
            ref={(el) => {
              outerRefs.current[idx] = el;
            }}
            visible={false}
          >
            <group
              ref={(el) => {
                innerRefs.current[idx] = el;
              }}
            >
              <ClearTape
                image={coverTextures[slot.project]}
                focus={proj.cover.focus}
                index={slot.project}
                progress={slot.progress}
                quarter={layout.quarter}
                drive={getDrive(idx)}
                lite={true}
              />
              <SleeveMesh
                image={coverTextures[slot.project]}
                focus={proj.cover.focus}
                design={proj.sleeve ? sleeveMap.get(sized(proj.sleeve)) : undefined}
                index={slot.project}
                quarter={layout.quarter}
                drive={getDrive(idx)}
                priority={priorities[idx]}
              />
            </group>
          </group>
        );
      })}
    </>
  );
}

function TexturePrewarmer({ onReady }: { onReady: () => void }) {
  const get = useThree((s) => s.get);
  const queueRef = useRef<THREE.Texture[] | null>(null);
  const finishedRef = useRef(false);

  useLayoutEffect(() => {
    const { scene, invalidate } = get();
    const set = new Set<THREE.Texture>();
    scene.traverse((obj) => {
      const mat = (obj as THREE.Mesh).material;
      if (mat) {
        for (const m of Array.isArray(mat) ? mat : [mat]) {
          for (const val of Object.values(m)) {
            if (val instanceof THREE.Texture && val.image) {
              set.add(val);
            }
          }
        }
      }
    });
    queueRef.current = [...set];
    scene.visible = false;
    invalidate();
    return () => {
      get().scene.visible = true;
    };
  }, [get]);

  useFrame(() => {
    const q = queueRef.current;
    if (!q || finishedRef.current) return;
    const { gl, scene, invalidate } = get();
    for (const tex of q.splice(0, 2)) {
      gl.initTexture(tex);
    }
    if (q.length) {
      invalidate();
    } else {
      finishedRef.current = true;
      scene.visible = true;
      invalidate();
      onReady();
    }
  });

  return null;
}

function AdaptiveDpr({
  high,
  onChange,
}: {
  high: boolean;
  onChange: (high: boolean) => void;
}) {
  const stats = useRef({ sum: 0, n: 0, bad: 0, good: 0 });
  useFrame(({ clock }, delta) => {
    const s = stats.current;
    if (clock.elapsedTime < 6 || document.hidden || delta > 0.25) return;
    s.sum += delta;
    s.n += 1;
    if (s.sum < 1) return;
    const fps = s.n / s.sum;
    s.sum = 0;
    s.n = 0;
    s.bad = fps < 45 ? s.bad + 1 : 0;
    s.good = fps > 57 ? s.good + 1 : 0;
    if (high && s.bad >= 2) {
      s.bad = 0;
      onChange(false);
    } else if (!high && s.good >= 5) {
      s.good = 0;
      onChange(true);
    }
  });
  return null;
}

const TapeDeck3D = memo(function TapeDeck3D(props: DeckStageProps) {
  const { onReady, paused = false, ...rest } = props;
  const progress = useThreeProgress();
  useEffect(() => {
    setLoadProgress(progress);
  }, [progress]);

  const maxDpr = useMemo(
    () => (window.matchMedia("(pointer: coarse)").matches ? 1.25 : 1.5),
    [],
  );
  const [dprCap, setDprCap] = useState(maxDpr);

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
        <DeckCarousel {...rest} hidden={rest.hidden || paused} />
        <TexturePrewarmer onReady={onReady} />
      </Suspense>
    </Canvas>
  );
});

export default TapeDeck3D;
