"use client";

/** Lightweight physical DVD keep-case for the existing HOME rail. */
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { whenIdle } from "@/components/three/SafeLoaders";
import type { TapeDrive } from "@/components/three/ClearTape";
import {
  dvdAssemblyLongSide,
  dvdPeekDistance,
  dvdPeekOffsets,
  easeDvdPeek,
} from "@/lib/dvd-peek";

/** Local model dimensions in millimetres. The rail quarter-turns this case. */
export const DVD_CASE_DIMENSIONS = { width: 190, height: 135, depth: 14 } as const;
export const DVD_CASE_PEEK_DISTANCE = dvdPeekDistance(DVD_CASE_DIMENSIONS.width);
const DVD_DISC_RADIUS = 60;
const DVD_DISC_THICKNESS = 1.2;
const DVD_DISC_INSET = 2;
const DVD_DISC_CENTER_X =
  DVD_CASE_DIMENSIONS.width / 2 - DVD_DISC_RADIUS - DVD_DISC_INSET;
export const DVD_CASE_ASSEMBLY_LONG_SIDE = dvdAssemblyLongSide(
  DVD_CASE_DIMENSIONS.width,
  DVD_DISC_CENTER_X,
  DVD_DISC_RADIUS,
  DVD_CASE_PEEK_DISTANCE,
);
const DVD_DISC_FACE_Z = DVD_DISC_THICKNESS / 2 + 0.025;
const discRingGeometries = [
  new THREE.RingGeometry(15.8, 16.2, 48),
  new THREE.RingGeometry(34.8, 35.25, 64),
  new THREE.RingGeometry(48.8, 49.15, 64),
];
const hubGeometry = new THREE.RingGeometry(7.5, 9.2, 48);
const hubCoreGeometry = new THREE.CircleGeometry(7.45, 48);
const discRingMaterial = new THREE.MeshStandardMaterial({
  color: "#70767d",
  roughness: 0.66,
  metalness: 0.04,
  side: THREE.DoubleSide,
});
const hubMaterial = new THREE.MeshStandardMaterial({
  color: "#d0d4d8",
  roughness: 0.54,
  metalness: 0.06,
  side: THREE.DoubleSide,
});
const hubCoreMaterial = new THREE.MeshStandardMaterial({
  color: "#747b82",
  roughness: 0.64,
  metalness: 0.025,
  side: THREE.DoubleSide,
});

const SHELL_DEPTH = 11.6;
const BEVEL = 1.2;
const BODY_WIDTH = DVD_CASE_DIMENSIONS.width - BEVEL * 2;
const BODY_HEIGHT = DVD_CASE_DIMENSIONS.height - BEVEL * 2;

function roundedRect(width: number, height: number, radius: number) {
  const x = -width / 2;
  const y = -height / 2;
  const shape = new THREE.Shape();
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + height - radius);
  shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  shape.lineTo(x + radius, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);
  return shape;
}

const shellGeometry = (() => {
  const geometry = new THREE.ExtrudeGeometry(roundedRect(BODY_WIDTH, BODY_HEIGHT, 3.2), {
    depth: SHELL_DEPTH,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: BEVEL,
    bevelThickness: BEVEL,
    curveSegments: 3,
  });
  geometry.translate(0, 0, -SHELL_DEPTH / 2);
  geometry.computeVertexNormals();
  return geometry;
})();
const artworkGeometry = new THREE.PlaneGeometry(
  DVD_CASE_DIMENSIONS.width - 12,
  DVD_CASE_DIMENSIONS.height - 12,
);
const spineGeometry = new THREE.PlaneGeometry(BODY_WIDTH - 2, SHELL_DEPTH - 1);
const hingeGeometry = new THREE.CylinderGeometry(0.5, 0.5, DVD_CASE_DIMENSIONS.width - 24, 8, 1);
const discGeometry = (() => {
  const outline = new THREE.Shape();
  outline.absarc(0, 0, DVD_DISC_RADIUS, 0, Math.PI * 2, false);
  const centerHole = new THREE.Path();
  centerHole.absarc(0, 0, 7.5, 0, Math.PI * 2, true);
  outline.holes.push(centerHole);
  const geometry = new THREE.ExtrudeGeometry(outline, {
    depth: DVD_DISC_THICKNESS,
    bevelEnabled: false,
    curveSegments: 48,
  });
  geometry.translate(0, 0, -DVD_DISC_THICKNESS / 2);

  // Map a centered square crop of the existing case-label canvas onto the disc.
  // The case canvas is 1024 x 728, so this selects equal pixel scale on both axes.
  const positions = geometry.getAttribute("position");
  const uvs = new Float32Array(positions.count * 2);
  const cropU = 728 / 1024;
  for (let i = 0; i < positions.count; i += 1) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    uvs[i * 2] = 0.5 + (x / (2 * DVD_DISC_RADIUS)) * cropU;
    uvs[i * 2 + 1] = 0.5 + y / (2 * DVD_DISC_RADIUS);
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  return geometry;
})();
const shellMaterial = new THREE.MeshStandardMaterial({
  color: "#17191b",
  roughness: 0.48,
  metalness: 0.015,
});
const hingeMaterial = new THREE.MeshStandardMaterial({
  color: "#25282b",
  roughness: 0.42,
  metalness: 0.02,
});

