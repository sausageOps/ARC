"use client";

/**
 * Compact-disc construction ported from sausageOps/a24's experienceCore.js
 * (disc geometry, procedural maps, material response, and artwork UV layout).
 * The A24 gallery/runtime is intentionally not imported; ARC supplies its own
 * studio environment and controls the containing group's translation.
 */
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";

const DISC = {
  // Geometry is normalized to a one-unit radius; the case assembly scales it to 60 mm.
  thickness: 0.01,
  edgeBevel: 1,
  edgeBleed: 0.026,
  holeSize: 0.14,
  hubSize: 0.24,
  hubMatrixWidth: 0.4,
  hubThicknessFactor: 1.02,
  faceSegments: 220,
  edgeSegments: 256,
  hubSegments: 160,
  matrixSegments: 128,
  frostSegments: 128,
  // Keep the print faces just inside the nominal disc faces. The prior outward
  // offset made the rear print penetrate the seated tray floor by 0.036 mm.
  surfaceOffset: -0.0001,

  // Procedural surface maps; random scratches are generated once per disc mount.
  texGrain: 0.59,
  texPrint: 0.35,
  texScratches: 0.36,
  texGloss: 1,
  frontNormalMapSize: 1024,
  backNormalMapSize: 1024,
  roughnessMapSize: 512,
  artworkMapSize: 1024,
  matrixMapSize: 512,
  artworkAnisotropy: 16,

  // Front print and reflective back.
  frontRough: 0.42,
  frontMetal: 0.48,
  frontClearcoat: 0.8,
  frontClearcoatRoughness: 0.18,
  frontNormalScale: 0.3,
  frontEnvMapIntensity: 0.85,
  backBaseColor: "#1A1E2A",
  backRough: 0.23,
  backMetal: 1,
  backClearcoat: 0.34,
  backIridescence: 1,
  backIridIOR: 1.86,
  backIridThickness: 900,
  backRadialDetail: 1,
  backNormalScale: 0.5,
  backEnvMapIntensity: 1.5,

  // Edge, hub, and matrix material response.
  edgeRoughness: 0.04,
  edgeMetalness: 0.55,
  edgeClearcoat: 0.7,
  edgeClearcoatRoughness: 0.05,
  edgeEnvMapIntensity: 1.8,
  hubTransmission: 0.68,
  hubRoughness: 0.38,
  hubIOR: 2,
  hubThickness: 0.6,
  hubClearcoat: 1,
  hubClearcoatRoughness: 0.04,
  hubEnvMapIntensity: 1.3,
  hubFrostedEdge: 0.54,
  matrixColor: 14672873,
  matrixRoughness: 0.28,
  matrixMetalness: 0.82,
  matrixClearcoat: 0.7,
  matrixClearcoatRoughness: 0.12,
  matrixEnvMapIntensity: 1.45,
  frostColor: 15659509,
  frostRoughness: 0.25,
  frostRoughnessAtEdge: 0.55,
  frostTransmissionScale: 0.5,
  frostThickness: 0.3,
  frostIOR: 1.5,
  frostClearcoat: 0.4,
  frostClearcoatRoughness: 0.3,
  frostEnvMapIntensity: 0.9,
  artworkBaseColor: "#0c0c0e",
} as const;

function valueNoise(x: number, y: number) {
  const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function writeNormals(heightMap: Float32Array, data: Uint8ClampedArray, size: number) {
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const left = heightMap[y * size + Math.max(0, x - 1)];
      const right = heightMap[y * size + Math.min(size - 1, x + 1)];
      const up = heightMap[Math.max(0, y - 1) * size + x];
      const down = heightMap[Math.min(size - 1, y + 1) * size + x];
      let nx = left - right;
      let ny = up - down;
      let nz = 1;
      const inverse = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      const index = (y * size + x) * 4;
      nx *= inverse;
      ny *= inverse;
      nz *= inverse;
      data[index] = (nx * 0.5 + 0.5) * 255;
      data[index + 1] = (ny * 0.5 + 0.5) * 255;
      data[index + 2] = (nz * 0.5 + 0.5) * 255;
      data[index + 3] = 255;
    }
  }
}

