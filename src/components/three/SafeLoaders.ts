import * as THREE from "three";

function fallbackCanvas(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#1a1a1a";
    ctx.fillRect(0, 0, 1, 1);
  }
  return canvas;
}

export class SafeImageLoader extends THREE.ImageLoader {
  override load(
    url: string,
    onLoad?: (data: HTMLImageElement) => void,
    onProgress?: (event: ProgressEvent) => void,
    _onError?: (err: unknown) => void,
  ): HTMLImageElement {
    return super.load(url, onLoad, onProgress, (err) => {
      console.warn("[3d] a picture didn't load, drawn blank:", url, err);
      onLoad?.(fallbackCanvas() as unknown as HTMLImageElement);
    });
  }
}

export class SafeTextureLoader extends THREE.TextureLoader {
  override load(
    url: string,
    onLoad?: (data: THREE.Texture) => void,
    onProgress?: (event: ProgressEvent) => void,
    _onError?: (err: unknown) => void,
  ): THREE.Texture {
    const tex = super.load(url, onLoad, onProgress, (err) => {
      console.warn("[3d] a picture didn't load, drawn blank:", url, err);
      tex.image = fallbackCanvas();
      tex.needsUpdate = true;
      onLoad?.(tex);
    });
    return tex;
  }
}

interface IdleJob {
  priority: number;
  run: () => void;
  cancelled: boolean;
}

const idleQueue: IdleJob[] = [];
let idleScheduled = false;

function pumpQueue() {
  if (idleScheduled || !idleQueue.length) return;
  idleScheduled = true;
  const step = () => {
    idleScheduled = false;
    const job = idleQueue.shift();
    if (job && !job.cancelled) job.run();
    pumpQueue();
  };
  if (typeof window !== "undefined" && typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(step, { timeout: 300 });
  } else {
    window.setTimeout(step, 16);
  }
}

export function whenIdle(priority: number, run: () => void): () => void {
  const job: IdleJob = { priority, run, cancelled: false };
  idleQueue.push(job);
  idleQueue.sort((a, b) => a.priority - b.priority);
  pumpQueue();
  return () => {
    job.cancelled = true;
  };
}