interface DvdTextures {
  front: THREE.CanvasTexture;
  spine: THREE.CanvasTexture;
  back: THREE.CanvasTexture;
}

function canvasTexture(canvas: HTMLCanvasElement, anisotropy: number) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

function makeArtworkCanvas(image: HTMLImageElement | null): HTMLCanvasElement {
  const longSide = 1024;
  const shortSide = Math.round(
    (longSide * DVD_CASE_DIMENSIONS.height) / DVD_CASE_DIMENSIONS.width,
  );
  // Print upright in portrait, then quarter-turn to match the existing rail pose.
  const portrait = document.createElement("canvas");
  portrait.width = shortSide;
  portrait.height = longSide;
  const ctx = portrait.getContext("2d");
  if (!ctx) return portrait;

  const background = ctx.createLinearGradient(0, 0, portrait.width, portrait.height);
  background.addColorStop(0, "#25272a");
  background.addColorStop(1, "#1c1e20");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, portrait.width, portrait.height);
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.lineWidth = 2;
  ctx.strokeRect(5, 5, portrait.width - 10, portrait.height - 10);

  if (image?.naturalWidth && image.naturalHeight) {
    const padX = Math.round(portrait.width * 0.035);
    const padY = Math.round(portrait.height * 0.025);
    const targetW = portrait.width - padX * 2;
    const targetH = portrait.height - padY * 2;
    const scale = Math.min(targetW / image.naturalWidth, targetH / image.naturalHeight);
    const drawW = image.naturalWidth * scale;
    const drawH = image.naturalHeight * scale;
    // Fit rather than crop: source artwork keeps its exact aspect and composition.
    ctx.drawImage(
      image,
      (portrait.width - drawW) / 2,
      (portrait.height - drawH) / 2,
      drawW,
      drawH,
    );
  }

  const output = document.createElement("canvas");
  output.width = longSide;
  output.height = shortSide;
  const out = output.getContext("2d");
  if (!out) return output;
  out.setTransform(0, 1, -1, 0, longSide, 0);
  out.drawImage(portrait, 0, 0);
  return output;
}

function makeSpineCanvas(title: string): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 112;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, "#383b3f");
  gradient.addColorStop(0.22, "#202225");
  gradient.addColorStop(0.78, "#17191b");
  gradient.addColorStop(1, "#303336");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // Fine edge lines suggest the molded hinge seam without adding a mechanism.
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.fillRect(0, 3, canvas.width, 2);
  ctx.fillStyle = "rgba(0,0,0,0.48)";
  ctx.fillRect(0, canvas.height - 5, canvas.width, 2);
  ctx.fillStyle = "#e7e5df";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let fontSize = 58;
  do {
    ctx.font = `600 ${fontSize}px Arial, sans-serif`;
    if (ctx.measureText(title).width <= canvas.width * 0.9) break;
    fontSize -= 2;
  } while (fontSize > 26);
  ctx.fillText(title, canvas.width / 2, canvas.height / 2, canvas.width * 0.9);
  return canvas;
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  let line = "";
  let lines = 0;
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(candidate).width > maxWidth) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines += 1;
      if (lines >= maxLines) return;
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineHeight);
}

