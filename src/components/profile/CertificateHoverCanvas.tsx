"use client";

/**
 * The certificate preview canvas on the profile page.
 *
 * Split out of ProfileClient during Phase 6. Owns its own image cache, the
 * hover/focus listeners and the render loop; nothing is shared with the sleeve.
 * The effect body and cleanup are unchanged.
 */
import { useEffect, useRef } from "react";
import { unbendPoint } from "@/lib/bend";
import { findCertificate } from "./certificates";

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

export { CertificateHoverCanvas };
