import type { DeckArrivalPhase } from "./arrival";

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const smoothstep = (value: number) => value * value * (3 - 2 * value);
const easeInOutCubic = (value: number) =>
  value < 0.5
    ? 4 * value * value * value
    : 1 - Math.pow(-2 * value + 2, 3) / 2;

export interface ArrivalLoadingPose {
  /** Rotation around the screen normal, in radians. */
  angle: number;
  /** Horizontal offset from the stage centre, as a viewport fraction. */
  x: number;
  /** Downward offset from the lead anchor, as a viewport fraction. */
  y: number;
  /** Depth offset, as a viewport fraction. */
  z: number;
  /** X tilt, in radians. */
  tiltX: number;
  /** Y tilt, in radians. */
  tiltY: number;
  /** Uniform scale multiplier. */
  scale: number;
}

export interface ArrivalPoseKeyframe extends ArrivalLoadingPose {
  /** Time within the loading-hold cycle, in seconds. */
  t: number;
}

export interface ArrivalMotionConfig {
  lead: {
    riseSeconds: number;
    handoffSeconds: number;
    holdCycleSeconds: number;
    /** Lead origin as a fraction of viewport height. */
    stageAnchorY: number;
    concealed: Readonly<ArrivalLoadingPose>;
    hero: Readonly<ArrivalLoadingPose>;
    holdPoses: readonly Readonly<ArrivalPoseKeyframe>[];
  };
  peers: {
    entranceSeconds: number;
    staggerStartSeconds: number;
    staggerStepSeconds: number;
    /** Downward start offset, in viewport heights. */
    startY: number;
    /** Additional downward offset per ring rank, in viewport heights. */
    rankStartY: number;
    /** Lateral start offset, in viewport widths. */
    startX: number;
    /** Additional lateral offset per ring rank, in viewport widths. */
    rankStartX: number;
    /** Depth start offset, in viewport heights. */
    startZ: number;
    /** Additional depth offset per ring rank, in viewport heights. */
    rankStartZ: number;
    startScale: number;
    opacityRamp: number;
    /** Caps lateral travel against the existing rail distance. */
    lateralRailCap: number;
    rotation: {
      angleRadians: number;
      tiltXRadians: number;
      tiltYRadians: number;
    };
  };
  motion: {
    reducedMotionQuery: string;
    easing: {
      rise: (value: number) => number;
      hold: (value: number) => number;
      handoff: (value: number) => number;
      peerEntrance: (value: number) => number;
      peerOpacity: (value: number) => number;
    };
  };
}

function createHoldPoses(
  hero: ArrivalLoadingPose,
  cycleSeconds: number,
): ArrivalPoseKeyframe[] {
  return [
    { t: 0, ...hero },
    {
      t: 1.3,
      angle: 0.035,
      x: 0.003,
      y: 0.006,
      z: -0.004,
      tiltX: -0.02,
      tiltY: 0.045,
      scale: 1.274,
    },
    {
      t: 2.3,
      angle: 0.035,
      x: 0.003,
      y: 0.006,
      z: -0.004,
      tiltX: -0.02,
      tiltY: 0.045,
      scale: 1.274,
    },
    {
      t: 3.9,
      angle: -0.055,
      x: -0.004,
      y: 0.013,
      z: 0.003,
      tiltX: 0.045,
      tiltY: -0.065,
      scale: 1.282,
    },
    {
      t: 5,
      angle: -0.055,
      x: -0.004,
      y: 0.013,
      z: 0.003,
      tiltX: 0.045,
      tiltY: -0.065,
      scale: 1.282,
    },
    {
      t: 6.7,
      angle: 0.02,
      x: 0.002,
      y: 0.008,
      z: -0.002,
      tiltX: 0.005,
      tiltY: 0.02,
      scale: 1.278,
    },
    { t: cycleSeconds, ...hero },
  ];
}

const LEAD_HERO_POSE = {
  angle: -0.045,
  x: -0.006,
  y: 0.01,
  z: 0,
  tiltX: 0.035,
  tiltY: -0.055,
  scale: 1.28,
} as const satisfies ArrivalLoadingPose;
const LEAD_HOLD_CYCLE_SECONDS = 8.4;

