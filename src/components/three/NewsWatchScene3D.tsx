"use client";

import {
  Component,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
} from "react";
import { Canvas, events as createPointerEvents, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import BentPostProcess, { BENT_CANVAS } from "@/components/three/BentPostProcess";
import type { NewsWatchPicture } from "@/data/content";
import { bendPoint, canBend, unbendPoint } from "@/lib/bend";
import { useScreenReady } from "@/lib/screen";
import { useTransitionRunning } from "@/lib/transitions";

const T_RISE: [number, number] = [0, 2.2];
const T_TRAIL_FADE: [number, number] = [1.9, 2.6];
const T_GLOW_IN: [number, number] = [1.5, 2.4];
const T_FLARE: [number, number] = [1.8, 2.5];
const T_MERIDIANS: [number, number] = [1.9, 3.1];
const T_LATITUDES: [number, number] = [3, 3.9];
const T_BEND: [number, number] = [3.6, 4.6];
const T_ORBIT: [number, number] = [4.3, 5.8];

const TRAIL_COLORS = [
  "#8ff0ff",
  "#a6f7a0",
  "#fff38a",
  "#ffc58a",
  "#ffb3d9",
  "#c7a8ff",
];

const DRAG_SENS = 0.18 * 0.08;
const LATITUDE_DEGS = [-60, -36, -12, 12, 36, 58, 75];
const TITLE_TEXT = "NEWS WATCH";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const window01 = (t: number, [a, b]: [number, number]) => clamp01((t - a) / (b - a));
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

function invertEaseInOut(target: number): number {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (easeInOutCubic(mid) < target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

const linePulse = (t: number, start: number) =>
  t < start ? 0 : 0.22 + 0.78 * Math.exp(-(t - start) / 0.45);

interface SpinState {
  yaw: number;
  pitch: number;
  vYaw: number;
  vPitch: number;
  slow: number;
  hovered: boolean;
  dragging: boolean;
  settled: number;
  dir: number;
  rest: number;
}

export interface NewsWatchSceneProps {
  pictures: NewsWatchPicture[];
  onOpen: (idx: number, rect: DOMRect) => void;
  onHover: (hovered: boolean) => void;
  zoomed: boolean;
  placeRef?: MutableRefObject<((idx: number) => DOMRect | undefined) | null>;
}

class PicturesErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(err: unknown) {
    console.warn("[news watch] pictures off:", err);
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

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

const BAND_VERT = `
  uniform float uBend;
  uniform float uRadius;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = position;
    float a = p.x / uRadius;
    vec3 bent = vec3(uRadius * sin(a), p.y, uRadius * cos(a));
    vec3 level = vec3(p.x, p.y, uRadius);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(mix(level, bent, uBend), 1.0);
  }`;

const BAND_FRAG = `
  uniform sampler2D map;
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uBack;
  varying vec2 vUv;
  void main() {
    vec4 t = texture2D(map, vUv);
    float a = t.a * uOpacity * (gl_FrontFacing ? 1.0 : uBack);
    if (a < 0.003) discard;
    gl_FragColor = vec4(uColor * t.rgb, a);
    #include <colorspace_fragment>
  }`;

function makeBandMaterial(
  map: THREE.Texture,
  color: string,
  additive = false,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      map: { value: map },
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: 0 },
      uBend: { value: 0 },
      uRadius: { value: 1 },
      uBack: { value: 0 },
    },
    vertexShader: BAND_VERT,
    fragmentShader: BAND_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
}

interface TitleArt {
  map: THREE.CanvasTexture;
  glow: THREE.CanvasTexture;
  aspect: number;
  textShare: number;
}

function EquatorialBand({
  art,
  globe,
  clock,
  spin,
}: {
  art: TitleArt;
  globe: number;
  clock: MutableRefObject<number | null>;
  spin: MutableRefObject<SpinState>;
}) {
  const viewport = useThree((s) => s.viewport);
  const w = (1.92 * globe) / art.textShare;
  const h = w / art.aspect;
  const ringR = 1.08 * globe;
  const copies = Math.max(
    1,
    Math.floor((2 * Math.PI) / (((w * art.textShare) / ringR) * 1.12)),
  );
  const angleStep = (2 * Math.PI) / copies;

  const geo = useMemo(() => new THREE.PlaneGeometry(w, h, 96, 1), [w, h]);
  const mainMat = useMemo(() => makeBandMaterial(art.map, "#ffffff"), [art]);
  const glowMat = useMemo(() => makeBandMaterial(art.glow, "#fff6e6", true), [art]);
  const trailMats = useMemo(
    () => TRAIL_COLORS.map((c) => makeBandMaterial(art.map, c)),
    [art],
  );
  const copyMat = useMemo(() => makeBandMaterial(art.map, "#ffffff"), [art]);
  const copyGlowMat = useMemo(() => makeBandMaterial(art.glow, "#fff6e6", true), [art]);
  const allMats = useMemo(
    () => [mainMat, glowMat, ...trailMats, copyMat, copyGlowMat],
    [mainMat, glowMat, trailMats, copyMat, copyGlowMat],
  );

  useEffect(
    () => () => {
      geo.dispose();
      allMats.forEach((m) => m.dispose());
    },
    [geo, allMats],
  );

  const groupRef = useRef<THREE.Group | null>(null);
  const meshRefs = useRef<(THREE.Mesh | null)[]>([]);
  const orbitAngleRef = useRef(0);
  const quats = useMemo(
    () => ({
      cancel: new THREE.Quaternion(),
      orbit: new THREE.Quaternion(),
      up: new THREE.Vector3(0, 1, 0),
    }),
    [],
  );

  useFrame((_, rawDelta) => {
    const t = clock.current ?? 0;
    const dt = Math.min(rawDelta, 0.1);
    const riseAt = (delay: number) => {
      const k = 1 - Math.pow(1 - window01(t - delay, T_RISE), 4);
      return {
        y: -(0.4 * viewport.height) * (1 - k),
        s: 0.04 + 0.96 * k,
        tilt: -0.5 * (1 - k),
      };
    };

    const bend = easeInOutCubic(window01(t, T_BEND));
    for (const m of allMats) {
      m.uniforms.uBend.value = bend;
      m.uniforms.uRadius.value = ringR;
      m.uniforms.uBack.value = 0.2 * bend;
    }

    const glowAmt = 0.55 * window01(t, T_GLOW_IN) * (1 - 0.35 * bend);
    const copyAmt = window01(t, [T_BEND[0] + 0.5, T_BEND[1] + 0.2]);
    mainMat.uniforms.uOpacity.value = window01(t, [0, 0.45]);
    glowMat.uniforms.uOpacity.value = glowAmt;
    copyMat.uniforms.uOpacity.value = copyAmt;
    copyGlowMat.uniforms.uOpacity.value = glowAmt * copyAmt;

    const trailFade = 1 - window01(t, T_TRAIL_FADE);
    trailMats.forEach((m, idx) => {
      m.uniforms.uOpacity.value =
        0.85 *
        (1 - idx / (TRAIL_COLORS.length + 1)) *
        trailFade *
        window01(t - 0.035 * idx, [0.05, 0.4]);
    });

    const mainPose = riseAt(0);
    meshRefs.current.forEach((mesh, idx) => {
      if (!mesh) return;
      const pose = idx < 2 ? mainPose : riseAt((idx - 1) * 0.035);
      mesh.position.set(0, pose.y, 0);
      mesh.scale.setScalar(pose.s);
      mesh.rotation.x = pose.tilt;
      mesh.renderOrder = idx < 2 ? 10 - idx : 1;
    });

    const grp = groupRef.current;
    const parent = grp?.parent;
    if (grp && parent) {
      orbitAngleRef.current -=
        0.22 *
        spin.current.dir *
        spin.current.rest *
        easeOutCubic(window01(t, T_ORBIT)) *
        dt *
        spin.current.slow;
      quats.cancel.copy(parent.quaternion).invert();
      quats.orbit.setFromAxisAngle(quats.up, orbitAngleRef.current);
      grp.quaternion.slerpQuaternions(quats.cancel, quats.orbit, bend);
    }
  });

  return (
    <group ref={groupRef}>
      {[mainMat, glowMat, ...trailMats].map((m, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            meshRefs.current[idx] = el;
          }}
          geometry={geo}
          material={m}
        />
      ))}
      {Array.from({ length: copies - 1 }, (_, idx) => (
        <group key={`c${idx}`} rotation={[0, (idx + 1) * angleStep, 0]}>
          <mesh geometry={geo} material={copyMat} renderOrder={8} />
          <mesh geometry={geo} material={copyGlowMat} renderOrder={7} />
        </group>
      ))}
    </group>
  );
}

