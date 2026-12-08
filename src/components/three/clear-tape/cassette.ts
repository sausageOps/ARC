/**
 * The cached cassette mesh graph and material set.
 *
 * Split out of ClearTape.tsx during Phase 6. cachedCore and cachedOuterMats
 * stay in this one module (with all of their readers) so the geometry and
 * materials are still built exactly once and shared by every tape instance,
 * as before.
 *
 * Layering: cassette -> geometry + textures. Nothing here is imported by the
 * lower layers, so there is no cycle.
 */
import * as THREE from "three";
import { CARD, SCREWS, TAPE, WINDOWS } from "@/lib/tape-dims";
import {
  HUB_TOP_Z,
  SHIELD_Z,
  TAPE_WIDTH_Z,
  TAPE_Z0,
  TAPE_Z1,
  addRoundedRect,
  makeFlangeGeo,
  makeZCy,
  mergeNonIndexed,
} from "./geometry";
import { floorTexture, packTexture, shellMaps, turnedTexture } from "./textures";

class SpringCurve extends THREE.Curve<THREE.Vector3> {
  constructor() {
    super();
  }
  override getPoint(t: number, optionalTarget = new THREE.Vector3()): THREE.Vector3 {
    const a = t * Math.PI * 18;
    return optionalTarget.set(
      -24 + 12 * t,
      29.2 + 1.5 * Math.cos(a),
      1.5 + 1.5 * Math.sin(a),
    );
  }
}

let cachedCore: {
  geo: Record<string, THREE.BufferGeometry>;
  mat: Record<string, THREE.Material>;
} | null = null;

let cachedOuterMats: {
  shell: THREE.MeshPhysicalMaterial;
  glass: THREE.MeshPhysicalMaterial;
  molded: THREE.MeshStandardMaterial;
} | null = null;

