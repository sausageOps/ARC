"use client";

import { useEffect, useRef, useState } from "react";
import { springTo } from "@/lib/physics";

export default function CursorCaption({
  text = null,
  idle = null,
}: {
  text?: string | null;
  idle?: string | null;
}) {
  const ref = useRef<HTMLParagraphElement | null>(null);
  const [targetCaption, setTargetCaption] = useState<string | null>(null);
  const [overInteractive, setOverInteractive] = useState(true);

  const next = text ?? targetCaption ?? (overInteractive ? null : idle);
  const [shown, setShown] = useState<string | null>(null);
  const [prevNext, setPrevNext] = useState<string | null>(null);

  if (next !== prevNext) {
    setPrevNext(next);
    if (next && !(prevNext && shown)) {
      setShown(next);
    }
  }

  const swapping = Boolean(next && shown && next !== shown);

  useEffect(() => {
    if (!swapping) return;
    const id = window.setTimeout(() => setShown(next), 200);
    return () => window.clearTimeout(id);
  }, [swapping, next]);

  const wasActive = useRef(false);
  useEffect(() => {
    if (next) {
      wasActive.current = true;
      return;
    }
    const id = window.setTimeout(() => {
      wasActive.current = false;
    }, 300);
    return () => window.clearTimeout(id);
  }, [next]);

  useEffect(() => {
    const vhs = ref.current?.closest(".vhs");
    if (!vhs) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cur = { x: 0, y: 0, vx: 0, vy: 0 };
    const goal = { x: 0, y: 0 };
    let raf = 0;
    let last = 0;

    const apply = () => {
      const el = ref.current;
      if (el) {
        el.style.transform = `translate3d(${cur.x.toFixed(1)}px, ${cur.y.toFixed(1)}px, 0)`;
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const sx = springTo(cur.x, cur.vx, goal.x, dt, 16);
      const sy = springTo(cur.y, cur.vy, goal.y, dt, 16);
      cur.x = sx.x;
      cur.vx = sx.v;
      cur.y = sy.x;
      cur.vy = sy.v;
      const settled =
        Math.abs(goal.x - cur.x) < 0.1 &&
        Math.abs(goal.y - cur.y) < 0.1 &&
        Math.abs(cur.vx) + Math.abs(cur.vy) < 1;
      if (settled) {
        cur.x = goal.x;
        cur.y = goal.y;
        cur.vx = 0;
        cur.vy = 0;
      }
      apply();
      raf = settled ? 0 : requestAnimationFrame(tick);
    };

    const onMove = (e: PointerEvent) => {
      const el = e.pointerType === "mouse" && e.target instanceof Element ? e.target : null;
      setTargetCaption(
        el?.closest("[data-caption]")?.getAttribute("data-caption") ?? null,
      );
      setOverInteractive(
        !el || Boolean(el.closest("a, button, [role='dialog'], .vhs-about")),
      );
      const rect = vhs.getBoundingClientRect();
      goal.x = e.clientX - rect.left;
      goal.y = e.clientY - rect.top;
      if (reduced || !wasActive.current) {
        cur.x = goal.x;
        cur.y = goal.y;
        cur.vx = 0;
        cur.vy = 0;
        apply();
      } else if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    const onLeave = () => {
      setTargetCaption(null);
      setOverInteractive(true);
    };

    window.addEventListener("pointermove", onMove);
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <p
      ref={ref}
      className={`cursor-caption${next && !swapping ? " is-on" : ""}${swapping ? " is-swapping" : ""}`}
      aria-hidden={true}
    >
      <span className="cursor-caption-i">{shown}</span>
    </p>
  );
}