function makeBackCanvas({
  title,
  description,
  discipline,
  year,
}: {
  title: string;
  description?: string;
  discipline?: string;
  year?: number;
}): HTMLCanvasElement {
  const width = 1024;
  const height = Math.round((width * DVD_CASE_DIMENSIONS.height) / DVD_CASE_DIMENSIONS.width);
  const portrait = document.createElement("canvas");
  portrait.width = height;
  portrait.height = width;
  const ctx = portrait.getContext("2d");
  if (!ctx) return portrait;
  ctx.fillStyle = "#e8e6df";
  ctx.fillRect(0, 0, portrait.width, portrait.height);
  const pad = Math.round(portrait.width * 0.09);
  ctx.fillStyle = "#202226";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.font = "600 54px Arial, sans-serif";
  wrapText(ctx, title, pad, pad, portrait.width - pad * 2, 64, 2);
  ctx.fillStyle = "#575a5e";
  ctx.font = "400 30px Arial, sans-serif";
  const meta = [discipline, year].filter(Boolean).join("  /  ");
  if (meta) ctx.fillText(meta, pad, pad + 145, portrait.width - pad * 2);
  ctx.fillStyle = "#9a9a94";
  ctx.fillRect(pad, pad + 198, portrait.width - pad * 2, 2);
  ctx.fillStyle = "#393b3d";
  ctx.font = "400 25px Arial, sans-serif";
  if (description) wrapText(ctx, description, pad, pad + 230, portrait.width - pad * 2, 36, 7);

  const output = document.createElement("canvas");
  output.width = width;
  output.height = height;
  const out = output.getContext("2d");
  if (!out) return output;
  out.setTransform(0, 1, -1, 0, width, 0);
  out.drawImage(portrait, 0, 0);
  return output;
}

function makeTextures(
  image: HTMLImageElement | null,
  metadata: { title: string; description?: string; discipline?: string; year?: number },
  anisotropy: number,
): DvdTextures {
  return {
    front: canvasTexture(makeArtworkCanvas(image), anisotropy),
    spine: canvasTexture(makeSpineCanvas(metadata.title), anisotropy),
    back: canvasTexture(makeBackCanvas(metadata), anisotropy),
  };
}

