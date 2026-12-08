"use client";

import Image from "next/image";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { MediaLoading, useMediaLoad } from "@/components/MediaLoad";
import type { MediaAsset } from "@/data/content";
import { useBend } from "@/lib/bend";
import { EASE } from "@/lib/physics";

interface BoxRect {
  l: number;
  t: number;
  w: number;
  h: number;
}

const toBox = (r: DOMRect): BoxRect => ({
  l: r.left,
  t: r.top,
  w: r.width,
  h: r.height,
});

function ZoomMedia({ m }: { m: MediaAsset }) {
  const { done, onDone, fade } = useMediaLoad();
  return (
    <>
      <MediaLoading done={done} />
      {m.kind === "video" ? (
        <video
          src={m.src}
          poster={m.poster ?? undefined}
          muted
          loop
          playsInline
          autoPlay
          className={fade}
          onLoadedData={onDone}
          onError={onDone}
          aria-label={m.alt || undefined}
        />
      ) : (
        <Image
          src={m.src}
          alt={m.alt || ""}
          fill
          sizes="100vw"
          priority
          className={fade}
          onLoad={onDone}
          onError={onDone}
          style={{ objectFit: "contain" }}
        />
      )}
    </>
  );
}

interface AnimState {
  cur: BoxRect;
  aim: BoxRect;
  to: BoxRect;
  page: BoxRect;
  zoom: BoxRect & { ox: number; oy: number };
  raf: number;
  last: number;
  done?: () => void;
}

