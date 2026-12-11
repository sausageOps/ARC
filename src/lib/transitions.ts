"use client";

import { useSyncExternalStore } from "react";

const ARRIVAL_FALLBACK_MS = 3000;
const TRANSITION_WATCHDOG_MS = 10_000;

interface ActiveTransition {
  promise: Promise<void>;
  resolve: () => void;
  arrival: Promise<void>;
  resolveArrival: () => void;
  arrivalComplete: boolean;
  visualComplete: boolean;
  navigationStarted: boolean;
  arrivalTimer: number | null;
  watchdogTimer: number | null;
}

let activeTransition: ActiveTransition | null = null;
let running = false;
const listeners = new Set<() => void>();

function setRunning(val: boolean) {
  if (running === val) return;
  running = val;
  listeners.forEach((fn) => fn());
}

/** View Transition API support is independent of the app's in-flight lock. */
export function supportsViewTransitions(): boolean {
  return (
    typeof document !== "undefined" &&
    typeof document.startViewTransition === "function"
  );
}

export function isTransitionRunning(): boolean {
  return activeTransition !== null;
}

export function canTransition(): boolean {
  return (
    supportsViewTransitions() &&
    !activeTransition &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function finishIfSettled(transition: ActiveTransition): void {
  if (
    activeTransition !== transition ||
    !transition.arrivalComplete ||
    !transition.visualComplete
  ) {
    return;
  }

  if (transition.arrivalTimer !== null) {
    window.clearTimeout(transition.arrivalTimer);
  }
  if (transition.watchdogTimer !== null) {
    window.clearTimeout(transition.watchdogTimer);
  }
  activeTransition = null;
  setRunning(false);
  transition.resolve();
}

/** Called by the root layout after the App Router has committed a new path. */
export function pageArrived(): void {
  const transition = activeTransition;
  if (!transition || transition.arrivalComplete) return;

  transition.arrivalComplete = true;
  transition.resolveArrival();
  finishIfSettled(transition);
}

/**
 * Run history traversal inside a View Transition when available. Returning
 * null leaves the original popstate event untouched for the App Router.
 */
export function transitionHistoryNavigation(
  navigate: () => void,
): Promise<void> | null {
  if (!canTransition()) return null;
  return transitionTo(navigate);
}

/**
 * Starts one serialized navigation. Duplicate requests while the destination
 * is arriving or its View Transition is finishing join the active promise and
 * do not issue another router navigation.
 */
export function transitionTo(navigate: () => void): Promise<void> {
  if (activeTransition) return activeTransition.promise;

  const useViewTransition = canTransition();
  let resolve!: () => void;
  let resolveArrival!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  const arrival = new Promise<void>((done) => {
    resolveArrival = done;
  });

  const transition: ActiveTransition = {
    promise,
    resolve,
    arrival,
    resolveArrival,
    arrivalComplete: false,
    visualComplete: !useViewTransition,
    navigationStarted: false,
    arrivalTimer: null,
    watchdogTimer: null,
  };
  activeTransition = transition;
  setRunning(true);

  const startNavigation = (): Promise<void> => {
    if (transition.navigationStarted) return transition.arrival;
    transition.navigationStarted = true;
    try {
      navigate();
    } catch {
      // Release the lock on synchronous router failures rather than trapping
      // later navigation requests behind an arrival that can never happen.
      pageArrived();
    }
    return transition.arrival;
  };

  transition.arrivalTimer = window.setTimeout(pageArrived, ARRIVAL_FALLBACK_MS);
  if (useViewTransition) {
    transition.watchdogTimer = window.setTimeout(() => {
      pageArrived();
      transition.visualComplete = true;
      finishIfSettled(transition);
    }, TRANSITION_WATCHDOG_MS);

    try {
      const viewTransition = document.startViewTransition(startNavigation);
      // Cancellation/rejection still settles the visual half of the lock. The
      // route-arrival half is released by pathname commit or the watchdog.
      Promise.resolve(viewTransition.finished).then(
        () => {
          transition.visualComplete = true;
          finishIfSettled(transition);
        },
        () => {
          transition.visualComplete = true;
          finishIfSettled(transition);
        },
      );
    } catch {
      // The API can be present but unavailable at call time. Fall back to a
      // normal App Router navigation and keep the same arrival bookkeeping.
      transition.visualComplete = true;
      startNavigation();
      finishIfSettled(transition);
    }
  } else {
    startNavigation();
  }

  return promise;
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
