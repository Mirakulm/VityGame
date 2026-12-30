import * as THREE from 'three';
import {
  type AvatarId,
  type LootRarity,
  type RoomType,
  type WeaponId,
  RARITY_META,
  ROOM_META,
} from '../data/gameData';

export interface VoxelHeroRig {
  root: THREE.Group;
  body: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  weaponMount: THREE.Group;
  clockHalo: THREE.Group;
  droneOrbit: THREE.Group;
  shieldDome: THREE.Mesh;
}

export interface VoxelEnemyRig {
  root: THREE.Group;
  body: THREE.Group;
  leftLimb: THREE.Mesh;
  rightLimb: THREE.Mesh;
  coreMesh: THREE.Mesh;
  materials: THREE.MeshStandardMaterial[];
  baseColors: number[];
}

export interface PillarObstacle {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
}

export const ROOM_HALF_W = 10.5;
export const ROOM_HALF_D = 8.5;

const unitBox = new THREE.BoxGeometry(1, 1, 1);

function makeBox(
  w: number,
  h: number,
  d: number,
  color: number,
  opts?: { emissive?: number; emissiveIntensity?: number; metalness?: number; roughness?: number }
): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: opts?.emissive ?? 0x000000,
    emissiveIntensity: opts?.emissiveIntensity ?? 0,
    metalness: opts?.metalness ?? 0.22,
    roughness: opts?.roughness ?? 0.52,
  });
  const mesh = new THREE.Mesh(unitBox, mat);
  mesh.scale.set(w, h, d);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function makeShadowDisc(radius: number): THREE.Mesh {
  const geo = new THREE.CircleGeometry(radius, 18);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x020617,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.03;
  return mesh;
}

export function createWeaponMesh(weaponId: WeaponId, accentColor?: number): THREE.Group {
  const g = new THREE.Group();
  const glow = accentColor ?? 0x22d3ee;

  if (weaponId === 'sakura_katana') {
    const hilt = makeBox(0.12, 0.12, 0.42, 0x1e1b4b);
    hilt.position.set(0, 0, -0.1);
    const guard = makeBox(0.28, 0.22, 0.07, 0xfbbf24, { metalness: 0.7 });
    guard.position.set(0, 0, 0.12);
    const blade = makeBox(0.08, 0.13, 1.55, 0xffe4e6, {
      emissive: 0xfb7185,
      emissiveIntensity: 0.85,
      metalness: 0.7,
    });
    blade.position.set(0, 0.02, 0.92);
    g.add(hilt, guard, blade);
  } else if (weaponId === 'breaker_greatsword') {
    const hilt = makeBox(0.14, 0.14, 0.48, 0x334155);
    const guard = makeBox(0.55, 0.2, 0.14, 0xf59e0b, { metalness: 0.65 });
    guard.position.set(0, 0, 0.24);
    const blade = makeBox(0.32, 0.12, 1.65, 0xf97316, {
      emissive: 0xea580c,
      emissiveIntensity: 0.75,
      metalness: 0.6,
    });
    blade.position.set(0, 0, 1.12);
    g.add(hilt, guard, blade);
  } else if (weaponId === 'gilded_pistols') {
    const grip = makeBox(0.14, 0.28, 0.14, 0x451a03);
    grip.position.set(0, -0.12, 0.05);
    const barrel = makeBox(0.16, 0.18, 0.62, 0xf59e0b, {
      emissive: 0xd97706,
      emissiveIntensity: 0.55,
      metalness: 0.8,
    });
    barrel.position.set(0, 0.06, 0.3);
    g.add(grip, barrel);
  } else if (weaponId === 'quantum_railgun') {
    const body = makeBox(0.24, 0.24, 1.15, 0x1e293b, { metalness: 0.6 });
    body.position.set(0, 0.04, 0.42);
    const rail = makeBox(0.12, 0.1, 1.4, 0x38bdf8, {
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.1,
    });
    rail.position.set(0, 0.12, 0.62);
    g.add(body, rail);
  } else if (weaponId === 'frost_drones') {
    const core = makeBox(0.22, 0.22, 0.22, 0x818cf8, {
      emissive: 0x6366f1,
      emissiveIntensity: 1.0,
    });
    core.position.set(0, 0.08, 0.35);
    g.add(core);
  } else {
    // chrono_twinblade
    const hilt = makeBox(0.13, 0.13, 0.32, 0x0f172a);
    const blade = makeBox(0.12, 0.14, 1.15, 0xe0f2fe, {
      emissive: glow,
      emissiveIntensity: 0.9,
      metalness: 0.65,
    });
    blade.position.set(0, 0, 0.7);
    g.add(hilt, blade);
  }

  return g;
}

