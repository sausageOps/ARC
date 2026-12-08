"use client";

/**
 * Error boundary around the picture cards.
 *
 * Split out of NewsWatchScene3D.tsx during Phase 6, moved verbatim. It still
 * wraps the same subtree in the same position, so a failing loader still
 * degrades exactly as before.
 */
import { Component, type ReactNode } from "react";

class PicturesErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(err: unknown) {
    console.warn("[news watch] pictures off:", err);
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}
export { PicturesErrorBoundary };
