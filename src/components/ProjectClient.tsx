"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import CursorCaption from "@/components/CursorCaption";
import { MediaLoading, useMediaLoad } from "@/components/MediaLoad";
import { Reveal } from "@/components/VhsPrimitives";
import ZoomLightbox from "@/components/ZoomLightbox";
import type {
  MediaAsset,
  NextProjectLink,
  ProjectSection,
  WorkProject,
} from "@/data/content";
import { useBend } from "@/lib/bend";
import {
  dvdNextProjectPeekDistance,
  dvdNextProjectPeekPercent,
  dvdProjectPreviewFitScale,
} from "@/lib/dvd-peek";
import { can3D } from "@/lib/gpu";
import { EASE } from "@/lib/physics";
import { useScreenReady } from "@/lib/screen";
const NextDvdCanvas = dynamic(
  () => import("@/components/three/NextDvdCanvas"),
  { ssr: false },
);

function NextSleeveCover({
  src,
  onImageReady,
}: {
  src: string;
  onImageReady: (image: HTMLImageElement) => void;
}) {
  const { done, onDone, fade } = useMediaLoad();
  return (
    <span className="pj-next-image-source" aria-hidden={true}>
      <MediaLoading done={done} />
      <Image
        src={src}
        alt=""
        fill
        sizes="30vw"
        className={fade}
        onLoad={(event) => {
          onDone();
          onImageReady(event.currentTarget);
        }}
        onError={onDone}
        style={{ objectFit: "cover" }}
      />
    </span>
  );
}

function NextProjectSection({ next }: { next: NextProjectLink }) {
  const [hovered, setHovered] = useState(false);
  const [sourceImage, setSourceImage] = useState<HTMLImageElement | null>(null);
  const ref = useRef<HTMLElement | null>(null);
  const previewRef = useRef<HTMLAnchorElement | null>(null);
  const measureFitRef = useRef<() => void>(() => {});
  const [previewFit, setPreviewFit] = useState(1);
  const [show3D, setShow3D] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShow3D(can3D());
          io.disconnect();
        }
      },
      { rootMargin: "100%" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const preview = previewRef.current;
    if (!preview) return;
    const measureFit = () => {
      const rect = preview.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const page = preview.closest(".pj");
      const pageMargin = page
        ? Number.parseFloat(getComputedStyle(page).getPropertyValue("--margin"))
        : 0;
      const safeInset = Math.max(24, Number.isFinite(pageMargin) ? pageMargin : 0);
      const peekDistance = dvdNextProjectPeekDistance(135, 60);
      const centerX = rect.left + rect.width / 2;
      const fit = dvdProjectPreviewFitScale(
        rect.height,
        window.innerWidth,
        centerX > 0 && centerX < window.innerWidth ? centerX : window.innerWidth / 2,
        safeInset,
        135,
        60,
        peekDistance,
      );
      setPreviewFit((current) => Math.abs(current - fit) < 0.002 ? current : fit);
    };
    measureFitRef.current = measureFit;
    const observer = new ResizeObserver(measureFit);
    observer.observe(preview);
    window.addEventListener("resize", measureFit);
    measureFit();
    return () => {
      measureFitRef.current = () => {};
      observer.disconnect();
      window.removeEventListener("resize", measureFit);
    };
  }, []);

  return (
    <section ref={ref} className="pj-next" aria-label="Next project">
      <p className="pj-next-info">
        <span className="pj-next-label">[Next project]</span>
        {next.title}
      </p>
      <Link
        ref={previewRef}
        href={`/work/${next.slug}`}
        className="pj-next-tape"
        data-caption="[Play DVD]"
        aria-label={`Next: ${next.title}`}
        onPointerEnter={(event) => {
          measureFitRef.current();
          if (event.pointerType === "mouse") setHovered(true);
        }}
        onPointerLeave={() => setHovered(false)}
        onFocus={() => {
          measureFitRef.current();
          setHovered(true);
        }}
        onBlur={() => setHovered(false)}
      >
        <span className="pj-next-cassette" aria-hidden={true}>
          {sourceImage && show3D ? (
            <NextDvdCanvas
              image={sourceImage}
              title={next.title}
              discipline={next.discipline}
              hovered={hovered}
              fitScale={previewFit}
            />
          ) : sourceImage ? (
            <span
              className={`pj-next-dom${hovered ? " is-out" : ""}`}
              style={{
                "--next-disc-shift": `${dvdNextProjectPeekPercent(135, 60)}%`,
                "--next-preview-fit": previewFit,
              } as React.CSSProperties}
            >
              <span
                className="flat-dvd-disc"
                style={{ backgroundImage: `url("${sourceImage.src}")` }}
              >
                <i />
              </span>
              <span
                className="flat-dvd-case"
                style={{ backgroundImage: `url("${sourceImage.src}")` }}
              />
            </span>
          ) : null}
        </span>
        <NextSleeveCover
          src={next.sleeve}
          onImageReady={(image) => setSourceImage(image)}
        />
      </Link>
    </section>
  );
}