function getCassetteCore() {
  if (cachedCore) return cachedCore;
  const { w, h, t } = TAPE;

  const shellShape = addRoundedRect(new THREE.Shape(), w - 2.3, h - 2.3, 2.05);
  for (const win of WINDOWS.slice(0, 2)) {
    shellShape.holes.push(
      addRoundedRect(new THREE.Path(), win.w + 2.3, win.h + 2.3, win.r + 1.15, win.x, win.y),
    );
  }
  const shell = new THREE.ExtrudeGeometry(shellShape, {
    depth: t - 2.3,
    bevelEnabled: true,
    bevelThickness: 1.15,
    bevelSize: 1.15,
    bevelSegments: 5,
    curveSegments: 10,
  });
  shell.translate(0, 0, -(t - 2.3) / 2);

  const panes = mergeNonIndexed(
    WINDOWS.slice(0, 2).map((win) => {
      const g = new THREE.ExtrudeGeometry(
        addRoundedRect(new THREE.Shape(), win.w + 1, win.h + 1, win.r),
        { depth: 0.8, bevelEnabled: false, curveSegments: 10 },
      );
      g.translate(win.x, win.y, t / 2 - 1.6);
      return g;
    }),
  );

  const floor = new THREE.PlaneGeometry(w - 3, h - 3);
  floor.translate(0, 0, -t / 2 + 1.9);

  const flangeTop = makeFlangeGeo(TAPE.flangeR, 16, 1.8, 6, 3.2, 0.8);
  flangeTop.translate(0, 0, TAPE_Z1 + 0.1);

  const flangeBottom = makeFlangeGeo(TAPE.flangeR, 16, 2.4, 6, 4.2, 0.8);
  flangeBottom.rotateZ(Math.PI / 6);
  flangeBottom.translate(0, 0, TAPE_Z0 - 0.9);

  const packWall = makeZCy(1, 1, TAPE_WIDTH_Z, 128, true);
  packWall.translate(0, 0, (TAPE_Z0 + TAPE_Z1) / 2);

  const packTop = new THREE.CircleGeometry(1, 128);
  packTop.translate(0, 0, TAPE_Z1 + 0.02);

  const hubCyl = makeZCy(TAPE.hubR, TAPE.hubR, HUB_TOP_Z - (TAPE_Z0 - 1), 64, true);
  hubCyl.translate(0, 0, (HUB_TOP_Z + TAPE_Z0 - 1) / 2);

  const hubTorus = new THREE.TorusGeometry(TAPE.hubR - 0.35, 0.45, 10, 64);
  hubTorus.translate(0, 0, HUB_TOP_Z);

  const hubBody = mergeNonIndexed([
    hubCyl,
    hubTorus,
    ...Array.from({ length: 6 }, (_, i) => {
      const tooth = new THREE.BoxGeometry(2.4, 1.5, HUB_TOP_Z - TAPE_Z0 - 1.5);
      tooth.translate(5.7, 0, (HUB_TOP_Z + TAPE_Z0) / 2 - 0.4);
      tooth.rotateZ((i / 6) * Math.PI * 2);
      return tooth;
    }),
  ]);

  const hubCap = new THREE.RingGeometry(6.4, TAPE.hubR, 64, 2);
  hubCap.translate(0, 0, HUB_TOP_Z);

  const hubInner = makeZCy(6.4, 6.4, HUB_TOP_Z - TAPE_Z0, 48, true);
  hubInner.translate(0, 0, (HUB_TOP_Z + TAPE_Z0) / 2);
  const hubFloor = new THREE.CircleGeometry(6.4, 32);
  hubFloor.translate(0, 0, TAPE_Z0 + 1);
  const hubBlack = mergeNonIndexed([hubInner, hubFloor]);

  const nylonList: THREE.BufferGeometry[] = [];
  const chromeList: THREE.BufferGeometry[] = [];
  const steelList: THREE.BufferGeometry[] = [];

  for (const rl of TAPE.rollers) {
    const roller = makeZCy(TAPE.rollerR, TAPE.rollerR, TAPE_WIDTH_Z + 0.4, 36);
    roller.translate(rl.x, rl.y, (TAPE_Z0 + TAPE_Z1) / 2);
    nylonList.push(roller);
    for (const cz of [TAPE_Z0 - 0.55, TAPE_Z1 + 0.55]) {
      const collar = makeZCy(TAPE.rollerR + 1.1, TAPE.rollerR + 1.1, 0.7, 36);
      collar.translate(rl.x, rl.y, cz);
      steelList.push(collar);
    }
    const pin = makeZCy(1.05, 1.05, t - 4.6, 20);
    pin.translate(rl.x, rl.y, -0.6);
    steelList.push(pin);
  }

  const reelSpan = TAPE.reels[1].x;
  const leafSpring = new THREE.BoxGeometry(2 * reelSpan, 5.2, 0.3, 60, 1, 1);
  const sag = (x: number) => (x / reelSpan) ** 2 * 1.5;
  {
    const posAttr = leafSpring.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      posAttr.setZ(i, posAttr.getZ(i) - sag(posAttr.getX(i)));
    }
    leafSpring.computeVertexNormals();
  }
  const springZ = SHIELD_Z - 0.9;
  leafSpring.translate(0, TAPE.reels[0].y, springZ);
  steelList.push(leafSpring);
  for (const reel of TAPE.reels) {
    const pad = makeZCy(4.4, 4.4, 0.4, 40);
    pad.translate(reel.x, reel.y, springZ - sag(reel.x) - 0.1);
    steelList.push(pad);
  }

  chromeList.push(new THREE.TubeGeometry(new SpringCurve(), 220, 0.22, 6, false));

  const moldedList: THREE.BufferGeometry[] = [];
  const headBlock = new THREE.BoxGeometry(12, 9, 18.5);
  headBlock.translate(0, 33.2, -0.9);
  moldedList.push(headBlock);

  const bridgeShape = new THREE.Shape();
  bridgeShape.moveTo(-27.5, 19.2);
  bridgeShape.lineTo(-10, 22.2);
  bridgeShape.lineTo(10, 22.2);
  bridgeShape.lineTo(27.5, 19.2);
  bridgeShape.lineTo(28.5, 21.6);
  bridgeShape.lineTo(10.5, 24.4);
  bridgeShape.lineTo(-10.5, 24.4);
  bridgeShape.lineTo(-28.5, 21.6);
  bridgeShape.closePath();
  const bridge = new THREE.ExtrudeGeometry(bridgeShape, {
    depth: 1.6,
    bevelEnabled: false,
  });
  bridge.translate(0, 0, TAPE_Z1 + 1.4);
  moldedList.push(bridge);

  const latchShape = new THREE.Shape();
  latchShape.moveTo(86, 10);
  latchShape.lineTo(90.5, 10);
  latchShape.lineTo(90.5, 28);
  latchShape.lineTo(88.4, 28);
  latchShape.lineTo(88.4, 13);
  latchShape.lineTo(86, 13);
  latchShape.closePath();
  const latch = new THREE.ExtrudeGeometry(latchShape, {
    depth: 2.2,
    bevelEnabled: false,
  });
  latch.translate(0, 0, -4);
  moldedList.push(latch);

  const tabBox = new THREE.BoxGeometry(9, 3.2, 8);
  tabBox.translate(-80, -h / 2 + 3.2, -6.5);
  moldedList.push(tabBox);

  const blackList: THREE.BufferGeometry[] = [];
  const windowPad = new THREE.BoxGeometry(6.2, 4.6, 0.4);
  windowPad.translate(0, 33.2, 8.5);
  blackList.push(windowPad);

  const screwList: THREE.BufferGeometry[] = [];
  const screwZ = t / 2 - 1.25;
  for (const [sx, sy] of SCREWS) {
    const head = makeZCy(2.3, 2.3, 0.9, 32);
    head.translate(sx, sy, screwZ);
    const ring = new THREE.TorusGeometry(2.75, 0.34, 8, 40);
    ring.translate(sx, sy, screwZ);
    screwList.push(head, ring);
    const slotH = new THREE.BoxGeometry(3, 0.5, 0.3);
    slotH.translate(sx, sy, screwZ + 0.35);
    const slotV = new THREE.BoxGeometry(0.5, 3, 0.3);
    slotV.translate(sx, sy, screwZ + 0.35);
    blackList.push(slotH, slotV);
  }

  const card = new THREE.PlaneGeometry(CARD.w, CARD.h, 1, 1);
  {
    const p = card.attributes.position;
    const uvs = new Float32Array(2 * p.count);
    for (let i = 0; i < p.count; i++) {
      uvs[2 * i] = (p.getX(i) + CARD.w / 2) / CARD.w;
      uvs[2 * i + 1] = (p.getY(i) + CARD.h / 2) / CARD.h;
    }
    card.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  }
  card.translate(CARD.x, CARD.y, t / 2 + 0.06);

  const back = mergeNonIndexed(
    WINDOWS.slice(0, 2).map((win) => {
      const g = new THREE.ShapeGeometry(
        addRoundedRect(
          new THREE.Shape(),
          win.w + 3.3,
          win.h + 3.3,
          win.r + 1.15,
          win.x,
          win.y,
        ),
        10,
      );
      g.rotateY(Math.PI);
      g.translate(0, 0, -t / 2 + 0.6);
      return g;
    }),
  );

  const floorMap = floorTexture();
  floorMap.repeat.set((TAPE.w - 3) / TAPE.w, (TAPE.h - 3) / TAPE.h);
  floorMap.offset.set(1.5 / TAPE.w, 1.5 / TAPE.h);

  cachedCore = {
    geo: {
      shell,
      floor,
      flangeTop,
      flangeBottom,
      packWall,
      packTop,
      hubBody,
      hubCap,
      hubBlack,
      nylon: mergeNonIndexed(nylonList),
      chrome: mergeNonIndexed(chromeList),
      steel: mergeNonIndexed(steelList),
      molded: mergeNonIndexed(moldedList),
      black: mergeNonIndexed(blackList),
      screws: mergeNonIndexed(screwList),
      card,
      panes,
      back,
    },
    mat: {
      floor: new THREE.MeshStandardMaterial({
        color: 0x26272a,
        map: floorMap,
        roughness: 0.6,
      }),
      flange: new THREE.MeshPhysicalMaterial({
        color: 0x2c2e31,
        roughness: 0.25,
        clearcoat: 0.6,
      }),
      hub: new THREE.MeshStandardMaterial({
        color: 0xe6e3dc,
        roughness: 0.5,
        roughnessMap: turnedTexture(),
      }),
      chrome: new THREE.MeshStandardMaterial({
        color: 0xe4e6ea,
        metalness: 1,
        roughness: 0.14,
      }),
      steel: new THREE.MeshStandardMaterial({
        color: 0xb9bdc3,
        metalness: 1,
        roughness: 0.4,
      }),
      nylon: new THREE.MeshStandardMaterial({
        color: 0xe8e4da,
        metalness: 0,
        roughness: 0.55,
      }),
      black: new THREE.MeshStandardMaterial({
        color: 0x0b0b0c,
        metalness: 0.2,
        roughness: 0.6,
      }),
      screws: new THREE.MeshStandardMaterial({
        color: 0x1b1b1d,
        metalness: 0.7,
        roughness: 0.35,
      }),
      tape: new THREE.MeshPhysicalMaterial({
        color: 0x2b2018,
        metalness: 0.35,
        roughness: 0.3,
        clearcoat: 0.4,
        side: THREE.DoubleSide,
      }),
      pack: new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: packTexture(),
        metalness: 0.3,
        roughness: 0.34,
        clearcoat: 0.5,
        clearcoatRoughness: 0.2,
      }),
    },
  };
  return cachedCore;
}

function getOuterMats() {
  if (cachedOuterMats) return cachedOuterMats;
  const maps = shellMaps();
  cachedOuterMats = {
    shell: new THREE.MeshPhysicalMaterial({
      color: 0x141416,
      metalness: 0,
      roughness: 0.5,
      normalMap: maps.normal,
      normalScale: new THREE.Vector2(1.4, 1.4),
      clearcoat: 0.25,
      clearcoatRoughness: 0.35,
      envMapIntensity: 0.9,
    }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.1,
      depthWrite: false,
      roughness: 0.04,
      clearcoat: 0.5,
      envMapIntensity: 1.4,
    }),
    molded: new THREE.MeshStandardMaterial({
      color: 0x1f1fd3 & 0xffffff ? 2039843 : 0x1f2023,
      roughness: 0.45,
    }),
  };
  return cachedOuterMats;
}

export { getCassetteCore, getOuterMats };
