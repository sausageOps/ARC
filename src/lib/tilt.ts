type TiltSubscriber = (x: number, y: number) => void;

const subscribers = new Set<TiltSubscriber>();
let initialized = false;
let baseline: { beta: number; gamma: number } | null = null;
let lastTime = 0;

const clampUnit = (v: number) => Math.max(-1, Math.min(1, v));

function handleOrientation(e: DeviceOrientationEvent) {
  if (e.beta == null || e.gamma == null) return;
  const angle = screen.orientation?.angle ?? 0;
  let beta = e.beta;
  let gamma = e.gamma;
  if (angle === 90) {
    [beta, gamma] = [-e.gamma, e.beta];
  } else if (angle === 270 || angle === -90) {
    [beta, gamma] = [e.gamma, -e.beta];
  }

  const now = performance.now();
  if (!baseline) {
    baseline = { beta, gamma };
    lastTime = now;
    return;
  }

  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  const alpha = 1 - Math.exp(-0.25 * dt);
  baseline.beta += (beta - baseline.beta) * alpha;
  baseline.gamma += (gamma - baseline.gamma) * alpha;

  const tx = clampUnit((gamma - baseline.gamma) / 18);
  const ty = clampUnit(-(beta - baseline.beta) / 18);
  subscribers.forEach((fn) => fn(tx, ty));
}

function attachListener() {
  window.addEventListener("deviceorientation", handleOrientation, true);
}

function ensureStarted() {
  if (initialized) return;
  initialized = true;
  if (
    typeof window === "undefined" ||
    !window.matchMedia("(pointer: coarse)").matches ||
    !("DeviceOrientationEvent" in window)
  ) {
    return;
  }

  const DOE = window.DeviceOrientationEvent as typeof DeviceOrientationEvent & {
    requestPermission?: () => Promise<string>;
  };

  if (typeof DOE.requestPermission !== "function") {
    attachListener();
    return;
  }

  const onTouch = () => {
    window.removeEventListener("touchend", onTouch);
    DOE.requestPermission?.()
      .then((res) => {
        if (res === "granted") attachListener();
      })
      .catch(() => {});
  };

  DOE.requestPermission()
    .then((res) => {
      if (res === "granted") attachListener();
      else window.addEventListener("touchend", onTouch, { passive: true });
    })
    .catch(() => {
      window.addEventListener("touchend", onTouch, { passive: true });
    });
}

export function onTilt(fn: TiltSubscriber): () => void {
  ensureStarted();
  subscribers.add(fn);
  return () => {
    subscribers.delete(fn);
  };
}
