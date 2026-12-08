"use client";

/**
 * The interactive VHS sleeve on the profile page.
 *
 * Split out of ProfileClient during Phase 6. This module owns the cassette
 * ejection state, the print-canvas composition, the drag/wheel/touch spin
 * physics and the tilt response. The effect bodies, listener registrations,
 * cleanup and the rendered markup are unchanged — only the file they live in.
 */
import dynamic from "next/dynamic";
import { useEffect, useId, useRef, useState } from "react";
import { afterFirstPaint, can3D } from "@/lib/gpu";
import { springTo } from "@/lib/physics";
import { onTilt } from "@/lib/tilt";
import { drawWear, fontFamily } from "@/lib/wear";
import { SleeveBarcode, SleeveHeaderMarks } from "./SleeveArtwork";

const SleeveTapeCanvas = dynamic(
  () => import("@/components/three/SleeveTapeCanvas"),
  { ssr: false },
);

const SLEEVE_DIM = { w: 572, h: 863 };
const TILT_DEG_X = 16;
const TILT_DEG_Y = 10;
const WHEEL_SPIN = 0.75;
const DRAG_SPIN = 0.6;
const DRAG_DEADZONE = 5;
const SPIN_STIFFNESS = 12;
const TOUCH_SPIN = 1.2;
const TOUCH_STIFFNESS = 26;
const TOUCH_FLING = 0.3;
const SNAP_IDLE_MS = 160;

const BACK_STILLS = [
  "/about/still-depthfirst.webp",
  "/about/still-makereign.webp",
  "/about/still-remyshoots.webp",
];