export function createHeroVoxelRig(avatarId: AvatarId, weaponId: WeaponId): VoxelHeroRig {
  const root = new THREE.Group();
  root.add(makeShadowDisc(0.75));

  const body = new THREE.Group();
  root.add(body);

  const palette =
    avatarId === 'sakura'
      ? { coat: 0xbe123c, trim: 0xfda4af, hair: 0xfb7185, visor: 0xffe4e6 }
      : avatarId === 'gilded'
        ? { coat: 0xb45309, trim: 0xfde047, hair: 0xf59e0b, visor: 0x38bdf8 }
        : { coat: 0x0e7490, trim: 0x22d3ee, hair: 0x38bdf8, visor: 0xfde047 };

  // Chibi voxel legs
  const leftLeg = makeBox(0.26, 0.42, 0.28, 0x1e293b);
  leftLeg.position.set(-0.2, 0.21, 0);
  const rightLeg = makeBox(0.26, 0.42, 0.28, 0x1e293b);
  rightLeg.position.set(0.2, 0.21, 0);
  body.add(leftLeg, rightLeg);

  // Torso jacket + scarf/chest accent
  const torso = makeBox(0.76, 0.68, 0.52, palette.coat);
  torso.position.set(0, 0.74, 0);
  const chestCore = makeBox(0.32, 0.28, 0.56, palette.trim, {
    emissive: palette.trim,
    emissiveIntensity: 0.75,
  });
  chestCore.position.set(0, 0.78, 0.02);
  body.add(torso, chestCore);

  // Chibi voxel head + glowing visor + hair crest
  const head = makeBox(0.74, 0.68, 0.68, 0xf8fafc, { roughness: 0.4 });
  head.position.set(0, 1.44, 0);
  const hairTop = makeBox(0.82, 0.26, 0.76, palette.hair, {
    emissive: palette.hair,
    emissiveIntensity: 0.25,
  });
  hairTop.position.set(0, 1.76, -0.04);
  const visor = makeBox(0.62, 0.2, 0.12, palette.visor, {
    emissive: palette.visor,
    emissiveIntensity: 1.0,
  });
  visor.position.set(0, 1.44, 0.34);
  body.add(head, hairTop, visor);

  // Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.52, 0.92, 0);
  const leftArmMesh = makeBox(0.22, 0.52, 0.24, palette.coat);
  leftArmMesh.position.set(0, -0.2, 0);
  leftArm.add(leftArmMesh);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.52, 0.92, 0);
  const rightArmMesh = makeBox(0.22, 0.52, 0.24, palette.coat);
  rightArmMesh.position.set(0, -0.2, 0);
  const weaponMount = new THREE.Group();
  weaponMount.position.set(0, -0.34, 0.22);
  weaponMount.add(createWeaponMesh(weaponId, palette.trim));
  rightArm.add(rightArmMesh, weaponMount);

  body.add(leftArm, rightArm);

  // Ground Chrono Clock Halo (visible & glowing gold during Time Stop)
  const clockHalo = new THREE.Group();
  clockHalo.position.y = 0.08;
  const ringGeo = new THREE.RingGeometry(1.05, 1.24, 32);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85,
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.rotation.x = -Math.PI / 2;
  clockHalo.add(ringMesh);
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    const tick = makeBox(0.08, 0.04, 0.22, 0xfef08a, {
      emissive: 0xfbbf24,
      emissiveIntensity: 1.0,
    });
    tick.castShadow = false;
    tick.position.set(Math.cos(a) * 1.32, 0.02, Math.sin(a) * 1.32);
    tick.rotation.y = -a + Math.PI / 2;
    clockHalo.add(tick);
  }
  clockHalo.visible = false;
  root.add(clockHalo);

  // Orbiting 3D drones container (active when Frost Drones weapon is equipped)
  const droneOrbit = new THREE.Group();
  droneOrbit.position.y = 1.15;
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2;
    const drone = makeBox(0.32, 0.22, 0.36, 0x818cf8, {
      emissive: 0x6366f1,
      emissiveIntensity: 0.9,
    });
    drone.position.set(Math.cos(a) * 1.55, 0, Math.sin(a) * 1.55);
    droneOrbit.add(drone);
  }
  droneOrbit.visible = weaponId === 'frost_drones';
  root.add(droneOrbit);

  // Quantum Shield dome
  const shieldGeo = new THREE.SphereGeometry(1.18, 16, 12);
  const shieldMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.22,
    wireframe: true,
  });
  const shieldDome = new THREE.Mesh(shieldGeo, shieldMat);
  shieldDome.position.y = 0.95;
  shieldDome.visible = false;
  root.add(shieldDome);

  return {
    root,
    body,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    weaponMount,
    clockHalo,
    droneOrbit,
    shieldDome,
  };
}

