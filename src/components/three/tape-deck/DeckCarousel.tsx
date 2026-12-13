"use client";

/**
 * The cassette carousel: tape placement, drag/wheel/fling interaction, the
 * settle physics and the per-frame drive updates.
 *
 * Rendered inside <Canvas> (useFrame). It owns carousel placement, interaction
 * physics, per-frame drive updates, and the shared drives pool. Asset request
 * caching lives in ./assets; approved arrival tuning lives in arrival-motion.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import ClearTape, { type TapeDrive } from "@/components/three/ClearTape";
import DvdCase, {
  DVD_CASE_ASSEMBLY_LONG_SIDE,
  DVD_CASE_DIMENSIONS,
  DVD_CASE_PEEK_DISTANCE,
} from "./DvdCase";
import { arrivalArtworkReady } from "@/lib/arrival";
import { advanceDvdPeek, shouldDvdPeek } from "@/lib/dvd-peek";
import { unbendPoint } from "@/lib/bend";
import {
  ARRIVAL_MOTION_CONFIG,
  arrivalFanPose,
  arrivalHandoffDone,
  arrivalInteractionsLocked,
  arrivalLeadProgress,
  arrivalLoadingPose,
  arrivalPhaseBusy,
  arrivalRingRanks,
  prefersReducedMotion,
} from "@/lib/arrival-motion";
import { releaseSpeed, SETTLE, settleSlot, springTo } from "@/lib/physics";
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
import {
  createDeckAssetRequests,
  EMPTY_TEX,
  loadDeckAssets,
  type DeckAssets,
} from "./assets";
import { SleeveMesh } from "./SleeveMesh";
import type { DeckStageProps } from "./types";

const drivesPool: TapeDrive[] = [];
const getDrive = (idx: number): TapeDrive =>
  (drivesPool[idx] ??= { speed: 0, out: 0, lit: 0 });

type DeckCarouselProps = Omit<DeckStageProps, "onReady" | "paused"> & {
  onAssetsReady: () => void;
};

function DeckCarousel({
  projects,
  caseStyle = "dvd",
  intro,
  entered = false,
  hidden,
  focusIndex,
  arrivalPhase,
  onActive,
  onOpen,
  onHover,
  onSettle,
  onLayout,
  onLeadReady,
  onArrivalComplete,
  onAssetsReady,
}: DeckCarouselProps) {
  const size = useThree((s) => s.size);
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const [initialFocus] = useState(focusIndex);

  const assetRequests = useMemo(
    () => createDeckAssetRequests(projects, initialFocus),
    [projects, initialFocus],
  );
  const [assets, setAssets] = useState<DeckAssets>(() => ({
    covers: new Map(),
    sleeves: new Map(),
  }));
  const leadReadyRef = useRef(onLeadReady);
  const assetsReadyRef = useRef(onAssetsReady);
  const announcedLeadRef = useRef(false);
  const announcedAssetsRef = useRef(false);
  const [leadVisualReady, setLeadVisualReady] = useState(false);
  const leadVisualReadyRef = useRef(false);
  const [preparedSlots, setPreparedSlots] = useState<ReadonlySet<number>>(
    () => new Set(),
  );
  const preparedSlotsRef = useRef(new Set<number>());
  const sourcesCompleteRef = useRef(false);
  const requiredSlotsRef = useRef(0);
  const handleLeadPrepared = useCallback(() => {
    leadVisualReadyRef.current = true;
    setLeadVisualReady(true);
    if (!announcedLeadRef.current) {
      announcedLeadRef.current = true;
      leadReadyRef.current?.();
    }
    invalidate();
  }, [invalidate]);
  const handleSlotPrepared = useCallback((slotIndex: number) => {
    if (preparedSlotsRef.current.has(slotIndex)) return;
    const next = new Set(preparedSlotsRef.current).add(slotIndex);
    preparedSlotsRef.current = next;
    setPreparedSlots(next);
    if (
      sourcesCompleteRef.current &&
      arrivalArtworkReady(true, next, requiredSlotsRef.current) &&
      !announcedAssetsRef.current
    ) {
      announcedAssetsRef.current = true;
      assetsReadyRef.current();
    }
    invalidate();
  }, [invalidate]);

  useEffect(() => {
    leadReadyRef.current = onLeadReady;
    assetsReadyRef.current = onAssetsReady;
  }, [onLeadReady, onAssetsReady]);

  useEffect(() => {
    const covers = new Map<string, THREE.Texture>();
    const sleeves = new Map<string, HTMLImageElement | null>();
    const publish = () => {
      setAssets({ covers: new Map(covers), sleeves: new Map(sleeves) });
    };

    return loadDeckAssets(assetRequests, (request, asset) => {
      if (request.kind === "cover") {
        covers.set(request.url, asset as THREE.Texture);
      } else {
        sleeves.set(request.url, asset as HTMLImageElement | null);
      }
      publish();
    });
  }, [assetRequests]);

  const sourceReadyByProject = useMemo(
    () =>
      projects.map((project) => {
        const url = sized(project.sleeve ?? project.cover.src);
        return project.sleeve
          ? assets.sleeves.has(url)
          : assets.covers.has(url);
      }),
    [projects, assets.covers, assets.sleeves],
  );
  const leadSourceAvailable = sourceReadyByProject[initialFocus] ?? false;
  const sleeveMap = useMemo(
    () => new Map([...assets.sleeves].filter((entry): entry is [string, HTMLImageElement] => Boolean(entry[1]))),
    [assets.sleeves],
  );
  // Source availability is not visual readiness. SleeveMesh reports only once
  // its finished artwork texture has been uploaded and its material committed.
  const leadAvailable = (leadVisualReady || leadVisualReadyRef.current) && leadSourceAvailable;
  const sourcesComplete = sourceReadyByProject.every(Boolean);
  sourcesCompleteRef.current = sourcesComplete;
  requiredSlotsRef.current =
    Math.ceil(Math.max(5, projects.length) / projects.length) * projects.length;

  useEffect(() => {
    if (!leadAvailable || announcedLeadRef.current) return;
    announcedLeadRef.current = true;
    leadReadyRef.current?.();
  }, [leadAvailable]);

  const coverTextures = useMemo(
    () =>
      projects.map((project) =>
        project.sleeve
          ? EMPTY_TEX
          : (assets.covers.get(sized(project.cover.src)) ?? EMPTY_TEX),
      ),
    [projects, assets.covers],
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

  // Source settlement alone is not aggregate readiness: every slot's final
  // CanvasTexture must also be generated, uploaded, and material-bound before
  // TexturePrewarmer takes its one-time scene snapshot.
  const artworkReady = arrivalArtworkReady(
    sourcesComplete,
    preparedSlots,
    slots.length,
  );
  useEffect(() => {
    if (!artworkReady || announcedAssetsRef.current) return;
    announcedAssetsRef.current = true;
    assetsReadyRef.current();
  }, [artworkReady]);

  const layout = useMemo(() => {
    if (caseStyle === "vhs") return measure(size.width, size.height);
    return measure(
      size.width,
      size.height,
      DVD_CASE_DIMENSIONS.width,
      DVD_CASE_DIMENSIONS.height,
      DVD_CASE_PEEK_DISTANCE,
      DVD_CASE_ASSEMBLY_LONG_SIDE,
    );
  }, [caseStyle, size.width, size.height]);
  const reducedMotion = useMemo(prefersReducedMotion, []);

  const worldPerPx = (20 * Math.tan(THREE.MathUtils.degToRad(7))) / size.height;
  const outerRefs = useRef<(THREE.Group | null)[]>([]);
  const innerRefs = useRef<(THREE.Group | null)[]>([]);
  const recheckHoverRef = useRef<(() => void) | null>(null);

  const arrivalAnimRef = useRef({
    loadingStartedAt: 0,
    handoffStartedAt: 0,
    complete: false,
    completeSent: false,
  });
  const arrivalRef = useRef({
    phase: arrivalPhase,
    entered,
    leadAvailable,
    reducedMotion,
    onArrivalComplete,
  });
  arrivalRef.current = {
    phase: arrivalPhase,
    entered,
    leadAvailable,
    reducedMotion,
    onArrivalComplete,
  };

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

  const startSlot = useMemo(
    () => Math.max(0, slots.findIndex((s) => s.project === initialFocus)),
    [slots, initialFocus],
  );
  const priorities = useMemo(
    () => arrivalRingRanks(slots.length, startSlot),
    [slots.length, startSlot],
  );
  const arrivalMaxRank = useMemo(
    () => priorities.reduce((max, rank) => Math.max(max, rank), 0),
    [priorities],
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
  }, [intro, hidden, arrivalPhase, leadAvailable, invalidate]);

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
    const arrivalLocked = (): boolean => {
      const { entered: curEntered, phase } = arrivalRef.current;
      if (phase === "complete") return false;
      return arrivalInteractionsLocked(
        phase,
        curEntered,
        s.enter,
        arrivalAnimRef.current.complete,
      );
    };
    const total = slots.length * layout.spacing;
    const distOf = (idx: number) =>
      mod(idx * layout.spacing - s.offset + total / 2, total) - total / 2;

    const hitTest = (cx: number, cy: number): number => {
      const rect = container.getBoundingClientRect();
      const { x, y } = unbendPoint(cx, cy, rect);
      const lx = x - rect.left - rect.width / 2;
      const ly = y - rect.top;
      const scale = layout.tapeW / TAPE.w;
      const isDvd = caseStyle !== "vhs";
      const caseLongSide = isDvd ? DVD_CASE_DIMENSIONS.width : CASE.w;
      const caseShortSide = isDvd ? DVD_CASE_DIMENSIONS.height : CASE.h;
      const peek = isDvd
        ? DVD_CASE_PEEK_DISTANCE
        : layout.quarter
          ? PEEK.quarter
          : PEEK.wide;
      const halfW = (layout.quarter ? caseShortSide : caseLongSide) / 2;
      const halfH = (layout.quarter ? caseLongSide : caseShortSide) / 2;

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
        arrivalLocked() ||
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
      if (hidden || arrivalLocked()) return;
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
      if (hidden || arrivalLocked() || e.target instanceof HTMLInputElement) return;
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
      if (hidden || arrivalLocked() || e.button > 0) return;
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
  }, [gl, layout, slots, snapToSlot, hidden, onOpen, onHover, invalidate, caseStyle]);

  useFrame((state, rawDelta) => {
    const s = stateRef.current;
    const dt = s.idle ? 1 / 60 : Math.min(rawDelta, 0.1);
    const dtLong = s.idle ? 1 / 60 : Math.min(rawDelta, 3);

    const arrival = arrivalRef.current;
    const arrivalAnim = arrivalAnimRef.current;
    const choreographed = !arrival.entered && arrival.phase !== undefined;
    const nowSeconds = performance.now() / 1000;
    let arrivalJustCompleted = false;

    if (choreographed) {
      if (
        (arrival.phase === "lead-ready" || arrival.phase === "ready") &&
        arrival.leadAvailable &&
        !arrivalAnim.loadingStartedAt
      ) {
        arrivalAnim.loadingStartedAt = nowSeconds;
      }
      if (arrival.phase === "handoff" && !arrivalAnim.handoffStartedAt) {
        arrivalAnim.handoffStartedAt = nowSeconds;
        if (arrival.reducedMotion) {
          arrivalAnim.complete = true;
          s.enter = 1;
          arrivalJustCompleted = true;
        }
      }
      if (arrival.phase === "degraded" && s.enter < 1) {
        s.enter = arrival.reducedMotion
          ? 1
          : Math.min(1, s.enter + dtLong / ENTER_SECONDS);
        if (s.enter >= 1 && !arrivalAnim.completeSent) {
          arrivalAnim.complete = true;
          arrivalJustCompleted = true;
        }
      }
      if (arrival.phase === "complete") {
        // Late readiness must not snap a still-running degraded entrance.
        // Only a completed/explicit rail state may force the final entrance.
        arrivalAnim.complete = true;
        if (arrival.entered || s.enter >= 1) s.enter = 1;
      }
      if (
        arrival.phase === "handoff" &&
        !arrivalAnim.complete &&
        arrivalAnim.handoffStartedAt &&
        arrivalHandoffDone(nowSeconds - arrivalAnim.handoffStartedAt, arrivalMaxRank)
      ) {
        arrivalAnim.complete = true;
        s.enter = 1;
        arrivalJustCompleted = true;
      }
    } else if (intro) {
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
      const railX = arc.x * worldPerPx;
      const railY =
        baseY - arc.drop * worldPerPx - s.sink * size.height * worldPerPx;
      const railZ = -Math.abs(squashedAlong) * worldPerPx * 0.45 * s.squash;
      const baseTilt = layout.quarter ? Math.PI / 2 : 0;
      const motionMul = reducedMotion ? 0 : 1;
      const settledRotX =
        -0.42 * s.squash -
        0.16 * s.tilt.y * focusWeight * motionMul +
        0.6 * s.sink;
      const settledRotY =
        THREE.MathUtils.clamp(-11e-5 * s.velocity, -0.55, 0.55) +
        0.22 * s.tilt.x * focusWeight * motionMul;
      const settledRotZ = baseTilt - arc.angle;

      let visible =
        enterRaw > 0.001 &&
        Math.abs(arc.angle) < 1.2 &&
        Math.abs(arc.x) < size.width / 2 + layout.shownW;
      let poseX = railX;
      let poseY = railY - (1 - enterEased) * size.height * 0.75 * worldPerPx;
      let poseZ = railZ;
      let rotX = -(0.9 * (1 - enterEased)) + settledRotX;
      let rotY = settledRotY;
      let rotZ = settledRotZ;
      let poseScale = 1;
      let litEnter = enterEased;

      if (choreographed) {
        if (arrival.phase === "waiting") {
          visible = false;
        } else if (arrival.phase === "lead-ready" || arrival.phase === "ready") {
          if (idx === startSlot && arrival.leadAvailable) {
            visible = true;
            litEnter = 1;
            if (arrival.reducedMotion) {
              poseX = railX;
              poseY = railY;
              poseZ = railZ;
              rotX = settledRotX;
              rotY = settledRotY;
              rotZ = settledRotZ;
            } else {
              const pose = arrivalLoadingPose(nowSeconds - arrivalAnim.loadingStartedAt);
              poseX = pose.x * size.width * worldPerPx;
              poseY =
                (size.height / 2 -
                  size.height * ARRIVAL_MOTION_CONFIG.lead.stageAnchorY -
                  pose.y * size.height) *
                worldPerPx;
              poseZ = pose.z * size.height * worldPerPx;
              rotX = pose.tiltX;
              rotY = pose.tiltY;
              rotZ = baseTilt + pose.angle;
              poseScale = pose.scale;
            }
          } else {
            visible = false;
          }
        } else if (arrival.phase === "handoff" && !arrivalAnim.complete) {
          const elapsed = nowSeconds - arrivalAnim.handoffStartedAt;
          if (idx === startSlot) {
            const progress = arrivalLeadProgress(elapsed);
            const pose = arrivalLoadingPose(
              arrivalAnim.loadingStartedAt
                ? arrivalAnim.handoffStartedAt - arrivalAnim.loadingStartedAt
                : 0,
            );
            const loadingX = pose.x * size.width * worldPerPx;
            const loadingY =
              (size.height / 2 -
                size.height * ARRIVAL_MOTION_CONFIG.lead.stageAnchorY -
                pose.y * size.height) *
              worldPerPx;
            const loadingZ = pose.z * size.height * worldPerPx;
            poseX = loadingX + (railX - loadingX) * progress;
            poseY = loadingY + (railY - loadingY) * progress;
            poseZ = loadingZ + (railZ - loadingZ) * progress;
            rotX = pose.tiltX + (settledRotX - pose.tiltX) * progress;
            rotY = pose.tiltY + (settledRotY - pose.tiltY) * progress;
            rotZ = baseTilt + pose.angle + (settledRotZ - baseTilt - pose.angle) * progress;
            poseScale = pose.scale + (1 - pose.scale) * progress;
            visible = true;
            litEnter = 1;
          } else {
            const side = along < 0 ? -1 : 1;
            const fan = arrivalFanPose(elapsed, priorities[idx], side);
            const { rotation } = ARRIVAL_MOTION_CONFIG.peers;
            visible =
              fan.progress > 0.001 &&
              Math.abs(arc.angle) < 1.2 &&
              Math.abs(arc.x) < size.width / 2 + layout.shownW;
            litEnter = fan.opacity;
            poseX =
              railX +
              fan.x *
                Math.min(
                  size.width,
                  Math.abs(arc.x) * ARRIVAL_MOTION_CONFIG.peers.lateralRailCap,
                ) *
                worldPerPx;
            poseY = railY - fan.y * size.height * worldPerPx;
            poseZ = railZ + fan.z * size.height * worldPerPx;
            rotX = settledRotX - rotation.tiltXRadians * (1 - fan.eased);
            rotY = settledRotY + side * rotation.tiltYRadians * (1 - fan.eased);
            rotZ = settledRotZ - side * rotation.angleRadians * (1 - fan.eased);
            poseScale = fan.scale;
          }
        }
      }

      outer.visible = visible;
      outer.position.set(poseX, poseY, poseZ);
      outer.scale.setScalar(meshScale * poseScale);
      inner.rotation.set(rotX, rotY, rotZ);

      const drive = getDrive(idx);
      const litT = THREE.MathUtils.clamp(1 - absAlong / (0.55 * layout.spacing), 0, 1);
      drive.lit = litT * litT * (3 - 2 * litT) * litEnter * (1 - s.sink);

      if (caseStyle === "vhs") {
        const finalState =
          !choreographed ||
          arrival.phase === "complete" ||
          arrival.phase === "degraded" ||
          arrivalAnim.complete;
        const shouldPeek =
          finalState &&
          absAlong < 0.12 * layout.spacing &&
          !s.dragging &&
          s.squash < 0.35 &&
          litEnter > 0.98 &&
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
      } else {
        const finalState =
          !choreographed ||
          arrival.phase === "complete" ||
          arrival.phase === "degraded" ||
          arrivalAnim.complete;
        const peekGoal = shouldDvdPeek(
          finalState,
          preparedSlotsRef.current.has(idx),
          visible,
          absAlong,
          layout.spacing,
          s.dragging,
          s.squash,
          litEnter,
          s.sink,
        )
          ? 1
          : 0;
        drive.out = advanceDvdPeek(drive.out, peekGoal, dt, reducedMotion);
        if (drive.out !== peekGoal) peekMoving = true;
      }
    });

    if (arrivalJustCompleted && !arrivalAnim.completeSent) {
      arrivalAnim.completeSent = true;
      arrival.onArrivalComplete?.();
    }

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

    const arrivalBusy = arrivalPhaseBusy(
      arrival.phase,
      arrival.entered,
      s.enter,
      arrivalAnim.complete,
    );

    const busy =
      s.dragging ||
      s.offset !== s.target ||
      s.velocity !== 0 ||
      s.squash !== 0 ||
      arrivalBusy ||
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
              {caseStyle === "vhs" ? (
                <>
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
                    sourceReady={sourceReadyByProject[slot.project] ?? false}
                    onPrepared={() => {
                      if (idx === startSlot) handleLeadPrepared();
                      handleSlotPrepared(idx);
                    }}
                  />
                </>
              ) : (
                <DvdCase
                  image={
                    (proj.sleeve ? sleeveMap.get(sized(proj.sleeve)) : undefined) ??
                    (coverTextures[slot.project]?.image as HTMLImageElement | null)
                  }
                  title={proj.title}
                  description={proj.description}
                  discipline={proj.discipline}
                  year={proj.year}
                  drive={getDrive(idx)}
                  priority={priorities[idx]}
                  sourceReady={sourceReadyByProject[slot.project] ?? false}
                  onPrepared={() => {
                    if (idx === startSlot) handleLeadPrepared();
                    handleSlotPrepared(idx);
                  }}
                />
              )}
            </group>
          </group>
        );
      })}
    </>
  );
}

export { DeckCarousel };