function NewsWatchTitle({
  globe,
  clock,
  spin,
}: {
  globe: number;
  clock: MutableRefObject<number | null>;
  spin: MutableRefObject<SpinState>;
}) {
  const [art, setArt] = useState<TitleArt | null>(null);

  useEffect(() => {
    let alive = true;
    let built: TitleArt | null = null;
    (async () => {
      const displayVar =
        getComputedStyle(document.body).getPropertyValue("--font-display").trim() ||
        "serif";
      const fontSpec = `220px ${displayVar}`;
      await document.fonts?.load(fontSpec, TITLE_TEXT).catch(() => {});
      if (!alive) return;

      const renderStamp = (withGlow: boolean) => {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d")!;
        const setup = () => {
          ctx.font = fontSpec;
          (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing =
            "7px";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
        };
        setup();
        const textW = Math.ceil(ctx.measureText(TITLE_TEXT).width);
        canvas.width = textW + 180;
        canvas.height = 253 + 180;
        setup();
        ctx.fillStyle = "#f6f5ee";
        if (withGlow) {
          ctx.shadowColor = "rgba(255, 250, 238, 0.95)";
          ctx.shadowBlur = 60;
          ctx.fillText(TITLE_TEXT, canvas.width / 2, canvas.height / 2 + 8.8);
          ctx.shadowBlur = 24;
        }
        ctx.fillText(TITLE_TEXT, canvas.width / 2, canvas.height / 2 + 8.8);
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        return { tex, w: canvas.width, h: canvas.height, textW };
      };

      const sharp = renderStamp(false);
      const glow = renderStamp(true);
      built = {
        map: sharp.tex,
        glow: glow.tex,
        aspect: sharp.w / sharp.h,
        textShare: sharp.textW / sharp.w,
      };
      setArt(built);
    })();
    return () => {
      alive = false;
      built?.map.dispose();
      built?.glow.dispose();
    };
  }, []);

  return art ? (
    <EquatorialBand art={art} globe={globe} clock={clock} spin={spin} />
  ) : null;
}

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
