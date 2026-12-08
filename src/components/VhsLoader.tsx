"use client";

import { useEffect, useRef, useState } from "react";

export default function VhsLoader({
  progress,
  ready,
  onDone,
}: {
  progress: number;
  ready: boolean;
  onDone: () => void;
}) {
  const [count, setCount] = useState(0);
  const [fadingOut, setFadingOut] = useState(false);
  const curRef = useRef(0);
  const doneRef = useRef(onDone);

  useEffect(() => {
    doneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      const target = ready ? 100 : Math.min(100 * progress, 99);
      curRef.current += (target - curRef.current) * (1 - Math.exp(-5 * dt));
      if (ready && 100 - curRef.current < 0.5) curRef.current = 100;
      const shown = Math.floor(curRef.current);
      setCount((prev) => (shown > prev ? shown : prev));
      if (curRef.current < 100) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [progress, ready]);

  useEffect(() => {
    if (count < 100) return;
    const tOut = window.setTimeout(() => setFadingOut(true), 350);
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
