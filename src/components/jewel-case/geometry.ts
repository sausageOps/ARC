/** Geometry adapter; Discography source and required license notice are in ../discography-source/. */
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { CASE, D, EXTRACTION, MM } from "./config";

function weldGeometry(geometry: THREE.BufferGeometry) {
  const welded = mergeVertices(geometry);
  geometry.dispose();
  return welded;
}

const box = (w: number, h: number, d: number, x: number, y: number, z: number) =>
  new THREE.BoxGeometry(w, h, d).translate(x, y, z);

function sheet(geometry: THREE.BufferGeometry, thinAxis = -1) {
  const normal = geometry.attributes.normal;
  const edge = new Float32Array(normal.count);
  if (thinAxis >= 0) {
    for (let i = 0; i < normal.count; i++) {
      edge[i] = Math.abs(normal.getComponent(i, thinAxis)) < 0.5 ? 1 : 0;
    }
  }
  geometry.setAttribute("plasticEdge", new THREE.BufferAttribute(edge, 1));
  return geometry;
}

function mergeParts(parts: THREE.BufferGeometry[]) {
  const geometry = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  if (!geometry) throw new Error("Unable to merge Discography case geometry");
  return geometry.scale(MM, MM, MM);
}

function makeRearInsertGeometry() {
  const thickness = D.paperGauge;
  return mergeParts([
    box(
      D.insertWidth - thickness,
      D.insertHeight,
      thickness,
      0,
      0,
      CASE.insert + thickness / 2,
    ),
  ]);
}

function makeSpineInsertGeometry() {
  const thickness = D.paperGauge;
  const rearFold = CASE.insert + thickness * 0.3;
  const frontFold = CASE.lidInner - 0.45;
  const depth = frontFold - rearFold;
  const sideX = D.insertWidth / 2 - thickness / 2;
  return mergeParts([-1, 1].map((side) =>
    box(
      thickness,
      D.insertHeight,
      depth,
      side * sideX,
      0,
      (rearFold + frontFold) / 2,
    ),
  ));
}

function makeSpineLabelGeometry() {
  const thickness = D.paperGauge;
  const rearFold = CASE.insert + thickness * 0.3;
  const frontFold = CASE.lidInner - 0.45;
  const depth = frontFold - rearFold;
  const sideX = D.insertWidth / 2 - thickness / 2;
  return mergeParts([-1, 1].map((side) => {
    const label = new THREE.PlaneGeometry(depth, D.insertHeight)
      .rotateY(side > 0 ? Math.PI / 2 : -Math.PI / 2);
    return label.translate(
      side * (sideX + thickness / 2 + 0.01),
      0,
      (rearFold + frontFold) / 2,
    );
  }));
}

function makeBaseShellGeometry() {
  const wallDepth = CASE.trayFront + 1.5 - CASE.back;
  const wallX = D.caseWidth / 2 - 1;
  const knuckleHeight = D.caseHeight / 2 - D.trayHeight / 2 - D.caseWall;
  const knuckleY = D.trayHeight / 2 + knuckleHeight / 2;
  const hingeZ = CASE.lidInner - 3.7;
  const knuckles = [-1, 1].flatMap((side) => [
    sheet(box(4, knuckleHeight, wallDepth, CASE.hingeX + 2, side * knuckleY, CASE.back + wallDepth / 2), 1),
    sheet(new THREE.CylinderGeometry(
      D.hingeKnuckleRadius,
      D.hingeKnuckleRadius,
      knuckleHeight + D.caseWall,
      16,
    ).translate(CASE.hingeX, side * (knuckleY + D.caseWall / 2), hingeZ)),
  ]);
  const supportBack = CASE.back + D.basePlate;
  const supportFront = CASE.trayFront - D.trayDepth;
  const supportDepth = supportFront - supportBack;
  const supports = [-1, 1].flatMap((sideX) => [-1, 1].map((sideY) =>
    sheet(box(
      2,
      2,
      supportDepth,
      sideX * (D.trayWidth / 2 - 3),
      sideY * (D.trayHeight / 2 - 3),
      (supportBack + supportFront) / 2,
    ), 2),
  ));
  return mergeParts([
    sheet(box(D.caseWidth - 2, D.caseHeight - 2, D.basePlate, 0, 0, CASE.back + D.basePlate / 2), 2),
    sheet(box(D.caseWall, D.trayHeight, wallDepth, -wallX, 0, CASE.back + wallDepth / 2), 0),
    sheet(box(D.caseWall, D.trayHeight, wallDepth, wallX, 0, CASE.back + wallDepth / 2), 0),
    ...supports,
    ...knuckles,
  ]);
}

function makeHalfDisc(radius: number, thickness: number, side: number) {
  const geometry = new THREE.CylinderGeometry(radius, radius, thickness, 24, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2);
  return side > 0 ? geometry.rotateZ(Math.PI) : geometry;
}

