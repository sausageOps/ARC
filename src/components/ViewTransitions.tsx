"use client";

import { useEffect, useLayoutEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  canTransition,
  pageArrived,
  transitionHistoryNavigation,
  transitionTo,
} from "@/lib/transitions";

let currentPath = "";
let replayingPop = false;
let hasHistory = false;

export default function ViewTransitions() {
  const router = useRouter();
  const pathname = usePathname();

  useLayoutEffect(() => {
    if (currentPath && currentPath !== pathname) {
      hasHistory = true;
    }
    currentPath = pathname;
    pageArrived();
  }, [pathname]);

  useEffect(() => {
    const onPopState = (e: PopStateEvent) => {
      if (replayingPop || location.pathname === currentPath || !canTransition()) {
        return;
      }
      e.stopImmediatePropagation();
      const state = e.state;
      void transitionHistoryNavigation(() => {
        replayingPop = true;
        window.dispatchEvent(new PopStateEvent("popstate", { state }));
        replayingPop = false;
      });
    };
    window.addEventListener("popstate", onPopState, true);
    return () => window.removeEventListener("popstate", onPopState, true);
  }, []);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }
      const anchor =
        e.target instanceof Element ? e.target.closest("a") : null;
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) {
        return;
      }
      if (anchor.hasAttribute("data-back") && hasHistory) {
        e.preventDefault();
        e.stopPropagation();
        history.back();
        return;
      }
      const url = new URL(anchor.href, location.href);
      if (
        url.origin !== location.origin ||
        url.pathname.startsWith("/studio")
      ) {
        return;
      }
      if (url.pathname !== location.pathname) {
        e.preventDefault();
        e.stopPropagation();
        transitionTo(() => router.push(url.pathname + url.search + url.hash));
      }
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [router]);

  return null;
}
