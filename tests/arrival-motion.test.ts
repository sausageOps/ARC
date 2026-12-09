import test from "node:test";
import assert from "node:assert/strict";
import {
  ARRIVAL_ENTRANCE_SECONDS,
  ARRIVAL_LEAD_RISE_SECONDS,
  ARRIVAL_LEAD_HANDOFF_SECONDS,
  ARRIVAL_LOADING_CYCLE_SECONDS,
  ARRIVAL_MOTION_CONFIG,
  arrivalFanPose,
  arrivalHandoffDone,
  arrivalHandoffDuration,
  arrivalInteractionsLocked,
  arrivalLeadProgress,
  arrivalLoadingPose,
  arrivalOtherDelay,
  arrivalPhaseBusy,
  arrivalRingRanks,
} from "../src/lib/arrival-motion.ts";

test("arrival entrance timing remains the approved 2.2 seconds", () => {
  assert.equal(ARRIVAL_ENTRANCE_SECONDS, 2.2);
});

test("lead begins below the stage and close to edge-on", () => {
  const concealed = arrivalLoadingPose(0);
  assert.ok(concealed.y > 0.65);
  assert.ok(Math.abs(concealed.tiltY) > 1.1);
  assert.ok(concealed.scale < 0.7);

  const middle = arrivalLoadingPose(ARRIVAL_LEAD_RISE_SECONDS / 2);
  assert.ok(middle.y < concealed.y && middle.y > 0.3);
  assert.ok(Math.abs(middle.tiltY) < Math.abs(concealed.tiltY));
  assert.ok(middle.scale > concealed.scale);

  const hero = arrivalLoadingPose(ARRIVAL_LEAD_RISE_SECONDS);
  assert.ok(hero.scale > 1.2);
  assert.ok(Math.abs(hero.tiltY) < 0.1);
  assert.ok(Math.abs(hero.angle) < 0.1);
});

test("prepared lead holds with restrained motion and a seamless loop", () => {
  for (
    let t = ARRIVAL_LEAD_RISE_SECONDS;
    t < ARRIVAL_LEAD_RISE_SECONDS + ARRIVAL_LOADING_CYCLE_SECONDS;
    t += 0.05
  ) {
    const pose = arrivalLoadingPose(t);
    assert.ok(Math.abs(pose.angle) <= 0.056);
    assert.ok(Math.abs(pose.x) <= 0.0061);
    assert.ok(Math.abs(pose.y) <= 0.0131);
    assert.ok(Math.abs(pose.z) <= 0.0041);
    assert.ok(Math.abs(pose.tiltX) <= 0.046);
    assert.ok(Math.abs(pose.tiltY) <= 0.066);
    assert.ok(pose.scale >= 1.273 && pose.scale <= 1.283);
  }
  assert.deepEqual(
    arrivalLoadingPose(ARRIVAL_LEAD_RISE_SECONDS + ARRIVAL_LOADING_CYCLE_SECONDS),
    arrivalLoadingPose(ARRIVAL_LEAD_RISE_SECONDS),
  );
});

test("loading hold includes deliberate held poses", () => {
  assert.deepEqual(
    arrivalLoadingPose(ARRIVAL_LEAD_RISE_SECONDS + 1.6),
    arrivalLoadingPose(ARRIVAL_LEAD_RISE_SECONDS + 2.2),
  );
  assert.deepEqual(
    arrivalLoadingPose(ARRIVAL_LEAD_RISE_SECONDS + 4.2),
    arrivalLoadingPose(ARRIVAL_LEAD_RISE_SECONDS + 4.8),
  );
});

test("lead placement uses a finite eased handoff", () => {
  assert.equal(arrivalLeadProgress(-1), 0);
  assert.equal(arrivalLeadProgress(0), 0);
  assert.ok(arrivalLeadProgress(ARRIVAL_LEAD_HANDOFF_SECONDS / 2) > 0.4);
  assert.ok(arrivalLeadProgress(ARRIVAL_LEAD_HANDOFF_SECONDS / 2) < 0.6);
  assert.equal(arrivalLeadProgress(ARRIVAL_LEAD_HANDOFF_SECONDS), 1);
  assert.equal(arrivalLeadProgress(ARRIVAL_LEAD_HANDOFF_SECONDS * 2), 1);
});