function EditorialSection({
  section,
  low,
}: {
  section: ProjectSection;
  low: boolean;
}) {
  return (
    <section className={`pj-copy${low ? " is-low" : ""}`} aria-label={section.label}>
      <p className="pj-copy-label">[{section.label}]</p>
      <div className="pj-copy-text">
        <h2 className="pj-copy-lead">{section.lead}</h2>
        {section.body.map((para) => (
          <p key={para} className="pj-copy-body">
            {para}
          </p>
        ))}
      </div>
    </section>
  );
}

function MetaGroup({
  label,
  items,
  i,
}: {
  label: string;
  items: string[];
  i: number;
}) {
  return (
    <div className="pj-detail">
      <dt>
        <Reveal i={i}>[{label}]</Reveal>
      </dt>
      {items.map((item) => (
        <dd key={item}>
          <Reveal i={i}>{item}</Reveal>
        </dd>
      ))}
    </div>
  );
}

function SlideMedia({ m, first }: { m: MediaAsset; first: boolean }) {
  const { done, onDone, fade } = useMediaLoad();
  return (
    <>
      <MediaLoading done={done} />
      {m.kind === "video" ? (
        <>
          {m.poster && (
            <Image
              src={m.poster}
              alt=""
              fill
              sizes="60vw"
              className={fade}
              onLoad={onDone}
              onError={onDone}
              style={{ objectFit: "cover" }}
            />
          )}
          <video
            src={m.src}
            muted
            loop
            playsInline
            preload="metadata"
            className={fade}
            onLoadedData={onDone}
            onError={onDone}
            aria-label={m.alt || undefined}
          />
        </>
      ) : (
        <Image
          src={m.src}
          alt={m.alt || ""}
          fill
          sizes="60vw"
          priority={first}
          className={fade}
          onLoad={onDone}
          onError={onDone}
          style={{ objectFit: "cover" }}
        />
      )}
    </>
  );
}

