import * as THREE from "three";
import {
  SafeImageLoader,
  SafeTextureLoader,
} from "@/components/three/SafeLoaders";
import { sized } from "@/lib/tape-dims";
import type { DeckProjectItem } from "./types";

/** Shared placeholder for cover textures that have not settled yet. */
export const EMPTY_TEX = new THREE.Texture();

export type DeckAssetRequest = {
  url: string;
  kind: "cover" | "sleeve";
  lead: boolean;
};

export type DeckAssets = {
  covers: ReadonlyMap<string, THREE.Texture>;
  sleeves: ReadonlyMap<string, HTMLImageElement | null>;
};

/**
 * Process-lifetime request caches. Resolved textures are shared by every deck
 * and intentionally not disposed by an individual deck; disposing them while
 * another SleeveMesh still references them would blank the carousel. Per-sleeve
 * CanvasTextures are owned and disposed by SleeveMesh instead.
 */
const textureRequests = new Map<string, Promise<THREE.Texture>>();
const imageRequests = new Map<string, Promise<HTMLImageElement | null>>();

function requestTexture(url: string): Promise<THREE.Texture> {
  let request = textureRequests.get(url);
  if (!request) {
    request = new Promise((resolve) => {
      try {
        new SafeTextureLoader().load(url, resolve);
      } catch {
        resolve(EMPTY_TEX);
      }
    });
    textureRequests.set(url, request);
  }
  return request;
}

function requestImage(url: string): Promise<HTMLImageElement | null> {
  let request = imageRequests.get(url);
  if (!request) {
    request = new Promise((resolve) => {
      try {
        new SafeImageLoader().load(url, resolve);
      } catch {
        resolve(null);
      }
    });
    imageRequests.set(url, request);
  }
  return request;
}

export function createDeckAssetRequests(
  projects: DeckProjectItem[],
  initialFocus: number,
): DeckAssetRequest[] {
  return projects.flatMap((project, index) => {
    const lead = index === initialFocus;
    if (project.jewelCase) {
      return [...new Set([project.jewelCase.caseArtwork, project.jewelCase.cdArtwork])].map(
        (url) => ({ url, kind: "sleeve" as const, lead }),
      );
    }
    return [{
      url: sized(project.sleeve ?? project.cover.src),
      kind: project.sleeve ? "sleeve" as const : "cover" as const,
      lead,
    }];
  });
}

/** Starts the lead request first while allowing every asset to settle independently. */
export function loadDeckAssets(
  requests: readonly DeckAssetRequest[],
  onAsset: (request: DeckAssetRequest, asset: THREE.Texture | HTMLImageElement | null) => void,
): () => void {
  let cancelled = false;
  const ordered = [...requests].sort((a, b) => Number(b.lead) - Number(a.lead));
  ordered.forEach((request) => {
    const loading =
      request.kind === "cover" ? requestTexture(request.url) : requestImage(request.url);
    void loading.then((asset) => {
      if (!cancelled) onAsset(request, asset);
    });
  });
  return () => {
    cancelled = true;
  };
}
