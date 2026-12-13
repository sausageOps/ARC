import test from "node:test";
import assert from "node:assert/strict";
import {
  advanceDvdPeek,
  dvdAssemblyLongSide,
  dvdPeekDistance,
  dvdPeekOffsets,
  dvdNextProjectPeekDistance,
  dvdNextProjectPeekPercent,
  dvdProjectPreviewFitScale,
  NEXT_TAPE_CASSETTE_VISIBLE_WIDTH_RATIO,
  NEXT_TAPE_VISIBLE_PROTRUSION_OF_INSERT,
  easeDvdPeek,
  shouldDvdPeek,
} from "../src/lib/dvd-peek.ts";

const openGate = [true, true, true, 0, 100, false, 0, 1, 0] as const;

test("DVD peek reveal stays calibrated to 35 of 190 model units", () => {
  assert.equal(dvdPeekDistance(190), 35);
  assert.equal(dvdPeekDistance(135), 24.86842105263158);
});

test("DVD case and disc move oppositely by half the shared reveal", () => {
  assert.deepEqual(dvdPeekOffsets(0, 35), { caseOffset: 0, discOffset: 0 });
  assert.deepEqual(dvdPeekOffsets(1, 35), { caseOffset: -17.5, discOffset: 17.5 });
  assert.deepEqual(dvdPeekOffsets(0.5, 35), { caseOffset: -8.75, discOffset: 8.75 });
});

test("DVD responsive envelope bounds both independently moving objects", () => {
  const halfSeparation = 35 / 2;
  const discCenter = 190 / 2 - 60 - 2;
  const envelope = dvdAssemblyLongSide(190, discCenter, 60, 35);
  assert.equal(envelope, 223);
  assert.equal(envelope, Math.max(190 / 2 - halfSeparation, discCenter + 60 + halfSeparation) - Math.min(-190 / 2 - halfSeparation, discCenter - 60 + halfSeparation));
});

test("project-page disc travel matches the actual source cassette protrusion", () => {
  assert.ok(Math.abs(NEXT_TAPE_CASSETTE_VISIBLE_WIDTH_RATIO - 0.7676425315256646) < 1e-12);
  assert.ok(Math.abs(NEXT_TAPE_VISIBLE_PROTRUSION_OF_INSERT - 0.09512404897329611) < 1e-12);
  assert.ok(Math.abs(dvdNextProjectPeekDistance(135, 60) - 18.91488587679553) < 1e-10);
  assert.ok(Math.abs(dvdNextProjectPeekPercent(135, 60) - 15.762404897329613) < 1e-10);
});

test("project-page preview scales its full rightward reveal into viewport margins", () => {
  const distance = dvdNextProjectPeekDistance(135, 60);
  const fit = dvdProjectPreviewFitScale(480, 390, 195, 24, 135, 60, distance);
  assert.ok(fit > 0 && fit < 1);
  const rightExtent = (distance + 60) * 0.01 * (480 / 2) * fit;
  const leftExtent = (135 / 2) * 0.01 * (480 / 2) * fit;
  assert.ok(195 + rightExtent <= 390 - 24 + 1e-8);
  assert.ok(195 - leftExtent >= 24 - 1e-8);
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