export function createEnemyVoxelRig(
  kind: 'striker' | 'crusher' | 'sniper' | 'carrier' | 'boss'
): VoxelEnemyRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const materials: THREE.MeshStandardMaterial[] = [];
  const baseColors: number[] = [];

  const addPart = (
    w: number,
    h: number,
    d: number,
    color: number,
    x: number,
    y: number,
    z: number,
    emissive = 0x000000,
    emissiveIntensity = 0
  ): THREE.Mesh => {
    const m = makeBox(w, h, d, color, { emissive, emissiveIntensity });
    m.position.set(x, y, z);
    body.add(m);
    const mat = m.material as THREE.MeshStandardMaterial;
    materials.push(mat);
    baseColors.push(color);
    return m;
  };

  let leftLimb: THREE.Mesh;
  let rightLimb: THREE.Mesh;
  let coreMesh: THREE.Mesh;

  if (kind === 'striker') {
    root.add(makeShadowDisc(0.72));
    leftLimb = addPart(0.24, 0.45, 0.26, 0x334155, -0.22, 0.23, 0);
    rightLimb = addPart(0.24, 0.45, 0.26, 0x334155, 0.22, 0.23, 0);
    addPart(0.84, 0.72, 0.64, 0xe11d48, 0, 0.82, 0);
    coreMesh = addPart(0.46, 0.22, 0.14, 0xfef08a, 0, 0.92, 0.34, 0xfbbf24, 1.1);
    addPart(0.14, 0.18, 0.95, 0xfda4af, 0.54, 0.72, 0.42, 0xf43f5e, 0.75);
  } else if (kind === 'crusher') {
    root.add(makeShadowDisc(1.15));
    leftLimb = addPart(0.42, 0.65, 0.44, 0x1e293b, -0.42, 0.32, 0);
    rightLimb = addPart(0.42, 0.65, 0.44, 0x1e293b, 0.42, 0.32, 0);
    addPart(1.45, 1.25, 1.05, 0x991b1b, 0, 1.25, 0);
    addPart(0.6, 0.52, 0.55, 0x450a0a, 0, 2.02, 0);
    coreMesh = addPart(0.54, 0.3, 0.16, 0xf97316, 0, 1.32, 0.56, 0xf97316, 1.2);
    // Heavy Voxel Hammer
    addPart(0.2, 1.2, 0.2, 0x475569, 0.92, 1.35, 0.35);
    addPart(0.65, 0.58, 0.82, 0xf59e0b, 0.92, 2.02, 0.35, 0xd97706, 0.6);
  } else if (kind === 'sniper') {
    root.add(makeShadowDisc(0.8));
    leftLimb = addPart(0.26, 0.55, 0.26, 0x312e81, -0.26, 0.28, 0);
    rightLimb = addPart(0.26, 0.55, 0.26, 0x312e81, 0.26, 0.28, 0);
    addPart(0.82, 0.84, 0.78, 0x7e22ce, 0, 0.96, 0);
    coreMesh = addPart(0.32, 0.32, 0.18, 0x38bdf8, 0, 1.1, 0.42, 0x22d3ee, 1.2);
    addPart(0.18, 0.18, 1.35, 0x1e293b, 0.46, 0.98, 0.64);
  } else if (kind === 'carrier') {
    root.add(makeShadowDisc(1.0));
    leftLimb = addPart(0.3, 0.3, 0.9, 0x6d28d9, -0.78, 1.35, 0, 0x7c3aed, 0.4);
    rightLimb = addPart(0.3, 0.3, 0.9, 0x6d28d9, 0.78, 1.35, 0, 0x7c3aed, 0.4);
    addPart(1.2, 0.72, 1.1, 0x4c1d95, 0, 1.4, 0);
    coreMesh = addPart(0.55, 0.55, 0.55, 0xec4899, 0, 1.45, 0.42, 0xec4899, 1.3);
  } else {
    // BOSS: ZERO Chrono Arbiter
    root.add(makeShadowDisc(1.9));
    leftLimb = addPart(0.66, 1.05, 0.68, 0x1e1b4b, -0.76, 0.52, 0);
    rightLimb = addPart(0.66, 1.05, 0.68, 0x1e1b4b, 0.76, 0.52, 0);
    addPart(2.25, 1.9, 1.55, 0x881337, 0, 1.92, 0);
    addPart(2.75, 0.55, 1.15, 0xf59e0b, 0, 2.75, 0, 0xd97706, 0.45);
    addPart(1.05, 0.9, 0.95, 0x0f172a, 0, 3.35, 0);
    coreMesh = addPart(0.85, 0.65, 0.25, 0x38bdf8, 0, 2.0, 0.85, 0x22d3ee, 1.5);
    // Twin Boss Blades
    addPart(0.28, 0.32, 2.3, 0xfb7185, 1.45, 1.85, 0.85, 0xe11d48, 0.85);
    addPart(0.28, 0.32, 2.3, 0xfb7185, -1.45, 1.85, 0.85, 0xe11d48, 0.85);
  }

  return { root, body, leftLimb, rightLimb, coreMesh, materials, baseColors };
}