let cachedNoiseCanvas: HTMLCanvasElement | null = null;
function getPortraitNoise(): HTMLCanvasElement {
  if (cachedNoiseCanvas) return cachedNoiseCanvas;
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 255 * Math.random();
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  cachedNoiseCanvas = canvas;
  return canvas;
}
function InteractiveSleeve({
  portrait,
  date,
  engagements,
  achievements,
  currently,
  availability,
}: {
  portrait: string;
  date: string;
  engagements: string[];
  achievements: string[];
  currently: string[];
  availability: string;
}) {
  const [tapeOut, setTapeOut] = useState(false);
  const printCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const frontWearRef = useRef<HTMLCanvasElement | null>(null);
  const backWearRef = useRef<HTMLCanvasElement | null>(null);
  const spinRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    for (const [el, seed] of [
      [frontWearRef.current, 20260],
      [backWearRef.current, 70331],
    ] as const) {
      const ctx = el?.getContext("2d");
      if (el && ctx) drawWear(ctx, el.width, el.height, seed);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    const img = new Image();
    img.src = portrait;
    Promise.all([
      img.decode(),
      document.fonts?.load("400 100px display").catch(() => {}),
      document.fonts
        ?.load(`400 100px ${fontFamily("--font-display", "Georgia, serif")}`)
        .catch(() => {}),
    ])
      .then(() => {
        const canvas = printCanvasRef.current;
        const ctx = canvas?.getContext("2d");
        if (!alive || !canvas || !ctx) return;
        const scale = canvas.width / SLEEVE_DIM.w;
        const cw = SLEEVE_DIM.w * scale;
        const ch = SLEEVE_DIM.h * scale;
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, cw, ch);
        ctx.drawImage(img, -168.1 * scale, -45.03 * scale, 908.03 * scale, 908.03 * scale);
        ctx.globalCompositeOperation = "multiply";
        ctx.fillStyle = "rgb(240,240,240)";
        ctx.fillRect(0, 0, cw, ch);
        ctx.globalCompositeOperation = "soft-light";
        ctx.fillStyle = "#000";
        ctx.fillRect(-239.39 * scale, 0, 887.01 * scale, 887.01 * scale);
        ctx.globalCompositeOperation = "overlay";
        ctx.globalAlpha = 0.85;
        const pat = ctx.createPattern(getPortraitNoise(), "repeat");
        if (pat) {
          ctx.fillStyle = pat;
          ctx.fillRect(0, 0, cw, ch);
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "color-dodge";
        ctx.fillStyle = "#ff0000";
        const fontSize = 295.93 * scale;
        ctx.font = `400 ${fontSize}px ${fontFamily("--font-display", "Georgia, serif")}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "alphabetic";
        const m = ctx.measureText("ARC");
        const asc = m.fontBoundingBoxAscent ?? 0.8 * fontSize;
        const desc = m.fontBoundingBoxDescent ?? 0.2 * fontSize;
        const baselineY = 115.57 * scale + (0.8 * fontSize - (asc + desc)) / 2 + asc;
        ctx.fillText("ARC", cw / 2 - 10.16 * scale, baselineY);
        ctx.globalCompositeOperation = "source-over";
      })
      .catch(() => {});

    return () => {
      alive = false;
    };
  }, [portrait]);

  useEffect(() => {
    const spinEl = spinRef.current;
    const aboutSection = spinEl?.closest(".vhs-about") as HTMLElement | null;
    if (
      !spinEl ||
      !aboutSection ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    let angle = 0;
    let vel = 0;
    let target = 0;
    let lastT = 0;
    let raf = 0;
    let snapTimer = 0;
    let prevScroll = aboutSection.scrollTop;
    let touchY: number | null = null;
    let touchVel = 0;
    let touchT = 0;
    let touchMode = false;
    let curTilt = { x: 0, y: 0 };
    let goalTilt = { x: 0, y: 0 };

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastT) / 1000);
      lastT = now;
      const tiltEase = 1 - Math.exp(-6 * dt);
      curTilt = {
        x: curTilt.x + (goalTilt.x - curTilt.x) * tiltEase,
        y: curTilt.y + (goalTilt.y - curTilt.y) * tiltEase,
      };
      const tiltMoving =
        Math.abs(goalTilt.x - curTilt.x) > 0.02 ||
        Math.abs(goalTilt.y - curTilt.y) > 0.02;
      const sp = springTo(
        angle,
        vel,
        target,
        dt,
        touchMode ? TOUCH_STIFFNESS : SPIN_STIFFNESS,
      );
      angle = sp.x;
      vel = sp.v;
      if (Math.abs(target - angle) < 0.05 && Math.abs(vel) < 0.5) {
        angle = target;
        vel = 0;
      }
      spinEl.style.transform = `rotateX(${curTilt.y.toFixed(2)}deg) rotateY(${(angle + curTilt.x).toFixed(2)}deg)`;
      raf = angle !== target || tiltMoving ? requestAnimationFrame(tick) : 0;
    };

    const wake = () => {
      if (!raf) {
        lastT = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    const nudge = (deg: number) => {
      if (!deg) return;
      setTapeOut(false);
      target += deg;
      window.clearTimeout(snapTimer);
      if (touchY !== null) {
        wake();
        return;
      }
      snapTimer = window.setTimeout(() => {
        touchMode = false;
        target = 360 * Math.round(target / 360);
        wake();
      }, SNAP_IDLE_MS);
      wake();
    };

    let drag: { x: number; moved: number } | null = null;
    let swallowClick = false;

    const onDown = (e: PointerEvent) => {
      if (e.button <= 0 && e.target instanceof Node && spinEl.contains(e.target)) {
        drag = { x: e.clientX, moved: 0 };
      }
    };

    const onMove = (e: PointerEvent) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      drag.x = e.clientX;
      drag.moved += Math.abs(dx);
      if (drag.moved > DRAG_DEADZONE) nudge(dx * DRAG_SPIN);
    };

    const onUp = () => {
      if (drag && drag.moved > DRAG_DEADZONE) {
        swallowClick = true;
        window.setTimeout(() => {
          swallowClick = false;
        }, 0);
      }
      drag = null;
    };

    const onClickCapture = (e: MouseEvent) => {
      if (swallowClick) {
        swallowClick = false;
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const onWheel = (e: WheelEvent) => {
      touchMode = false;
      nudge(
        (Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * WHEEL_SPIN,
      );
    };

    const onScroll = () => {
      nudge((aboutSection.scrollTop - prevScroll) * WHEEL_SPIN);
      prevScroll = aboutSection.scrollTop;
    };

    const onTouchStart = (e: TouchEvent) => {
      touchY = e.touches[0].clientY;
      touchVel = 0;
      touchT = performance.now();
      if (touchY !== null) touchMode = true;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (touchY === null) return;
      const y = e.touches[0].clientY;
      const dy = touchY - y;
      nudge(dy * TOUCH_SPIN);
      const now = performance.now();
      touchVel = 0.6 * touchVel + (dy / Math.max(8, now - touchT)) * 400;
      touchT = now;
      touchY = y;
    };

    const onTouchEnd = () => {
      if (touchY === null) return;
      touchY = null;
      const fling =
        performance.now() - touchT < 80 ? touchVel * TOUCH_FLING * TOUCH_SPIN : 0;
      if (fling) {
        nudge(fling);
      } else {
        target = 360 * Math.round(target / 360);
        touchMode = false;
        wake();
      }
    };

    window.addEventListener("wheel", onWheel, { passive: true });
    const offTilt = onTilt((tx, ty) => {
      goalTilt = { x: tx * TILT_DEG_X, y: ty * TILT_DEG_Y };
      wake();
    });

    spinEl.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    spinEl.addEventListener("click", onClickCapture, true);
    aboutSection.addEventListener("scroll", onScroll, { passive: true });
    aboutSection.addEventListener("touchstart", onTouchStart, { passive: true });
    aboutSection.addEventListener("touchmove", onTouchMove, { passive: true });
    aboutSection.addEventListener("touchend", onTouchEnd);

    return () => {
      window.removeEventListener("wheel", onWheel);
      offTilt();
      spinEl.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      spinEl.removeEventListener("click", onClickCapture, true);
      aboutSection.removeEventListener("scroll", onScroll);
      aboutSection.removeEventListener("touchstart", onTouchStart);
      aboutSection.removeEventListener("touchmove", onTouchMove);
      aboutSection.removeEventListener("touchend", onTouchEnd);
      window.clearTimeout(snapTimer);
      cancelAnimationFrame(raf);
    };
  }, []);

  const [show3D, setShow3D] = useState(false);
  useEffect(() => afterFirstPaint(() => setShow3D(can3D())), []);

  const descId = useId();

  return (
    <div className="vhs-sleeve" data-out={tapeOut || undefined}>
      <div ref={spinRef} className="sleeve-spin">
        <div className="sleeve-tape" aria-hidden={true}>
          {show3D && <SleeveTapeCanvas out={tapeOut} portrait={portrait} />}
        </div>

        <button
          type="button"
          className="sleeve-cover"
          aria-pressed={tapeOut}
          aria-describedby={descId}
          onClick={() => setTapeOut((prev) => !prev)}
        >
          <span id={descId} className="sr-only">
            {tapeOut ? "Pushes the tape back in" : "Pulls the tape out"}
          </span>
          <canvas
            ref={printCanvasRef}
            className="sleeve-print"
            width={2 * SLEEVE_DIM.w}
            height={2 * SLEEVE_DIM.h}
          />
          <SleeveHeaderMarks />
          <img
            className="sleeve-vhs"
            src="/about/cover-vhs.svg"
            width={71}
            height={38}
            alt=""
          />
          <span className="sleeve-date">{date}</span>
          <img
            className="sleeve-mpa"
            src="/about/cover-mpa.svg"
            width={139}
            height={99}
            alt=""
          />
          <canvas
            ref={frontWearRef}
            className="sleeve-wear"
            width={2 * SLEEVE_DIM.w}
            height={2 * SLEEVE_DIM.h}
          />
        </button>

        <div className="sleeve-back" aria-hidden={true}>
          <SleeveHeaderMarks />
          <span className="back-title">Now Playing</span>
          <span className="back-stills">
            {BACK_STILLS.map((src) => (
              <img key={src} src={src} width={170} height={112} alt="" />
            ))}
          </span>
          <span className="back-block is-starring">
            <span className="back-label">Starring</span>
            {engagements.join(" · ")}
          </span>
          <span className="back-block is-honours">
            <span className="back-label">Honours</span>
            {achievements.join(" · ")}
          </span>
          <span className="back-sticker">{availability}</span>
          <span className="back-credits">
            Arc Home Video presents an Arc production · starring{" "}
            {engagements.join(", ")} · design and development Arc · now at{" "}
            {currently.join(", ")} · © 2026 Arc Home Video · all rights reserved
            · unauthorised duplication, hire or broadcast of this portfolio is
            not permitted
          </span>
          <SleeveBarcode />
          <span className="back-specs">
            <span>Colour</span>
            <span>Hi-Fi Stereo</span>
            <span>PAL</span>
          </span>
          <img
            className="back-vhs"
            src="/about/cover-vhs.svg"
            width={71}
            height={38}
            alt=""
          />
          <canvas
            ref={backWearRef}
            className="sleeve-wear"
            width={2 * SLEEVE_DIM.w}
            height={2 * SLEEVE_DIM.h}
          />
        </div>

        <span className="sleeve-side is-left" aria-hidden={true}>
          <span>Arc · Home Video</span>
        </span>
        <span className="sleeve-side is-right" aria-hidden={true}>
          <span>Arc · Home Video</span>
        </span>
      </div>
    </div>
  );
}

export { InteractiveSleeve };
