let cachedDustTile: HTMLCanvasElement | null = null;

function getDustTile(): HTMLCanvasElement {
  if (cachedDustTile) return cachedDustTile;
  cachedDustTile = document.createElement("canvas");
  cachedDustTile.width = 256;
  cachedDustTile.height = 256;
  const ctx = cachedDustTile.getContext("2d")!;
  let seed = 9001;
  const rand = () => (seed = (16807 * seed) % 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 520; i++) {
    const shade = rand() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${shade},${shade},${shade},${0.02 + 0.06 * rand()})`;
    ctx.fillRect(256 * rand(), 256 * rand(), 1 + 1.6 * rand(), 1 + 1.6 * rand());
  }
  return cachedDustTile;
}

export function drawWear(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seedInit = 20260,
): void {
  let seed = seedInit;
  const rand = () => (seed = (16807 * seed) % 0x7fffffff) / 0x7fffffff;
  const paper = (a: number) => `rgba(238,232,218,${a})`;

  ctx.fillStyle = "rgba(190,160,110,0.07)";
  ctx.fillRect(0, 0, w, h);

  const vignette = ctx.createRadialGradient(w / 2, h / 2, 0.3 * h, w / 2, h / 2, 0.75 * h);
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(10,6,2,0.35)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 7; i++) {
    const cx = rand() * w;
    const cy = rand() * h;
    const r = 60 + 180 * rand();
    const stain = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    stain.addColorStop(0, `rgba(40,28,14,${0.06 + 0.08 * rand()})`);
    stain.addColorStop(1, "rgba(40,28,14,0)");
    ctx.fillStyle = stain;
    ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
  }

  const scuffEdge = (
    len: number,
    pos: (along: number, depth: number) => [number, number],
    vertical: boolean,
  ) => {
    for (let along = 0; along < len; along += 2 + 5 * rand()) {
      if (rand() < 0.12) along += 60 * rand();
      const depth = rand() ** 2.2 * 26;
      const [px, py] = pos(along, depth);
      const major = 1.5 + rand() * (depth < 6 ? 7 : 3.5);
      const minor = 0.8 + 2.2 * rand();
      ctx.fillStyle = paper(depth < 5 ? 0.55 + 0.4 * rand() : 0.2 + 0.35 * rand());
      ctx.beginPath();
      ctx.ellipse(
        px,
        py,
        vertical ? minor : major,
        vertical ? major : minor,
        (rand() - 0.5) * 0.6,
        0,
        2 * Math.PI,
      );
      ctx.fill();
    }
  };

  scuffEdge(w, (a, d) => [a, 4 + d], false);
  scuffEdge(w, (a, d) => [a, h - 4 - d], false);
  scuffEdge(h, (a, d) => [4 + d, a], true);
  scuffEdge(h, (a, d) => [w - 4 - d, a], true);

  ctx.strokeStyle = paper(0.55);
  ctx.lineWidth = 2.5;
  ctx.setLineDash([]);
  ctx.beginPath();
  const borders: [number, number, number, number][] = [
    [7, 7, w - 7, 7],
    [w - 7, 7, w - 7, h - 7],
    [w - 7, h - 7, 7, h - 7],
    [7, h - 7, 7, 7],
  ];
  for (const [x1, y1, x2, y2] of borders) {
    for (let seg = 0; seg < 40; seg++) {
      if (rand() < 0.35) continue;
      const t0 = seg / 40;
      const t1 = (seg + 0.4 + 0.6 * rand()) / 40;
      const jitter = () => (rand() - 0.5) * 3;
      ctx.moveTo(x1 + (x2 - x1) * t0 + jitter(), y1 + (y2 - y1) * t0 + jitter());
      ctx.lineTo(x1 + (x2 - x1) * t1 + jitter(), y1 + (y2 - y1) * t1 + jitter());
    }
  }
  ctx.stroke();

  const corners: [number, number][] = [
    [0, 0],
    [w, 0],
    [0, h],
    [w, h],
  ];
  for (const [cx, cy] of corners) {
    const r = 40 + 50 * rand();
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    grad.addColorStop(0, paper(0.85));
    grad.addColorStop(0.45, paper(0.35));
    grad.addColorStop(1, paper(0));
    ctx.fillStyle = grad;
    ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    for (let j = 0; j < 40; j++) {
      const ang = rand() * Math.PI * 2;
      const dist = rand() ** 1.5 * r * 1.3;
      ctx.fillStyle = paper(0.3 + 0.5 * rand());
      ctx.fillRect(
        cx + Math.cos(ang) * dist,
        cy + Math.sin(ang) * dist,
        1 + 4 * rand(),
        1 + 3 * rand(),
      );
    }
  }

  for (let i = 0; i < 4; i++) {
    const fromLeft = rand() < 0.5;
    const x0 = fromLeft ? 0 : w * (0.3 + 0.7 * rand());
    const y0 = fromLeft ? h * rand() : 0;
    const ang = fromLeft ? (rand() - 0.5) * 0.9 : Math.PI / 2 + (rand() - 0.5) * 0.9;
    const len = 90 + 260 * rand();
    const x1 = x0 + Math.cos(ang) * len;
    const y1 = y0 + Math.sin(ang) * len;
    const mx = (x0 + x1) / 2 + (rand() - 0.5) * 30;
    const my = (y0 + y1) / 2 + (rand() - 0.5) * 30;

    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(0,0,0,0.28)";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x0 + 1.5, y0 + 1.5);
    ctx.quadraticCurveTo(mx + 1.5, my + 1.5, x1 + 1.5, y1 + 1.5);
    ctx.stroke();

    ctx.strokeStyle = paper(0.32);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(mx, my, x1, y1);
    ctx.stroke();
  }

  for (let i = 0; i < 38; i++) {
    const x0 = rand() * w;
    const y0 = rand() * h;
    const ang = rand() * Math.PI;
    const len = 20 + 180 * rand();
    ctx.strokeStyle = `rgba(255,252,244,${0.08 + 0.22 * rand()})`;
    ctx.lineWidth = 0.5 + rand();
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(
      x0 + Math.cos(ang) * len * 0.5 + (rand() - 0.5) * 16,
      y0 + Math.sin(ang) * len * 0.5 + (rand() - 0.5) * 16,
      x0 + Math.cos(ang) * len,
      y0 + Math.sin(ang) * len,
    );
    ctx.stroke();
  }

  // Torn price/rental sticker residue patch
  {
    const sx = 0.66 * w;
    const sy = 0.19 * h;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.05);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let t = 0; t <= 1; t += 0.1) ctx.lineTo(120 * t, (rand() - 0.5) * 4);
    for (let t = 0; t <= 1; t += 0.1) ctx.lineTo(120 + (rand() - 0.5) * 6, 64 * t);
    for (let t = 1; t >= 0; t -= 0.1) ctx.lineTo(120 * t, 64 + (rand() - 0.5) * 8);
    for (let t = 1; t >= 0; t -= 0.1) ctx.lineTo((rand() - 0.5) * 4, 64 * t);
    ctx.closePath();
    ctx.fillStyle = "rgba(235,225,200,0.13)";
    ctx.fill();
    for (let j = 0; j < 12; j++) {
      ctx.fillStyle = paper(0.35 + 0.4 * rand());
      ctx.fillRect(120 * rand(), 64 * rand(), 3 + 22 * rand(), 2 + 5 * rand());
    }
    ctx.restore();
  }

  const pattern = ctx.createPattern(getDustTile(), "repeat");
  if (pattern) {
    ctx.save();
    ctx.translate(-Math.floor(256 * rand()), -Math.floor(256 * rand()));
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, w + 256, h + 256);
    ctx.restore();
  }
}

export function fontFamily(cssVar: string, fallback: string): string {
  if (typeof document === "undefined") return fallback;
  const val = getComputedStyle(document.body).getPropertyValue(cssVar).trim();
  return val ? `${val}, ${fallback}` : fallback;
}