export default function ZoomLightbox({
  slides,
  index,
  onIndex,
  onClose,
  from,
  toRect,
}: {
  slides: MediaAsset[];
  index: number;
  onIndex: (idx: number) => void;
  onClose: () => void;
  from?: DOMRect;
  toRect?: (idx: number) => DOMRect | undefined;
}) {
  const total = slides.length;
  const item = slides[index];
  const rootRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const shotRef = useRef<HTMLButtonElement | null>(null);
  const setBend = useBend(stageRef);
  const animRef = useRef<AnimState | null>(null);

  const measureZoomBox = useCallback(() => {
    const el = shotRef.current;
    if (!el) return null;
    const box = {
      l: el.offsetLeft,
      t: el.offsetTop,
      w: el.offsetWidth,
      h: el.offsetHeight,
    };
    const parentRect = (el.offsetParent as HTMLElement | null)?.getBoundingClientRect();
    if (parentRect) {
      box.l += parentRect.left;
      box.t += parentRect.top;
    }
    const aspect = item.width / item.height || 1;
    const [fitW, fitH] =
      aspect > box.w / box.h ? [box.w, box.w / aspect] : [box.h * aspect, box.h];
    return {
      l: box.l + (box.w - fitW) / 2,
      t: box.t + (box.h - fitH) / 2,
      w: fitW,
      h: fitH,
      ox: box.l,
      oy: box.t,
    };
  }, [item.width, item.height]);

  const applyTransform = useCallback(() => {
    const el = shotRef.current;
    const st = animRef.current;
    if (!el || !st) return;
    const { cur, zoom, page } = st;
    el.style.transformOrigin = `${zoom.l - zoom.ox}px ${zoom.t - zoom.oy}px`;
    const scale = cur.w / zoom.w;
    const atRest =
      Math.abs(cur.l - zoom.l) < 0.05 &&
      Math.abs(cur.t - zoom.t) < 0.05 &&
      Math.abs(scale - 1) < 1e-4;
    el.style.transform = atRest
      ? ""
      : `translate3d(${cur.l - zoom.l}px, ${cur.t - zoom.t}px, 0) scale(${scale})`;
    const zp = Math.min(1, Math.max(0, (cur.w - page.w) / (zoom.w - page.w || 1)));
    setBend(1 - zp);
    rootRef.current?.style.setProperty("--zp", zp.toFixed(4));
  }, [setBend]);

  const startLoop = useCallback(() => {
    const st = animRef.current;
    if (!st) return;
    cancelAnimationFrame(st.raf);
    st.last = performance.now();

    const step = (now: number) => {
      const s = animRef.current;
      if (!s) return;
      const dt = Math.max(0, Math.min(0.1, (now - s.last) / 1000));
      s.last = now;
      const fast = 1 - Math.exp(-22 * dt);
      const smooth = 1 - Math.exp(-EASE * dt);
      for (const k of ["l", "t", "w", "h"] as const) {
        s.aim[k] += (s.to[k] - s.aim[k]) * fast;
        s.cur[k] += (s.aim[k] - s.cur[k]) * smooth;
      }
      const err = Math.max(
        Math.abs(s.to.l - s.cur.l),
        Math.abs(s.to.t - s.cur.t),
        Math.abs(s.to.w - s.cur.w),
        Math.abs(s.to.h - s.cur.h),
      );
      if (err < 0.3) {
        Object.assign(s.cur, { l: s.to.l, t: s.to.t, w: s.to.w, h: s.to.h });
        Object.assign(s.aim, s.cur);
      }
      applyTransform();
      if (err < 0.3) {
        const cb = s.done;
        s.done = undefined;
        cb?.();
      } else {
        s.raf = requestAnimationFrame(step);
      }
    };
    st.raf = requestAnimationFrame(step);
  }, [applyTransform]);

  useEffect(() => () => cancelAnimationFrame(animRef.current?.raf ?? 0), []);

  const initialized = useRef(false);
  useLayoutEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    const zoom = measureZoomBox();
    if (
      !zoom ||
      !from ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setBend(0);
      return;
    }
    const page = toBox(from);
    animRef.current = {
      cur: { ...page },
      aim: { ...page },
      to: { l: zoom.l, t: zoom.t, w: zoom.w, h: zoom.h },
      page,
      zoom,
      raf: 0,
      last: 0,
    };
    applyTransform();
    startLoop();
  }, [from, measureZoomBox, applyTransform, startLoop, setBend]);

  useEffect(() => {
    const st = animRef.current;
    const zoom = measureZoomBox();
    if (st && zoom && !st.done) {
      st.zoom = zoom;
      st.to = { l: zoom.l, t: zoom.t, w: zoom.w, h: zoom.h };
      if (st.cur.w !== st.to.w) startLoop();
    }
  }, [index, measureZoomBox, startLoop]);

  const [closing, setClosing] = useState(false);

  const handleClose = useCallback(() => {
    if (closing) return;
    const dest = toRect?.(index);
    const zoom = measureZoomBox();
    if (
      !dest ||
      !zoom ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      onClose();
      return;
    }
    setClosing(true);
    const prev = animRef.current;
    const cur = prev ? prev.cur : { l: zoom.l, t: zoom.t, w: zoom.w, h: zoom.h };
    const aim = prev ? prev.aim : { ...cur };
    const page = toBox(dest);
    animRef.current = {
      cur,
      aim,
      to: page,
      page,
      zoom,
      raf: prev?.raf ?? 0,
      last: 0,
      done: onClose,
    };
    startLoop();
  }, [closing, toRect, index, measureZoomBox, onClose, startLoop]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (closing) return;
      if (e.key === "Escape") handleClose();
      else if (e.key === "ArrowRight") onIndex((index + 1) % total);
      else if (e.key === "ArrowLeft") onIndex((index - 1 + total) % total);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, total, onIndex, handleClose, closing]);

  return (
    <div
      ref={rootRef}
      className={`pj-zoom${from ? " is-grown" : ""}${closing ? " is-closing" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={`${index + 1} of ${total}`}
    >
      <div ref={stageRef} className="pj-zoom-stage">
        <button
          ref={shotRef}
          type="button"
          className="pj-zoom-shot"
          data-caption="[Close]"
          aria-label="Close"
          onClick={handleClose}
        >
          <ZoomMedia key={item.src} m={item} />
        </button>
      </div>

      <button type="button" className="pj-zoom-close" onClick={handleClose}>
        Close[X]
      </button>

      {total > 1 && (
        <>
          <button
            type="button"
            className="pj-zoom-arrow is-prev"
            aria-label="Previous"
            onClick={() => onIndex((index - 1 + total) % total)}
          >
            <img src="/brand/arrow-next.svg" width={17} height={23} alt="" />
          </button>
          <button
            type="button"
            className="pj-zoom-arrow is-next"
            aria-label="Next"
            onClick={() => onIndex((index + 1) % total)}
          >
            <img src="/brand/arrow-next.svg" width={17} height={23} alt="" />
          </button>
        </>
      )}
    </div>
  );
}
