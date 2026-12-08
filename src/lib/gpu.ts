const SOFTWARE_GPU_RE =
  /swiftshader|llvmpipe|lavapipe|softpipe|software|basic render|warp/i;
const GPU_KEY = "arc:gpu";
let cachedGpuTier: string | null = null;

function detectGpuTier(): string {
  if (cachedGpuTier) return cachedGpuTier;
  try {
    const param = new URLSearchParams(location.search).get("3d");
    if (param === "0") return (cachedGpuTier = "software");
    if (param === "1") return (cachedGpuTier = "hardware");
    const saved = sessionStorage.getItem(GPU_KEY);
    if (saved === "hardware" || saved === "software" || saved === "none") {
      return (cachedGpuTier = saved);
    }
  } catch {}

  let tier = "none";
  try {
    const gl = document
      .createElement("canvas")
      .getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    if (gl) {
      const dbg = gl.getExtension("WEBGL_debug_renderer_info");
      const renderer = String(
        gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? "",
      );
      tier = SOFTWARE_GPU_RE.test(renderer) ? "software" : "hardware";
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
  } catch {
    tier = "none";
  }

  try {
    sessionStorage.setItem(GPU_KEY, tier);
  } catch {}
  return (cachedGpuTier = tier);
}

export function can3D(): boolean {
  const ok = detectGpuTier() === "hardware";
  if (!ok && typeof document !== "undefined") {
    document.documentElement.classList.add("lite");
  }
  return ok;
}

export function afterFirstPaint(fn: () => void, fallbackMs = 4000): () => void {
  let done = false;
  let idleHandle = 0;
  let po: PerformanceObserver | null = null;

  const fire = () => {
    if (done) return;
    done = true;
    po?.disconnect();
    window.clearTimeout(timer);
    fn();
  };

  const scheduleIdle = () => {
    if (typeof window.requestIdleCallback === "function") {
      idleHandle = window.requestIdleCallback(fire, { timeout: 300 });
    } else {
      idleHandle = window.setTimeout(fire, 50);
    }
  };

  const timer = window.setTimeout(fire, fallbackMs);

  if (
    performance
      .getEntriesByType("paint")
      .some((e) => e.name === "first-contentful-paint")
  ) {
    scheduleIdle();
  } else if (PerformanceObserver.supportedEntryTypes?.includes("paint")) {
    po = new PerformanceObserver((list) => {
      if (list.getEntries().some((e) => e.name === "first-contentful-paint")) {
        po?.disconnect();
        scheduleIdle();
      }
    });
    po.observe({ type: "paint", buffered: true });
  } else {
    scheduleIdle();
  }

  return () => {
    done = true;
    po?.disconnect();
    window.clearTimeout(timer);
    if (typeof window.cancelIdleCallback === "function") {
      window.cancelIdleCallback(idleHandle);
    }
    window.clearTimeout(idleHandle);
  };
}
