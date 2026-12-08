"use client";

import dynamic from "next/dynamic";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ContactLink, LinkArrow, Reveal } from "@/components/VhsPrimitives";
import type { AboutData, AboutSocial } from "@/data/content";
import { unbendPoint, useBend } from "@/lib/bend";
import { afterFirstPaint, can3D } from "@/lib/gpu";
import { springTo } from "@/lib/physics";
import { onTilt } from "@/lib/tilt";
import { drawWear, fontFamily } from "@/lib/wear";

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

const BARCODE_BARS = (() => {
  let seed = 2026;
  const rand = () => (seed = (16807 * seed) % 0x7fffffff) / 0x7fffffff;
  const bars: { x: number; w: number }[] = [];
  for (let x = 2; x < 96; ) {
    const w = 0.6 + 0.6 * Math.floor(3 * rand());
    bars.push({ x, w });
    x += w + 0.6 + 0.6 * Math.floor(2 * rand());
  }
  return bars;
})();

function SleeveHeaderMarks() {
  return (
    <>
      <span className="sleeve-rule is-top" />
      <span className="sleeve-rule is-bottom" />
      <img
        className="sleeve-mark"
        src="/about/cover-arc-mark.svg"
        width={46}
        height={12}
        alt=""
      />
      <span className="sleeve-home">Home Video</span>
    </>
  );
}

