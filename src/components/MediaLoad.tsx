"use client";

import { useCallback, useState } from "react";

export function useMediaLoad() {
  const [done, setDone] = useState(false);
  const onDone = useCallback(() => setDone(true), []);
  return {
    done,
    onDone,
    fade: `media-fade${done ? " is-in" : ""}`,
  };
}

export function MediaLoading({ done }: { done: boolean }) {
  return (
    <span className={`media-loading${done ? " is-done" : ""}`} aria-hidden={true}>
      <span className="media-loading-label">[Loading]</span>
    </span>
  );
}