/**
 * Approved Stage 2.3 motion values. Durations are seconds, offsets are
 * viewport fractions, rotations are radians, and scales are multipliers.
 * Renderer-specific coordinate conversion stays in the renderers.
 */
export const ARRIVAL_MOTION_CONFIG = {
  lead: {
    riseSeconds: 1.25,
    handoffSeconds: 1.15,
    holdCycleSeconds: LEAD_HOLD_CYCLE_SECONDS,
    stageAnchorY: 0.42,
    concealed: {
      angle: -0.2,
      x: -0.018,
      y: 0.7,
      z: -0.16,
      tiltX: -0.14,
      tiltY: -1.22,
      scale: 0.62,
    },
    hero: LEAD_HERO_POSE,
    holdPoses: createHoldPoses(LEAD_HERO_POSE, LEAD_HOLD_CYCLE_SECONDS),
  },
  peers: {
    entranceSeconds: 2.2,
    staggerStartSeconds: 0.12,
    staggerStepSeconds: 0.11,
    startY: 0.84,
    rankStartY: 0.018,
    startX: 0.38,
    rankStartX: 0.015,
    startZ: 0.42,
    rankStartZ: 0.05,
    startScale: 0.68,
    opacityRamp: 4,
    lateralRailCap: 2.2,
    rotation: {
      angleRadians: 0.3,
      tiltXRadians: 0.62,
      tiltYRadians: 0.48,
    },
  },
  motion: {
    reducedMotionQuery: "(prefers-reduced-motion: reduce)",
    easing: {
      rise: easeInOutCubic,
      hold: smoothstep,
      handoff: easeInOutCubic,
      peerEntrance: easeInOutCubic,
      peerOpacity: smoothstep,
    },
  },
} as const satisfies ArrivalMotionConfig;

export const ARRIVAL_ENTRANCE_SECONDS = ARRIVAL_MOTION_CONFIG.peers.entranceSeconds;
export const ARRIVAL_LEAD_RISE_SECONDS = ARRIVAL_MOTION_CONFIG.lead.riseSeconds;
export const ARRIVAL_LEAD_HANDOFF_SECONDS = ARRIVAL_MOTION_CONFIG.lead.handoffSeconds;
export const ARRIVAL_LOADING_CYCLE_SECONDS = ARRIVAL_MOTION_CONFIG.lead.holdCycleSeconds;

function mixPose(
  from: ArrivalLoadingPose,
  to: ArrivalLoadingPose,
  t: number,
): ArrivalLoadingPose {
  return {
    angle: from.angle + (to.angle - from.angle) * t,
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t,
    z: from.z + (to.z - from.z) * t,
    tiltX: from.tiltX + (to.tiltX - from.tiltX) * t,
    tiltY: from.tiltY + (to.tiltY - from.tiltY) * t,
    scale: from.scale + (to.scale - from.scale) * t,
  };
}

export function arrivalLoadingPose(elapsedSeconds: number): ArrivalLoadingPose {
  const { lead, motion } = ARRIVAL_MOTION_CONFIG;
  const elapsed = Math.max(0, elapsedSeconds);
  if (elapsed < lead.riseSeconds) {
    return mixPose(
      lead.concealed,
      lead.hero,
      motion.easing.rise(clamp01(elapsed / lead.riseSeconds)),
    );
  }

  const cycle = (elapsed - lead.riseSeconds) % lead.holdCycleSeconds;
  for (let i = 1; i < lead.holdPoses.length; i++) {
    const to = lead.holdPoses[i];
    if (cycle > to.t) continue;
    const from = lead.holdPoses[i - 1];
    const span = to.t - from.t;
    const raw = span > 0 ? clamp01((cycle - from.t) / span) : 1;
    return mixPose(from, to, motion.easing.hold(raw));
  }
  return { ...lead.hero };
}

