/**
 * Public contracts for the home deck.
 *
 * Split out of TapeDeck3D.tsx during Phase 6 so that the sub-modules can share
 * the prop shapes without importing the component (which would create a cycle).
 * The shapes are re-exported from TapeDeck3D.tsx. Optional arrival props drive
 * the first-load choreography while repeat visits keep using the legacy rail.
 */
import type { FocusPoint } from "@/data/content";
import type { HomeJewelCaseRenderConfig } from "@/data/home-jewel-cases";
import type { DeckArrivalPhase } from "@/lib/arrival";

export type { DeckArrivalPhase } from "@/lib/arrival";

export interface DeckProjectItem {
  slug: string;
  title: string;
  year?: number;
  cover: {
    src: string;
    focus?: FocusPoint | null;
  };
  sleeve?: string;
  /** Resolved from HOME's single jewel-case configuration; absent for legacy items. */
  jewelCase?: HomeJewelCaseRenderConfig;
}

export interface DeckStageProps {
  projects: DeckProjectItem[];
  intro: boolean;
  entered?: boolean;
  hidden: boolean;
  paused?: boolean;
  focusIndex: number;
  /** Drives the first-load cassette choreography; repeat visits bypass it. */
  arrivalPhase?: DeckArrivalPhase;
  onLeadReady?: () => void;
  onArrivalComplete?: () => void;
  onReady: () => void;
  onActive: (idx: number) => void;
  onOpen: (idx: number) => void;
  onHover: (idx: number | null) => void;
  onSettle: (idx: number) => void;
  onLayout: (layout: { centerY: number; width: number; height: number }) => void;
}
