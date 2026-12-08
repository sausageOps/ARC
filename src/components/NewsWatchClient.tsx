"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  Component,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import CursorCaption from "@/components/CursorCaption";
import ZoomLightbox from "@/components/ZoomLightbox";
import type { MediaAsset, NewsWatchPicture } from "@/data/content";
import { afterFirstPaint, can3D } from "@/lib/gpu";

const NewsWatchScene3D = dynamic(
  () => import("@/components/three/NewsWatchScene3D"),
  { ssr: false },
);

const DESKTOP_QUERY = "(min-width: 701px)";

function subscribeDesktop(cb: () => void) {
  const mql = window.matchMedia(DESKTOP_QUERY);
  mql.addEventListener("change", cb);
  return () => mql.removeEventListener("change", cb);
}

function NewsWatchFallbackStill() {
  return (
    <img
      className="nw-still"
      src="/brand/news-watch-still.webp"
      alt="The News Watch globe, its title circling it, with pictures from the projects round it"
      decoding="async"
    />
  );
}

class SceneFallbackBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? <NewsWatchFallbackStill /> : this.props.children;
  }
}

export default function NewsWatchClient({
  pictures,
}: {
  pictures: NewsWatchPicture[];
}) {
  const router = useRouter();

  useEffect(() => {
    const mql = window.matchMedia("(max-width: 700px)");
    const check = () => {
      if (mql.matches) router.replace("/");
    };
    check();
    mql.addEventListener("change", check);
    return () => mql.removeEventListener("change", check);
  }, [router]);

  const wideEnough = useSyncExternalStore(
    subscribeDesktop,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => false,
  );

  const [mode, setMode] = useState<"3d" | "still" | null>(null);

  useEffect(() => {
    if (wideEnough && !mode) {
      return afterFirstPaint(() => setMode(can3D() ? "3d" : "still"));
    }
  }, [wideEnough, mode]);

  const [zoomIdx, setZoomIdx] = useState<number | null>(null);
  const [fromRect, setFromRect] = useState<DOMRect | undefined>();
  const handleOpen = useCallback((idx: number, rect: DOMRect) => {
    setFromRect(rect);
    setZoomIdx(idx);
  }, []);

  const [hovered, setHovered] = useState(false);

  const slides: MediaAsset[] = useMemo(
    () =>
      pictures.map((p) => ({
        kind: "image",
        src: p.src,
        width: p.width,
        height: p.height,
        alt: p.title,
      })),
    [pictures],
  );

  const handleClose = useCallback(() => setZoomIdx(null), []);
  const placeRef = useRef<((idx: number) => DOMRect | undefined) | null>(null);
  const toRect = useCallback((idx: number) => placeRef.current?.(idx), []);

  return (
    <>
      <div className="nw-screen" role="region" aria-label="News Watch">
        {wideEnough && mode === "3d" && (
          <SceneFallbackBoundary>
            <NewsWatchScene3D
              pictures={pictures}
              onOpen={handleOpen}
              onHover={setHovered}
              zoomed={zoomIdx !== null}
              placeRef={placeRef}
            />
          </SceneFallbackBoundary>
        )}
        {wideEnough && mode === "still" && <NewsWatchFallbackStill />}
      </div>

      {zoomIdx !== null && (
        <ZoomLightbox
          slides={slides}
          index={zoomIdx}
          onIndex={setZoomIdx}
          onClose={handleClose}
          from={fromRect}
          toRect={toRect}
        />
      )}

      <CursorCaption text={hovered && zoomIdx === null ? "[Focus]" : null} />
    </>
  );
}