export function arrivalLeadProgress(elapsedSeconds: number): number {
  const { lead, motion } = ARRIVAL_MOTION_CONFIG;
  return motion.easing.handoff(
    clamp01(elapsedSeconds / lead.handoffSeconds),
  );
}

export function arrivalOtherDelay(rank: number): number {
  const { peers } = ARRIVAL_MOTION_CONFIG;
  return peers.staggerStartSeconds + Math.max(0, rank) * peers.staggerStepSeconds;
}

export interface ArrivalFanPose {
  progress: number;
  eased: number;
  opacity: number;
  x: number;
  y: number;
  z: number;
  scale: number;
}

/**
 * Temporary fan travel, expressed relative to each cassette's exact rail slot.
 * The renderer supplies the side of the ring; x/y/z are viewport fractions.
 */
export function arrivalFanPose(
  elapsedSeconds: number,
  rank: number,
  side: -1 | 1,
): ArrivalFanPose {
  const { peers, motion } = ARRIVAL_MOTION_CONFIG;
  const ringRank = Math.max(0, rank);
  const progress = clamp01(
    (elapsedSeconds - arrivalOtherDelay(ringRank)) / peers.entranceSeconds,
  );
  const eased = motion.easing.peerEntrance(progress);
  const remaining = 1 - eased;
  // Begin toward the centre/behind the lead, then fan outward to the rail.
  const x = -side * (peers.startX + ringRank * peers.rankStartX) * remaining;
  const z = -(peers.startZ + ringRank * peers.rankStartZ) * remaining;
  return {
    progress,
    eased,
    opacity: motion.easing.peerOpacity(clamp01(progress * peers.opacityRamp)),
    x: x === 0 ? 0 : x,
    // Positive Y is a downward screen offset. The 3D renderer subtracts it
    // from world Y; FlatDeck adds it to CSS Y.
    y: (peers.startY + ringRank * peers.rankStartY) * remaining,
    z: z === 0 ? 0 : z,
    scale: peers.startScale + (1 - peers.startScale) * eased,
  };
}

export function arrivalHandoffDuration(maxRank: number): number {
  return arrivalOtherDelay(maxRank) + ARRIVAL_MOTION_CONFIG.peers.entranceSeconds;
}

export function arrivalHandoffDone(
  elapsedSeconds: number,
  maxRank: number,
): boolean {
  return elapsedSeconds >= arrivalHandoffDuration(maxRank);
}

/** Ring distance from the lead slot, shared by both renderers. */
export function arrivalRingRanks(slotCount: number, leadSlot: number): number[] {
  if (slotCount <= 0) return [];
  const centre = Math.min(Math.max(0, leadSlot), slotCount - 1);
  return Array.from({ length: slotCount }, (_, index) => {
    const distance = Math.abs(index - centre);
    return Math.min(distance, slotCount - distance);
  });
}

/** True while a renderer must keep advancing the first-load arrival timeline. */
export function arrivalPhaseBusy(
  phase: DeckArrivalPhase | undefined,
  entered: boolean,
  enter: number,
  complete: boolean,
): boolean {
  if (entered || phase === undefined) return false;
  if (phase === "lead-ready" || phase === "ready") return true;
  if (phase === "handoff") return !complete;
  if (phase === "degraded" || phase === "complete") return enter < 1;
  return false;
}

export function prefersReducedMotion(): boolean {
  const browser = globalThis as typeof globalThis & {
    window?: { matchMedia?: (query: string) => { matches: boolean } };
  };
  const query = ARRIVAL_MOTION_CONFIG.motion.reducedMotionQuery;
  return browser.window?.matchMedia?.(query).matches ?? false;
}

/** Interaction lock shared by both renderers, including degraded fallback. */
export function arrivalInteractionsLocked(
  phase: DeckArrivalPhase | undefined,
  entered: boolean,
  enter: number,
  complete: boolean,
): boolean {
  if (entered || phase === undefined) return false;
  if (phase === "waiting" || phase === "lead-ready" || phase === "ready") {
    return true;
  }
  if (phase === "degraded") return enter < 1;
  if (phase === "handoff") return !complete;
  return phase === "complete" && !complete && enter < 1;
}