function makeFrontNormal(size: number) {
  const data = new Uint8ClampedArray(size * size * 4);
  const heightMap = new Float32Array(size * size);
  const center = size / 2;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = x - center;
      const dy = y - center;
      const radius = Math.sqrt(dx * dx + dy * dy) + 0.0001;
      const optical = Math.sin(radius * 0.6) * 0.02;
      const ink = (valueNoise(x * 0.4, y * 0.4) - 0.5) * 0.5 * DISC.texPrint;
      heightMap[y * size + x] = optical + ink;
    }
  }
  const scratchCount = Math.floor(30 * DISC.texScratches);
  for (let scratch = 0; scratch < scratchCount; scratch += 1) {
    const angle = Math.random() * Math.PI * 2;
    const length = 30 + Math.random() * 220;
    const startX = Math.random() * size;
    const startY = Math.random() * size;
    const deltaX = Math.cos(angle);
    const deltaY = Math.sin(angle);
    const depth = (Math.random() * 0.7 + 0.2) * DISC.texScratches;
    for (let step = 0; step < length; step += 1) {
      const px = Math.round(startX + deltaX * step);
      const py = Math.round(startY + deltaY * step);
      if (px < 1 || py < 1 || px >= size - 1 || py >= size - 1) continue;
      heightMap[py * size + px] -= depth;
    }
  }
  const dustCount = Math.floor(500 * DISC.texScratches);
  for (let dust = 0; dust < dustCount; dust += 1) {
    const px = Math.floor(Math.random() * size);
    const py = Math.floor(Math.random() * size);
    heightMap[py * size + px] += (Math.random() - 0.5) * DISC.texScratches * 1.2;
  }
  writeNormals(heightMap, data, size);
  return data;
}

function makeBackNormal(size: number) {
  const data = new Uint8ClampedArray(size * size * 4);
  const heightMap = new Float32Array(size * size);
  const center = size / 2;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = x - center;
      const dy = y - center;
      const radius = Math.sqrt(dx * dx + dy * dy);
      const ring = Math.sin(radius * 3.2) * 0.5 * DISC.backRadialDetail;
      const jitter = (valueNoise(x * 0.6, y * 0.6) - 0.5) * 0.06 * DISC.backRadialDetail;
      heightMap[y * size + x] = ring + jitter;
    }
  }
  writeNormals(heightMap, data, size);
  return data;
}

function makeFrontRoughness(size: number) {
  const data = new Uint8ClampedArray(size * size * 4);
  const center = size / 2;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let roughness: number = DISC.frontRough;
      roughness += (valueNoise(x * 2.3, y * 2.3) - 0.5) * 0.35 * DISC.texGrain;
      roughness += (valueNoise(x * 0.5, y * 0.5) - 0.5) * 0.3 * DISC.texPrint;
      const dx = x - center;
      const dy = y - center;
      const radius = Math.sqrt(dx * dx + dy * dy) / (size * 0.5);
      roughness -= (Math.sin(radius * 14) * 0.5 + 0.5) * 0.5 * DISC.texGloss;
      roughness = THREE.MathUtils.clamp(roughness, 0.02, 1);
      const value = roughness * 255;
      const index = (y * size + x) * 4;
      data[index] = value;
      data[index + 1] = value;
      data[index + 2] = value;
      data[index + 3] = 255;
    }
  }
  return data;
}

function makeBackRoughness(size: number) {
  const data = new Uint8ClampedArray(size * size * 4);
  const center = size / 2;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = x - center;
      const dy = y - center;
      const radius = Math.sqrt(dx * dx + dy * dy);
      let roughness: number = DISC.backRough;
      roughness += Math.sin(radius * 1.6) * 0.06 * DISC.backRadialDetail;
      roughness += (valueNoise(x * 1.2, y * 1.2) - 0.5) * 0.04 * DISC.backRadialDetail;
      roughness = THREE.MathUtils.clamp(roughness, 0.02, 1);
      const value = roughness * 255;
      const index = (y * size + x) * 4;
      data[index] = value;
      data[index + 1] = value;
      data[index + 2] = value;
      data[index + 3] = 255;
    }
  }
  return data;
}

