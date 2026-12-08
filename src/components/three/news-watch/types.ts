/**
 * Shared scene contracts.
 *
 * Split out of NewsWatchScene3D.tsx during Phase 6 so the sub-components can
 * share them without importing the entry file (which would cycle).
 */
import type { MutableRefObject } from "react";
import * as THREE from "three";
import type { NewsWatchPicture } from "@/data/content";

export interface SpinState {
  yaw: number;
  pitch: number;
  vYaw: number;
  vPitch: number;
  slow: number;
  hovered: boolean;
  dragging: boolean;
  settled: number;
  dir: number;
  rest: number;
}

export interface NewsWatchSceneProps {
  pictures: NewsWatchPicture[];
  onOpen: (idx: number, rect: DOMRect) => void;
  onHover: (hovered: boolean) => void;
  zoomed: boolean;
  placeRef?: MutableRefObject<((idx: number) => DOMRect | undefined) | null>;
}

export interface TitleArt {
  map: THREE.CanvasTexture;
  glow: THREE.CanvasTexture;
  aspect: number;
  textShare: number;
}
