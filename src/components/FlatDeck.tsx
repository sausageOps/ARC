"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DeckStageProps } from "@/components/three/TapeDeck3D";
import { plasticScratchSvgDataUrl } from "@/components/jewel-case/scratch-pattern";
import { markArrivalSlotLoaded } from "@/lib/arrival";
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
import { setLoadProgress } from "@/lib/screen";
import {
  ENTER_SECONDS,
  FLING_MAX,
  measure,
  mod,
  onArc,
  sized,
  WHEEL_IDLE_MS,
} from "@/lib/tape-dims";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeOutCubic = (v: number) => 1 - Math.pow(1 - v, 3);

export default function FlatDeck(props: DeckStageProps) {
  const {
    projects,
    intro,
    entered = false,
    focusIndex,
    arrivalPhase,
    onActive,
    onOpen,
    onHover,
    onSettle,
    onLayout,
    onLeadReady,
    onArrivalComplete,
    onReady,
  } = props;

  const rootRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const dimRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const discRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const discProgressRef = useRef<number[]>([]);
  const scratchByProject = useMemo(
    () => new Map(projects.flatMap((project) => project.jewelCase ? [
      [
        project.slug,
        plasticScratchSvgDataUrl(
          project.jewelCase.projectId,
          project.jewelCase.scratchSeed,
          project.jewelCase.scratchVariation,
        ),
      ] as const,
    ] : [])),
    [projects],
  );
  const loadedSlotsRef = useRef(new Set<number>());
  const loadedImagesRef = useRef(new Map<number, Set<string>>());
  const wakeRef = useRef<() => void>(() => {});

  const slots = useMemo(
    () =>
      Array.from(
        {
          length: Math.ceil(Math.max(5, projects.length) / projects.length) * projects.length,
        },
        (_, idx) => idx % projects.length,
      ),
    [projects],
  );

  const [box, setBox] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() =>
      setBox({ w: el.clientWidth, h: el.clientHeight }),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const layout = useMemo(() => (box ? measure(box.w, box.h) : null), [box]);

  useEffect(() => {
    if (layout) {
      onLayout({
        centerY: layout.centerY,
        width: layout.shownW,
        height: layout.shownH,
      });
    }
  }, [layout, onLayout]);

  const [initialFocus] = useState(focusIndex);
  const leadSlot = Math.max(0, slots.indexOf(initialFocus));
  const arrivalRanks = useMemo(
    () => arrivalRingRanks(slots.length, leadSlot),
    [slots.length, leadSlot],
  );
  const arrivalMaxRank = useMemo(
    () => arrivalRanks.reduce((max, rank) => Math.max(max, rank), 0),
    [arrivalRanks],
  );
  const announcedLead = useRef(false);
  const announcedReady = useRef(false);
  const onImgDone = useCallback(
    (slotIdx: number, assetKey: string) => {
      const settledImages = loadedImagesRef.current.get(slotIdx) ?? new Set<string>();
      settledImages.add(assetKey);
      loadedImagesRef.current.set(slotIdx, settledImages);
      const project = projects[slots[slotIdx]];
      const needsBothArtworkSources = Boolean(
        project?.jewelCase &&
        project.jewelCase.caseArtwork !== project.jewelCase.cdArtwork,
      );
      if (needsBothArtworkSources && settledImages.size < 2) return;
      const loaded = markArrivalSlotLoaded(
        loadedSlotsRef.current,
        slotIdx,
        slots.length,
      );
      if (!loaded) return;
      setLoadProgress(loaded.progress);
      if (slotIdx === leadSlot && !announcedLead.current) {
        announcedLead.current = true;
        onLeadReady?.();
      }
      if (loaded.allLoaded && !announcedReady.current) {
        announcedReady.current = true;
        onReady();
      }
      wakeRef.current();
    },
    [leadSlot, onLeadReady, onReady, projects, slots],
  );

  const stateRef = useRef({
    offset: 0,
    target: 0,
    vel: 0,
    dragging: false,
    down: false,
    moved: 0,
    lastX: 0,
    lastT: 0,
    dragV: 0,
    from: 0,
    active: -1,
    settled: -1,
    hovered: null as number | null,
    enter: entered ? 1 : 0,
    last: 0,
    raf: 0,
    placed: false,
    spacing: 0,
    loadingStartedAt: 0,
    handoffStartedAt: 0,
    arrivalComplete: false,
    arrivalCompleteSent: false,
  });

  const latestRef = useRef({
    intro,
    entered,
    arrivalPhase,
    onActive,
    onOpen,
    onHover,
    onSettle,
    onArrivalComplete,
  });

  useEffect(() => {
    latestRef.current = {
      intro,
      entered,
      arrivalPhase,
      onActive,
      onOpen,
      onHover,
      onSettle,
      onArrivalComplete,
    };
  });

  useEffect(() => {
    wakeRef.current();
  }, [intro, focusIndex, arrivalPhase]);

  useEffect(() => {
    if (!layout || !box) return;
    const s = stateRef.current;
    const reduced = prefersReducedMotion();
    const sp = layout.spacing;
    const total = slots.length * sp;

    if (!s.placed) {
      s.placed = true;
      s.offset = s.target = Math.max(0, slots.indexOf(initialFocus)) * sp;
    }
    const snap = (x: number) => Math.round(x / sp) * sp;
    s.offset = s.target = snap((s.target / (s.spacing || sp)) * sp);
    s.spacing = sp;

    const alongOf = (idx: number) => mod(idx * sp - s.offset + total / 2, total) - total / 2;

    const step = (now: number) => {
      const dt = s.last ? Math.min(0.1, (now - s.last) / 1000) : 1 / 60;
      s.last = now;
      if (!s.dragging) {
        if (reduced) {
          s.offset = s.target;
          s.vel = 0;
        } else {
          const next = springTo(s.offset, s.vel, s.target, dt);
          s.offset = next.x;
          s.vel = next.v;
          if (Math.abs(s.target - s.offset) < 0.5 && Math.abs(s.vel) < 5) {
            s.offset = s.target;
            s.vel = 0;
          }
        }
      }

      const {
        intro: curIntro,
        entered: curEntered,
        arrivalPhase: curPhase,
        onActive: emitActive,
        onSettle: emitSettle,
        onArrivalComplete: emitArrivalComplete,
      } = latestRef.current;
      const choreographed = !curEntered && curPhase !== undefined;
      const nowSeconds = now / 1000;
      let arrivalJustCompleted = false;

      if (choreographed) {
        const leadAvailable = loadedSlotsRef.current.has(leadSlot);
        if (
          (curPhase === "lead-ready" || curPhase === "ready") &&
          leadAvailable &&
          !s.loadingStartedAt
        ) {
          s.loadingStartedAt = nowSeconds;
        }
        if (curPhase === "handoff" && !s.handoffStartedAt) {
          s.handoffStartedAt = nowSeconds;
          if (reduced) {
            s.arrivalComplete = true;
            s.enter = 1;
            arrivalJustCompleted = true;
          }
        }
        if (curPhase === "degraded" && s.enter < 1) {
          s.enter = reduced ? 1 : Math.min(1, s.enter + dt / ENTER_SECONDS);
          if (s.enter >= 1 && !s.arrivalCompleteSent) {
            s.arrivalComplete = true;
            arrivalJustCompleted = true;
          }
        }
        if (curPhase === "complete") {
          // Complete normally follows the completed fallback above. This is
          // only a guard for externally supplied completion states.
          s.arrivalComplete = true;
          if (latestRef.current.entered) s.enter = 1;
        }
        if (
          curPhase === "handoff" &&
          !s.arrivalComplete &&
          s.handoffStartedAt &&
          arrivalHandoffDone(nowSeconds - s.handoffStartedAt, arrivalMaxRank)
        ) {
          s.arrivalComplete = true;
          s.enter = 1;
          arrivalJustCompleted = true;
        }
      } else if ((curIntro || curEntered) && s.enter < 1) {
        s.enter = reduced ? 1 : Math.min(1, s.enter + dt / ENTER_SECONDS);
      }

      let peekMoving = false;
      const finalState =
        !choreographed ||
        curPhase === "complete" ||
        curPhase === "degraded" ||
        s.arrivalComplete;
      for (let i = 0; i < slots.length; i++) {
        const el = itemRefs.current[i];
        if (!el) continue;
        const along = alongOf(i);
        const arc = onArc(along, layout.arcR);
        const rank = Math.abs(Math.round(along / sp));
        const enterAmt = easeOutCubic(clamp01(1.7 * s.enter - 0.22 * rank));
        const railX = box.w / 2 + arc.x - layout.shownW / 2;
        const railY = layout.centerY + arc.drop - layout.shownH / 2;
        let visible = Math.abs(arc.angle) <= 1.3;
        let opacity = enterAmt;
        let x = railX;
        let y = railY + (1 - enterAmt) * box.h * 0.6;
        let z = 0;
        let angle = arc.angle;
        let tiltX = 0;
        let tiltY = 0;
        let scale = 1;
        const temporaryTransform =
          choreographed &&
          !reduced &&
          (curPhase === "lead-ready" ||
            curPhase === "ready" ||
            (curPhase === "handoff" && !s.arrivalComplete));

        if (choreographed) {
          if (curPhase === "waiting") {
            visible = false;
          } else if (curPhase === "lead-ready" || curPhase === "ready") {
            if (i === leadSlot && loadedSlotsRef.current.has(leadSlot)) {
              if (reduced) {
                x = railX;
                y = railY;
                angle = arc.angle;
              } else {
                const pose = arrivalLoadingPose(nowSeconds - s.loadingStartedAt);
                x = box.w / 2 - layout.shownW / 2 + pose.x * box.w;
                y =
                  box.h * ARRIVAL_MOTION_CONFIG.lead.stageAnchorY -
                  layout.shownH / 2 +
                  pose.y * box.h;
                z = pose.z * box.h;
                angle = pose.angle;
                tiltX = pose.tiltX;
                tiltY = pose.tiltY;
                scale = pose.scale;
              }
              opacity = 1;
            } else {
              visible = false;
            }
          } else if (curPhase === "handoff" && !s.arrivalComplete) {
            const elapsed = nowSeconds - s.handoffStartedAt;
            if (i === leadSlot) {
              const progress = arrivalLeadProgress(elapsed);
              const pose = arrivalLoadingPose(
                s.loadingStartedAt ? s.handoffStartedAt - s.loadingStartedAt : 0,
              );
              const loadingX = box.w / 2 - layout.shownW / 2 + pose.x * box.w;
              const loadingY =
                box.h * ARRIVAL_MOTION_CONFIG.lead.stageAnchorY -
                layout.shownH / 2 +
                pose.y * box.h;
              const loadingZ = pose.z * box.h;
              x = loadingX + (railX - loadingX) * progress;
              y = loadingY + (railY - loadingY) * progress;
              z = loadingZ * (1 - progress);
              angle = pose.angle + (arc.angle - pose.angle) * progress;
              tiltX = pose.tiltX * (1 - progress);
              tiltY = pose.tiltY * (1 - progress);
              scale = pose.scale + (1 - pose.scale) * progress;
              opacity = 1;
            } else {
              const side = along < 0 ? -1 : 1;
              const fan = arrivalFanPose(elapsed, arrivalRanks[i], side);
              const { rotation } = ARRIVAL_MOTION_CONFIG.peers;
              visible = fan.progress > 0.001 && Math.abs(arc.angle) <= 1.3;
              opacity = fan.opacity;
              x =
                railX +
                fan.x *
                  Math.min(
                    box.w,
                    Math.abs(arc.x) * ARRIVAL_MOTION_CONFIG.peers.lateralRailCap,
                  );
              y = railY + fan.y * box.h;
              z = fan.z * box.h;
              angle = arc.angle + side * rotation.angleRadians * (1 - fan.eased);
              tiltX = -rotation.tiltXRadians * (1 - fan.eased);
              tiltY = side * rotation.tiltYRadians * (1 - fan.eased);
              scale = fan.scale;
            }
          }
        }

        el.style.visibility = visible ? "visible" : "hidden";
        el.style.opacity = String(opacity);
        el.style.transform = temporaryTransform
          ? `perspective(${Math.round(box.h * 1.8)}px) translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateX(${tiltX.toFixed(4)}rad) rotateY(${tiltY.toFixed(4)}rad) rotate(${angle.toFixed(4)}rad) scale(${scale.toFixed(4)})`
          : `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${angle.toFixed(4)}rad)`;
        const focusAmt = clamp01(1 - Math.abs(along) / sp);
        const dim = dimRefs.current[i];
        if (dim) dim.style.opacity = String(((1 - focusAmt) * 0.86).toFixed(3));

        const project = projects[slots[i]];
        const disc = discRefs.current[i];
        if (disc && project.jewelCase) {
          const centered = Math.abs(along) < 0.12 * sp;
          const shouldPeek =
            finalState && centered && !s.dragging && s.enter > 0.95 && visible;
          const goal = shouldPeek ? 1 : 0;
          const current = discProgressRef.current[i] ?? 0;
          const next = reduced
            ? goal
            : current + (goal - current) * (1 - Math.exp(-dt * (goal ? 2.2 : 4)));
          const settled = Math.abs(next - goal) < 0.001 ? goal : next;
          discProgressRef.current[i] = settled;
          disc.style.opacity = settled.toFixed(3);
          disc.style.transform = `translate3d(0, ${(settled * 22).toFixed(2)}%, 0)`;
          if (Math.abs(settled - goal) > 0.001) peekMoving = true;
        }
      }

      if (arrivalJustCompleted && !s.arrivalCompleteSent) {
        s.arrivalCompleteSent = true;
        emitArrivalComplete?.();
      }

      const centerSlot = mod(Math.round(s.offset / sp), slots.length);
      if (centerSlot !== s.active) {
        s.active = centerSlot;
        emitActive(slots[centerSlot]);
      }

      const arrivalBusy = arrivalPhaseBusy(
        curPhase,
        curEntered,
        s.enter,
        s.arrivalComplete,
      );

      if (
        s.dragging ||
        s.offset !== s.target ||
        peekMoving ||
        arrivalBusy ||
        ((curIntro || curEntered) && s.enter < 1)
      ) {
        s.raf = requestAnimationFrame(step);
      } else {
        s.raf = 0;
        s.last = 0;
        if ((curIntro || curEntered) && s.settled !== centerSlot) {
          s.settled = centerSlot;
          emitSettle(slots[centerSlot]);
        }
      }
    };

    const wake = () => {
      if (!s.raf) s.raf = requestAnimationFrame(step);
    };
    wakeRef.current = wake;
    wake();

    const html = document.documentElement;
    const isUI = (t: EventTarget | null) =>
      t instanceof Element && Boolean(t.closest("a, button, [role='dialog']"));
    const arrivalLocked = (): boolean => {
      const { entered: curEntered, arrivalPhase: curPhase } = latestRef.current;
      return arrivalInteractionsLocked(curPhase, curEntered, s.enter, s.arrivalComplete);
    };

    const hitTest = (cx: number, cy: number): number => {
      const rect = rootRef.current?.getBoundingClientRect();
      if (!rect) return -1;
      const lx = cx - rect.left - box.w / 2;
      const ly = cy - rect.top;
      for (let i = 0; i < slots.length; i++) {
        const along = alongOf(i);
        const arc = onArc(along, layout.arcR);
        if (Math.abs(arc.angle) > 1.2) continue;
        const dx = lx - arc.x;
        const dy = ly - (layout.centerY + arc.drop);
        const c = Math.cos(arc.angle);
        const sn = Math.sin(arc.angle);
        const rx = dx * c + dy * sn;
        const ry = -dx * sn + dy * c;
        if (Math.abs(rx) <= layout.shownW / 2 && Math.abs(ry) <= layout.shownH / 2) {
          return i;
        }
      }
      return -1;
    };

    const onDown = (e: PointerEvent) => {
      if (arrivalLocked() || e.button > 0 || isUI(e.target)) return;
      s.down = true;
      s.moved = 0;
      s.lastX = e.clientX;
      s.lastT = performance.now();
      s.dragV = 0;
      s.from = snap(s.offset);
    };

    const onMove = (e: PointerEvent) => {
      if (s.down) {
        const dx = e.clientX - s.lastX;
        const now = performance.now();
        s.moved += Math.abs(dx);
        if (s.moved > 4) s.dragging = true;
        if (s.dragging) {
          s.offset -= dx;
          s.target = s.offset;
          const v = (-dx / Math.max(8, now - s.lastT)) * 1000;
          s.dragV = 0.6 * s.dragV + 0.4 * v;
          wake();
        }
        s.lastX = e.clientX;
        s.lastT = now;
      }
      if (e.pointerType === "mouse" && !arrivalLocked()) {
        const hit = isUI(e.target) ? -1 : hitTest(e.clientX, e.clientY);
        html.classList.toggle("tape-over", hit >= 0);
        const proj = hit >= 0 ? slots[hit] : null;
        if (proj !== s.hovered) {
          s.hovered = proj;
          latestRef.current.onHover(proj);
        }
      }
    };

    const onUp = (e: PointerEvent) => {
      if (!s.down) return;
      s.down = false;
      if (s.dragging) {
        s.dragging = false;
        const rel = releaseSpeed(s.dragV, performance.now() - s.lastT, FLING_MAX);
        s.vel = rel;
        s.target = settleSlot(s.offset + rel / SETTLE, s.from, sp);
        wake();
        return;
      }
      const hit = hitTest(e.clientX, e.clientY);
      if (hit < 0) return;
      const d = alongOf(hit);
      if (Math.abs(d) < 0.25 * sp) {
        latestRef.current.onOpen(slots[hit]);
      } else {
        s.target = snap(s.offset + d);
        wake();
      }
    };

    let wheelTimer = 0;
    let wheeling = false;
    const onWheel = (e: WheelEvent) => {
      if (arrivalLocked() || document.querySelector(".vhs-about, .pj-zoom")) return;
      e.preventDefault();
      if (!wheeling) {
        wheeling = true;
        s.from = snap(s.target);
      }
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      s.target += (e.deltaMode === 1 ? 16 * delta : delta) * 1.2;
      window.clearTimeout(wheelTimer);
      wheelTimer = window.setTimeout(() => {
        wheeling = false;
        s.target = settleSlot(s.target, s.from, sp);
        wake();
      }, WHEEL_IDLE_MS);
      wake();
    };

    const onKey = (e: KeyboardEvent) => {
      if (
        arrivalLocked() ||
        (e.key !== "ArrowRight" && e.key !== "ArrowLeft") ||
        document.querySelector(".vhs-about, .pj-zoom")
      ) {
        return;
      }
      e.preventDefault();
      s.target = snap(s.target) + (e.key === "ArrowRight" ? sp : -sp);
      wake();
    };

    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(s.raf);
      s.raf = 0;
      window.clearTimeout(wheelTimer);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
      html.classList.remove("tape-over");
      wakeRef.current = () => {};
    };
  }, [layout, box, projects, slots, initialFocus, leadSlot, arrivalRanks, arrivalMaxRank]);

  useEffect(() => {
    const s = stateRef.current;
    if (!layout || s.active < 0 || slots[s.active] === focusIndex) return;
    const total = slots.length * layout.spacing;
    let best = Infinity;
    slots.forEach((p, idx) => {
      if (p !== focusIndex) return;
      const d = mod(idx * layout.spacing - s.offset + total / 2, total) - total / 2;
      if (Math.abs(d) < Math.abs(best)) best = d;
    });
    if (Number.isFinite(best)) s.target = s.offset + best;
    wakeRef.current();
  }, [focusIndex, layout, slots]);

  return (
    <div ref={rootRef} className="flat-deck" aria-hidden={true}>
      {layout &&
        slots.map((projIdx, slotIdx) => {
          const p = projects[projIdx];
          const caseArtwork = p.jewelCase?.caseArtwork ?? p.sleeve ?? p.cover.src;
          const cdArtwork = p.jewelCase?.cdArtwork ?? caseArtwork;
          return (
            <div
              key={slotIdx}
              ref={(el) => {
                itemRefs.current[slotIdx] = el;
              }}
              className="flat-tape"
              style={{
                width: layout.shownW,
                height: layout.shownH,
                visibility: "hidden",
              }}
            >
              {p.jewelCase ? (
                <div className="flat-jewel-case" data-project={p.slug}>
                  <span
                    ref={(el) => {
                      discRefs.current[slotIdx] = el;
                    }}
                    className="flat-jewel-disc"
                    aria-hidden="true"
                  >
                    <img
                      className="flat-jewel-disc-art"
                      src={cdArtwork}
                      alt=""
                      aria-hidden={true}
                      draggable={false}
                      decoding="async"
                      onLoad={() => onImgDone(slotIdx, "cd")}
                      onError={() => onImgDone(slotIdx, "cd")}
                    />
                    <i />
                  </span>
                  <img
                    className="flat-jewel-art"
                    src={caseArtwork}
                    alt=""
                    draggable={false}
                    decoding="async"
                    onLoad={() => onImgDone(slotIdx, "case")}
                    onError={() => onImgDone(slotIdx, "case")}
                  />
                  <span
                    className="flat-jewel-scratches"
                    style={{ backgroundImage: `url("${scratchByProject.get(p.slug)}")` }}
                    aria-hidden="true"
                  />
                  <span className="flat-jewel-lid" aria-hidden="true" />
                  <span className="flat-jewel-spine" aria-hidden="true" />
                </div>
              ) : (
                <img
                  src={sized(p.sleeve ?? p.cover.src)}
                  alt=""
                  draggable={false}
                  decoding="async"
                  onLoad={() => onImgDone(slotIdx, "artwork")}
                  onError={() => onImgDone(slotIdx, "artwork")}
                />
              )}
              <span
                ref={(el) => {
                  dimRefs.current[slotIdx] = el;
                }}
                className="flat-dim"
              />
            </div>
          );
        })}
    </div>
  );
}
