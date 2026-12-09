"use client";

import { useEffect, useRef, useState } from "react";

export default function VhsLoader({
  progress,
  ready,
  canFinish = ready,
  onDone,
  onExitStart,
}: {
  progress: number;
  ready: boolean;
  /** Allows the visual loader to finish without claiming deck readiness. */
  canFinish?: boolean;
  onDone: () => void;
  /** Fires once when the existing 500ms fade begins. */
  onExitStart?: () => void;
}) {
  const [count, setCount] = useState(0);
  const [fadingOut, setFadingOut] = useState(false);
  const curRef = useRef(0);
  const doneRef = useRef(onDone);
  const exitStartRef = useRef(onExitStart);

  useEffect(() => {
    doneRef.current = onDone;
    exitStartRef.current = onExitStart;
  }, [onDone, onExitStart]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      const target = canFinish ? 100 : Math.min(100 * progress, 99);
      curRef.current += (target - curRef.current) * (1 - Math.exp(-5 * dt));
      if (canFinish && 100 - curRef.current < 0.5) curRef.current = 100;
      const shown = Math.floor(curRef.current);
      setCount((prev) => (shown > prev ? shown : prev));
      if (curRef.current < 100) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [progress, canFinish]);

  useEffect(() => {
    if (count < 100) return;
    const tOut = window.setTimeout(() => {
      setFadingOut(true);
      exitStartRef.current?.();
    }, 350);
    const tDone = window.setTimeout(() => doneRef.current(), 850);
    return () => {
      window.clearTimeout(tOut);
      window.clearTimeout(tDone);
    };
  }, [count]);

  return (
    <div
      className={`vhs-loader${fadingOut ? " is-out" : ""}`}
      role="status"
      aria-label={`Loading, ${count}%`}
    >
      <p className="vhs-loader-label">Loading</p>
      <p className="vhs-loader-count">{count}</p>
      <div
        className="vhs-loader-bar"
        aria-hidden={true}
        style={{ "--loaded": count / 100 } as React.CSSProperties}
      >
        <i className="vhs-loader-ticks" />
        <i className="vhs-loader-dashes" />
      </div>
    </div>
  );
}
