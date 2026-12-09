import test from "node:test";
import assert from "node:assert/strict";
import {
  arrivalArtworkReady,
  arrivalReducer,
  INITIAL_ARRIVAL_STATE,
  markArrivalSlotLoaded,
  type DeckArrivalState,
} from "../src/lib/arrival.ts";

test("arrival distinguishes lead availability from aggregate readiness", () => {
  const lead = arrivalReducer(INITIAL_ARRIVAL_STATE, { type: "lead-ready" });
  assert.deepEqual(lead, {
    ...INITIAL_ARRIVAL_STATE,
    phase: "lead-ready",
  });
});

test("timeout is degraded and never sets actual readiness", () => {
  const timedOut = arrivalReducer(INITIAL_ARRIVAL_STATE, { type: "timeout" });
  assert.deepEqual(timedOut, {
    ...INITIAL_ARRIVAL_STATE,
    phase: "degraded",
    degraded: true,
  });
});

test("late lead and repeated timeout events do not overwrite degraded state", () => {
  const timedOut = arrivalReducer(INITIAL_ARRIVAL_STATE, { type: "timeout" });
  assert.equal(arrivalReducer(timedOut, { type: "lead-ready" }), timedOut);
  assert.equal(arrivalReducer(timedOut, { type: "timeout" }), timedOut);
});

test("readiness shortly after timeout preserves the degraded entrance until it settles", () => {
  const timedOut = arrivalReducer(INITIAL_ARRIVAL_STATE, { type: "timeout" });
  const exiting = arrivalReducer(timedOut, { type: "loader-exit" });
  // Model real assets settling 300ms after the 15s fallback, well before the
  // existing 2.2s fallback entrance has finished.
  const lateReady = arrivalReducer(exiting, { type: "ready" });
  assert.deepEqual(lateReady, {
    ...exiting,
    phase: "degraded",
    ready: true,
  });
  assert.equal(lateReady.handoffStarted, false);
  assert.equal(lateReady.degraded, true);

  // The renderer, not the reducer, owns the remaining fallback motion.
  const settled = arrivalReducer(lateReady, { type: "handoff-complete" });
  assert.deepEqual(settled, { ...lateReady, phase: "complete" });
  assert.equal(arrivalReducer(settled, { type: "ready" }), settled);
  assert.equal(arrivalReducer(settled, { type: "handoff-complete" }), settled);
});

test("loader exit starts the handoff only after real readiness", () => {
  const ready = arrivalReducer(INITIAL_ARRIVAL_STATE, { type: "ready" });
  assert.equal(ready.phase, "ready");
  assert.equal(ready.handoffStarted, false);

  const handoff = arrivalReducer(ready, { type: "loader-exit" });
  assert.equal(handoff.phase, "handoff");
  assert.equal(handoff.loaderExiting, true);
  assert.equal(handoff.handoffStarted, true);
});

test("an early loader-exit signal waits for readiness before starting", () => {
  const exiting = arrivalReducer(INITIAL_ARRIVAL_STATE, { type: "loader-exit" });
  assert.equal(exiting.phase, "waiting");
  assert.equal(exiting.handoffStarted, false);

  const handoff = arrivalReducer(exiting, { type: "ready" });
  assert.equal(handoff.phase, "handoff");
  assert.equal(handoff.handoffStarted, true);
});

test("degraded loader exit never starts the preloader choreography", () => {
  const timedOut = arrivalReducer(INITIAL_ARRIVAL_STATE, { type: "timeout" });
  const exiting = arrivalReducer(timedOut, { type: "loader-exit" });
  assert.equal(exiting.phase, "degraded");
  assert.equal(exiting.handoffStarted, false);
  assert.equal(arrivalReducer(exiting, { type: "handoff-complete" }).phase, "complete");
});

test("completion is idempotent and valid after a handoff or fallback settles", () => {
  assert.equal(
    arrivalReducer(INITIAL_ARRIVAL_STATE, { type: "handoff-complete" }),
    INITIAL_ARRIVAL_STATE,
  );

  let state: DeckArrivalState = arrivalReducer(INITIAL_ARRIVAL_STATE, {
    type: "ready",
  });
  state = arrivalReducer(state, { type: "loader-exit" });
  state = arrivalReducer(state, { type: "handoff-complete" });
  assert.equal(state.phase, "complete");
  assert.equal(arrivalReducer(state, { type: "handoff-complete" }), state);
  assert.equal(arrivalReducer(state, { type: "loader-exit" }), state);
});

test("duplicate FlatDeck load/error notifications cannot inflate progress or readiness", () => {
  const loadedSlots = new Set<number>();
  const first = markArrivalSlotLoaded(loadedSlots, 0, 2);
  assert.deepEqual(first, { loadedCount: 1, progress: 50, allLoaded: false });
  assert.equal(markArrivalSlotLoaded(loadedSlots, 0, 2), null);
  assert.deepEqual(loadedSlots, new Set([0]));

  const second = markArrivalSlotLoaded(loadedSlots, 1, 2);
  assert.deepEqual(second, { loadedCount: 2, progress: 100, allLoaded: true });
  assert.equal(markArrivalSlotLoaded(loadedSlots, 1, 2), null);
});

test("3D aggregate readiness waits for every final sleeve CanvasTexture", () => {
  const preparedSlots = new Set<number>();
  assert.equal(arrivalArtworkReady(true, preparedSlots, 3), false);

  preparedSlots.add(0);
  preparedSlots.add(1);
  assert.equal(arrivalArtworkReady(true, preparedSlots, 3), false);

  preparedSlots.add(2);
  assert.equal(arrivalArtworkReady(true, preparedSlots, 3), true);
  assert.equal(arrivalArtworkReady(false, preparedSlots, 3), false);
});