function SleeveBarcode() {
  return (
    <span className="back-barcode">
      <svg viewBox="0 0 98 40" preserveAspectRatio="none" aria-hidden={true}>
        <rect width="98" height="40" fill="#fff" />
        {BARCODE_BARS.map((b) => (
          <rect key={b.x} x={b.x} y={3} width={b.w} height={28} fill="#000" />
        ))}
      </svg>
      <span>0 26 1997 0308 4</span>
    </span>
  );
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

const CERTIFICATES: Record<
  string,
  { src: string; width: number; height: number; alt: string }
> = {
  "awwwards jury": {
    src: "/certificates/awwwards-jury-2026.webp",
    width: 720,
    height: 960,
    alt: "Awwwards Jury 2026 certificate for Arc Marumo",
  },
  "awwwards honorable mention": {
    src: "/certificates/awwwards-honors-remyshoots.webp",
    width: 720,
    height: 955,
    alt: "Awwwards Honors certificate for RemyShoots, by Arc Marumo, 12 September 2026",
  },
  "cssda website of the day": {
    src: "/certificates/cssda-website-of-the-day-arcmarumo.webp",
    width: 720,
    height: 1018,
    alt: "CSS Design Awards Website of the Day certificate, awarded to Arc Marumo, 22 October 2026",
  },
  "cssda special kudos": {
    src: "/certificates/cssda-special-kudos-remyshoots.webp",
    width: 720,
    height: 1018,
    alt: "CSS Design Awards Special Kudos certificate for RemyShoots, awarded to Arc Marumo, 8 September 2026",
  },
  "cssda best ui design": {
    src: "/certificates/cssda-best-ui-remyshoots.webp",
    width: 720,
    height: 1018,
    alt: "CSS Design Awards Best UI Design certificate for RemyShoots, awarded to Arc Marumo, 8 September 2026",
  },
  "cssda best ux design": {
    src: "/certificates/cssda-best-ux-remyshoots.webp",
    width: 720,
    height: 1018,
    alt: "CSS Design Awards Best UX Design certificate for RemyShoots, awarded to Arc Marumo, 8 September 2026",
  },
  "cssda best innovation": {
    src: "/certificates/cssda-best-innovation-remyshoots.webp",
    width: 720,
    height: 1018,
    alt: "CSS Design Awards Best Innovation certificate for RemyShoots, awarded to Arc Marumo, 8 September 2026",
  },
};

function findCertificate(line: string) {
  return CERTIFICATES[line.trim().toLowerCase().replace(/\s+x\d+$/, "")];
}

function CertificateHoverCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const aboutEl = canvas?.closest(".vhs-about") as HTMLElement | null;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !aboutEl || !ctx) return;

    const desktopFine = window.matchMedia(
      "(hover: hover) and (pointer: fine) and (min-width: 1025px)",
    );
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const imgCache = new Map<string, HTMLImageElement>();

    const getImg = (src: string) => {
      let img = imgCache.get(src);
      if (!img) {
        img = new Image();
        img.decoding = "async";
        img.src = src;
        imgCache.set(src, img);
      }
      return img;
    };

    aboutEl.querySelectorAll<HTMLElement>("[data-cert]").forEach((el) => {
      const cert = findCertificate(el.dataset.cert ?? "");
      if (cert && desktopFine.matches) getImg(cert.src);
    });

    let pointer: { x: number; y: number } | null = null;
    let activeImg: HTMLImageElement | null = null;
    let hovering = false;
    let shown = false;
    let hideAt = 0;
    let pos: { x: number; y: number } | null = null;
    let raf = 0;
    let prevT = 0;
    let waveTime = 0;

    const triggerAnimClass = (cls: "is-in" | "is-out" | null) => {
      canvas.classList.remove("is-in", "is-out");
      if (!cls || reduced) {
        if (cls === "is-in") canvas.classList.add("is-in");
        return;
      }
      void canvas.offsetWidth;
      canvas.classList.add(cls);
    };

    const resolveHovered = () => {
      if (!pointer) return null;
      const flat = unbendPoint(pointer.x, pointer.y, aboutEl.getBoundingClientRect());
      const target = document
        .elementFromPoint(flat.x, flat.y)
        ?.closest("[data-cert]") as HTMLElement | null;
      const cert =
        target && aboutEl.contains(target)
          ? findCertificate(target.dataset.cert ?? "")
          : undefined;
      return cert ? { img: getImg(cert.src), flat } : null;
    };

    const tick = (now: number) => {
      const dt = prevT ? Math.min(0.05, (now - prevT) / 1000) : 0;
      prevT = now;
      waveTime += dt;

      const hit = resolveHovered();
      hovering = Boolean(hit && hit.img === activeImg && shown && !hideAt);
      if (hideAt && now >= hideAt) {
        hideAt = 0;
        shown = false;
        triggerAnimClass(null);
      }
      if (hit && !shown) {
        activeImg = hit.img;
        shown = true;
        hovering = true;
        pos = null;
        triggerAnimClass("is-in");
      } else if (shown && !hideAt && !hovering) {
        hideAt = now + (reduced ? 0 : 360);
        triggerAnimClass("is-out");
      }

      const rect = aboutEl.getBoundingClientRect();
      const cardW = Math.round(Math.min(300, Math.max(200, 0.17 * rect.width)));
      const img = activeImg;
      const cardH = img?.naturalWidth
        ? Math.round((cardW * img.naturalHeight) / img.naturalWidth)
        : Math.round(1.33 * cardW);
      const padY = Math.ceil(0.045 * cardH * 2.6) + 4;
      const totalW = cardW + 16;
      const totalH = cardH + 2 * padY;

      if (hit) {
        const goal = {
          x: Math.min(rect.width - totalW - 8, Math.max(8, hit.flat.x - rect.left - totalW / 2)),
          y: Math.min(rect.height - totalH - 8, Math.max(8, hit.flat.y - rect.top - totalH - 12)),
        };
        if (pos) {
          const ease = 1 - Math.exp(-14 * dt);
          pos = {
            x: pos.x + (goal.x - pos.x) * ease,
            y: pos.y + (goal.y - pos.y) * ease,
          };
        } else {
          pos = goal;
        }
      }

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (
        canvas.width !== Math.round(totalW * dpr) ||
        canvas.height !== Math.round(totalH * dpr)
      ) {
        canvas.width = Math.round(totalW * dpr);
        canvas.height = Math.round(totalH * dpr);
        canvas.style.width = `${totalW}px`;
        canvas.style.height = `${totalH}px`;
      }
      if (pos) canvas.style.translate = `${pos.x}px ${pos.y}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, totalW, totalH);

      if (img?.complete && img.naturalWidth && shown) {
        const amp = reduced ? 0 : 0.045 * cardH;
        const freq = (2 * Math.PI) / (0.62 * cardW);
        const srcScale = img.naturalWidth / cardW;
        for (let x = 0; x < cardW; x += 2) {
          const sw = Math.min(2, cardW - x);
          const norm = x / cardW;
          const phase = freq * x - 4.2 * waveTime;
          const dy = amp * norm * Math.sin(phase);
          const slope = amp * (norm * freq * Math.cos(phase) + Math.sin(phase) / cardW);
          const topY = padY + dy;
          ctx.drawImage(
            img,
            x * srcScale,
            0,
            sw * srcScale,
            img.naturalHeight,
            8 + x,
            topY,
            sw + 0.6,
            cardH,
          );
          const shade = Math.max(-0.22, Math.min(0.22, -(0.9 * slope)));
          if (shade) {
            ctx.fillStyle =
              shade > 0
                ? `rgba(255,255,255,${shade})`
                : `rgba(0,0,0,${-(1.25 * shade)})`;
            ctx.fillRect(8 + x, topY, sw + 0.6, cardH);
          }
        }
      }

      if (shown || hit) {
        raf = requestAnimationFrame(tick);
      } else {
        raf = 0;
        prevT = 0;
        pos = null;
      }
    };

    const wake = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && desktopFine.matches) {
        pointer = { x: e.clientX, y: e.clientY };
        if (raf || resolveHovered()) wake();
      }
    };

    const onLeave = () => {
      pointer = null;
    };

    const onWheel = () => {
      if (pointer && desktopFine.matches) wake();
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    window.addEventListener("wheel", onWheel, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("wheel", onWheel);
    };
  }, []);

  return <canvas ref={canvasRef} className="vhs-cert" aria-hidden={true} />;
}

const ACHIEVEMENT_LINKS: Record<string, string> = {
  "$80m client series b": "https://depthfirst.com/post/series-b-announcement",
  "$3m client investment":
    "https://traded.co/vc/deal/rumor-secures-3-million-investment-from-pete-davidson-and-others-for-event-platform-expansion/",
};

function AchievementItem({ line }: { line: string }) {
  const href = ACHIEVEMENT_LINKS[line.trim().toLowerCase()];
  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer">
        {line}
        <LinkArrow />
      </a>
    );
  }
  if (findCertificate(line)) {
    return <span data-cert={line}>{line}</span>;
  }
  return <>{line}</>;
}

function SocialItem({ social }: { social: AboutSocial }) {
  if (!social.href) return <>{social.label}</>;
  if (social.href.startsWith("mailto:")) {
    return (
      <ContactLink
        label={social.label}
        email={social.href.slice(7)}
        arrow={true}
      />
    );
  }
  return (
    <a href={social.href} target="_blank" rel="noopener noreferrer">
      {social.label}
      <LinkArrow />
    </a>
  );
}

function CreditsColumn({
  label,
  side,
  items,
  className,
}: {
  label: string;
  side: "left" | "right";
  items: { key: string; node: ReactNode }[];
  className?: string;
}) {
  return (
    <section
      className={`vhs-about-col${className ? ` ${className}` : ""}`}
      data-side={side}
    >
      <h2 className="vhs-about-line">
        <Reveal i={0}>[{label}]</Reveal>
      </h2>
      <ul>
        {items.map((item, idx) => (
          <li key={item.key} className="vhs-about-line">
            <Reveal i={idx + 1}>{item.node}</Reveal>
          </li>
        ))}
      </ul>
    </section>
  );
}

function CreditsBlock({ about }: { about: AboutData }) {
  return (
    <>
      <div className="vhs-about-introblock">
        <p>
          <Reveal i={1}>{about.intro}</Reveal>
        </p>
      </div>

      <div className="vhs-about-pair">
        <CreditsColumn
          label="Engagements"
          side="left"
          items={about.engagements.map((e) => ({ key: e, node: e }))}
        />
        <CreditsColumn
          label="Achievements"
          side="right"
          items={about.achievements.map((a) => ({
            key: a,
            node: <AchievementItem line={a} />,
          }))}
        />
      </div>

      <div className="vhs-about-pair">
        <CreditsColumn
          label="History"
          side="left"
          className="is-history"
          items={about.history.map((h) => ({
            key: h.label,
            node: (
              <span className="vhs-about-role">
                <span>{h.label}</span>
                <span className="vhs-about-leader" aria-hidden={true} />
                <span>{h.years}</span>
              </span>
            ),
          }))}
        />
        <CreditsColumn
          label="Socials"
          side="right"
          items={about.socials.map((s) => ({
            key: s.label,
            node: <SocialItem social={s} />,
          }))}
        />
      </div>
    </>
  );
}

export default function ProfileClient({ about }: { about: AboutData }) {
  const reelRef = useRef<HTMLDivElement | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);
  useBend(sectionRef);

  useEffect(() => {
    const reel = reelRef.current;
    const aboutEl = reel?.closest(".vhs-about") as HTMLElement | null;
    if (!reel || !aboutEl) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let offset = 0;
    let vel = 0;
    let target = 0;
    let lastT = 0;
    let raf = 0;
    let touchY: number | null = null;
    let touchVel = 0;
    let touchT = 0;
    let loopH = 1;
    const sleeveEl = aboutEl.querySelector(".vhs-sleeve") as HTMLElement | null;
    let sleeveRect = { l: 0, r: 0, top: 0, h: 0, w: 0 };
    let startLiftY = 0;
    let shrinkDist = 1;
    let lines: {
      el: HTMLElement;
      x: number;
      y: number;
      w: number;
      h: number;
      left: boolean;
    }[] = [];

    const applyLayout = () => {
      const wrapped = ((offset % loopH) + loopH) % loopH;
      reel.style.transform = `translate3d(0, ${-wrapped}px, 0)`;

      const smooth = (x: number) => x * x * (3 - 2 * x);
      const shrinkT = smooth(Math.min(1, Math.abs(offset) / shrinkDist));
      const scale = 0.4 + 0.6 * shrinkT;
      const liftY = startLiftY * (1 - shrinkT);
      if (sleeveEl) {
        sleeveEl.style.translate = shrinkT < 1 ? `0 ${liftY.toFixed(1)}px` : "";
        sleeveEl.style.scale = shrinkT < 1 ? scale.toFixed(4) : "";
      }

      const sw = sleeveRect.w * scale;
      const sh = sleeveRect.h * scale;
      const cx = (sleeveRect.l + sleeveRect.r) / 2;
      const sl = cx - sw / 2;
      const sr = cx + sw / 2;
      const cy = sleeveRect.top + liftY + sh / 2;
      const half = sh / 2;
      const gap = 0.07 * sw;
      const feather = 0.22 * sh;

      for (const ln of lines) {
        const part = smooth(
          Math.min(1, Math.max(0, (half + feather - Math.abs(ln.y - wrapped + ln.h / 2 - cy)) / feather)),
        );
        const shiftX = ((ln.left ? sl - gap - ln.w : sr + gap) - ln.x) * part;
        ln.el.style.transform = part ? `translate3d(${shiftX.toFixed(1)}px, 0, 0)` : "";
      }
    };

    const remeasure = () => {
      reel.style.transform = "";
      if (sleeveEl) {
        sleeveEl.style.translate = "";
        sleeveEl.style.scale = "";
      }
      const lineEls = [...reel.querySelectorAll<HTMLElement>(".vhs-about-line")];
      lineEls.forEach((el) => {
        el.style.transform = "";
      });
      const secBox = aboutEl.getBoundingClientRect();
      const slBox = aboutEl.querySelector(".vhs-sleeve")?.getBoundingClientRect();
      if (slBox) {
        sleeveRect = {
          l: slBox.left - secBox.left,
          r: slBox.right - secBox.left,
          top: slBox.top - secBox.top,
          h: slBox.height,
          w: slBox.width,
        };
        const headEl = document.querySelector(".vhs-head");
        const headBottom = headEl
          ? Math.max(
              headEl.getBoundingClientRect().bottom,
              ...[...headEl.querySelectorAll("*")].map(
                (n) => n.getBoundingClientRect().bottom,
              ),
            )
          : 0;
        startLiftY = (headEl ? headBottom - secBox.top : 0) + 12 - sleeveRect.top;
      }
      shrinkDist = Math.max(1, 0.55 * secBox.height);
      loopH = (reel.firstElementChild as HTMLElement | null)?.offsetHeight || 1;
      lines = lineEls.map((el) => {
        const r = el.getBoundingClientRect();
        return {
          el,
          x: r.left - secBox.left,
          y: r.top - secBox.top,
          w: r.width,
          h: r.height,
          left: el.closest("[data-side]")?.getAttribute("data-side") === "left",
        };
      });
      applyLayout();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastT) / 1000);
      lastT = now;
      const sp = springTo(offset, vel, target, dt);
      offset = sp.x;
      vel = sp.v;
      if (Math.abs(target - offset) < 0.1 && Math.abs(vel) < 1) {
        offset = target;
        vel = 0;
      }
      applyLayout();
      raf = offset !== target ? requestAnimationFrame(tick) : 0;
    };

    const scrollByDelta = (d: number) => {
      if (!d) return;
      target += d;
      if (reduced) {
        offset = target;
        applyLayout();
      } else if (!raf) {
        lastT = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    const onWheel = (e: WheelEvent) => {
      const d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      scrollByDelta(e.deltaMode === 1 ? 16 * d : d);
    };

    const onTouchStart = (e: TouchEvent) => {
      touchY = e.touches[0].clientY;
      touchVel = 0;
      touchT = performance.now();
    };

    const onTouchMove = (e: TouchEvent) => {
      if (touchY === null) return;
      const y = e.touches[0].clientY;
      const now = performance.now();
      touchVel = 0.6 * touchVel + ((touchY - y) / Math.max(8, now - touchT)) * 400;
      touchT = now;
      scrollByDelta(touchY - y);
      touchY = y;
    };

    const onTouchEnd = () => {
      if (touchY !== null && performance.now() - touchT < 80) {
        scrollByDelta(0.325 * touchVel);
      }
      touchY = null;
    };

    remeasure();
    const timer = window.setTimeout(remeasure, 1100);
    document.fonts?.ready.then(remeasure).catch(() => {});
    const ro = new ResizeObserver(() => remeasure());
    ro.observe(aboutEl);

    window.addEventListener("wheel", onWheel, { passive: true });
    aboutEl.addEventListener("touchstart", onTouchStart, { passive: true });
    aboutEl.addEventListener("touchmove", onTouchMove, { passive: true });
    aboutEl.addEventListener("touchend", onTouchEnd);

    return () => {
      window.clearTimeout(timer);
      ro.disconnect();
      window.removeEventListener("wheel", onWheel);
      aboutEl.removeEventListener("touchstart", onTouchStart);
      aboutEl.removeEventListener("touchmove", onTouchMove);
      aboutEl.removeEventListener("touchend", onTouchEnd);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <section ref={sectionRef} className="vhs-about" aria-label="Profile">
      {/* Primary heading. The visible layout is a run of [bracketed] credit
          columns (h2), so the page title is announced visually-hidden rather
          than adding a heading that would change the composition. */}
      <h1 className="sr-only">Profile</h1>
      <div className="vhs-about-text">
        <div ref={reelRef} className="vhs-about-reel">
          {Array.from({ length: 3 }, (_, copyIdx) => (
            <div
              key={copyIdx}
              className={`vhs-about-loop${copyIdx ? " is-copy" : ""}`}
              aria-hidden={copyIdx ? true : undefined}
              inert={copyIdx > 0 || undefined}
            >
              <CreditsBlock about={about} />
            </div>
          ))}
        </div>
      </div>

      <InteractiveSleeve
        portrait={about.portrait.src}
        date={about.date}
        engagements={about.engagements}
        achievements={about.achievements}
        currently={about.currently}
        availability={about.availability}
      />

      <CertificateHoverCanvas />
    </section>
  );
}
