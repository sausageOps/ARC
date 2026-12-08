"use client";

/**
 * The profile page shell.
 *
 * Phase 6 split this file into cohesive modules under ./profile/:
 *
 *   profile/SleeveArtwork.tsx        static sleeve decoration + barcode
 *   profile/Certificates             certificate data + lookup
 *   profile/CreditsBlock.tsx         the [bracketed] credit columns
 *   profile/InteractiveSleeve.tsx    sleeve state, spin physics, print canvas
 *   profile/CertificateHoverCanvas   hover preview canvas
 *
 * What remains here is page-level orchestration: the scroll reel, the
 * sleeve shrink-on-scroll layout that writes to `.vhs-sleeve`, and the bend.
 * The effect body, the ResizeObserver, the listener set and the rendered tree
 * are unchanged from before the split.
 */
import { useEffect, useRef } from "react";
import { useBend } from "@/lib/bend";
import { springTo } from "@/lib/physics";
import type { AboutData } from "@/data/content";
import { CertificateHoverCanvas } from "./profile/CertificateHoverCanvas";
import { CreditsBlock } from "./profile/CreditsBlock";
import { InteractiveSleeve } from "./profile/InteractiveSleeve";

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

