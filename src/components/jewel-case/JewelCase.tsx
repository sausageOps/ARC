"use client";

/** Shared production jewel-case assembly used by HOME's 3D carousel. */
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { PEEK } from "@/lib/tape-dims";
import type { TapeDrive } from "@/components/three/ClearTape";
import type { HomeJewelCaseRenderConfig } from "@/data/home-jewel-cases";
import A24CompactDisc from "./A24CompactDisc";
import {
  CASE,
  D,
  EXTRACTION,
  MM,
  REAR_PRINT_TEXTURE_URL,
  SCENE_UNITS_PER_MM,
  SHADOW_MAX_OPACITY,
} from "./config";
import { disposeGeometrySet, makeGeometrySet } from "./geometry";
import {
  makeCasePlasticMaterial,
  makePaperMaterial,
  makePrintMaterial,
  makeShadowMaterial,
  makeTrayMaterial,
} from "./materials";
import {
  makeCaseWearTexture,
  makeOriginalArtworkTexture,
  makePlasticScratchTexture,
  makePaperArtGeometry,
  makeRearPrintTexture,
  makeShadowTexture,
  makeSpinePrintTexture,
} from "./textures";

export default function JewelCase({
  config,
  projectLabel,
  caseArtwork,
  cdArtwork,
  drive,
  quarter,
  onPrepared,
}: {
  config: HomeJewelCaseRenderConfig;
  projectLabel: string;
  caseArtwork: HTMLImageElement | null;
  cdArtwork: HTMLImageElement | null;
  drive: TapeDrive;
  quarter: boolean;
  onPrepared: () => void;
}) {
  const { projectId, scratchSeed, scratchVariation } = config;
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);
  // Suspend on the shared rear-print asset before allocating owned Three.js
  // resources; an initial Suspense retry must not strand an uncommitted case.
  const rearSource = useLoader(THREE.TextureLoader, REAR_PRINT_TEXTURE_URL);
  const geometry = useMemo(makeGeometrySet, []);
  const artGeometry = useMemo(
    () => makePaperArtGeometry(caseArtwork, quarter),
    [caseArtwork, quarter],
  );
  const caseWearTexture = useMemo(
    () => makeCaseWearTexture(projectId, scratchSeed),
    [projectId, scratchSeed],
  );
  const plasticScratchTexture = useMemo(
    () => makePlasticScratchTexture(
      gl.capabilities.getMaxAnisotropy(),
      projectId,
      scratchSeed,
      scratchVariation,
    ),
    [gl, projectId, scratchSeed, scratchVariation],
  );
  const shadowTexture = useMemo(makeShadowTexture, []);
  const artTexture = useMemo(
    () => makeOriginalArtworkTexture(caseArtwork),
    [caseArtwork],
  );
  const rearPrintTexture = useMemo(
    () => makeRearPrintTexture(rearSource, gl.capabilities.getMaxAnisotropy(), quarter, projectLabel),
    [gl, projectLabel, quarter, rearSource],
  );
  const spinePrintTexture = useMemo(
    () => makeSpinePrintTexture(gl.capabilities.getMaxAnisotropy(), projectLabel),
    [gl, projectLabel],
  );

  const plastic = useMemo(
    () => makeCasePlasticMaterial(caseWearTexture),
    [caseWearTexture],
  );
  const lidPlastic = useMemo(
    () => makeCasePlasticMaterial(caseWearTexture, plasticScratchTexture),
    [caseWearTexture, plasticScratchTexture],
  );
  const tray = useMemo(makeTrayMaterial, []);
  const rearPaper = useMemo(
    () => makePrintMaterial(rearPrintTexture),
    [rearPrintTexture],
  );
  const spinePaper = useMemo(
    () => makePrintMaterial(spinePrintTexture),
    [spinePrintTexture],
  );
  const paper = useMemo(
    () => makePaperMaterial(artTexture),
    [artTexture],
  );
  const shadowMaterial = useMemo(
    () => makeShadowMaterial(shadowTexture),
    [shadowTexture],
  );

  const artReadyRef = useRef<THREE.Texture | null>(null);
  const currentArtTextureRef = useRef(artTexture);
  currentArtTextureRef.current = artTexture;
  const mountedRef = useRef(false);
  const caseAssemblyRef = useRef<THREE.Group | null>(null);
  const discAssemblyRef = useRef<THREE.Group | null>(null);
  const onPreparedRef = useRef(onPrepared);
  onPreparedRef.current = onPrepared;

  useEffect(() => {
    mountedRef.current = true;
    // The Canvas uses demand rendering. Wake one frame after the case's passive
    // effects commit so the useFrame readiness callback cannot be stranded on
    // the first pre-effect frame.
    invalidate();
    return () => {
      mountedRef.current = false;
    };
  }, [invalidate]);

  useEffect(() => {
    if (artTexture) gl.initTexture(artTexture);
    gl.initTexture(plasticScratchTexture);
    gl.initTexture(rearPrintTexture);
    gl.initTexture(spinePrintTexture);
    invalidate();
  }, [artTexture, gl, invalidate, plasticScratchTexture, rearPrintTexture, spinePrintTexture]);

  // Each cleanup is scoped to the resource(s) that share its dependencies.
  // A query-control or orientation change must not dispose still-mounted case
  // geometry, the CD, or unrelated materials.
  useEffect(() => () => disposeGeometrySet(geometry), [geometry]);
  useEffect(() => () => artGeometry?.dispose(), [artGeometry]);
  useEffect(() => () => {
    caseWearTexture.dispose();
    plastic.dispose();
  }, [caseWearTexture, plastic]);
  useEffect(() => () => {
    plasticScratchTexture.dispose();
    lidPlastic.dispose();
  }, [lidPlastic, plasticScratchTexture]);
  useEffect(() => () => shadowTexture.dispose(), [shadowTexture]);
  useEffect(() => () => shadowMaterial.dispose(), [shadowMaterial]);
  useEffect(() => () => tray.dispose(), [tray]);
  useEffect(() => () => {
    rearPrintTexture.dispose();
    rearPaper.dispose();
  }, [rearPrintTexture, rearPaper]);
  useEffect(() => () => {
    spinePrintTexture.dispose();
    spinePaper.dispose();
  }, [spinePrintTexture, spinePaper]);
  useEffect(() => () => {
    artTexture?.dispose();
    paper.dispose();
  }, [artTexture, paper]);

  // Seat the CD in the recessed pocket; the source case's motion stays shared
  // with HOME through PEEK while the jewel-case-specific CD travel is local.
  const discZ =
    (CASE.trayFront - EXTRACTION.discRecessDepth + D.discThickness / 2) * MM;

  useFrame(() => {
    const progress = THREE.MathUtils.clamp(drive.out, 0, 1);
    const eased = EXTRACTION.ease(progress);
    const caseSlideMM =
      (quarter ? PEEK.quarter : PEEK.wide) * EXTRACTION.caseTravelRatio * eased;
    const discSlideMM = EXTRACTION.discTravel * eased;

    caseAssemblyRef.current?.position.set(
      quarter ? -caseSlideMM * MM : 0,
      quarter ? 0 : -caseSlideMM * MM,
      0,
    );
    discAssemblyRef.current?.position.set(
      (D.discOffsetX + (quarter ? discSlideMM : 0)) * MM,
      quarter ? 0 : discSlideMM * MM,
      discZ + EXTRACTION.discPeekFrontOffset * eased * MM,
    );

    const light = 0.14 + 0.98 * drive.lit;
    paper.color.setScalar(light);
    tray.color.set(D.trayColor).multiplyScalar(light);
    shadowMaterial.opacity = SHADOW_MAX_OPACITY * drive.lit;

    if (artTexture && artReadyRef.current !== artTexture) {
      queueMicrotask(() => {
        if (
          !mountedRef.current ||
          currentArtTextureRef.current !== artTexture ||
          artReadyRef.current === artTexture
        ) return;
        artReadyRef.current = artTexture;
        onPreparedRef.current();
      });
    }
  });

  const coverZ = CASE.booklet * MM;

  return (
    <group scale={SCENE_UNITS_PER_MM}>
      <group ref={caseAssemblyRef} name={`jewel-case-${projectId}-assembly`}>
        <mesh
          name={`jewel-case-${projectId}-shadow`}
          geometry={geometry.shadow}
          material={shadowMaterial}
          position={[
            quarter ? -6 * MM : 0,
            quarter ? 0 : -6 * MM,
            CASE.back * MM - 0.2 * MM,
          ]}
        />
        <mesh name={`jewel-case-${projectId}-base-shell`} geometry={geometry.base} material={plastic} />
        <mesh name={`jewel-case-${projectId}-rear-insert`} geometry={geometry.rearInsert} material={rearPaper} />
        <mesh name={`jewel-case-${projectId}-folded-spines`} geometry={geometry.spineInsert} material={spinePaper} />
        <mesh name={`jewel-case-${projectId}-spine-print`} geometry={geometry.spineLabels} material={spinePaper} />
        <mesh name={`jewel-case-${projectId}-tray`} geometry={geometry.tray} material={tray} />
        {artTexture && artGeometry && (
          <mesh
            name={`jewel-case-${projectId}-paper-artwork`}
            geometry={artGeometry}
            material={paper}
            position={[CASE.bookletX * MM, 0, coverZ]}
            renderOrder={2}
          />
        )}
        <mesh
          name={`jewel-case-${projectId}-lid-shell`}
          geometry={geometry.lid}
          material={lidPlastic}
          position-x={CASE.hingeX * MM}
        />
      </group>
      <group
        ref={discAssemblyRef}
        name={`jewel-case-${projectId}-disc-assembly`}
        position={[D.discOffsetX * MM, 0, discZ]}
      >
        {cdArtwork && <A24CompactDisc image={cdArtwork} quarter={quarter} />}
      </group>
    </group>
  );
}
