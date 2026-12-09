/** Arrival bookkeeping and loader/deck handoff synchronization. */
export type DeckArrivalPhase =
  | "waiting"
  | "lead-ready"
  | "ready"
  | "handoff"
  | "complete"
  | "degraded";

export interface DeckArrivalState {
  phase: DeckArrivalPhase;
  /** True only after the renderer reports its real aggregate readiness. */
  ready: boolean;
  /** The 15s fallback released the intro; remains true after late readiness. */
  degraded: boolean;
  /** The loader has begun its existing fade-out. */
  loaderExiting: boolean;
  /** The successful first-load handoff has started. */
  handoffStarted: boolean;
}

export type DeckArrivalEvent =
  | { type: "lead-ready" }
  | { type: "ready" }
  | { type: "timeout" }
  | { type: "loader-exit" }
  | { type: "handoff-complete" };

export const ARRIVAL_FALLBACK_TIMEOUT_MS = 15_000;

export const INITIAL_ARRIVAL_STATE: DeckArrivalState = {
  phase: "waiting",
  ready: false,
  degraded: false,
  loaderExiting: false,
  handoffStarted: false,
};

export function arrivalReducer(
  state: DeckArrivalState,
  event: DeckArrivalEvent,
): DeckArrivalState {
  switch (event.type) {
    case "lead-ready":
      return state.phase === "waiting"
        ? { ...state, phase: "lead-ready" }
        : state;
    case "ready":
      if (state.ready) return state;
      if (state.degraded) {
        // Assets have genuinely settled, but the fallback rail entrance owns
        // its remaining motion. Its renderer sends handoff-complete at settle;
        // switching phases or forcing enter=1 here would cause a visual jump.
        return { ...state, ready: true };
      }
      return state.loaderExiting
        ? {
            ...state,
            phase: "handoff",
            ready: true,
            degraded: false,
            handoffStarted: true,
          }
        : { ...state, phase: "ready", ready: true, degraded: false };
    case "timeout":
      return state.ready || state.degraded
        ? state
        : {
            ...state,
            phase: "degraded",
            degraded: true,
          };
    case "loader-exit":
      if (state.loaderExiting) return state;
      if (state.degraded) {
        return { ...state, loaderExiting: true };
      }
      return state.ready
        ? {
            ...state,
            phase: "handoff",
            loaderExiting: true,
            handoffStarted: true,
          }
        : { ...state, loaderExiting: true };
    case "handoff-complete":
      return (state.handoffStarted || state.degraded) && state.phase !== "complete"
        ? { ...state, phase: "complete" }
        : state;
  }
}

export interface LoadedSlotProgress {
  loadedCount: number;
  progress: number;
  allLoaded: boolean;
}

/**
 * Records a settled FlatDeck image slot once. Load and error notifications can
 * both fire for an image, so the Set size is the single progress source of truth.
 */
export function markArrivalSlotLoaded(
  loadedSlots: Set<number>,
  slotIndex: number,
  totalSlots: number,
): LoadedSlotProgress | null {
  if (loadedSlots.has(slotIndex)) return null;
  loadedSlots.add(slotIndex);
  const loadedCount = loadedSlots.size;
  return {
    loadedCount,
    progress: Math.round((100 * loadedCount) / totalSlots),
    allLoaded: loadedCount >= totalSlots,
  };
}

/** True only after both source assets and every final renderer texture exist. */
export function arrivalArtworkReady(
  sourcesReady: boolean,
  preparedSlots: ReadonlySet<number>,
  requiredSlots: number,
): boolean {
  return sourcesReady && preparedSlots.size === requiredSlots;
}