function makeJoinedLidPlateAndFlanges() {
  const front = D.caseDepth / 2;
  const halfHeight = D.caseHeight / 2;
  const flangeInner = halfHeight - D.caseWall;
  const profile = new THREE.Shape();
  // One extruded cross-section describes the plate and both rearward flanges
  // as a single solid, so their shared front and internal faces do not overlap.
  profile.moveTo(-halfHeight, front);
  profile.lineTo(halfHeight, front);
  profile.lineTo(halfHeight, front - D.lidFlange);
  profile.lineTo(flangeInner, front - D.lidFlange);
  profile.lineTo(flangeInner, front - D.lidPlate);
  profile.lineTo(-flangeInner, front - D.lidPlate);
  profile.lineTo(-flangeInner, front - D.lidFlange);
  profile.lineTo(-halfHeight, front - D.lidFlange);
  profile.closePath();

  // ExtrudeGeometry uses local XY for (Y,Z) and local Z for the case width.
  // The cyclic remap preserves outward normals; UVs are normalized below.
  const geometry = new THREE.ExtrudeGeometry(profile, {
    depth: D.caseWidth,
    bevelEnabled: false,
    steps: 1,
  });
  const position = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  const uv = geometry.attributes.uv;
  const edge = new Float32Array(position.count);
  const frontFace = new Float32Array(position.count);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    position.setXYZ(i, z - D.caseWidth / 2, x, y);

    const nx = normal.getX(i);
    const ny = normal.getY(i);
    const nz = normal.getZ(i);
    const worldNx = nz;
    const worldNy = nx;
    const worldNz = ny;
    normal.setXYZ(i, worldNx, worldNy, worldNz);
    // Keep the wear map in normalized, face-oriented coordinates after joining
    // the boxes into one shell instead of inheriting millimeter-scale UVs.
    if (Math.abs(worldNz) > 0.5) {
      uv.setXY(i, position.getX(i) / D.caseWidth + 0.5, position.getY(i) / D.caseHeight + 0.5);
    } else if (Math.abs(worldNy) > 0.5) {
      uv.setXY(i, position.getX(i) / D.caseWidth + 0.5, (position.getZ(i) - (front - D.lidFlange)) / D.lidFlange);
    } else {
      uv.setXY(i, position.getY(i) / D.caseHeight + 0.5, (position.getZ(i) - (front - D.lidFlange)) / D.lidFlange);
    }
    // Keep the established edge-alpha treatment: flange ends and width edges
    // remain highlighted, while the broad front and plate back stay unmarked.
    edge[i] = Math.abs(worldNx) > 0.5 ||
      (Math.abs(worldNz) > 0.5 && Math.abs(position.getZ(i) - (front - D.lidFlange)) < 1e-5)
      ? 1
      : 0;
    frontFace[i] = Math.abs(worldNz) > 0.5 && Math.abs(position.getZ(i) - front) < 1e-5
      ? 1
      : 0;
  }
  position.needsUpdate = true;
  normal.needsUpdate = true;
  uv.needsUpdate = true;
  geometry.setAttribute("plasticEdge", new THREE.BufferAttribute(edge, 1));
  geometry.setAttribute("plasticFront", new THREE.BufferAttribute(frontFace, 1));
  return weldGeometry(geometry);
}

function makeLidShellGeometry() {
  const flangeInner = D.caseHeight / 2 - D.caseWall;
  const bookletBack = CASE.booklet - D.bookletThickness / 2;
  const tabX = [-1, 1].map((side) => CASE.bookletX + side * (D.bookletWidth / 2 - D.lidTabInset));
  const tabs = tabX.flatMap((x) => [-1, 1].map((side) =>
    sheet(makeHalfDisc(D.lidTabRadius, 0.6, -side).translate(x, side * flangeInner, bookletBack - 0.35), 2),
  ));
  const [stopNear, stopFar] = D.lidStopY;
  const stopX = (CASE.bookletX + D.bookletWidth / 2 + D.caseWidth / 2) / 2;
  const stops = [-1, 1].map((side) =>
    sheet(box(0.8, stopFar - stopNear, 1.6, stopX, side * (stopNear + stopFar) / 2, CASE.lidInner - 0.8), 0),
  );
  const lidParts = [
    makeJoinedLidPlateAndFlanges(),
    ...tabs,
    ...stops,
  ];
  for (const part of lidParts) {
    if (!part.getAttribute("plasticFront")) {
      part.setAttribute(
        "plasticFront",
        new THREE.BufferAttribute(new Float32Array(part.attributes.position.count), 1),
      );
    }
  }
  return mergeParts(lidParts.map((part) => part.translate(-CASE.hingeX, 0, 0)));
}