export function createPortalGate(roomType: RoomType): THREE.Group {
  const meta = ROOM_META[roomType];
  const g = new THREE.Group();

  // Base platform
  const base = makeBox(2.8, 0.22, 1.2, 0x1e293b);
  base.position.y = 0.11;
  g.add(base);

  // Twin vertical cyber pillars + top arch
  const leftPost = makeBox(0.36, 3.1, 0.42, 0x334155);
  leftPost.position.set(-1.18, 1.65, 0);
  const rightPost = makeBox(0.36, 3.1, 0.42, 0x334155);
  rightPost.position.set(1.18, 1.65, 0);
  const arch = makeBox(2.8, 0.42, 0.5, meta.colorNum, {
    emissive: meta.colorNum,
    emissiveIntensity: 0.9,
  });
  arch.position.set(0, 3.25, 0);

  // Glowing inner energy plane
  const portalPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(2.0, 2.85),
    new THREE.MeshBasicMaterial({
      color: meta.colorNum,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
    })
  );
  portalPlane.position.set(0, 1.62, 0);
  portalPlane.name = 'portalVortex';

  // Floor trigger pad glow
  const pad = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.35, 24),
    new THREE.MeshBasicMaterial({
      color: meta.colorNum,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75,
    })
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(0, 0.06, 1.15);

  g.add(leftPost, rightPost, arch, portalPlane, pad);
  return g;
}

