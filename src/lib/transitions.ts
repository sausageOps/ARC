"use client";

import { useSyncExternalStore } from "react";

let resolveArrival: (() => void) | null = null;
let running = false;
const listeners = new Set<() => void>();

function setRunning(val: boolean) {
  running = val;
  listeners.forEach((fn) => fn());
}

export function canTransition(): boolean {
  return (
    typeof document !== "undefined" &&
    typeof document.startViewTransition === "function" &&
    !running &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function pageArrived(): void {
  resolveArrival?.();
  resolveArrival = null;
}

export function transitionTo(navigate: () => void): void {
  const run = () =>
    new Promise<void>((resolve) => {
      resolveArrival = resolve;
      navigate();
      window.setTimeout(pageArrived, 3000);
    });

  if (!canTransition()) {
    void run();
    return;
  }

  setRunning(true);
  const vt = document.startViewTransition(run);
  vt.ready.catch(() => {});
  vt.finished.finally(() => setRunning(false));
}

export function useTransitionRunning(): boolean {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    () => running,
    () => false,
  );
}
