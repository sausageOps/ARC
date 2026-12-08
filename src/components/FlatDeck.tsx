"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DeckStageProps } from "@/components/three/TapeDeck3D";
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
    onActive,
    onOpen,
    onHover,
    onSettle,
    onLayout,
    onReady,
  } = props;

  const rootRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const dimRefs = useRef<(HTMLSpanElement | null)[]>([]);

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

  const loadedCount = useRef(0);
  const announcedReady = useRef(false);
  const onImgDone = useCallback(() => {
    loadedCount.current += 1;
    setLoadProgress(Math.round((100 * loadedCount.current) / slots.length));
    if (!announcedReady.current && loadedCount.current >= slots.length) {
      announcedReady.current = true;
      onReady();
    }
  }, [slots.length, onReady]);

  const [initialFocus] = useState(focusIndex);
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
  });

  const latestRef = useRef({
    intro,
    entered,
    onActive,
    onOpen,
    onHover,
    onSettle,
  });

  useEffect(() => {
    latestRef.current = {
      intro,
      entered,
      onActive,
      onOpen,
      onHover,
      onSettle,
    };
  });

  const wakeRef = useRef<() => void>(() => {});

  useEffect(() => {
    wakeRef.current();
  }, [intro, focusIndex]);

  useEffect(() => {
    if (!layout || !box) return;
    const s = stateRef.current;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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
        onActive: emitActive,
        onSettle: emitSettle,
      } = latestRef.current;

      if ((curIntro || curEntered) && s.enter < 1) {
        s.enter = reduced ? 1 : Math.min(1, s.enter + dt / ENTER_SECONDS);
      }

      for (let i = 0; i < slots.length; i++) {
        const el = itemRefs.current[i];
        if (!el) continue;
        const along = alongOf(i);
        const arc = onArc(along, layout.arcR);
        if (Math.abs(arc.angle) > 1.3) {
          el.style.visibility = "hidden";
          continue;
        }
        const rank = Math.abs(Math.round(along / sp));
        const enterAmt = easeOutCubic(clamp01(1.7 * s.enter - 0.22 * rank));
        const rise = (1 - enterAmt) * box.h * 0.6;
        el.style.visibility = "visible";
        el.style.opacity = String(enterAmt);
        el.style.transform = `translate(${(box.w / 2 + arc.x - layout.shownW / 2).toFixed(1)}px, ${(layout.centerY + arc.drop + rise - layout.shownH / 2).toFixed(1)}px) rotate(${arc.angle.toFixed(4)}rad)`;
        const focusAmt = clamp01(1 - Math.abs(along) / sp);
        const dim = dimRefs.current[i];
        if (dim) dim.style.opacity = String(((1 - focusAmt) * 0.86).toFixed(3));
      }

      const centerSlot = mod(Math.round(s.offset / sp), slots.length);
      if (centerSlot !== s.active) {
        s.active = centerSlot;
        emitActive(slots[centerSlot]);
      }

      if (
        s.dragging ||
        s.offset !== s.target ||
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
      if (e.button > 0 || isUI(e.target)) return;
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
      if (e.pointerType === "mouse") {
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
      if (document.querySelector(".vhs-about, .pj-zoom")) return;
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
  }, [layout, box, slots, initialFocus]);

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
              <img
                src={sized(p.sleeve ?? p.cover.src)}
                alt=""
                draggable={false}
                decoding="async"
                onLoad={onImgDone}
                onError={onImgDone}
              />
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
