"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { springTo } from "@/lib/physics";
import { useScreenReady } from "@/lib/screen";

function StaticSnowCanvas({
  className,
  running = true,
}: {
  className?: string;
  running?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let prevT = 0;
    let imgData: ImageData | null = null;

    const resize = () => {
      canvas.width = Math.max(1, Math.round(canvas.clientWidth / 3));
      canvas.height = Math.max(1, Math.round(canvas.clientHeight / 3));
      imgData = ctx.createImageData(canvas.width, canvas.height);
    };

    const drawFrame = (now: number) => {
      if (!imgData) return;
      const data = imgData.data;
      const w = canvas.width;
      const barY = (((now / 1000) * 0.25) % 1.4) - 0.2;
      for (let i = 0, px = 0; i < data.length; i += 4, px++) {
        const rowNorm = Math.floor(px / w) / canvas.height;
        const v = Math.min(
          255,
          255 * Math.random() + 60 * Math.max(0, 1 - 12 * Math.abs(rowNorm - barY)),
        );
        data[i] = data[i + 1] = data[i + 2] = v;
        data[i + 3] = 255;
      }
      ctx.putImageData(imgData, 0, 0);
    };

    const loop = (now: number) => {
      if (now - prevT >= 1000 / 24) {
        prevT = now;
        drawFrame(now);
      }
      raf = requestAnimationFrame(loop);
    };

    resize();
    if (reduced || !running) {
      drawFrame(performance.now());
    } else {
      raf = requestAnimationFrame(loop);
    }

    const ro = new ResizeObserver(() => {
      resize();
      drawFrame(performance.now());
    });
    ro.observe(canvas);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [running]);

  return <canvas ref={ref} className={className} aria-hidden={true} />;
}

const randCss = (lo: number, hi: number, unit = "") =>
  `${(lo + Math.random() * (hi - lo)).toFixed(2)}${unit}`;

export default function NotFoundClient() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const screenReady = useScreenReady();

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !screenReady) return;
    const word = stage.querySelector<HTMLElement>(".nf-word");
    if (!word) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let stretchRaf = 0;
    let prevT = 0;
    let cur = 0;
    let vel = 0;
    let maxScale = 1;
    const nfMain = stage.closest<HTMLElement>(".nf");
    let nextGlitchAt = 0;
    let glitchClearTimer = 0;

    const triggerGlitch = (intensity = 1, wild = false) => {
      if (!nfMain || reduced) return;
      nfMain.classList.remove("is-distort", "is-wild");
      const vars: Record<string, string> = {
        "--tear-y": randCss(10, 80, "%"),
        "--tear-h": randCss(4, 9 * intensity, "%"),
        "--tear2-y": randCss(5, 90, "%"),
        "--tear2-h": randCss(2, 4 * intensity, "%"),
        "--fringe": randCss(0.02 * intensity, 0.035 * intensity, "em"),
      };
      for (let i = 1; i <= 4; i++) {
        vars[`--x${i}`] = randCss(-1.8 * intensity, 1.8 * intensity, "%");
        vars[`--k${i}`] = randCss(-5 * intensity, 5 * intensity, "deg");
      }
      for (const [k, v] of Object.entries(vars)) {
        nfMain.style.setProperty(k, v);
      }
      void nfMain.offsetWidth;
      nfMain.classList.add("is-distort");
      if (wild) nfMain.classList.add("is-wild");
      window.clearTimeout(glitchClearTimer);
      glitchClearTimer = window.setTimeout(() => {
        nfMain.classList.remove("is-distort", "is-wild");
      }, 300);
    };

    let holdStart: number | null = null;
    let holdRaf = 0;
    let nextHoldBurst = 0;

    const holdLoop = (now: number) => {
      if (holdStart === null || !nfMain) return;
      const t = Math.min(1, (now - holdStart) / 5000);
      if (t >= 1) {
        nfMain.classList.remove("is-distort", "is-wild");
        nfMain.classList.add("is-bars");
        return;
      }
      if (now >= nextHoldBurst) {
        triggerGlitch(1 + 3 * t * t, t > 0.35);
        nextHoldBurst = now + 700 - 630 * t;
      }
      holdRaf = requestAnimationFrame(holdLoop);
    };

    const onDown = (e: PointerEvent) => {
      if (e.button > 0 || (e.target instanceof Element && e.target.closest("a"))) {
        return;
      }
      holdStart = performance.now();
      nextHoldBurst = 0;
      cancelAnimationFrame(holdRaf);
      holdRaf = requestAnimationFrame(holdLoop);
    };

    const releaseHold = () => {
      if (holdStart !== null) {
        holdStart = null;
        cancelAnimationFrame(holdRaf);
        nfMain?.classList.remove("is-bars", "is-wild");
      }
    };

    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", releaseHold);
    window.addEventListener("pointercancel", releaseHold);
    window.addEventListener("blur", releaseHold);

    const measureWord = () => {
      stage.style.setProperty("--size", "100px");
      const sw = word.scrollWidth || 1;
      stage.style.setProperty("--size", `${(100 * stage.clientWidth) / sw}px`);
      const wh = word.offsetHeight || 1;
      const sliceH = 0.06 * wh;
      maxScale = Math.max(
        1,
        (0.94 * stage.clientHeight - word.offsetTop - wh + sliceH) / sliceH,
      );
    };

    const applyScale = (t: number) => {
      const k = 1 + (maxScale - 1) * t;
      stage.style.setProperty("--k", String(k));
    };

    const stretchTick = (now: number) => {
      const dt = prevT ? Math.min(0.1, (now - prevT) / 1000) : 0;
      prevT = now;
      const sp = springTo(cur, vel, 1, dt, 0.75);
      cur = sp.x;
      vel = sp.v;
      if (1 - cur < 5e-4) cur = 1;
      applyScale(cur);
      if (cur < 0.98 && now >= nextGlitchAt) {
        triggerGlitch();
        nextGlitchAt = now + 2000;
      }
      stretchRaf = cur < 1 ? requestAnimationFrame(stretchTick) : 0;
    };

    measureWord();
    if (reduced) {
      applyScale(1);
    } else {
      applyScale(0);
      stretchRaf = requestAnimationFrame(stretchTick);
    }

    const ro = new ResizeObserver(() => {
      measureWord();
      applyScale(reduced ? 1 : cur);
    });
    ro.observe(stage);

    return () => {
      ro.disconnect();
      cancelAnimationFrame(stretchRaf);
      window.clearTimeout(glitchClearTimer);
      cancelAnimationFrame(holdRaf);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", releaseHold);
      window.removeEventListener("pointercancel", releaseHold);
      window.removeEventListener("blur", releaseHold);
      nfMain?.classList.remove("is-distort", "is-wild", "is-bars");
    };
  }, [screenReady]);

  return (
    <>
      <StaticSnowCanvas className="nf-static" />
      <div className="nf-bars" aria-hidden={true} />
      <div
        ref={stageRef}
        className="nf-stage"
        aria-hidden={true}
        style={{ "--a": 0.52, "--b": 0.58 } as React.CSSProperties}
      >
        <span className="nf-word nf-top">404</span>
        <span className="nf-word nf-slice">404</span>
        <span className="nf-word nf-feet">404</span>
      </div>
      <div className="nf-note">
        <h1>Page not found</h1>
        <Link href="/" className="nf-back" data-back={true}>
          [←]Go back
        </Link>
      </div>
    </>
  );
}