export function createLootBeam(rarity: LootRarity): THREE.Group {
  const meta = RARITY_META[rarity];
  const g = new THREE.Group();

  const crystal = makeBox(0.55, 0.55, 0.55, meta.num, {
    emissive: meta.num,
    emissiveIntensity: 1.1,
  });
  crystal.position.y = 0.75;
  crystal.name = 'lootCrystal';

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.42, 5.2, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: meta.num,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  beam.position.y = 2.6;

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.65, 0.92, 20),
    new THREE.MeshBasicMaterial({
      color: meta.num,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;

  g.add(crystal, beam, ring);
  return g;
}

export function createRoomEnvironment(
  roomNumber: number,
  roomType: RoomType,
  zeroDepth: number
): { group: THREE.Group; obstacles: PillarObstacle[] } {
  const group = new THREE.Group();
  const obstacles: PillarObstacle[] = [];

  const accent =
    roomType === 'boss'
      ? 0xf43f5e
      : roomType === 'shop'
        ? 0x34d399
        : zeroDepth > 0
          ? 0xc084fc
          : 0x22d3ee;

  // Thick 3D voxel floor slab (gives crisp 2.5D floating platform depth)
  const slab = makeBox(ROOM_HALF_W * 2 + 1.4, 1.2, ROOM_HALF_D * 2 + 1.4, 0x0f172a, {
    roughness: 0.75,
  });
  slab.position.set(0, -0.6, 0);
  slab.castShadow = false;
  slab.receiveShadow = true;
  group.add(slab);

  // Subtle checkerboard sci-fi floor tiles
  const gridHelper = new THREE.GridHelper(
    Math.max(ROOM_HALF_W, ROOM_HALF_D) * 2,
    14,
    accent,
    0x1e293b
  );
  gridHelper.position.y = 0.02;
  gridHelper.scale.set(ROOM_HALF_W / 10.5, 1, ROOM_HALF_D / 10.5);
  (gridHelper.material as THREE.Material).transparent = true;
  (gridHelper.material as THREE.Material).opacity = 0.35;
  group.add(gridHelper);

  // North, West, East tall 2.5D sci-fi walls with neon trim
  const northWall = makeBox(ROOM_HALF_W * 2 + 1.6, 2.8, 0.9, 0x1e293b);
  northWall.position.set(0, 1.4, -ROOM_HALF_D - 0.45);
  const northNeon = makeBox(ROOM_HALF_W * 2 + 1.2, 0.14, 0.96, accent, {
    emissive: accent,
    emissiveIntensity: 1.0,
  });
  northNeon.position.set(0, 2.75, -ROOM_HALF_D - 0.45);

  const westWall = makeBox(0.9, 2.2, ROOM_HALF_D * 2 + 1.2, 0x1e293b);
  westWall.position.set(-ROOM_HALF_W - 0.45, 1.1, 0);
  const westNeon = makeBox(0.96, 0.14, ROOM_HALF_D * 2 + 0.8, accent, {
    emissive: accent,
    emissiveIntensity: 0.85,
  });
  westNeon.position.set(-ROOM_HALF_W - 0.45, 2.18, 0);

  const eastWall = makeBox(0.9, 2.2, ROOM_HALF_D * 2 + 1.2, 0x1e293b);
  eastWall.position.set(ROOM_HALF_W + 0.45, 1.1, 0);
  const eastNeon = makeBox(0.96, 0.14, ROOM_HALF_D * 2 + 0.8, accent, {
    emissive: accent,
    emissiveIntensity: 0.85,
  });
  eastNeon.position.set(ROOM_HALF_W + 0.45, 2.18, 0);

  // Low cutaway south curb so front wall NEVER obscures the 2.5D camera
  const southCurb = makeBox(ROOM_HALF_W * 2 + 1.6, 0.36, 0.65, 0x1e293b);
  southCurb.position.set(0, 0.18, ROOM_HALF_D + 0.32);
  const southNeon = makeBox(ROOM_HALF_W * 2 + 1.2, 0.08, 0.7, accent, {
    emissive: accent,
    emissiveIntensity: 0.65,
  });
  southNeon.position.set(0, 0.37, ROOM_HALF_D + 0.32);

  group.add(northWall, northNeon, westWall, westNeon, eastWall, eastNeon, southCurb, southNeon);

  // Tactical 3D Voxel Cover Pillars (varied by room number, omitted in Shop/Boss center)
  if (roomType !== 'shop') {
    const layout = roomType === 'boss' ? 2 : roomNumber % 3;
    const pillarCoords: [number, number][] =
      layout === 0
        ? [
            [-5.2, -2.5],
            [5.2, -2.5],
            [-5.2, 2.8],
            [5.2, 2.8],
          ]
        : layout === 1
          ? [
              [-4.5, 0],
              [4.5, 0],
            ]
          : [
              [-6.2, -3.2],
              [6.2, -3.2],
              [-6.2, 3.2],
              [6.2, 3.2],
            ];

    for (const [px, pz] of pillarCoords) {
      const pBase = makeBox(1.5, 2.35, 1.5, 0x26324d);
      pBase.position.set(px, 1.18, pz);
      const pCap = makeBox(1.62, 0.18, 1.62, accent, {
        emissive: accent,
        emissiveIntensity: 0.75,
      });
      pCap.position.set(px, 2.4, pz);
      group.add(pBase, pCap);
      obstacles.push({ x: px, z: pz, halfW: 0.85, halfD: 0.85 });
    }
  } else {
    // Shop Room center holographic Chrono Merchant Kiosk ("艾昂")
    const desk = makeBox(3.4, 1.0, 1.6, 0x064e3b);
    desk.position.set(0, 0.5, -2.2);
    const holo = makeBox(1.2, 1.4, 1.2, 0x34d399, {
      emissive: 0x10b981,
      emissiveIntensity: 1.0,
    });
    holo.position.set(0, 1.9, -2.2);
    holo.rotation.y = Math.PI / 4;
    group.add(desk, holo);
    obstacles.push({ x: 0, z: -2.2, halfW: 1.85, halfD: 0.95 });
  }

  return { group, obstacles };
}