function makeRecessedTrayBaseGeometry(top: number) {
  const floorDepth = D.trayDepth - EXTRACTION.discRecessDepth;
  const floorBottom = top - D.trayDepth;
  const floor = box(
    D.trayWidth,
    D.trayHeight,
    floorDepth,
    0,
    0,
    floorBottom + floorDepth / 2,
  );
  const rimShape = new THREE.Shape();
  rimShape.moveTo(-D.trayWidth / 2, -D.trayHeight / 2);
  rimShape.lineTo(D.trayWidth / 2, -D.trayHeight / 2);
  rimShape.lineTo(D.trayWidth / 2, D.trayHeight / 2);
  rimShape.lineTo(-D.trayWidth / 2, D.trayHeight / 2);
  rimShape.closePath();
  const pocket = new THREE.Path();
  pocket.absarc(D.discOffsetX, 0, D.discRadius + 0.5, 0, Math.PI * 2, true);
  rimShape.holes.push(pocket);
  const rawRim = new THREE.ExtrudeGeometry(rimShape, {
    depth: EXTRACTION.discRecessDepth,
    bevelEnabled: false,
    curveSegments: 96,
  }).translate(0, 0, top - EXTRACTION.discRecessDepth);
  const rim = weldGeometry(rawRim);
  return [floor, rim];
}

function makeTrayGeometry() {
  const top = CASE.trayFront;
  const trayBase = makeRecessedTrayBaseGeometry(top);
  const turnUp = (geometry: THREE.BufferGeometry) => geometry.rotateX(Math.PI / 2);
  const teeth = Array.from({ length: 12 }, (_, n) =>
    new THREE.BoxGeometry(4.2, 1.1, 1)
      .translate(5.2, 0, 0)
      .rotateZ((n / 12) * Math.PI * 2)
      .translate(D.discOffsetX, 0, top - EXTRACTION.discRecessDepth + D.discThickness / 2),
  );
  const stripLeft = -D.caseWidth / 2 + 1.5;
  const stripBack = CASE.insert + 0.05;
  const stripFront = CASE.lidInner - 0.4;
  const ribGap = (D.hingeStrip - 2) / D.hingeRibs;
  const ribs = Array.from({ length: D.hingeRibs }, (_, n) =>
    box(ribGap * 0.45, D.trayHeight - 2, 0.2, stripLeft + 1 + ribGap * (n + 0.5), 0, stripFront + 0.1),
  );
  const wellOuter = 62.4;
  const gap = Math.acos((D.trayHeight / 2 - 1) / wellOuter);
  const wellProfile = [[60.8, 0], [wellOuter, 0], [wellOuter, 0.5], [60.8, 0.5], [60.8, 0]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const wells = [gap, Math.PI + gap].map((start) =>
    turnUp(new THREE.LatheGeometry(wellProfile, 48, start, Math.PI - gap * 2)).translate(D.discOffsetX, 0, top),
  );
  const clipProfile = [[D.trayClipRadius - 0.7, 0], [D.trayClipRadius, 0], [D.trayClipRadius, 1.2], [D.trayClipRadius - 0.7, 1.2], [D.trayClipRadius - 0.7, 0]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const clipX = [-1, 1].map((side) => D.discOffsetX + side * D.trayClipSpread);
  const clips = clipX.flatMap((x) => [-1, 1].map((side) =>
    turnUp(new THREE.LatheGeometry(clipProfile, 24, side > 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI))
      .translate(x, side * D.trayHeight / 2, top - EXTRACTION.discRecessDepth),
  ));
  return mergeParts([
    ...trayBase,
    box(D.hingeStrip, D.trayHeight, stripFront - stripBack, stripLeft + D.hingeStrip / 2, 0, (stripFront + stripBack) / 2),
    ...ribs,
    ...wells,
    ...clips,
    turnUp(new THREE.CylinderGeometry(2.6, 2.6, 1, 24)).translate(
      D.discOffsetX,
      0,
      top - EXTRACTION.discRecessDepth + D.discThickness / 2,
    ),
    ...teeth,
  ]);
}

export function makeGeometrySet() {
  return {
    base: makeBaseShellGeometry(),
    lid: makeLidShellGeometry(),
    tray: makeTrayGeometry(),
    rearInsert: makeRearInsertGeometry(),
    spineInsert: makeSpineInsertGeometry(),
    spineLabels: makeSpineLabelGeometry(),
    shadow: new THREE.PlaneGeometry((D.caseWidth + 28) * MM, (D.caseHeight + 28) * MM),
  };
}

export type CaseGeometrySet = ReturnType<typeof makeGeometrySet>;

export function disposeGeometrySet(geometry: CaseGeometrySet) {
  Object.values(geometry).forEach((part) => part.dispose());
}
