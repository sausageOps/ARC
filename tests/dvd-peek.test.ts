import test from "node:test";
import assert from "node:assert/strict";
import {
  advanceDvdPeek,
  dvdPeekDistance,
  easeDvdPeek,
  shouldDvdPeek,
} from "../src/lib/dvd-peek.ts";

const openGate = [true, true, true, 0, 100, false, 0, 1, 0] as const;

test("DVD peek reveal stays calibrated to 35 of 190 model units", () => {
  assert.equal(dvdPeekDistance(190), 35);
  assert.equal(dvdPeekDistance(135), 24.86842105263158);
});

test("DVD peek uses smooth quadratic easing endpoints", () => {
  assert.equal(easeDvdPeek(0), 0);
  assert.equal(easeDvdPeek(0.5), 0.5);
  assert.equal(easeDvdPeek(1), 1);
  assert.equal(easeDvdPeek(-1), 0);
  assert.equal(easeDvdPeek(2), 1);
});

test("DVD peek opens only for a prepared, settled centre slot", () => {
  assert.equal(shouldDvdPeek(...openGate), true);
  assert.equal(shouldDvdPeek(true, false, true, 0, 100, false, 0, 1, 0), false);
  assert.equal(shouldDvdPeek(true, true, true, 0, 100, true, 0, 1, 0), false);
  assert.equal(shouldDvdPeek(true, true, true, 12, 100, false, 0, 1, 0), false);
});

test("DVD peek damps smoothly and reverses its goal", () => {
  const partlyOpen = advanceDvdPeek(0, 1, 0.1, false);
  assert.ok(partlyOpen > 0 && partlyOpen < 1);
  const closing = advanceDvdPeek(partlyOpen, 0, 0.05, false);
  assert.ok(closing < partlyOpen && closing > 0);
  assert.equal(advanceDvdPeek(0.2, 1, 0.1, true), 1);
});
