/** Discography-derived clear-shell material; see ../discography-source/ for attribution and license. */
import * as THREE from "three";
import { D, PAPER_ART } from "./config";

function softReflection() {
  const glsl = (value: number) => value.toFixed(4);
  const plane = new THREE.Vector3(1, 0, 0)
    .cross(new THREE.Vector3(...D.caseSheenDir))
    .normalize();
  return `#ifdef USE_CLEARCOAT
outgoingLight -= reflectedLight.directSpecular * (1.0 - material.clearcoat * Fcc) + clearcoatSpecularDirect * material.clearcoat;
#else
outgoingLight -= reflectedLight.directSpecular;
#endif
vec3 softPlane = normalize((viewMatrix * vec4(${plane.toArray().map(glsl).join(", ")}, 0.0)).xyz);
float softBand = exp(-pow(asin(clamp(dot(reflect(-geometryViewDir, normal), softPlane), -1.0, 1.0)) / ${glsl(D.caseSheenWidth)}, 2.0));
outgoingLight = max(outgoingLight, vec3(0.0));`;
}

export function makeCasePlasticMaterial(
  wear: THREE.Texture,
  frontScratches?: THREE.Texture,
) {
  const material = new THREE.MeshPhysicalMaterial({
    color: D.plasticTint,
    roughness: 0.04,
    metalness: 0,
    transparent: true,
    opacity: D.plasticOpacity,
    depthWrite: false,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1,
    side: THREE.DoubleSide,
    forceSinglePass: true,
  });
  material.customProgramCacheKey = () =>
    frontScratches
      ? "discography-case-plastic-adapted-front-scratches"
      : "discography-case-plastic-adapted";
  material.onBeforeCompile = (shader) => {
    shader.uniforms.caseWearMap = { value: wear };
    shader.uniforms.caseSeed = { value: new THREE.Vector2(0.37, 0.81) };
    if (frontScratches) shader.uniforms.caseFrontScratchMap = { value: frontScratches };

    const scratchVertex = frontScratches
      ? "attribute float plasticFront;\nvarying float vPlasticFront;\n"
      : "";
    const scratchFragment = frontScratches
      ? "uniform sampler2D caseFrontScratchMap;\nvarying float vPlasticFront;\n"
      : "";
    const scratchNormalHelpers = frontScratches
      ? `vec3 perturbPlasticScratchNormal(vec3 surfPos, vec3 surfNorm, vec2 heightDelta, float faceDirection) {\nvec3 sigmaX = normalize(dFdx(surfPos));\nvec3 sigmaY = normalize(dFdy(surfPos));\nvec3 r1 = cross(sigmaY, surfNorm);\nvec3 r2 = cross(surfNorm, sigmaX);\nfloat determinant = dot(sigmaX, r1) * faceDirection;\nvec3 gradient = sign(determinant) * (heightDelta.x * r1 + heightDelta.y * r2);\nreturn normalize(abs(determinant) * surfNorm - gradient);\n}\n`
      : "";
    const scratchNormal = frontScratches
      ? `#ifdef USE_CLEARCOAT\nvec2 scratchUvDx = dFdx(vCaseUv);\nvec2 scratchUvDy = dFdy(vCaseUv);\nfloat scratchHeight = 1.0 - texture2D(caseFrontScratchMap, vCaseUv).a;\nfloat scratchHeightDx = (1.0 - texture2D(caseFrontScratchMap, vCaseUv + scratchUvDx).a - scratchHeight) * ${D.plasticScratchNormalScale.toFixed(4)} * vPlasticFront;\nfloat scratchHeightDy = (1.0 - texture2D(caseFrontScratchMap, vCaseUv + scratchUvDy).a - scratchHeight) * ${D.plasticScratchNormalScale.toFixed(4)} * vPlasticFront;\nclearcoatNormal = perturbPlasticScratchNormal(-vViewPosition, clearcoatNormal, vec2(scratchHeightDx, scratchHeightDy), faceDirection);\n#endif\n`
      : "";
    const scratchRoughness = frontScratches
      ? "float surfaceScratch = texture2D(caseFrontScratchMap, vCaseUv).a * vPlasticFront;\nroughnessFactor = min(roughnessFactor + surfaceScratch * 0.55, 1.0);\n"
      : "";
    const scratchClearcoat = frontScratches
      ? `#ifdef USE_CLEARCOAT\nmaterial.clearcoatRoughness = min(material.clearcoatRoughness + surfaceScratch * ${D.plasticScratchClearcoatRoughness.toFixed(4)}, 1.0);\n#endif\n`
      : "";
    const scratchHighlight = frontScratches
      ? `float frontScratch = texture2D(caseFrontScratchMap, vCaseUv).a * vPlasticFront;\n#ifdef USE_CLEARCOAT\noutgoingLight += clearcoatSpecularDirect * material.clearcoat * frontScratch * ${D.plasticScratchClearcoatReflection.toFixed(4)};\n#endif\nfloat scratchGlint = frontScratch * (0.04 + caseBand * ${D.plasticScratchGlint.toFixed(4)});\noutgoingLight += vec3(scratchGlint);\n`
      : "";
    const scratchScatterAlpha = frontScratches
      ? `#ifdef USE_CLEARCOAT\nfloat scratchReflectedEnergy = max(dot(clearcoatSpecularDirect + clearcoatSpecularIndirect, vec3(0.3333)), 0.0);\nfloat scratchScatterAlpha = frontScratch * min(0.12 + scratchReflectedEnergy * 0.15 + caseBand * 0.18, 0.4);\n#else\nfloat scratchScatterAlpha = 0.0;\n#endif\n`
      : "float scratchScatterAlpha = 0.0;\n";

    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nattribute float plasticEdge;\nvarying float vCaseEdge;\nvarying vec2 vCaseUv;\n${scratchVertex}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nvCaseEdge = plasticEdge;\nvCaseUv = uv;\n${frontScratches ? "vPlasticFront = plasticFront;\n" : ""}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nuniform sampler2D caseWearMap;\nuniform vec2 caseSeed;\nvarying float vCaseEdge;\nvarying vec2 vCaseUv;\n${scratchFragment}${scratchNormalHelpers}`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${scratchRoughness}`)
      .replace("#include <clearcoat_normal_fragment_maps>", `#include <clearcoat_normal_fragment_maps>\n${scratchNormal}`)
      .replace("#include <lights_physical_fragment>", `#include <lights_physical_fragment>\n${scratchClearcoat}`)
      .replace("#include <opaque_fragment>", `${softReflection()}
vec2 caseWear = texture2D(caseWearMap, vCaseUv + caseSeed).rg;
float caseBand = softBand;
float caseSheen = caseBand * ${D.caseSheen.toFixed(4)} * (1.0 + (caseWear.g - 0.5) * ${D.caseSmudges.toFixed(4)});
float caseScratch = caseWear.r * ${D.caseScratches.toFixed(4)} * (0.01 + caseBand) * (1.0 - vCaseEdge);
outgoingLight += vec3(caseSheen + caseScratch);
${scratchHighlight}
${scratchScatterAlpha}
float caseFresnel = pow(1.0 - abs(dot(normal, geometryViewDir)), 3.0);
float caseGlint = dot(reflectedLight.indirectSpecular, vec3(0.3333));
diffuseColor.a = clamp(diffuseColor.a + caseFresnel * ${D.plasticEdge.toFixed(3)} + caseGlint + caseSheen + caseScratch + scratchScatterAlpha + vCaseEdge * ${D.caseEdgeAlpha.toFixed(3)}, 0.0, 1.0);
#include <opaque_fragment>`);
  };
  return material;
}

export function makeTrayMaterial() {
  return new THREE.MeshPhysicalMaterial({
    color: D.trayColor,
    roughness: 1,
    metalness: 0,
    envMapIntensity: 1.8,
    clearcoat: 0.15,
    clearcoatRoughness: 0.35,
  });
}

export function makePrintMaterial(texture: THREE.Texture) {
  return new THREE.MeshBasicMaterial({
    map: texture,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

export function makePaperMaterial(texture: THREE.Texture | null) {
  return new THREE.MeshStandardMaterial({
    map: texture,
    roughness: PAPER_ART.printRoughness,
    metalness: 0,
    side: THREE.DoubleSide,
  });
}

export function makePaperWearMaterial(texture: THREE.Texture | null, intensity: number) {
  return new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    opacity: intensity,
    depthTest: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

export function makeShadowMaterial(texture: THREE.Texture) {
  return new THREE.MeshBasicMaterial({
    map: texture,
    color: 0x000000,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false,
  });
}