function dataTexture(data: Uint8ClampedArray, size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d");
  if (context) {
    const imageData = context.createImageData(size, size);
    imageData.data.set(data);
    context.putImageData(imageData, 0, 0);
  }
  return new THREE.CanvasTexture(canvas);
}

function createDiscArtwork(image: HTMLImageElement, quarter: boolean) {
  const size = DISC.artworkMapSize;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return new THREE.CanvasTexture(canvas);

  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  context.save();
  context.beginPath();
  context.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
  context.arc(size / 2, size / 2, size * Math.max(DISC.holeSize, DISC.hubSize) * 0.5, 0, Math.PI * 2, true);
  context.clip("evenodd");
  // Match A24's opaque dark print base: source-image alpha must never expose the scene.
  context.fillStyle = DISC.artworkBaseColor;
  context.fillRect(0, 0, size, size);
  if (width > 0 && height > 0) {
    const aspect = width / height;
    let drawWidth = size;
    let drawHeight = size;
    if (aspect > 1) drawWidth *= aspect;
    else drawHeight /= aspect;
    context.translate(size / 2, size / 2);
    if (quarter) context.rotate(Math.PI / 2);
    context.drawImage(image, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
  }
  context.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = DISC.artworkAnisotropy;
  return texture;
}

function setRadialUv(geometry: THREE.BufferGeometry) {
  const position = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let index = 0; index < position.count; index += 1) {
    uv.setXY(index, position.getX(index) * 0.5 + 0.5, position.getY(index) * 0.5 + 0.5);
  }
  uv.needsUpdate = true;
}

function makeEdgeGeometry() {
  const halfThickness = DISC.thickness / 2;
  const bevel = 0.0015 + DISC.edgeBevel * Math.min(DISC.thickness * 0.55, 0.018);
  const innerEdge = 1 - DISC.edgeBleed;
  const profile = [
    new THREE.Vector2(innerEdge, halfThickness),
    new THREE.Vector2(1 - bevel, halfThickness),
    new THREE.Vector2(1, halfThickness - bevel),
    new THREE.Vector2(1, -halfThickness + bevel),
    new THREE.Vector2(1 - bevel, -halfThickness),
    new THREE.Vector2(innerEdge, -halfThickness),
  ];
  const geometry = new THREE.LatheGeometry(profile, DISC.edgeSegments);
  geometry.computeVertexNormals();
  return geometry;
}

function makeHubGeometry(innerRadius: number, outerRadius: number, thickness: number, wave: number, segments = 160) {
  const halfThickness = thickness / 2;
  const startRadius = Math.max(0.002, innerRadius);
  const radialSpan = Math.max(1e-4, outerRadius - startRadius);
  const profile = [new THREE.Vector2(startRadius, -halfThickness), new THREE.Vector2(startRadius, halfThickness)];
  for (let index = 0; index <= 5; index += 1) {
    const t = index / 5;
    const radius = startRadius + radialSpan * t;
    const z = halfThickness * (1 - wave) + halfThickness * wave * (0.6 + 0.4 * Math.cos(t * Math.PI * 3));
    profile.push(new THREE.Vector2(radius, z));
  }
  profile.push(new THREE.Vector2(outerRadius, halfThickness * 0.92));
  profile.push(new THREE.Vector2(outerRadius, -halfThickness * 0.92));
  for (let index = 5; index >= 0; index -= 1) {
    const t = index / 5;
    const radius = startRadius + radialSpan * t;
    const z = -(halfThickness * (1 - wave) + halfThickness * wave * (0.6 + 0.4 * Math.cos(t * Math.PI * 3)));
    profile.push(new THREE.Vector2(radius, z));
  }
  const geometry = new THREE.LatheGeometry(profile, segments);
  geometry.computeVertexNormals();
  return geometry;
}

