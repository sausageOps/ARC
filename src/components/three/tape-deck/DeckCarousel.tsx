"use client";

/**
 * The cassette carousel: tape placement, drag/wheel/fling interaction, the
 * settle physics and the per-frame drive updates.
 *
 * Split out of TapeDeck3D.tsx during Phase 6. This is the largest cohesive
 * unit in the deck and it was moved verbatim — no internal reorganisation, no
 * change to any constant, easing or delta-time calculation.
 *
 * It is still rendered inside <Canvas> (useFrame), and it owns the module-level
 * EMPTY_TEX fallback texture and the drives pool, which stay with it so that
 * there is exactly one of each.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import * as THREE from "three";
import ClearTape, { type TapeDrive } from "@/components/three/ClearTape";
import {
  SafeImageLoader,
  SafeTextureLoader,
} from "@/components/three/SafeLoaders";
import { unbendPoint } from "@/lib/bend";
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
import { SleeveMesh } from "./SleeveMesh";
import type { DeckStageProps } from "./types";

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

export { DeckCarousel };
