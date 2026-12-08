"use client";

import { useLayoutEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";

interface RectLightSpec {
  intensity: number;
  color?: string;
  position: [number, number, number];
  scale: [number, number, number];
  rotationZ?: number;
}

const LIGHTFORMERS: RectLightSpec[] = [
  {
    intensity: 0.5,
    position: [-4.4, 4.4, 11],
    rotationZ: 0.55,
    scale: [9, 9, 1],
  },
  {
    intensity: 2,
    position: [0, 4, 7],
    scale: [14, 1.4, 1],
  },
  {
    intensity: 1.6,
    position: [-9, 0, 0.8],
    scale: [0.8, 12, 1],
  },
  {
    intensity: 1.6,
    position: [9, 0, 0.8],
    scale: [0.8, 12, 1],
  },
  {
    intensity: 1.4,
    position: [0, 9, 0.8],
    scale: [16, 0.8, 1],
  },
  {
    intensity: 0.8,
    color: "#ffd9a6",
    position: [0, -9, 0.8],
    scale: [16, 0.8, 1],
  },
];

export default function TapeStudioEnv() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);

  const { envScene, cubeTarget, cubeCamera, disposables } = useMemo(() => {
    const sc = new THREE.Scene();
    sc.background = new THREE.Color("#26272a");

    const planeGeo = new THREE.PlaneGeometry(1, 1);
    const mats: THREE.Material[] = [];

    for (const spec of LIGHTFORMERS) {
      const col = new THREE.Color(spec.color ?? "white").multiplyScalar(
        spec.intensity,
      );
      const mat = new THREE.MeshBasicMaterial({
        color: col,
        toneMapped: false,
        side: THREE.DoubleSide,
      });
      mats.push(mat);
      const mesh = new THREE.Mesh(planeGeo, mat);
      mesh.position.set(...spec.position);
      mesh.scale.set(...spec.scale);
      if (spec.rotationZ !== undefined) {
        mesh.rotation.set(0, 0, spec.rotationZ);
      } else {
        mesh.lookAt(0, 0, 0);
      }
      sc.add(mesh);
    }

    const rt = new THREE.WebGLCubeRenderTarget(256);
    rt.texture.type = THREE.HalfFloatType;
    const cam = new THREE.CubeCamera(1, 1000, rt);

    return {
      envScene: sc,
      cubeTarget: rt,
      cubeCamera: cam,
      disposables: [planeGeo, ...mats],
    };
  }, []);

  useLayoutEffect(() => {
    const prevAutoClear = gl.autoClear;
    gl.autoClear = true;
    cubeCamera.update(gl, envScene);
    gl.autoClear = prevAutoClear;

    const pmrem = new THREE.PMREMGenerator(gl);
    const envRT = pmrem.fromCubemap(cubeTarget.texture);
    pmrem.dispose();

    const oldEnv = scene.environment;
    const oldIntensity = scene.environmentIntensity;
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.5;

    return () => {
      scene.environment = oldEnv;
      scene.environmentIntensity = oldIntensity;
      envRT.dispose();
      cubeTarget.dispose();
      disposables.forEach((d) => d.dispose());
    };
  }, [gl, scene, envScene, cubeTarget, cubeCamera, disposables]);

  return (
    <>
      <ambientLight intensity={0.28} />
      <directionalLight position={[-3, 4, 6]} intensity={1.35} />
      <directionalLight position={[4, -2, 5]} intensity={0.3} color="#ffe2b8" />
    </>
  );
}