const DvdCase = memo(function DvdCase({
  image,
  title,
  description,
  discipline,
  year,
  drive,
  priority = 0,
  sourceReady = true,
  peekAxis = "home",
  horizontalPeekDistance = 0,
  onPrepared,
}: {
  image: HTMLImageElement | null;
  title: string;
  description?: string;
  discipline?: string;
  year?: number;
  drive: TapeDrive;
  priority?: number;
  sourceReady?: boolean;
  peekAxis?: "home" | "right";
  horizontalPeekDistance?: number;
  onPrepared: () => void;
}) {
  const gl = useThree((state) => state.gl);
  const [textures, setTextures] = useState<DvdTextures | null>(null);
  const callbackRef = useRef(onPrepared);
  const notifiedRef = useRef(false);
  const caseBodyRef = useRef<THREE.Group | null>(null);
  const discRef = useRef<THREE.Group | null>(null);
  const lastPoseRef = useRef<{
    out: number;
    disc: THREE.Group | null;
    caseBody: THREE.Group | null;
    axis: "home" | "right";
    distance: number;
  } | null>(null);
  const materials = useMemo(() => {
    if (!textures) return null;
    return {
      front: new THREE.MeshStandardMaterial({
        map: textures.front,
        roughness: 0.82,
        metalness: 0,
        side: THREE.DoubleSide,
      }),
      spine: new THREE.MeshStandardMaterial({
        map: textures.spine,
        roughness: 0.66,
        metalness: 0,
        side: THREE.DoubleSide,
      }),
      back: new THREE.MeshStandardMaterial({
        map: textures.back,
        roughness: 0.88,
        metalness: 0,
        side: THREE.DoubleSide,
      }),
      disc: new THREE.MeshStandardMaterial({
        map: textures.front,
        color: "#d5d5d2",
        roughness: 0.84,
        metalness: 0,
        side: THREE.DoubleSide,
      }),
    };
  }, [textures]);
  callbackRef.current = onPrepared;

  useEffect(() => {
    if (!sourceReady) return;
    let cancelled = false;
    let built: DvdTextures | null = null;
    const cancelIdle = whenIdle(priority, () => {
      if (cancelled) return;
      built = makeTextures(
        image,
        { title, description, discipline, year },
        gl.capabilities.getMaxAnisotropy(),
      );
      gl.initTexture(built.front);
      gl.initTexture(built.spine);
      gl.initTexture(built.back);
      setTextures(built);
    });
    return () => {
      cancelled = true;
      cancelIdle();
      if (built) {
        built.front.dispose();
        built.spine.dispose();
        built.back.dispose();
      }
    };
  }, [description, discipline, gl, image, priority, sourceReady, title, year]);

  useEffect(() => {
    if (!textures || notifiedRef.current) return;
    notifiedRef.current = true;
    callbackRef.current();
  }, [textures]);

  useEffect(() => () => {
    materials?.front.dispose();
    materials?.spine.dispose();
    materials?.back.dispose();
    materials?.disc.dispose();
  }, [materials]);

  useFrame(() => {
    const out = THREE.MathUtils.clamp(drive.out, 0, 1);
    const discGroup = discRef.current;
    const caseBody = caseBodyRef.current;
    const lastPose = lastPoseRef.current;
    if (
      !lastPose ||
      lastPose.out !== out ||
      lastPose.disc !== discGroup ||
      lastPose.caseBody !== caseBody ||
      lastPose.axis !== peekAxis ||
      lastPose.distance !== horizontalPeekDistance
    ) {
      if (peekAxis === "right") {
        // Project-page pose is quarter-turned: local -Y maps to screen-right.
        // Keep the package fixed and extract only the inner disc.
        if (caseBody) caseBody.position.set(0, 0, 0);
        if (discGroup) {
          discGroup.position.set(
            0,
            -horizontalPeekDistance * easeDvdPeek(out),
            0,
          );
        }
      } else {
        const { caseOffset, discOffset } = dvdPeekOffsets(out, DVD_CASE_PEEK_DISTANCE);
        // The quarter-turned carousel maps local +X toward the visible upper edge.
        if (caseBody) caseBody.position.x = caseOffset;
        if (discGroup) discGroup.position.x = DVD_DISC_CENTER_X + discOffset;
      }
      lastPoseRef.current = {
        out,
        disc: discGroup,
        caseBody,
        axis: peekAxis,
        distance: horizontalPeekDistance,
      };
    }
    if (discRef.current) {
      const discVisible = out > 5e-4;
      if (discRef.current.visible !== discVisible) {
        discRef.current.visible = discVisible;
      }
    }
    if (!materials) return;
    const light = 0.14 + 0.98 * drive.lit;
    materials.front.color.setScalar(light);
    materials.spine.color.setScalar(light);
    materials.back.color.setScalar(light);
    materials.disc.color.setScalar(light);
  });

  if (!textures || !materials) return null;
  const panelZ = DVD_CASE_DIMENSIONS.depth / 2 + 0.035;
  return (
    <group dispose={null}>
      {/* Fixed in the slot, centered inside the case's 14 mm front-to-back envelope. */}
      <group
        ref={discRef}
        position={[peekAxis === "right" ? 0 : DVD_DISC_CENTER_X, 0, 0]}
        visible={false}
      >
        <mesh geometry={discGeometry} material={materials.disc} dispose={null} />
        {discRingGeometries.map((geometry, index) => (
          <mesh
            key={index}
            geometry={geometry}
            material={discRingMaterial}
            position={[0, 0, DVD_DISC_FACE_Z]}
            dispose={null}
          />
        ))}
        <mesh
          geometry={hubCoreGeometry}
          material={hubCoreMaterial}
          position={[0, 0, DVD_DISC_FACE_Z]}
          dispose={null}
        />
        <mesh
          geometry={hubGeometry}
          material={hubMaterial}
          position={[0, 0, DVD_DISC_FACE_Z + 0.005]}
          dispose={null}
        />
      </group>
      <group ref={caseBodyRef}>
        <mesh geometry={shellGeometry} material={shellMaterial} dispose={null} />
        <mesh
          geometry={artworkGeometry}
          material={materials.front}
          position={[0, 0, panelZ]}
          dispose={null}
        />
        <mesh
          geometry={artworkGeometry}
          material={materials.back}
          position={[0, 0, -panelZ]}
          dispose={null}
        />
        <mesh
          geometry={spineGeometry}
          material={materials.spine}
          position={[0, BODY_HEIGHT / 2 + 0.04, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          dispose={null}
        />
        {/* A fine raised hinge rib sits at the front edge of the long spine. */}
        <mesh
          geometry={hingeGeometry}
          material={hingeMaterial}
          position={[0, BODY_HEIGHT / 2 + 0.7, 4.7]}
          rotation={[0, 0, Math.PI / 2]}
          dispose={null}
        />
      </group>
    </group>
  );
});

export default DvdCase;