export default function ProjectClient({
  title,
  client,
  year,
  services,
  results,
  description,
  summary,
  url,
  slides,
  sections = [],
  next,
}: Omit<WorkProject, "seoDescription">) {
  const viewRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [scrollProg, setScrollProg] = useState(0);
  const [zoomIdx, setZoomIdx] = useState<number | null>(null);
  const scrollToSlideRef = useRef<((idx: number) => void) | null>(null);

  const handleZoomChange = useCallback((idx: number) => {
    setZoomIdx(idx);
    scrollToSlideRef.current?.(idx);
  }, []);

  const [fromRect, setFromRect] = useState<DOMRect | undefined>();

  const getSlideRect = useCallback(
    (idx: number) =>
      trackRef.current?.querySelectorAll(".pj-shot")[idx]?.getBoundingClientRect(),
    [],
  );

  const openZoom = (idx: number, el: HTMLElement) => {
    setFromRect(el.getBoundingClientRect());
    setZoomIdx(idx);
  };

  useBend(viewRef);

  useEffect(() => {
    const view = viewRef.current;
    const track = trackRef.current;
    if (!view || !track) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const verticalMode = window.matchMedia("(max-width: 1024px)");
    let maxScroll = 0;
    let cur = 0;
    let goal = 0;
    let raf = 0;
    let lastT = 0;
    let drag: {
      x: number;
      y: number;
      t: number;
      v: number;
      touch: boolean;
    } | null = null;
    let touchActive = false;
    let flingVel = 0;
    let dragDist = 0;
    let shots: { el: HTMLElement; left: number; at: number }[] = [];

    const syncTrack = () => {
      if (verticalMode.matches) {
        track.style.transform = "";
        setScrollProg(maxScroll ? cur / maxScroll : 0);
        return;
      }
      track.style.transform = `translate3d(${-cur}px, 0, 0)`;
      setScrollProg(maxScroll ? cur / maxScroll : 0);
    };

    const remeasure = () => {
      shots = [...track.querySelectorAll<HTMLElement>(".pj-shot")].map((el) => {
        el.style.transform = "";
        const parentOff =
          el.parentElement === track ? 0 : (el.parentElement?.offsetLeft ?? 0);
        return {
          el,
          left: el.offsetLeft + parentOff,
          at: cur,
        };
      });
      maxScroll = verticalMode.matches
        ? Math.max(0, view.scrollHeight - view.clientHeight)
        : Math.max(0, track.scrollWidth - view.clientWidth);
      goal = Math.min(goal, maxScroll);
      cur = Math.min(cur, maxScroll);
      syncTrack();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastT) / 1000);
      lastT = now;
      if (flingVel) {
        goal = Math.max(0, Math.min(maxScroll, goal + flingVel * dt));
        flingVel *= Math.exp(-dt / 0.325);
        if (Math.abs(flingVel) < 12 || goal <= 0 || goal >= maxScroll) {
          flingVel = 0;
        }
      }
      cur += (goal - cur) * (1 - Math.exp(-(touchActive ? 22 : EASE) * dt));
      if (Math.abs(goal - cur) < 0.3) cur = goal;
      syncTrack();

      let shotsLagging = false;
      if (!verticalMode.matches && !reduced) {
        const vw = view.clientWidth;
        const maxShift = 0.06 * vw;
        for (const s of shots) {
          const rate = 3.2 + 2.3 * Math.min(1, Math.max(0, (s.left - cur) / vw));
          s.at += (cur - s.at) * (1 - Math.exp(-rate * dt));
          if (Math.abs(cur - s.at) < 1) s.at = cur;
          else shotsLagging = true;
          const shift = maxShift * Math.tanh(((cur - s.at) * 0.2) / maxShift);
          s.el.style.transform =
            Math.abs(shift) >= 0.1 ? `translate3d(${shift.toFixed(1)}px, 0, 0)` : "";
        }
      }

      raf = cur !== goal || flingVel || shotsLagging ? requestAnimationFrame(tick) : 0;
    };

    const advance = (delta: number) => {
      if (verticalMode.matches) {
        goal = Math.max(0, Math.min(maxScroll, view.scrollTop + delta));
        view.scrollTo({ top: goal, behavior: reduced ? "auto" : "smooth" });
        return;
      }
      goal = Math.max(0, Math.min(maxScroll, goal + delta));
      if (reduced) {
        cur = goal;
        syncTrack();
        for (const s of shots) s.at = cur;
      } else if (!raf) {
        lastT = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    scrollToSlideRef.current = (idx: number) => {
      const targetEl = track.querySelectorAll<HTMLElement>(".pj-shot")[idx];
      if (!targetEl) return;
      const centerPos = verticalMode.matches
        ? targetEl.offsetTop + targetEl.offsetHeight / 2 - view.clientHeight / 2
        : targetEl.offsetLeft + targetEl.offsetWidth / 2 - view.clientWidth / 2;
      advance(
        Math.max(0, Math.min(maxScroll, centerPos)) -
          (verticalMode.matches ? view.scrollTop : goal),
      );
    };

    const onWheel = (e: WheelEvent) => {
      if (document.querySelector(".vhs-about, .pj-zoom") || verticalMode.matches) {
        return;
      }
      e.preventDefault();
      touchActive = false;
      const d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      advance((e.deltaMode === 1 ? 16 * d : d) * 1.2);
    };

    const onDown = (e: PointerEvent) => {
      if (document.querySelector(".vhs-about, .pj-zoom") || e.button > 0) return;
      flingVel = 0;
      if (verticalMode.matches && e.pointerType !== "mouse") return;
      drag = {
        x: e.clientX,
        y: e.clientY,
        t: performance.now(),
        v: 0,
        touch: e.pointerType !== "mouse",
      };
      touchActive = drag.touch;
      dragDist = 0;
    };

    const onMove = (e: PointerEvent) => {
      if (!drag) return;
      const dx = drag.x - e.clientX;
      const dy = drag.y - e.clientY;
      const primary = Math.abs(dx) >= Math.abs(dy) ? dx : dy;
      if (verticalMode.matches) view.scrollTop += dy;
      else advance(primary);
      dragDist += Math.abs(dx) + Math.abs(dy);
      const now = performance.now();
      const instV = (primary / Math.max(8, now - drag.t)) * 1000;
      drag.v = 0.6 * drag.v + 0.4 * instV;
      drag.x = e.clientX;
      drag.y = e.clientY;
      drag.t = now;
    };

    const onClickCapture = (e: MouseEvent) => {
      if (dragDist > 6) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const onUp = () => {
      if (
        drag?.touch &&
        !verticalMode.matches &&
        performance.now() - drag.t < 80
      ) {
        flingVel = drag.v;
        if (!raf) {
          lastT = performance.now();
          raf = requestAnimationFrame(tick);
        }
      }
      drag = null;
    };

    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector(".vhs-about, .pj-zoom")) return;
      const pageStep = (verticalMode.matches ? view.clientHeight : view.clientWidth) * 0.8;
      const map: Record<string, number> = {
        ArrowRight: 120,
        ArrowDown: 120,
        ArrowLeft: -120,
        ArrowUp: -120,
        PageDown: pageStep,
        " ": pageStep,
        PageUp: -pageStep,
        Home: -Infinity,
        End: Infinity,
      };
      if (e.key in map) {
        e.preventDefault();
        const step = map[e.key];
        advance(step === Infinity ? maxScroll : step === -Infinity ? -maxScroll : step);
      }
    };

    const onModeChange = () => {
      cur = goal = flingVel = 0;
      view.scrollTop = 0;
      remeasure();
    };

    verticalMode.addEventListener("change", onModeChange);
    remeasure();
    const ro = new ResizeObserver(remeasure);
    ro.observe(view);
    ro.observe(track);

    const onNativeScroll = () => {
      if (verticalMode.matches) {
        cur = goal = view.scrollTop;
        syncTrack();
      }
    };

    view.addEventListener("scroll", onNativeScroll, { passive: true });
    window.addEventListener("wheel", onWheel, { passive: false });
    view.addEventListener("pointerdown", onDown);
    view.addEventListener("click", onClickCapture, true);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    window.addEventListener("keydown", onKey);

    return () => {
      scrollToSlideRef.current = null;
      ro.disconnect();
      verticalMode.removeEventListener("change", onModeChange);
      view.removeEventListener("scroll", onNativeScroll);
      window.removeEventListener("wheel", onWheel);
      view.removeEventListener("pointerdown", onDown);
      view.removeEventListener("click", onClickCapture, true);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("keydown", onKey);
      cancelAnimationFrame(raf);
    };
  }, []);

  const screenReady = useScreenReady();

  useEffect(() => {
    const track = trackRef.current;
    if (!track || !screenReady) return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const vid = entry.target as HTMLVideoElement;
          if (entry.isIntersecting) vid.play().catch(() => {});
          else vid.pause();
        });
      },
      { threshold: 0.2 },
    );
    track.querySelectorAll("video").forEach((v) => io.observe(v));
    return () => io.disconnect();
  }, [slides, screenReady]);

  const runs: number[][] = [];
  slides.forEach((_, idx) => {
    if (idx > 0 && slides[idx - 1].pair && runs.at(-1)?.length === 1) {
      runs.at(-1)!.push(idx);
    } else {
      runs.push([idx]);
    }
  });

  const renderShot = (idx: number) => {
    const m = slides[idx];
    return (
      <figure
        key={`${m.src}-${idx}`}
        className="pj-shot"
        style={{ aspectRatio: `${m.width} / ${m.height}` }}
        data-caption="[Focus]"
        role="button"
        tabIndex={0}
        aria-label={`Zoom into ${m.alt || `picture ${idx + 1}`}`}
        onClick={(e) => openZoom(idx, e.currentTarget)}
        onKeyDown={(e) => {
          if (e.key === "Enter") openZoom(idx, e.currentTarget);
        }}
      >
        <SlideMedia m={m} first={idx === 0} />
      </figure>
    );
  };

  return (
    <>
      <div ref={viewRef} className="pj-view">
        <div ref={trackRef} className="pj-track">
          <section className="pj-intro" aria-label={title}>
            <dl className="pj-meta">
              <MetaGroup label="Client" items={[client]} i={1} />
              {year && <MetaGroup label="Year" items={[String(year)]} i={1} />}
              {services.length > 0 && (
                <MetaGroup label="Services" items={services} i={2} />
              )}
              {results.length > 0 && (
                <MetaGroup label="Results" items={results} i={2} />
              )}
            </dl>

            <div className="pj-story">
              {description && (
                <h1 className="pj-headline">
                  <Reveal i={3}>{description}</Reveal>
                </h1>
              )}
              {summary && (
                <p className="pj-summary">
                  <Reveal i={4}>{summary}</Reveal>
                </p>
              )}
              {url && (
                <Reveal i={5}>
                  <a
                    className="pj-live"
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Visit Live Site[
                    <span className="pj-live-arrow" aria-hidden={true}>
                      ←
                    </span>
                    ]
                  </a>
                </Reveal>
              )}
            </div>
          </section>

          {runs.map((run) => (
            <Fragment key={`run-${run[0]}`}>
              {sections
                .filter((sec) => sec.at === run[0])
                .map((sec) => (
                  <EditorialSection
                    key={sec.key}
                    section={sec}
                    low={sections.indexOf(sec) % 2 === 1}
                  />
                ))}
              {run.length > 1 ? (
                <div className="pj-pair">{run.map(renderShot)}</div>
              ) : (
                renderShot(run[0])
              )}
            </Fragment>
          ))}

          {sections
            .filter((sec) => sec.at >= slides.length)
            .map((sec) => (
              <EditorialSection
                key={sec.key}
                section={sec}
                low={sections.indexOf(sec) % 2 === 1}
              />
            ))}

          {next && <NextProjectSection next={next} />}
        </div>
      </div>

      {zoomIdx !== null && (
        <ZoomLightbox
          slides={slides}
          index={zoomIdx}
          onIndex={handleZoomChange}
          onClose={() => setZoomIdx(null)}
          from={fromRect}
          toRect={getSlideRect}
        />
      )}

      <CursorCaption
        idle={zoomIdx === null && scrollProg < 0.995 ? "[Scroll to discover]" : null}
      />

      <div
        className="pj-progress"
        aria-hidden={true}
        style={{ "--loaded": scrollProg } as React.CSSProperties}
      >
        <i className="vhs-loader-ticks" />
        <i className="vhs-loader-dashes" />
      </div>
    </>
  );
}
