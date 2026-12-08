"use client";

import { useLayoutEffect, useSyncExternalStore, type RefObject } from "react";

const MAC_MODELS: [number, number, string][] = [
  [1512, 982, "MacBook 14″"],
  [1352, 878, "MacBook 14″"],
  [1800, 1169, "MacBook 14″"],
  [1728, 1117, "MacBook 16″"],
  [1496, 967, "MacBook 16″"],
  [2056, 1329, "MacBook 16″"],
  [1470, 956, "MacBook Air 13″"],
  [1280, 832, "MacBook Air 13″"],
  [1710, 1107, "MacBook Air 13″"],
  [1710, 1112, "MacBook Air 15″"],
  [1440, 932, "MacBook Air 15″"],
  [1440, 900, "MacBook 13″"],
  [1280, 800, "MacBook 13″"],
  [1680, 1050, "MacBook 13″"],
  [1536, 960, "MacBook 16″"],
];

function detectDevice(): string {
  if (typeof navigator === "undefined") return "Unknown";
  const ua = navigator.userAgent;
  const multiTouch = navigator.maxTouchPoints > 1;
  if (/iPhone/.test(ua)) return "iPhone";
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && multiTouch)) return "iPad";
  if (/Android/.test(ua)) return /Mobile/.test(ua) ? "Android" : "Android Tablet";
  if (/CrOS/.test(ua)) return "Chromebook";
  if (/Macintosh/.test(ua)) {
    const hi = Math.max(screen.width, screen.height);
    const lo = Math.min(screen.width, screen.height);
    const match = MAC_MODELS.find(([w, h]) => w === hi && h === lo);
    return match ? match[2] : hi > 2056 ? "Mac Display" : "Mac";
  }
  if (/Windows/.test(ua)) return "PC";
  if (/Linux/.test(ua)) return "Linux";
  return "Unknown";
}

const noopSubscribe = () => () => {};

export function useDevice(): string {
  return useSyncExternalStore(noopSubscribe, detectDevice, () => "");
}

let seenNav = false;

export function markNavSeen(): void {
  seenNav = true;
}

export function navSeen(): boolean {
  return seenNav;
}

const sastFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Johannesburg",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const getSastNow = () => sastFmt.format(new Date());

const subscribeClock = (cb: () => void) => {
  const id = window.setInterval(cb, 15000);
  return () => window.clearInterval(id);
};

export function useSastClock(): string {
  return useSyncExternalStore(subscribeClock, getSastNow, () => "");
}

function getVisitStart(startIfUnset: boolean): number | null {
  const key = "arc:visit";
  try {
    const saved = Number(sessionStorage.getItem(key));
    if (saved > 0) return saved;
    if (!startIfUnset) return null;
    const now = Date.now();
    sessionStorage.setItem(key, String(now));
    return now;
  } catch {
    return startIfUnset ? Date.now() : null;
  }
}

export function useSiteTime(ref: RefObject<HTMLElement | null>, active = true): void {
  useLayoutEffect(() => {
    let timer = 0;
    const start = getVisitStart(active);
    if (start === null) return;

    const update = () => {
      const secs = Math.max(0, Math.floor((Date.now() - start) / 1000));
      const hh = String(Math.floor(secs / 3600)).padStart(2, "0");
      const mm = String(Math.floor((secs % 3600) / 60)).padStart(2, "0");
      const ss = String(secs % 60).padStart(2, "0");
      if (ref.current) {
        ref.current.textContent = `${hh}:${mm}:${ss}`;
      }
    };

    update();
    const loop = () => {
      timer = window.setTimeout(
        () => {
          update();
          loop();
        },
        1000 - ((Date.now() - start) % 1000),
      );
    };
    loop();
    return () => window.clearTimeout(timer);
  }, [ref, active]);
}