test("remaining slots use a rank-staggered fan timeline", () => {
  const rank = 2;
  assert.equal(arrivalFanPose(0, rank, 1).progress, 0);
  assert.equal(arrivalFanPose(arrivalOtherDelay(rank), rank, 1).progress, 0);

  const settled = arrivalFanPose(
    arrivalOtherDelay(rank) + ARRIVAL_ENTRANCE_SECONDS,
    rank,
    1,
  );
  assert.equal(settled.progress, 1);
  assert.equal(settled.eased, 1);
  assert.equal(settled.opacity, 1);
  assert.equal(settled.x, 0);
  assert.equal(settled.y, 0);
  assert.equal(settled.z, 0);
  assert.equal(settled.scale, 1);

  const elapsed = arrivalOtherDelay(rank) + ARRIVAL_ENTRANCE_SECONDS * 0.5;
  assert.ok(arrivalFanPose(elapsed, rank, 1).eased < arrivalFanPose(elapsed, 0, 1).eased);
});

test("fan travel includes lateral, vertical, depth, and scale motion", () => {
  const left = arrivalFanPose(arrivalOtherDelay(1) + 0.4, 1, -1);
  const right = arrivalFanPose(arrivalOtherDelay(1) + 0.4, 1, 1);
  assert.ok(left.x > 0 && right.x < 0);
  assert.equal(left.x, -right.x);
  assert.ok(left.y > 0 && left.z < 0);
  assert.ok(arrivalFanPose(0, 1, 1).y > 0.8);
  assert.ok(left.scale > 0.68 && left.scale < 1);
  assert.ok(left.opacity > 0 && left.opacity < 1);
});

test("handoff completes only after the last staggered slot has settled", () => {
  const maxRank = 3;
  const duration = arrivalHandoffDuration(maxRank);
  assert.ok(duration > ARRIVAL_LEAD_HANDOFF_SECONDS);
  assert.equal(arrivalHandoffDone(duration - 0.001, maxRank), false);
  assert.equal(arrivalHandoffDone(duration, maxRank), true);
});

test("interactions stay locked until the degraded fallback entrance settles", () => {
  assert.equal(arrivalInteractionsLocked("degraded", false, 0.4, false), true);
  assert.equal(arrivalInteractionsLocked("degraded", false, 1, true), false);
  // Late readiness may mark the rail complete before the fallback motion ends.
  assert.equal(arrivalInteractionsLocked("complete", false, 0.4, false), true);
  assert.equal(arrivalInteractionsLocked("complete", false, 1, true), false);
  assert.equal(arrivalInteractionsLocked("handoff", false, 1, false), true);
  assert.equal(arrivalInteractionsLocked("handoff", false, 1, true), false);
  assert.equal(arrivalInteractionsLocked("waiting", false, 0, false), true);
  assert.equal(arrivalInteractionsLocked(undefined, false, 0, false), false);
});

test("approved Stage 2.3 tuning remains explicit and renderer-independent", () => {
  const { lead, peers } = ARRIVAL_MOTION_CONFIG;
  assert.equal(lead.riseSeconds, 1.25);
  assert.equal(lead.handoffSeconds, 1.15);
  assert.equal(lead.holdCycleSeconds, 8.4);
  assert.equal(lead.stageAnchorY, 0.42);
  assert.equal(lead.concealed.y, 0.7);
  assert.equal(lead.hero.scale, 1.28);
  assert.equal(peers.entranceSeconds, 2.2);
  assert.equal(peers.staggerStartSeconds, 0.12);
  assert.equal(peers.staggerStepSeconds, 0.11);
  assert.equal(peers.startY, 0.84);
  assert.equal(peers.rankStartY, 0.018);
  assert.equal(peers.startScale, 0.68);
  assert.equal(peers.lateralRailCap, 2.2);
});

test("both renderers can derive the same ring ranks from the lead slot", () => {
  assert.deepEqual(arrivalRingRanks(7, 0), [0, 1, 2, 3, 3, 2, 1]);
  assert.deepEqual(arrivalRingRanks(7, 3), [3, 2, 1, 0, 1, 2, 3]);
  assert.deepEqual(arrivalRingRanks(0, 0), []);
});

test("arrival busy state matches the renderer completion rules", () => {
  assert.equal(arrivalPhaseBusy("waiting", false, 0, false), false);
  assert.equal(arrivalPhaseBusy("lead-ready", false, 0, false), true);
  assert.equal(arrivalPhaseBusy("ready", false, 0, false), true);
  assert.equal(arrivalPhaseBusy("handoff", false, 1, false), true);
  assert.equal(arrivalPhaseBusy("handoff", false, 1, true), false);
  assert.equal(arrivalPhaseBusy("degraded", false, 0.5, false), true);
  assert.equal(arrivalPhaseBusy("degraded", false, 1, true), false);
  assert.equal(arrivalPhaseBusy("complete", false, 0.5, false), true);
  assert.equal(arrivalPhaseBusy("complete", false, 1, true), false);
  assert.equal(arrivalPhaseBusy("ready", true, 0, false), false);
});
