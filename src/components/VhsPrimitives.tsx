"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentProps,
  type ReactNode,
} from "react";
import { K } from "@/lib/bend";
import { useScreenReady } from "@/lib/screen";

export const REVEAL_STAGGER_MS = 70;
export const CONTACT_EMAIL = "hello@arcmarumo.com";

export function useIntro(
  progress: number,
  ready: boolean,
  loaderDone = true,
  reveal?: boolean,
): { year: number; textIn: boolean; spiralIn: boolean } {
  const [year, setYear] = useState(0);
  const [textIn, setTextIn] = useState(false);
  const [spiralIn, setSpiralIn] = useState(false);
  const curYear = useRef(0);
  const timerDone = useRef(false);
  const readyRef = useRef(ready);

  useEffect(() => {
    readyRef.current = ready;
  }, [ready]);

  useEffect(() => {
    if (reveal !== undefined) {
      if (reveal) setTextIn(true);
      return;
    }
    if (!loaderDone) return;
    const id = window.setTimeout(() => setTextIn(true), 220);
    return () => window.clearTimeout(id);
  }, [loaderDone, reveal]);

  useEffect(() => {
    if (reveal !== undefined) {
      if (reveal) setSpiralIn(true);
      return;
    }
    if (!textIn) return;
    const id = window.setTimeout(() => {
      timerDone.current = true;
      if (readyRef.current) setSpiralIn(true);
    }, 1170);
    return () => window.clearTimeout(id);
  }, [textIn, reveal]);

  useEffect(() => {
    if (ready && timerDone.current) setSpiralIn(true);
  }, [ready]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      const alpha = 1 - Math.exp(-7 * dt);
      const goal = ready ? 26 : Math.min(26 * progress, 25);
      curYear.current += (goal - curYear.current) * alpha;
      if (ready && 26 - curYear.current < 0.35) curYear.current = 26;
      const rounded = Math.max(0, Math.round(curYear.current));
      setYear((prev) => (rounded > prev ? rounded : prev));
      if (!(ready && curYear.current === 26)) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [progress, ready]);

  return { year, textIn, spiralIn };
}

export function LinkArrow() {
  return (
    <>
      [
      <span className="pj-live-arrow" aria-hidden={true}>
        ←
      </span>
      ]
    </>
  );
}

function subscribeBw(cb: () => void) {
  window.addEventListener("bwchange", cb);
  return () => window.removeEventListener("bwchange", cb);
}

export function BwToggle() {
  const isBw = useSyncExternalStore(
    subscribeBw,
    () => document.documentElement.classList.contains("bw"),
    () => false,
  );

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isBw}
      className="vhs-bw-toggle"
      onClick={() => {
        const next = !isBw;
        document.documentElement.classList.toggle("bw", next);
        try {
          localStorage.setItem("bw", next ? "1" : "0");
        } catch {}
        window.dispatchEvent(new Event("bwchange"));
      }}
    >
      B&amp;W{" "}
      <span aria-hidden={true}>[{isBw ? "ON" : "OFF"}]</span>
    </button>
  );
}

export function ContactLink({
  label = "Contact",
  copiedLabel = "Copied",
  email = CONTACT_EMAIL,
  arrow = false,
}: {
  label?: string;
  copiedLabel?: string;
  email?: string;
  arrow?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  return (
    <a
      href={`mailto:${email}`}
      onClick={() => {
        navigator.clipboard
          ?.writeText(email)
          .then(() => {
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1600);
          })
          .catch(() => {});
      }}
      aria-live="polite"
    >
      {copied ? copiedLabel : label}
      {arrow && <LinkArrow />}
    </a>
  );
}

export function CrtLines() {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const draw = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const hw = w / 2;
      const hh = h / 2;
      ctx.fillStyle = "rgba(0, 0, 0, 0.32)";
      const pad = 3 * Math.ceil((h * K) / 3);
      for (let y = -pad; y < h + pad; y += 3) {
        ctx.beginPath();
        for (let x = 0; x <= w + 12; x += 12) {
          const nx = (x - hw) / hw;
          const cy = hh + (y - hh) / (1 + K * nx * nx);
          if (x === 0) ctx.moveTo(x, cy);
          else ctx.lineTo(x, cy);
        }
        for (let x = 12 * Math.ceil((w + 12) / 12); x >= 0; x -= 12) {
          const nx = (x - hw) / hw;
          ctx.lineTo(x, hh + (y - hh) / (1 + K * nx * nx) + 1);
        }
        ctx.fill();
      }
    };

    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, []);

  return <canvas ref={ref} className="vhs-crt-lines" aria-hidden={true} />;
}

export function Grain({ fixed }: { fixed?: boolean }) {
  return (
    <div className={`grain${fixed ? " grain-fixed" : ""}`} aria-hidden={true}>
      <div className="grain-layer" />
    </div>
  );
}

export function Reveal({
  on,
  i = 0,
  className,
  children,
}: {
  on?: boolean;
  i?: number;
  className?: string;
  children: ReactNode;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (on !== undefined) return;
    const raf = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(raf);
  }, [on]);

  const screenReady = useScreenReady();
  const shown = on ?? (mounted && screenReady);

  return (
    <span className={`rv${className ? ` ${className}` : ""}`}>
      <span
        className={`rv-i${shown ? " rv-in" : ""}`}
        style={{ transitionDelay: `${REVEAL_STAGGER_MS * i}ms` }}
      >
        {children}
      </span>
    </span>
  );
}

export function TvGlass() {
  return <div className="tv-glass" aria-hidden={true} />;
}

export function NavLink({
  href,
  ...rest
}: ComponentProps<typeof Link> & { href: string }) {
  const pathname = usePathname();
  const isCurrent = pathname === href;
  return (
    <Link
      href={href}
      aria-current={isCurrent ? "page" : undefined}
      {...rest}
    />
  );
}