export default function A24CompactDisc({ image, quarter }: { image: HTMLImageElement; quarter: boolean }) {
  const gl = useThree((state) => state.gl);
  const disc = useMemo(() => {
    const holeRadius = DISC.holeSize;
    const hubRadius = DISC.hubSize;
    const faceRadius = 1 - DISC.edgeBleed;
    const frontGeometry = new THREE.RingGeometry(hubRadius, faceRadius, DISC.faceSegments, 1);
    const backGeometry = new THREE.RingGeometry(hubRadius, faceRadius, DISC.faceSegments, 1);
    setRadialUv(frontGeometry);
    setRadialUv(backGeometry);

    const hubInner = holeRadius + (hubRadius - holeRadius) * 0.34;
    const matrixOuter = hubInner + (hubRadius - holeRadius) * DISC.hubMatrixWidth;
    const hubThickness = DISC.thickness * DISC.hubThicknessFactor;
    const geometry = {
      front: frontGeometry,
      back: backGeometry,
      edge: makeEdgeGeometry(),
      hub: makeHubGeometry(matrixOuter, hubRadius, hubThickness, 0.22, DISC.hubSegments),
      matrix: makeHubGeometry(hubInner, matrixOuter, hubThickness * 0.88, 0.12, DISC.matrixSegments),
      frost: makeHubGeometry(holeRadius, hubInner, hubThickness * 0.96, 0.4, DISC.frostSegments),
    };
    const maps = {
      frontNormal: dataTexture(makeFrontNormal(DISC.frontNormalMapSize), DISC.frontNormalMapSize),
      backNormal: dataTexture(makeBackNormal(DISC.backNormalMapSize), DISC.backNormalMapSize),
      frontRoughness: dataTexture(makeFrontRoughness(DISC.roughnessMapSize), DISC.roughnessMapSize),
      backRoughness: dataTexture(makeBackRoughness(DISC.roughnessMapSize), DISC.roughnessMapSize),
      art: createDiscArtwork(image, quarter),
      matrix: (() => {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = DISC.matrixMapSize;
        const context = canvas.getContext("2d");
        if (context) {
          const gradient = context.createRadialGradient(DISC.matrixMapSize / 2, DISC.matrixMapSize / 2, DISC.matrixMapSize * 0.08, DISC.matrixMapSize / 2, DISC.matrixMapSize / 2, DISC.matrixMapSize / 2);
          gradient.addColorStop(0, "#d9dde4");
          gradient.addColorStop(0.42, "#f0f2f5");
          gradient.addColorStop(0.72, "#cfd4dc");
          gradient.addColorStop(1, "#b8bec8");
          context.fillStyle = gradient;
          context.fillRect(0, 0, DISC.matrixMapSize, DISC.matrixMapSize);
          context.lineWidth = 1;
          [0.255, 0.285, 0.315, 0.345].forEach((radius, index) => {
            context.strokeStyle = `rgba(255,255,255,${0.14 - index * 0.018})`;
            context.beginPath();
            context.arc(DISC.matrixMapSize / 2, DISC.matrixMapSize / 2, DISC.matrixMapSize * radius, 0, Math.PI * 2);
            context.stroke();
          });
        }
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        return texture;
      })(),
    };
    const materials = {
      front: new THREE.MeshPhysicalMaterial({
        map: maps.art,
        roughness: DISC.frontRough,
        metalness: DISC.frontMetal,
        roughnessMap: maps.frontRoughness,
        clearcoat: DISC.frontClearcoat,
        clearcoatRoughness: DISC.frontClearcoatRoughness * (1 - DISC.texGloss),
        normalMap: maps.frontNormal,
        normalScale: new THREE.Vector2(DISC.frontNormalScale, DISC.frontNormalScale),
        envMapIntensity: DISC.frontEnvMapIntensity,
      }),
      back: new THREE.MeshPhysicalMaterial({
        color: DISC.backBaseColor,
        roughness: DISC.backRough,
        metalness: DISC.backMetal,
        roughnessMap: maps.backRoughness,
        clearcoat: DISC.backClearcoat,
        clearcoatRoughness: 0.06,
        iridescence: DISC.backIridescence,
        iridescenceIOR: DISC.backIridIOR,
        iridescenceThicknessRange: [140, DISC.backIridThickness],
        normalMap: maps.backNormal,
        normalScale: new THREE.Vector2(DISC.backNormalScale, DISC.backNormalScale),
        envMapIntensity: DISC.backEnvMapIntensity,
        side: THREE.DoubleSide,
      }),
      edge: new THREE.MeshPhysicalMaterial({ color: "#FFFFFF", roughness: DISC.edgeRoughness, metalness: DISC.edgeMetalness, clearcoat: DISC.edgeClearcoat, clearcoatRoughness: DISC.edgeClearcoatRoughness, envMapIntensity: DISC.edgeEnvMapIntensity, side: THREE.DoubleSide }),
      hub: new THREE.MeshPhysicalMaterial({ color: "#FFFFFF", roughness: DISC.hubRoughness, metalness: 0, transmission: DISC.hubTransmission, thickness: DISC.hubThickness, ior: DISC.hubIOR, clearcoat: DISC.hubClearcoat, clearcoatRoughness: DISC.hubClearcoatRoughness, envMapIntensity: DISC.hubEnvMapIntensity, transparent: true, side: THREE.DoubleSide }),
      matrix: new THREE.MeshPhysicalMaterial({ color: DISC.matrixColor, map: maps.matrix, roughness: DISC.matrixRoughness, metalness: DISC.matrixMetalness, clearcoat: DISC.matrixClearcoat, clearcoatRoughness: DISC.matrixClearcoatRoughness, envMapIntensity: DISC.matrixEnvMapIntensity, side: THREE.DoubleSide }),
      frost: new THREE.MeshPhysicalMaterial({ color: DISC.frostColor, roughness: DISC.frostRoughness + DISC.hubFrostedEdge * DISC.frostRoughnessAtEdge, metalness: 0, transmission: (1 - DISC.hubFrostedEdge) * DISC.frostTransmissionScale, thickness: DISC.frostThickness, ior: DISC.frostIOR, clearcoat: DISC.frostClearcoat, clearcoatRoughness: DISC.frostClearcoatRoughness, envMapIntensity: DISC.frostEnvMapIntensity, transparent: true, side: THREE.DoubleSide }),
    };
    return { geometry, maps, materials };
  }, [image, quarter]);

  useEffect(() => {
    Object.values(disc.maps).forEach((texture) => {
      texture.anisotropy = gl.capabilities.getMaxAnisotropy();
      gl.initTexture(texture);
    });
  }, [disc, gl]);
  useEffect(() => () => {
    Object.values(disc.geometry).forEach((geometry) => geometry.dispose());
    Object.values(disc.maps).forEach((texture) => texture.dispose());
    Object.values(disc.materials).forEach((material) => material.dispose());
  }, [disc]);

  const surfaceOffset = DISC.thickness / 2 + DISC.surfaceOffset;
  return (
    <group name="rumor-compact-disc">
      <mesh name="cd-edge" geometry={disc.geometry.edge} material={disc.materials.edge} rotation-x={Math.PI / 2} />
      <mesh name="cd-front-print" geometry={disc.geometry.front} material={disc.materials.front} position-z={surfaceOffset} />
      <mesh name="cd-back-surface" geometry={disc.geometry.back} material={disc.materials.back} position-z={-surfaceOffset} rotation-y={Math.PI} />
      <mesh name="cd-hub" geometry={disc.geometry.hub} material={disc.materials.hub} rotation-x={Math.PI / 2} />
      <mesh name="cd-matrix-ring" geometry={disc.geometry.matrix} material={disc.materials.matrix} rotation-x={Math.PI / 2} />
      <mesh name="cd-frosted-ring" geometry={disc.geometry.frost} material={disc.materials.frost} rotation-x={Math.PI / 2} />
    </group>
  );
}
