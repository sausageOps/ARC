export const EASE = 7;
export const SETTLE = 4.2;

export function releaseSpeed(v: number, elapsedMs: number, maxSpeed: number): number {
  return Math.max(
    -maxSpeed,
    Math.min(maxSpeed, v * Math.exp(-Math.max(0, elapsedMs - 40) / 45)),
  );
}

export function settleSlot(
  projected: number,
  from: number,
  spacing: number,
  threshold = 0.12,
): number {
  const nearest = Math.round(projected / spacing) * spacing;
  const delta = projected - from;
  return Math.abs(nearest - from) < spacing / 2 && Math.abs(delta) > spacing * threshold
    ? from + Math.sign(delta) * spacing
    : nearest;
}

export function springTo(
  x: number,
  v: number,
  target: number,
  dt: number,
  omega = EASE,
): { x: number; v: number } {
  const d = x - target;
  const exp = Math.exp(-omega * dt);
  const c = v + omega * d;
  return {
    x: target + (d + c * dt) * exp,
    v: (v - c * omega * dt) * exp,
  };
}
