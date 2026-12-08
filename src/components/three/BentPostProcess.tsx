"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { K } from "@/lib/bend";

export const BENT_CANVAS = { antialias: false, alpha: true } as const;

export default function BentPostProcess({ paused = false }: { paused?: boolean }) {
  const failedRef = useRef(false);

  const { target, screen, camera, material } = useMemo(() => {
    const rt = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      samples: 4,
    });
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        map: { value: rt.texture },
        k: { value: K },
        fade: { value: 0.12 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D map;
        uniform float k;
        uniform float fade;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          vec2 st = vec2(p.x * (1.0 + k * p.y * p.y), p.y * (1.0 + k * p.x * p.x)) * 0.5 + 0.5;
          if (st.x < 0.0 || st.x > 1.0 || st.y < 0.0 || st.y > 1.0) {
            gl_FragColor = vec4(0.0);
            return;
          }
          vec2 edge = smoothstep(vec2(0.0), vec2(fade), st) * smoothstep(vec2(0.0), vec2(fade), 1.0 - st);
          gl_FragColor = texture2D(map, st) * (edge.x * edge.y);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    quad.frustumCulled = false;
    const sc = new THREE.Scene();
    sc.add(quad);
    return {
      target: rt,
      screen: sc,
      camera: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
      material: mat,
    };
  }, []);

  useEffect(
    () => () => {
      target.dispose();
      material.dispose();
      screen.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
    },
    [target, material, screen],
  );

  const bufSize = useMemo(() => new THREE.Vector2(), []);

  useFrame(({ gl, scene, camera: sceneCam }) => {
    if (paused) return;
    if (!failedRef.current) {
      try {
        gl.getDrawingBufferSize(bufSize);
        const capScale = Math.min(
          1,
          Math.sqrt(3686400 / Math.max(1, bufSize.x * bufSize.y)),
        );
        const w = Math.max(1, Math.round(bufSize.x * capScale));
        const h = Math.max(1, Math.round(bufSize.y * capScale));
        if (target.width !== w || target.height !== h) {
          target.setSize(w, h);
        }
        gl.setRenderTarget(target);
        gl.render(scene, sceneCam);
        gl.setRenderTarget(null);
        gl.render(screen, camera);
        return;
      } catch (err) {
        failedRef.current = true;
        target.dispose();
        console.warn("[bend] off, drawing the scene straight:", err);
      }
    }
    gl.setRenderTarget(null);
    gl.render(scene, sceneCam);
  }, 1);

  return null;
}
