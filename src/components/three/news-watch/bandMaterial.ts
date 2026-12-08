/**
 * The equatorial band's shader.
 *
 * Split out of NewsWatchScene3D.tsx during Phase 6. BAND_VERT and BAND_FRAG are
 * reproduced byte for byte — the template literal contents were sliced from the
 * original, not retyped — because GLSL whitespace and precision qualifiers are
 * part of the program's identity.
 */
import * as THREE from "three";

const BAND_VERT = `
  uniform float uBend;
  uniform float uRadius;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = position;
    float a = p.x / uRadius;
    vec3 bent = vec3(uRadius * sin(a), p.y, uRadius * cos(a));
    vec3 level = vec3(p.x, p.y, uRadius);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(mix(level, bent, uBend), 1.0);
  }`;

const BAND_FRAG = `
  uniform sampler2D map;
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uBack;
  varying vec2 vUv;
  void main() {
    vec4 t = texture2D(map, vUv);
    float a = t.a * uOpacity * (gl_FrontFacing ? 1.0 : uBack);
    if (a < 0.003) discard;
    gl_FragColor = vec4(uColor * t.rgb, a);
    #include <colorspace_fragment>
  }`;

export function makeBandMaterial(
  map: THREE.Texture,
  color: string,
  additive = false,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      map: { value: map },
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: 0 },
      uBend: { value: 0 },
      uRadius: { value: 1 },
      uBack: { value: 0 },
    },
    vertexShader: BAND_VERT,
    fragmentShader: BAND_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
}
