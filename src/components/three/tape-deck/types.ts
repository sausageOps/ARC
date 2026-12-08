/**
 * Public contracts for the home deck.
 *
 * Split out of TapeDeck3D.tsx during Phase 6 so that the sub-modules can share
 * the prop shapes without importing the component (which would create a cycle).
 * The shapes are unchanged; they are still re-exported from TapeDeck3D.tsx, so
 * existing importers see no difference.
 */
import type { FocusPoint } from "@/data/content";

export interface DeckProjectItem {
  slug: string;
  title: string;
  year?: number;
  cover: {
    src: string;
    focus?: FocusPoint | null;
  };
  sleeve?: string;
}

export interface DeckStageProps {
  projects: DeckProjectItem[];
  intro: boolean;
  entered?: boolean;
  hidden: boolean;
  paused?: boolean;
  focusIndex: number;
  onReady: () => void;
  onActive: (idx: number) => void;
  onOpen: (idx: number) => void;
  onHover: (idx: number | null) => void;
  onSettle: (idx: number) => void;
  onLayout: (layout: { centerY: number; width: number; height: number }) => void;
}
