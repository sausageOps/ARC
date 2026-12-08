"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

let screenReady = true;
const screenListeners = new Set<() => void>();
const notifyScreen = () => screenListeners.forEach((fn) => fn());
const subscribeScreen = (fn: () => void) => {
  screenListeners.add(fn);
  return () => {
    screenListeners.delete(fn);
  };
};

export function holdScreen(): void {
  screenReady = false;
  notifyScreen();
}

export function releaseScreen(): void {
  screenReady = true;
  notifyScreen();
}

export function useScreenReady(): boolean {
  return useSyncExternalStore(
    subscribeScreen,
    () => screenReady,
    () => true,
  );
}

export function usePageLoad(): { progress: number; ready: boolean } {
  const [state, setState] = useState({ progress: 0, ready: false });

  useEffect(() => {
    if (document.readyState === "complete") {
      setState({ progress: 1, ready: true });
      return;
    }
    const imgs = [...document.images];
    const onImg = () => {
      const done = imgs.filter((img) => img.complete).length;
      setState((prev) =>
        prev.ready
          ? prev
          : { progress: imgs.length ? done / imgs.length : 0.5, ready: false },
      );
    };
    const onDone = () => setState({ progress: 1, ready: true });

    imgs.forEach((img) => img.addEventListener("load", onImg));
    window.addEventListener("load", onDone);
    onImg();
    return () => {
      imgs.forEach((img) => img.removeEventListener("load", onImg));
      window.removeEventListener("load", onDone);
    };
  }, []);

  return state;
}

let loadProgress = 0;
const progressListeners = new Set<() => void>();

export function setLoadProgress(next: number): void {
  if (next !== loadProgress) {
    loadProgress = next;
    progressListeners.forEach((fn) => fn());
  }
}

export function useLoadProgress(): number {
  return useSyncExternalStore(
    (fn) => {
      progressListeners.add(fn);
      return () => {
        progressListeners.delete(fn);
      };
    },
    () => loadProgress,
    () => 0,
  );
}
