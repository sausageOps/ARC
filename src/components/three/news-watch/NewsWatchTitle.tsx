"use client";

/**
 * The billboarded "NEWS WATCH" title plate.
 *
 * Split out of NewsWatchScene3D.tsx during Phase 6, moved verbatim.
 */
import {useEffect, useState, type MutableRefObject} from "react";
import * as THREE from "three";
import { EquatorialBand } from "./EquatorialBand";
import { TITLE_TEXT } from "./timeline";
import type { TitleArt, SpinState } from "./types";

function NewsWatchTitle({
  globe,
  clock,
  spin,
}: {
  globe: number;
  clock: MutableRefObject<number | null>;
  spin: MutableRefObject<SpinState>;
}) {
  const [art, setArt] = useState<TitleArt | null>(null);

  useEffect(() => {
    let alive = true;
    let built: TitleArt | null = null;
    (async () => {
      const displayVar =
        getComputedStyle(document.body).getPropertyValue("--font-display").trim() ||
        "serif";
      const fontSpec = `220px ${displayVar}`;
      await document.fonts?.load(fontSpec, TITLE_TEXT).catch(() => {});
      if (!alive) return;

      const renderStamp = (withGlow: boolean) => {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d")!;
        const setup = () => {
          ctx.font = fontSpec;
          (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing =
            "7px";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
        };
        setup();
        const textW = Math.ceil(ctx.measureText(TITLE_TEXT).width);
        canvas.width = textW + 180;
        canvas.height = 253 + 180;
        setup();
        ctx.fillStyle = "#f6f5ee";
        if (withGlow) {
          ctx.shadowColor = "rgba(255, 250, 238, 0.95)";
          ctx.shadowBlur = 60;
          ctx.fillText(TITLE_TEXT, canvas.width / 2, canvas.height / 2 + 8.8);
          ctx.shadowBlur = 24;
        }
        ctx.fillText(TITLE_TEXT, canvas.width / 2, canvas.height / 2 + 8.8);
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        return { tex, w: canvas.width, h: canvas.height, textW };
      };

      const sharp = renderStamp(false);
      const glow = renderStamp(true);
      built = {
        map: sharp.tex,
        glow: glow.tex,
        aspect: sharp.w / sharp.h,
        textShare: sharp.textW / sharp.w,
      };
      setArt(built);
    })();
    return () => {
      alive = false;
      built?.map.dispose();
      built?.glow.dispose();
    };
  }, []);

  return art ? (
    <EquatorialBand art={art} globe={globe} clock={clock} spin={spin} />
  ) : null;
}

export { NewsWatchTitle };
