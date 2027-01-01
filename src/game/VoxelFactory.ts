import * as THREE from 'three';
import {
  type ArmorId,
  type AvatarId,
  type BiomeSpec,
  type BossArchetypeId,
  type DungeonEventKind,
  type EnemyKind,
  type LootRarity,
  type PetId,
  type SkinId,
  type WeaponId,
  type ZoneId,
  AVATARS,
  BIOMES,
  BOSS_SPECS,
  PETS,
  RARITY_META,
  getSkinById,
} from '../data/gameData';
import type { ProceduralDungeonPlan } from './DungeonGenerator';

export interface ArticulatedHeroRig {
  root: THREE.Group;
  bodyYaw: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  headPivot: THREE.Group;
  capePivot: THREE.Group;
  leftShoulder: THREE.Group;
  rightShoulder: THREE.Group;
  leftWeaponMount: THREE.Group;
  rightWeaponMount: THREE.Group;
  armorContainer: THREE.Group;
  leftHip: THREE.Group;
  rightHip: THREE.Group;
  clockHalo: THREE.Group;
  unfreezeChargeRing: THREE.Mesh;
  droneOrbit: THREE.Group;
  swordOrbit: THREE.Group;
  aegisOrbit: THREE.Group;
  guardHexRing: THREE.Mesh;
  shieldFlash: THREE.Mesh;
  guideArrow: THREE.Group;
  guideArrowMat: THREE.MeshBasicMaterial;
  petContainer: THREE.Group;
  accentColor: number;
}

export interface VoxelEnemyRig {
  root: THREE.Group;
  body: THREE.Group;
  leftLimb: THREE.Object3D;
  rightLimb: THREE.Object3D;
  rimHalo: THREE.Mesh;
  backstabArc: THREE.Mesh;
  frontShield: THREE.Object3D | null;
  trojanAura: THREE.Mesh;
  materials: THREE.MeshStandardMaterial[];
  baseColors: number[];
}

export interface PillarObstacle {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
}

export interface WalkableRect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  zoneId?: ZoneId;
  roomId?: string;
}

export interface BossBarrierInstance {
  mesh: THREE.Group;
  obstacle: PillarObstacle;
}

export interface FixedMapLayout {
  group: THREE.Group;
  walkableRects: WalkableRect[];
  obstacles: PillarObstacle[];
  bossBarriers: BossBarrierInstance[];
}

// Shared geometries marked userData.shared = true so GPU disposal never destroys shared buffers
const unitBox = new THREE.BoxGeometry(1, 1, 1);
unitBox.userData.shared = true;
const unitSphere = new THREE.SphereGeometry(0.5, 18, 14);
unitSphere.userData.shared = true;
const unitCapsule = new THREE.CapsuleGeometry(0.5, 1.0, 6, 12);
unitCapsule.userData.shared = true;
const unitCylinder = new THREE.CylinderGeometry(0.5, 0.5, 1, 14);
unitCylinder.userData.shared = true;
const unitCone = new THREE.ConeGeometry(0.5, 1, 10);
unitCone.userData.shared = true;

const slashTexCache = new Map<number, THREE.CanvasTexture>();
const faceTexCache = new Map<AvatarId, THREE.CanvasTexture>();
let hazardWarningTexCache: THREE.CanvasTexture | null = null;

function createCanvasTexture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  opts?: { repeatX?: number; repeatY?: number; pixel?: boolean }
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (opts?.pixel === true) {
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestMipmapLinearFilter;
  } else {
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
  }
  if (opts?.repeatX || opts?.repeatY) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(opts.repeatX || 1, opts.repeatY || 1);
  }
  return tex;
}

// High-res smooth-painted Chibi Anime Face texture mapped cleanly onto the front of sculpted 3D spherical heads!
function getHeroFaceTexture(avatarId: AvatarId): THREE.CanvasTexture {
  if (faceTexCache.has(avatarId)) return faceTexCache.get(avatarId)!;
  const eyeCfg: Record<AvatarId, { top: string; bot: string; hair: string; visor?: string }> = {
    chrono: { top: '#0284c7', bot: '#67e8f9', hair: '#1e293b' },
    sakura: { top: '#db2777', bot: '#fbcfe8', hair: '#4c0519' },
    gilded: { top: '#ca8a04', bot: '#fef08a', hair: '#b45309' },
    hacker: { top: '#059669', bot: '#6ee7b7', hair: '#0f172a', visor: 'rgba(16, 185, 129, 0.34)' },
  };
  const cfg = eyeCfg[avatarId];

  // Equirectangular-like UV wrap: front face sits centered around u = 0.5, v = 0.5
  const tex = createCanvasTexture(
    256,
    128,
    (ctx, w, h) => {
      // Warm smooth anime skin tone across sphere
      ctx.fillStyle = '#fee5d0';
      ctx.fillRect(0, 0, w, h);

      // Hair back & top coverage across back hemisphere (u < 0.25 or u > 0.75) and top crown
      ctx.fillStyle = cfg.hair;
      ctx.fillRect(0, 0, w, 30);
      ctx.fillRect(0, 0, 74, h);
      ctx.fillRect(w - 74, 0, 74, h);

      // Sculpted anime bangs curving across forehead
      const cx = w / 2;
      ctx.beginPath();
      ctx.moveTo(68, 22);
      ctx.lineTo(86, 52);
      ctx.lineTo(100, 32);
      ctx.lineTo(116, 48);
      ctx.lineTo(128, 30);
      ctx.lineTo(142, 48);
      ctx.lineTo(156, 32);
      ctx.lineTo(170, 52);
      ctx.lineTo(188, 22);
      ctx.closePath();
      ctx.fill();

      // Soft cheek blush
      ctx.fillStyle = 'rgba(244, 114, 182, 0.34)';
      ctx.beginPath();
      ctx.ellipse(cx - 28, 82, 9, 4.5, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 28, 82, 9, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Expressive glossy anime eyes!
      for (const side of [-1, 1]) {
        const ex = cx + side * 19;
        const ey = 66;
        // White sclera
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(ex, ey, 11, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        // Iris gradient
        const grad = ctx.createLinearGradient(ex, ey - 10, ex, ey + 11);
        grad.addColorStop(0, '#0f172a');
        grad.addColorStop(0.42, cfg.top);
        grad.addColorStop(1, cfg.bot);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(ex, ey + 1, 8.2, 10.5, 0, 0, Math.PI * 2);
        ctx.fill();
        // Dark pupil
        ctx.fillStyle = '#020617';
        ctx.beginPath();
        ctx.arc(ex, ey + 1, 3.6, 0, Math.PI * 2);
        ctx.fill();
        // Dual anime eye highlights
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex - 3.2, ey - 4.2, 3.1, 0, Math.PI * 2);
        ctx.arc(ex + 3.2, ey + 4.5, 1.8, 0, Math.PI * 2);
        ctx.fill();
        // Curved upper eyelash
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(ex, ey + 2, 12.2, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }

      // Cute nose highlight & confident smile
      ctx.fillStyle = '#e5a98b';
      ctx.fillRect(cx - 1, 79, 2, 2);
      ctx.strokeStyle = '#9a3412';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, 85, 7, 0.2 * Math.PI, 0.8 * Math.PI);
      ctx.stroke();

      // Translucent emerald cyber visor for Hacker
      if (cfg.visor) {
        ctx.fillStyle = cfg.visor;
        ctx.fillRect(cx - 38, 52, 76, 26);
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(cx - 37, 53, 74, 24);
      }
    },
    { pixel: false }
  );
  faceTexCache.set(avatarId, tex);
  return tex;
}

function createBiomeFloorTexture(biome: BiomeSpec, repeat = 6): THREE.CanvasTexture {
  return createCanvasTexture(
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = biome.floorSeam;
      ctx.fillRect(0, 0, w, h);
      const half = w / 2;
      for (let gx = 0; gx < 2; gx += 1) {
        for (let gy = 0; gy < 2; gy += 1) {
          const x = gx * half + 3;
          const y = gy * half + 3;
          const s = half - 6;
          ctx.fillStyle = (gx + gy) % 2 === 0 ? biome.floorTile : biome.floorBase;
          ctx.fillRect(x, y, s, s);
          ctx.fillStyle = 'rgba(255,255,255,0.08)';
          ctx.fillRect(x, y, s, 2);
          ctx.fillRect(x, y, 2, s);
          ctx.strokeStyle = 'rgba(0,0,0,0.28)';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 8, y + 8, s - 16, s - 16);
          ctx.fillStyle = biome.floorBolt;
          ctx.fillRect(x + 4, y + 4, 3, 3);
          ctx.fillRect(x + s - 7, y + 4, 3, 3);
          ctx.fillRect(x + 4, y + s - 7, 3, 3);
          ctx.fillRect(x + s - 7, y + s - 7, 3, 3);
        }
      }
      ctx.fillStyle = biome.accentHex;
      ctx.globalAlpha = 0.24;
      ctx.fillRect(0, half - 1, w, 2);
      ctx.fillRect(half - 1, 0, 2, h);
      ctx.globalAlpha = 1;
    },
    { repeatX: repeat, repeatY: repeat, pixel: true }
  );
}

function createBiomeWallTexture(biome: BiomeSpec): THREE.CanvasTexture {
  return createCanvasTexture(
    128,
    64,
    (ctx, w, h) => {
      ctx.fillStyle = biome.wallMain;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(0, 0, 10, h);
      ctx.fillRect(60, 0, 8, h);
      ctx.fillRect(118, 0, 10, h);
      ctx.fillStyle = '#090e1a';
      ctx.fillRect(16, 12, 38, 22);
      ctx.fillStyle = biome.wallTrim;
      ctx.fillRect(20, 16, 22, 3);
      ctx.fillRect(20, 22, 30, 2);
      ctx.fillRect(20, 27, 16, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.fillRect(74, 12, 38, 24);
      ctx.fillStyle = biome.floorBolt;
      for (let i = 0; i < 4; i += 1) ctx.fillRect(78, 15 + i * 5, 30, 2);
      ctx.fillStyle = biome.wallTrim;
      ctx.fillRect(0, 2, w, 3);
      const sy = h - 10;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, sy, w, 10);
      ctx.fillStyle = biome.accentHex;
      for (let x = -12; x < w + 12; x += 16) {
        ctx.beginPath();
        ctx.moveTo(x, h);
        ctx.lineTo(x + 8, h);
        ctx.lineTo(x + 14, sy);
        ctx.lineTo(x + 6, sy);
        ctx.closePath();
        ctx.fill();
      }
    },
    { repeatX: 3, repeatY: 1, pixel: true }
  );
}

function createFloorBadgeTexture(title: string, subtitle: string, colorHex: string): THREE.CanvasTexture {
  return createCanvasTexture(
    256,
    128,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = colorHex;
      ctx.lineWidth = 4;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = 'rgba(5, 10, 20, 0.56)';
      ctx.fillRect(10, 10, w - 20, h - 20);
      ctx.fillStyle = colorHex;
      ctx.font = 'bold 34px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(title, w / 2, 50);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(subtitle, w / 2, 92);
    },
    { pixel: false }
  );
}

function createGateLedTexture(text: string, colorHex: string): THREE.CanvasTexture {
  return createCanvasTexture(
    180,
    40,
    (ctx, w, h) => {
      ctx.fillStyle = '#090d18';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = colorHex;
      ctx.lineWidth = 3;
      ctx.strokeRect(2, 2, w - 4, h - 4);
      ctx.fillStyle = colorHex;
      ctx.font = 'bold 18px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, w / 2, h / 2 + 1);
    },
    { pixel: false }
  );
}

export function getHazardWarningTexture(): THREE.CanvasTexture {
  if (hazardWarningTexCache) return hazardWarningTexCache;
  hazardWarningTexCache = createCanvasTexture(
    128,
    128,
    (ctx, w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      ctx.clearRect(0, 0, w, h);
      ctx.beginPath();
      ctx.arc(cx, cy, 56, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(244, 63, 94, 0.22)';
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#facc15';
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, 32);
      ctx.lineTo(94, 88);
      ctx.lineTo(34, 88);
      ctx.closePath();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(cx - 4, 49, 8, 20);
      ctx.fillRect(cx - 4, 74, 8, 7);
    },
    { pixel: false }
  );
  return hazardWarningTexCache;
}

export function getAnimeSlashTexture(colorHexNum: number): THREE.CanvasTexture {
  if (slashTexCache.has(colorHexNum)) return slashTexCache.get(colorHexNum)!;
  const cssHex = `#${colorHexNum.toString(16).padStart(6, '0')}`;
  const tex = createCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      ctx.clearRect(0, 0, w, h);
      const grad = ctx.createRadialGradient(cx, cy, 48, cx, cy, 122);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.55, cssHex);
      grad.addColorStop(0.86, '#ffffff');
      grad.addColorStop(0.96, '#fde047');
      grad.addColorStop(1, 'rgba(255,255,255,0)');

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, 118, -1.35, 1.35, false);
      ctx.arc(cx - 16, cy, 80, 1.35, -1.35, true);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx, cy, 108, -1.15, 1.15, false);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.shadowColor = cssHex;
      ctx.shadowBlur = 14;
      ctx.stroke();
      ctx.restore();
    },
    { pixel: false }
  );
  slashTexCache.set(colorHexNum, tex);
  return tex;
}

function makeMat(
  color: number,
  opts?: { emissive?: number; emissiveIntensity?: number; metalness?: number; roughness?: number; transparent?: boolean; opacity?: number }
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: opts?.emissive ?? 0x000000,
    emissiveIntensity: opts?.emissiveIntensity ?? 0,
    metalness: opts?.metalness ?? 0.28,
    roughness: opts?.roughness ?? 0.38,
    transparent: opts?.transparent ?? false,
    opacity: opts?.opacity ?? 1,
  });
}

function makeBox(
  w: number,
  h: number,
  d: number,
  color: number,
  opts?: { emissive?: number; emissiveIntensity?: number; metalness?: number; roughness?: number }
): THREE.Mesh {
  const mesh = new THREE.Mesh(unitBox, makeMat(color, opts));
  mesh.scale.set(w, h, d);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function makeSphere(
  rx: number,
  ry: number,
  rz: number,
  color: number,
  opts?: { emissive?: number; emissiveIntensity?: number; metalness?: number; roughness?: number }
): THREE.Mesh {
  const mesh = new THREE.Mesh(unitSphere, makeMat(color, opts));
  mesh.scale.set(rx * 2, ry * 2, rz * 2);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function makeCapsule(
  r: number,
  len: number,
  color: number,
  opts?: { emissive?: number; emissiveIntensity?: number; metalness?: number; roughness?: number }
): THREE.Mesh {
  const mesh = new THREE.Mesh(unitCapsule, makeMat(color, opts));
  mesh.scale.set(r * 2, len * 0.5, r * 2);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function makeCyl(
  rTop: number,
  rBot: number,
  h: number,
  color: number,
  opts?: { emissive?: number; emissiveIntensity?: number; metalness?: number; roughness?: number; openEnded?: boolean }
): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(rTop, rBot, h, 14, 1, opts?.openEnded ?? false);
  const mesh = new THREE.Mesh(geo, makeMat(color, opts));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function makeShadowDisc(radius: number): THREE.Mesh {
  const geo = new THREE.CircleGeometry(radius, 22);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x020617,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.03;
  return mesh;
}

// ==================== SCULPTED 3D WEAPON MODELS ====================
function buildBladeMesh(length: number, width: number, bladeColor: number, handleColor = 0x1e293b): THREE.Group {
  const g = new THREE.Group();
  const handle = makeCyl(0.055, 0.06, 0.36, handleColor);
  handle.rotation.x = Math.PI / 2;
  handle.position.set(0, 0, 0.12);

  const guard = makeCyl(0.16, 0.16, 0.05, 0xfacc15, { emissive: 0xca8a04, emissiveIntensity: 0.55, metalness: 0.75 });
  guard.rotation.x = Math.PI / 2;
  guard.position.set(0, 0, 0.31);

  const blade = makeBox(width, 0.055, length, 0xffffff, {
    emissive: bladeColor,
    emissiveIntensity: 1.45,
    metalness: 0.65,
    roughness: 0.15,
  });
  blade.position.set(0, 0, 0.33 + length * 0.45);

  const tip = new THREE.Mesh(unitCone, makeMat(0xffffff, { emissive: bladeColor, emissiveIntensity: 1.7 }));
  tip.scale.set(width * 1.15, 0.38, 0.06);
  tip.rotation.x = Math.PI / 2;
  tip.position.set(0, 0, 0.33 + length * 0.95);

  const edge = makeBox(width * 1.5, 0.025, length * 0.92, bladeColor, {
    emissive: bladeColor,
    emissiveIntensity: 1.2,
  });
  edge.position.set(0, 0, 0.34 + length * 0.45);

  g.add(handle, guard, blade, tip, edge);
  return g;
}

function buildPistolMesh(accentColor: number): THREE.Group {
  const g = new THREE.Group();
  const grip = makeCyl(0.055, 0.065, 0.28, 0x1e293b);
  grip.rotation.x = -0.22;
  grip.position.set(0, -0.1, 0.08);
  const cylinder = makeCyl(0.085, 0.085, 0.18, 0xfacc15, { emissive: 0xca8a04, emissiveIntensity: 0.45, metalness: 0.8 });
  cylinder.rotation.x = Math.PI / 2;
  cylinder.position.set(0, 0.05, 0.2);
  const barrel = makeCyl(0.055, 0.06, 0.56, 0xeab308, { emissive: 0xca8a04, emissiveIntensity: 0.35, metalness: 0.82 });
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.06, 0.48);
  const muzzle = makeSphere(0.075, 0.075, 0.075, accentColor, { emissive: accentColor, emissiveIntensity: 1.8 });
  muzzle.position.set(0, 0.06, 0.78);
  g.add(grip, cylinder, barrel, muzzle);
  return g;
}

export function attachWeaponToHeroRig(rig: ArticulatedHeroRig, weaponId: WeaponId): void {
  rig.leftWeaponMount.clear();
  rig.rightWeaponMount.clear();
  rig.droneOrbit.visible = weaponId === 'frost_drones';

  if (weaponId === 'chrono_twinblade') {
    rig.rightWeaponMount.add(buildBladeMesh(1.38, 0.11, 0x22d3ee));
    rig.leftWeaponMount.add(buildBladeMesh(1.24, 0.1, 0x38bdf8));
  } else if (weaponId === 'sakura_katana') {
    rig.rightWeaponMount.add(buildBladeMesh(2.0, 0.095, 0xf472b6, 0x881337));
    const sheath = makeCyl(0.055, 0.05, 1.38, 0x311022, { emissive: 0xf472b6, emissiveIntensity: 0.35 });
    sheath.rotation.x = Math.PI / 2;
    sheath.position.set(0, -0.04, 0.36);
    rig.leftWeaponMount.add(sheath);
  } else if (weaponId === 'gilded_pistols') {
    rig.rightWeaponMount.add(buildPistolMesh(0xfacc15));
    rig.leftWeaponMount.add(buildPistolMesh(0xfacc15));
  } else if (weaponId === 'cyber_whip') {
    const gaunt = makeCyl(0.11, 0.13, 0.34, 0x0f172a, { emissive: 0x34d399, emissiveIntensity: 0.9 });
    gaunt.rotation.x = Math.PI / 2;
    gaunt.position.set(0, 0, 0.18);
    const whipSeg = makeCyl(0.032, 0.048, 1.5, 0x34d399, { emissive: 0x10b981, emissiveIntensity: 1.6 });
    whipSeg.rotation.x = Math.PI / 2;
    whipSeg.position.set(0, 0, 0.98);
    rig.rightWeaponMount.add(gaunt, whipSeg);
    const holoRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.035, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0x34d399 })
    );
    holoRing.position.set(0, 0.04, 0.25);
    rig.leftWeaponMount.add(holoRing);
  } else if (weaponId === 'breaker_greatsword') {
    rig.rightWeaponMount.add(buildBladeMesh(2.25, 0.3, 0xf97316, 0x431407));
  } else if (weaponId === 'quantum_railgun') {
    const body = makeBox(0.16, 0.2, 1.48, 0x0f172a, { metalness: 0.8 });
    body.position.set(0, 0.05, 0.6);
    const coil1 = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.03, 8, 14),
      makeMat(0x38bdf8, { emissive: 0x22d3ee, emissiveIntensity: 1.6 })
    );
    coil1.position.set(0, 0.06, 0.72);
    const coil2 = coil1.clone();
    coil2.position.set(0, 0.06, 1.06);
    const core = makeCyl(0.04, 0.04, 1.55, 0x38bdf8, { emissive: 0x22d3ee, emissiveIntensity: 1.8 });
    core.rotation.x = Math.PI / 2;
    core.position.set(0, 0.06, 0.76);
    rig.rightWeaponMount.add(body, coil1, coil2, core);
  } else {
    const orbR = makeSphere(0.14, 0.14, 0.14, 0x818cf8, { emissive: 0x6366f1, emissiveIntensity: 1.6 });
    orbR.position.set(0, 0.05, 0.24);
    const orbL = orbR.clone();
    rig.rightWeaponMount.add(orbR);
    rig.leftWeaponMount.add(orbL);
  }
}

// ==================== VISIBLE 3D EQUIPPED ARMOR ON HERO MODEL ====================
export function attachArmorToHeroRig(
  rig: ArticulatedHeroRig,
  armorId: ArmorId | null,
  rarityColorNum = 0x38bdf8
): void {
  rig.armorContainer.clear();
  if (!armorId) return;

  const tint =
    armorId === 'aegis_plate'
      ? 0x38bdf8
      : armorId === 'chrono_cloak'
        ? 0xa855f7
        : armorId === 'lucky_jacket'
          ? 0xfacc15
          : 0xf97316;

  // Visible 3D Sculpted Shoulder Pauldrons!
  for (const side of [-1, 1]) {
    const pauldron = makeSphere(0.22, 0.17, 0.21, 0x1e293b, {
      emissive: tint,
      emissiveIntensity: 0.42,
      metalness: 0.72,
      roughness: 0.25,
    });
    pauldron.position.set(side * 0.48, 0.62, 0);
    const trim = new THREE.Mesh(
      new THREE.TorusGeometry(0.19, 0.032, 6, 14),
      new THREE.MeshBasicMaterial({ color: rarityColorNum })
    );
    trim.rotation.y = Math.PI / 2;
    trim.position.set(side * 0.51, 0.62, 0);
    rig.armorContainer.add(pauldron, trim);
  }

  // Visible 3D Armored Chest Energy Core!
  const chestCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.16, 0),
    makeMat(0xffffff, { emissive: tint, emissiveIntensity: 1.75, metalness: 0.5 })
  );
  chestCore.position.set(0, 0.48, 0.34);
  rig.armorContainer.add(chestCore);

  // Signature Back Visual per Armor Archetype!
  if (armorId === 'chrono_cloak') {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.56, 0.045, 8, 24),
      new THREE.MeshBasicMaterial({ color: rarityColorNum, transparent: true, opacity: 0.88 })
    );
    halo.position.set(0, 0.65, -0.34);
    rig.armorContainer.add(halo);
  } else if (armorId === 'aegis_plate') {
    for (const side of [-1, 1]) {
      const fin = makeBox(0.1, 0.62, 0.24, 0x0f172a, { emissive: tint, emissiveIntensity: 0.9, metalness: 0.8 });
      fin.position.set(side * 0.34, 0.68, -0.32);
      fin.rotation.z = side * -0.32;
      rig.armorContainer.add(fin);
    }
  } else if (armorId === 'lucky_jacket') {
    for (const side of [-1, 1]) {
      const wing = makeBox(0.45, 0.12, 0.06, 0xfacc15, { emissive: 0xfacc15, emissiveIntensity: 1.35 });
      wing.position.set(side * 0.46, 0.66, -0.32);
      wing.rotation.z = side * 0.38;
      rig.armorContainer.add(wing);
    }
  } else {
    // berserk_vest: dorsal glowing thruster blades
    for (const side of [-1, 1]) {
      const spike = new THREE.Mesh(
        unitCone,
        makeMat(0xf97316, { emissive: 0xf43f5e, emissiveIntensity: 1.5 })
      );
      spike.scale.set(0.24, 0.78, 0.24);
      spike.position.set(side * 0.38, 0.74, -0.3);
      spike.rotation.z = side * -0.52;
      spike.rotation.x = -0.3;
      rig.armorContainer.add(spike);
    }
  }
}

// ==================== NON-LEGO SCULPTED 3D CHIBI-ANIME HERO RIG ====================
export function createHeroVoxelRig(
  avatarId: AvatarId,
  weaponId: WeaponId,
  petId: PetId | null = null,
  armorId: ArmorId | null = null,
  armorRarityNum = 0x38bdf8,
  skinId: SkinId = 'default'
): ArticulatedHeroRig {
  const av = AVATARS.find((a) => a.id === avatarId) || AVATARS[0];
  const skin = getSkinById(skinId);
  const root = new THREE.Group();
  root.add(makeShadowDisc(0.86));

  const bodyYaw = new THREE.Group();
  root.add(bodyYaw);

  const palettes: Record<
    AvatarId,
    { hair: number; coat: number; inner: number; pants: number; boot: number; cape: number }
  > = {
    chrono: { hair: 0x1e293b, coat: 0x0f172a, inner: 0xf8fafc, pants: 0x1e293b, boot: 0x0284c7, cape: 0x06b6d4 },
    sakura: { hair: 0x881337, coat: 0xf472b6, inner: 0xfff1f2, pants: 0x1f1024, boot: 0xbe123c, cape: 0xfb7185 },
    gilded: { hair: 0xd97706, coat: 0x1e1b4b, inner: 0xfef9c3, pants: 0x0f172a, boot: 0xca8a04, cape: 0xfacc15 },
    hacker: { hair: 0x0f172a, coat: 0x064e3b, inner: 0x020617, pants: 0x0f172a, boot: 0x10b981, cape: 0x34d399 },
  };
  const pal = skin.palette ? { ...skin.palette } : palettes[avatarId];
  const effectiveAccent = skin.palette ? skin.palette.haloColor : av.accentColor;

  // Pelvis pivot
  const pelvis = new THREE.Group();
  pelvis.position.y = 0.66;
  bodyYaw.add(pelvis);

  // Smooth sculpted anime torso + jacket skirt!
  const torso = new THREE.Group();
  pelvis.add(torso);

  const jacket = makeCyl(0.24, 0.34, 0.68, pal.coat, { roughness: 0.42, metalness: 0.25 });
  jacket.position.y = 0.36;
  torso.add(jacket);

  const collar = makeCyl(0.27, 0.25, 0.14, pal.inner, { emissive: effectiveAccent, emissiveIntensity: 0.35 });
  collar.position.y = 0.68;
  torso.add(collar);

  const coatSkirt = makeCyl(0.32, 0.46, 0.32, pal.coat, { openEnded: true });
  coatSkirt.position.y = 0.08;
  torso.add(coatSkirt);

  const neonBelt = new THREE.Mesh(
    new THREE.TorusGeometry(0.33, 0.045, 8, 20),
    makeMat(effectiveAccent, { emissive: effectiveAccent, emissiveIntensity: 1.3 })
  );
  neonBelt.rotation.x = Math.PI / 2;
  neonBelt.position.y = 0.16;
  torso.add(neonBelt);

  const armorContainer = new THREE.Group();
  torso.add(armorContainer);

  // Sculpted flowing scarf / twin-tail cape!
  const capePivot = new THREE.Group();
  capePivot.position.set(0, 0.64, -0.24);
  const capeMain = makeCyl(0.18, 0.44, 0.78, pal.cape, {
    emissive: effectiveAccent,
    emissiveIntensity: 0.42,
    openEnded: true,
  });
  capeMain.position.set(0, -0.38, -0.06);
  capeMain.rotation.x = 0.22;
  capePivot.add(capeMain);
  torso.add(capePivot);

  // Smooth Rounded Chibi Anime Head (NO LEGO CUBE!)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.78, 0);
  torso.add(headPivot);

  const faceTex = getHeroFaceTexture(avatarId);
  const headSphereGeo = new THREE.SphereGeometry(0.46, 22, 18);
  const headMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.48, metalness: 0.05 });
  const headMesh = new THREE.Mesh(headSphereGeo, headMat);
  headMesh.position.y = 0.4;
  headMesh.scale.set(1.04, 0.96, 0.96);
  // Rotate sphere so u=0.5 faces local +Z!
  headMesh.rotation.y = -Math.PI / 2;
  headMesh.castShadow = true;
  headPivot.add(headMesh);

  // Sculpted 3D Hair Crown & Side Locks per Hero!
  const hairCrown = makeSphere(0.49, 0.32, 0.48, pal.hair, { roughness: 0.5 });
  hairCrown.position.set(0, 0.58, -0.04);
  headPivot.add(hairCrown);

  for (const side of [-1, 1]) {
    const sideLock = makeCapsule(0.11, 0.44, pal.hair, { roughness: 0.45 });
    sideLock.position.set(side * 0.4, 0.34, 0.14);
    sideLock.rotation.z = side * 0.18;
    headPivot.add(sideLock);
  }

  if (avatarId === 'sakura') {
    // High flowing Sakura Ponytail + glowing sakura hair ribbon!
    const pony = makeCapsule(0.16, 0.68, pal.hair, { emissive: effectiveAccent, emissiveIntensity: 0.35 });
    pony.position.set(0, 0.52, -0.52);
    pony.rotation.x = 0.42;
    const ribbon = makeSphere(0.14, 0.14, 0.08, 0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 1.2 });
    ribbon.position.set(0, 0.72, -0.4);
    headPivot.add(pony, ribbon);
  } else if (avatarId === 'gilded') {
    // Stylish Cyber-Cowboy Wide-Brim Hat!
    const brim = makeCyl(0.66, 0.68, 0.06, pal.coat, { metalness: 0.4 });
    brim.position.set(0, 0.78, 0.02);
    brim.rotation.x = -0.1;
    const hatTop = makeCyl(0.32, 0.42, 0.34, pal.coat, { metalness: 0.35 });
    hatTop.position.set(0, 0.96, 0);
    const band = makeCyl(0.43, 0.43, 0.08, effectiveAccent, { emissive: effectiveAccent, emissiveIntensity: 1.3 });
    band.position.set(0, 0.83, 0);
    headPivot.add(brim, hatTop, band);
  } else if (avatarId === 'hacker') {
    // Glowing Neon Cyber Headphones + Arc Band!
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(0.49, 0.055, 8, 22, Math.PI),
      makeMat(0x0f172a, { emissive: effectiveAccent, emissiveIntensity: 0.9 })
    );
    arc.position.set(0, 0.46, 0);
    headPivot.add(arc);
    for (const side of [-1, 1]) {
      const cup = makeCyl(0.16, 0.16, 0.12, effectiveAccent, { emissive: effectiveAccent, emissiveIntensity: 1.35 });
      cup.rotation.z = Math.PI / 2;
      cup.position.set(side * 0.5, 0.42, 0.02);
      headPivot.add(cup);
    }
  } else {
    // Chrono spiky energy hair tuft!
    for (let s = -1; s <= 1; s += 1) {
      const spike = new THREE.Mesh(unitCone, makeMat(effectiveAccent, { emissive: effectiveAccent, emissiveIntensity: 0.75 }));
      spike.scale.set(0.22, 0.36, 0.22);
      spike.position.set(s * 0.2, 0.88, 0.08);
      spike.rotation.z = -s * 0.32;
      headPivot.add(spike);
    }
  }

  // v8.0 Sculpted 3D Cosmetic Ornaments for Equipped Hero Skin!
  if (skin.palette && skin.palette.crownKind !== 'none') {
    const ck = skin.palette.crownKind;
    const hColor = skin.palette.haloColor;
    if (ck === 'heart') {
      // Sweet Cyber: glowing pink star halo + twin cute ribbon pearls
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.5, 0.045, 8, 24),
        makeMat(0xfef08a, { emissive: hColor, emissiveIntensity: 1.5 })
      );
      halo.rotation.x = Math.PI / 2 - 0.22;
      halo.position.set(0, 1.06, -0.06);
      headPivot.add(halo);
      for (const side of [-1, 1]) {
        const bow = makeSphere(0.14, 0.12, 0.09, hColor, { emissive: hColor, emissiveIntensity: 1.1 });
        bow.position.set(side * 0.28, 0.88, 0.16);
        headPivot.add(bow);
      }
    } else if (ck === 'wings') {
      // Golden Emperor Mecha: royal gold crown + radiant twin mecha wings
      const crown = new THREE.Mesh(
        new THREE.TorusGeometry(0.36, 0.055, 8, 16),
        makeMat(0xfacc15, { emissive: 0xfde047, emissiveIntensity: 1.55, metalness: 0.85 })
      );
      crown.rotation.x = Math.PI / 2;
      crown.position.set(0, 1.02, 0);
      headPivot.add(crown);
      for (const side of [-1, 1]) {
        const wing1 = makeBox(0.85, 0.14, 0.08, 0xfacc15, { emissive: 0xfde047, emissiveIntensity: 1.45 });
        wing1.position.set(side * 0.62, 0.64, -0.34);
        wing1.rotation.z = side * 0.36;
        wing1.rotation.y = -side * 0.24;
        const wing2 = makeBox(0.62, 0.11, 0.07, 0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 1.25 });
        wing2.position.set(side * 0.54, 0.42, -0.34);
        wing2.rotation.z = side * 0.14;
        torso.add(wing1, wing2);
      }
    } else if (ck === 'oni_horns') {
      // Crimson Oni Ronin: glowing crimson horns + fiery samurai back ring
      for (const side of [-1, 1]) {
        const horn = new THREE.Mesh(unitCone, makeMat(0xef4444, { emissive: 0xfb7185, emissiveIntensity: 1.5 }));
        horn.scale.set(0.14, 0.44, 0.14);
        horn.position.set(side * 0.26, 0.96, 0.18);
        horn.rotation.z = -side * 0.35;
        horn.rotation.x = 0.25;
        headPivot.add(horn);
      }
      const backRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.05, 8, 24),
        makeMat(0xef4444, { emissive: 0xf97316, emissiveIntensity: 1.5 })
      );
      backRing.position.set(0, 0.66, -0.38);
      torso.add(backRing);
    } else if (ck === 'star_crown') {
      // Starlight Void: floating tilted starlight ring + 4 orbiting diamond stars
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.64, 0.04, 8, 28),
        makeMat(0xc084fc, { emissive: 0xe879f9, emissiveIntensity: 1.5 })
      );
      ring.rotation.x = Math.PI / 2 - 0.18;
      ring.position.set(0, 1.06, 0);
      headPivot.add(ring);
      for (let i = 0; i < 4; i += 1) {
        const a = (i / 4) * Math.PI * 2;
        const star = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.1, 0),
          makeMat(0xfef08a, { emissive: 0xd8b4fe, emissiveIntensity: 1.6 })
        );
        star.position.set(Math.cos(a) * 0.64, 1.06, Math.sin(a) * 0.64);
        headPivot.add(star);
      }
    } else if (ck === 'visor') {
      // Emerald Matrix: sleek glowing cyber visor across forehead + neon shoulder blades
      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.16, 0.24),
        new THREE.MeshStandardMaterial({
          color: 0x34d399,
          emissive: 0x34d399,
          emissiveIntensity: 1.6,
          roughness: 0.2,
          metalness: 0.5,
          transparent: true,
          opacity: 0.82,
        })
      );
      visor.position.set(0, 0.44, 0.4);
      headPivot.add(visor);
    }
  }

  // Smooth Articulated Capsule Arms + Hands + Weapon Mounts!
  const makeArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.42, 0.62, 0);
    const shoulderCap = makeSphere(0.13, 0.13, 0.13, pal.coat);
    const sleeve = makeCapsule(0.095, 0.42, pal.coat);
    sleeve.position.y = -0.22;
    const glove = makeSphere(0.1, 0.1, 0.1, effectiveAccent, { emissive: effectiveAccent, emissiveIntensity: 0.55 });
    glove.position.y = -0.46;
    const mount = new THREE.Group();
    mount.position.set(0, -0.46, 0.1);
    shoulder.add(shoulderCap, sleeve, glove, mount);
    torso.add(shoulder);
    return { shoulder, mount };
  };
  const left = makeArm(-1);
  const right = makeArm(1);

  // Smooth Articulated Capsule Legs + Stylized Anime Combat Boots!
  const makeLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.19, 0.02, 0);
    const thigh = makeCapsule(0.105, 0.38, pal.pants);
    thigh.position.y = -0.24;
    const boot = makeCyl(0.11, 0.14, 0.24, pal.boot, { emissive: effectiveAccent, emissiveIntensity: 0.35 });
    boot.position.set(0, -0.5, 0.04);
    const sole = makeSphere(0.13, 0.06, 0.18, effectiveAccent, { emissive: effectiveAccent, emissiveIntensity: 0.8 });
    sole.position.set(0, -0.61, 0.06);
    hip.add(thigh, boot, sole);
    pelvis.add(hip);
    return hip;
  };
  const leftHip = makeLeg(-1);
  const rightHip = makeLeg(1);

  // Hero Accent Ground Ring
  const heroRing = new THREE.Mesh(
    new THREE.RingGeometry(0.76, 0.94, 32),
    new THREE.MeshBasicMaterial({ color: effectiveAccent, side: THREE.DoubleSide, transparent: true, opacity: 0.88 })
  );
  heroRing.rotation.x = -Math.PI / 2;
  heroRing.position.y = 0.04;
  root.add(heroRing);

  // Time Stop Clockwork Halo + Unfreeze Charge Ring
  const clockHalo = new THREE.Group();
  clockHalo.position.y = 0.08;
  const ringMesh = new THREE.Mesh(
    new THREE.RingGeometry(1.5, 1.72, 32),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.86 })
  );
  ringMesh.rotation.x = -Math.PI / 2;
  clockHalo.add(ringMesh);
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    const tick = makeBox(0.08, 0.04, 0.26, 0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 1.3 });
    tick.castShadow = false;
    tick.position.set(Math.cos(a) * 1.62, 0.02, Math.sin(a) * 1.62);
    tick.rotation.y = -a + Math.PI / 2;
    clockHalo.add(tick);
  }
  clockHalo.visible = false;
  root.add(clockHalo);

  const unfreezeChargeRing = new THREE.Mesh(
    new THREE.RingGeometry(1.75, 2.02, 32),
    new THREE.MeshBasicMaterial({ color: av.accentColor, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
  );
  unfreezeChargeRing.rotation.x = -Math.PI / 2;
  unfreezeChargeRing.position.y = 0.09;
  unfreezeChargeRing.visible = false;
  root.add(unfreezeChargeRing);

  // Orbiting 3D Weapon Drones
  const droneOrbit = new THREE.Group();
  droneOrbit.position.y = 1.45;
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2;
    const drone = makeSphere(0.2, 0.16, 0.22, 0x818cf8, { emissive: 0x6366f1, emissiveIntensity: 1.1 });
    drone.position.set(Math.cos(a) * 1.85, 0, Math.sin(a) * 1.85);
    droneOrbit.add(drone);
  }
  droneOrbit.visible = weaponId === 'frost_drones';
  root.add(droneOrbit);

  const swordOrbit = new THREE.Group();
  swordOrbit.position.y = 1.15;
  root.add(swordOrbit);

  const aegisOrbit = new THREE.Group();
  aegisOrbit.position.y = 1.1;
  root.add(aegisOrbit);

  // Sleek Hexagonal Floor Guard Ring (never blocks hero face!)
  const guardHexRing = new THREE.Mesh(
    new THREE.RingGeometry(1.06, 1.19, 6),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    })
  );
  guardHexRing.rotation.x = -Math.PI / 2;
  guardHexRing.position.y = 0.055;
  root.add(guardHexRing);

  // Brief impact energy shield flash (ONLY visible for 0.26s when blocking a hit!)
  const shieldFlash = new THREE.Mesh(
    new THREE.SphereGeometry(1.42, 16, 12),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  shieldFlash.position.y = 1.15;
  shieldFlash.visible = false;
  root.add(shieldFlash);

  // Bright, unmistakable 3D Objective Guidance Chevron orbiting hero's feet!
  const guideArrow = new THREE.Group();
  guideArrow.position.y = 0.16;
  const guideArrowMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  });
  const chevron = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.74, 4), guideArrowMat);
  chevron.rotation.x = Math.PI / 2;
  chevron.scale.set(1, 1, 0.4);
  chevron.position.set(0, 0, 1.9);
  guideArrow.add(chevron);
  root.add(guideArrow);

  const petContainer = new THREE.Group();
  petContainer.position.set(-1.55, 1.55, -0.9);
  if (petId) petContainer.add(createPetVoxelMesh(petId));
  root.add(petContainer);

  const rig: ArticulatedHeroRig = {
    root,
    bodyYaw,
    pelvis,
    torso,
    headPivot,
    capePivot,
    leftShoulder: left.shoulder,
    rightShoulder: right.shoulder,
    leftWeaponMount: left.mount,
    rightWeaponMount: right.mount,
    armorContainer,
    leftHip,
    rightHip,
    clockHalo,
    unfreezeChargeRing,
    droneOrbit,
    swordOrbit,
    aegisOrbit,
    guardHexRing,
    shieldFlash,
    guideArrow,
    guideArrowMat,
    petContainer,
    accentColor: av.accentColor,
  };

  attachWeaponToHeroRig(rig, weaponId);
  attachArmorToHeroRig(rig, armorId, armorRarityNum);
  return rig;
}

// Sculpted Holographic Afterimage Silhouette
export function createHeroAfterimageMesh(colorHex: number, opacity = 0.56): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const head = new THREE.Mesh(unitSphere, mat);
  head.scale.set(0.84, 0.8, 0.8);
  head.position.y = 1.82;
  const torso = new THREE.Mesh(unitCapsule, mat);
  torso.scale.set(0.56, 0.48, 0.44);
  torso.position.y = 1.08;
  const legL = new THREE.Mesh(unitCapsule, mat);
  legL.scale.set(0.22, 0.34, 0.22);
  legL.position.set(-0.2, 0.38, 0.12);
  legL.rotation.x = 0.35;
  const legR = new THREE.Mesh(unitCapsule, mat);
  legR.scale.set(0.22, 0.34, 0.22);
  legR.position.set(0.2, 0.38, -0.12);
  legR.rotation.x = -0.35;
  g.add(head, torso, legL, legR);
  return g;
}

// ==================== 3D SKILL & CLASS MECHANIC VFX PREFABS ====================
export function createSlashMarkMesh(colorNum: number): THREE.Group {
  const g = new THREE.Group();
  const mat1 = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mat2 = new THREE.MeshBasicMaterial({
    color: colorNum,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const bar1 = new THREE.Mesh(unitBox, mat1);
  bar1.scale.set(2.2, 0.08, 0.08);
  bar1.rotation.z = 0.68;
  const glow1 = new THREE.Mesh(unitBox, mat2);
  glow1.scale.set(2.4, 0.2, 0.12);
  glow1.rotation.z = 0.68;
  const bar2 = new THREE.Mesh(unitBox, mat1);
  bar2.scale.set(2.0, 0.07, 0.07);
  bar2.rotation.z = -0.68;
  const glow2 = new THREE.Mesh(unitBox, mat2);
  glow2.scale.set(2.2, 0.18, 0.12);
  glow2.rotation.z = -0.68;
  g.add(glow1, bar1, glow2, bar2);
  return g;
}

export function createGroundScarMesh(colorNum: number, radius: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 20),
    new THREE.MeshBasicMaterial({
      color: colorNum,
      transparent: true,
      opacity: 0.4,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.045;
  return m;
}

export function createRicochetCoinMesh(): THREE.Group {
  const g = new THREE.Group();
  const coin = makeCyl(0.32, 0.32, 0.09, 0xfacc15, { emissive: 0xfacc15, emissiveIntensity: 1.6, metalness: 0.9 });
  coin.rotation.x = Math.PI / 2;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.45, 0.04, 8, 18),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.85 })
  );
  g.add(coin, ring);
  return g;
}

export function createStasisAnchorMesh(colorNum: number): THREE.Group {
  const g = new THREE.Group();
  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.42, 0),
    makeMat(0xffffff, { emissive: colorNum, emissiveIntensity: 1.8 })
  );
  core.position.y = 1.1;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 1.0, 24),
    new THREE.MeshBasicMaterial({ color: colorNum, side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  g.add(core, ring);
  return g;
}

export function createSecurityNodeMesh(accentNum = 0xfb923c): THREE.Group {
  const g = new THREE.Group();
  const base = makeCyl(1.15, 1.35, 0.36, 0x1e293b, { metalness: 0.7 });
  base.position.y = 0.18;
  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.82, 0),
    makeMat(accentNum, { emissive: accentNum, emissiveIntensity: 1.35, metalness: 0.35 })
  );
  crystal.position.y = 1.75;
  crystal.name = 'nodeCrystal';
  const orbitRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.18, 0.07, 8, 22),
    makeMat(0xfacc15, { emissive: 0xfacc15, emissiveIntensity: 1.2 })
  );
  orbitRing.position.y = 1.75;
  orbitRing.rotation.x = 0.5;
  orbitRing.name = 'nodeRing';
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.38, 6.2, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: accentNum, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })
  );
  beam.position.y = 3.1;
  g.add(base, crystal, orbitRing, beam);
  return g;
}

export function createBossBarrierMesh(w: number, d: number, colorNum: number): THREE.Group {
  const g = new THREE.Group();
  const span = Math.max(w, d);
  const horizontal = w >= d;
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(horizontal ? span : 0.4, 3.0, horizontal ? 0.4 : span),
    new THREE.MeshBasicMaterial({
      color: colorNum,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  wall.position.y = 1.5;
  g.add(wall);
  for (let i = 0; i < 3; i += 1) {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(horizontal ? span : 0.22, 0.14, horizontal ? 0.22 : span),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    bar.position.y = 0.55 + i * 0.95;
    g.add(bar);
  }
  return g;
}

export function createPhantomSwordMesh(colorNum: number): THREE.Group {
  const g = new THREE.Group();
  const blade = makeBox(0.14, 0.06, 1.48, 0xffffff, { emissive: colorNum, emissiveIntensity: 1.7 });
  blade.castShadow = false;
  const aura = makeBox(0.24, 0.035, 1.6, colorNum, { emissive: colorNum, emissiveIntensity: 1.2 });
  aura.castShadow = false;
  const hilt = makeBox(0.32, 0.08, 0.1, 0xfacc15, { emissive: 0xfacc15, emissiveIntensity: 1.0 });
  hilt.position.z = -0.68;
  hilt.castShadow = false;
  g.add(blade, aura, hilt);
  return g;
}

export function createAegisShieldMesh(): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.46, 0.12, 6),
    makeMat(0x38bdf8, { emissive: 0x22d3ee, emissiveIntensity: 1.3 })
  );
  m.rotation.x = Math.PI / 2;
  m.castShadow = false;
  return m;
}

export function createMissileMesh(): THREE.Group {
  const g = new THREE.Group();
  const body = makeCyl(0.1, 0.11, 0.68, 0xf8fafc, { emissive: 0xf97316, emissiveIntensity: 0.4 });
  body.rotation.x = Math.PI / 2;
  const tip = new THREE.Mesh(unitCone, makeMat(0xef4444, { emissive: 0xef4444, emissiveIntensity: 1.4 }));
  tip.scale.set(0.22, 0.28, 0.22);
  tip.rotation.x = Math.PI / 2;
  tip.position.z = 0.46;
  const flame = makeSphere(0.11, 0.11, 0.2, 0xfacc15, { emissive: 0xfacc15, emissiveIntensity: 1.8 });
  flame.position.z = -0.44;
  g.add(body, tip, flame);
  return g;
}

export function createBlackHoleMesh(): THREE.Group {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.82, 16, 12), new THREE.MeshBasicMaterial({ color: 0x05020d }));
  core.position.y = 1.05;
  const ring1 = new THREE.Mesh(
    new THREE.RingGeometry(1.05, 2.05, 32),
    new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  ring1.rotation.x = -Math.PI / 2;
  ring1.position.y = 0.16;
  const ring2 = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.45, 28),
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  ring2.rotation.x = -Math.PI / 2.5;
  ring2.position.y = 1.05;
  g.add(core, ring1, ring2);
  return g;
}

export function createMeteorMesh(): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.78, 0),
    makeMat(0xf97316, { emissive: 0xfacc15, emissiveIntensity: 1.5, roughness: 0.3 })
  );
}

export function createBreakableCrateMesh(): THREE.Group {
  const g = new THREE.Group();
  const box = makeCyl(0.58, 0.64, 1.05, 0x1e293b, { metalness: 0.6 });
  box.position.y = 0.52;
  const glowBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.62, 0.07, 8, 16),
    makeMat(0x22d3ee, { emissive: 0x22d3ee, emissiveIntensity: 1.25 })
  );
  glowBand.rotation.x = Math.PI / 2;
  glowBand.position.y = 0.58;
  const cap = makeSphere(0.32, 0.14, 0.32, 0xfacc15, { emissive: 0xeab308, emissiveIntensity: 0.95 });
  cap.position.y = 1.1;
  g.add(box, glowBand, cap);
  return g;
}

// Sculpted Distinct 3D Companion Pets!
export function createPetVoxelMesh(petId: PetId): THREE.Group {
  const spec = PETS[petId];
  const g = new THREE.Group();
  if (petId === 'magnet_cat') {
    const head = makeSphere(0.3, 0.27, 0.28, 0x1e293b, { emissive: spec.color, emissiveIntensity: 0.35 });
    const earL = new THREE.Mesh(unitCone, makeMat(spec.color, { emissive: spec.color, emissiveIntensity: 1.2 }));
    earL.scale.set(0.16, 0.28, 0.14);
    earL.position.set(-0.18, 0.28, 0);
    earL.rotation.z = 0.28;
    const earR = earL.clone();
    earR.position.x = 0.18;
    earR.rotation.z = -0.28;
    const eye = makeSphere(0.16, 0.08, 0.08, spec.color, { emissive: spec.color, emissiveIntensity: 1.7 });
    eye.position.set(0, 0.02, 0.25);
    g.add(head, earL, earR, eye);
  } else if (petId === 'chrono_owl') {
    const body = makeSphere(0.28, 0.32, 0.25, 0x312e81, { emissive: spec.color, emissiveIntensity: 0.4 });
    const wingL = makeBox(0.36, 0.08, 0.18, spec.color, { emissive: spec.color, emissiveIntensity: 1.2 });
    wingL.position.set(-0.36, 0.05, 0);
    wingL.rotation.z = 0.35;
    const wingR = wingL.clone();
    wingR.position.x = 0.36;
    wingR.rotation.z = -0.35;
    const eyeL = makeSphere(0.08, 0.08, 0.06, 0xfacc15, { emissive: 0xfacc15, emissiveIntensity: 1.6 });
    eyeL.position.set(-0.1, 0.08, 0.23);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.1;
    g.add(body, wingL, wingR, eyeL, eyeR);
  } else {
    // turret_drone / bounty_bot
    const body = makeSphere(0.28, 0.26, 0.28, 0x1e293b, { emissive: spec.color, emissiveIntensity: 0.4, metalness: 0.7 });
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.38, 0.035, 8, 18),
      new THREE.MeshBasicMaterial({ color: spec.color })
    );
    halo.rotation.x = Math.PI / 2;
    const eye = makeSphere(0.14, 0.14, 0.08, spec.color, { emissive: spec.color, emissiveIntensity: 1.8 });
    eye.position.set(0, 0.02, 0.26);
    g.add(body, halo, eye);
  }
  return g;
}

// ==================== 10 DISTINCT ENEMY MODELS + 4 UNIQUE FLOOR BOSSES ====================
export function createEnemyVoxelRig(kind: EnemyKind, bossId: BossArchetypeId = 'arbiter'): VoxelEnemyRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const materials: THREE.MeshStandardMaterial[] = [];
  const baseColors: number[] = [];

  const track = (mesh: THREE.Mesh, color: number) => {
    const mat = mesh.material as THREE.MeshStandardMaterial;
    materials.push(mat);
    baseColors.push(color);
    return mesh;
  };

  const addBox = (
    w: number,
    h: number,
    d: number,
    color: number,
    x: number,
    y: number,
    z: number,
    emissive = 0x000000,
    emissiveIntensity = 0
  ) => {
    const m = makeBox(w, h, d, color, { emissive, emissiveIntensity });
    m.position.set(x, y, z);
    body.add(m);
    return track(m, color);
  };

  const addSphere = (
    rx: number,
    ry: number,
    rz: number,
    color: number,
    x: number,
    y: number,
    z: number,
    emissive = 0x000000,
    emissiveIntensity = 0
  ) => {
    const m = makeSphere(rx, ry, rz, color, { emissive, emissiveIntensity });
    m.position.set(x, y, z);
    body.add(m);
    return track(m, color);
  };

  const addCyl = (
    rt: number,
    rb: number,
    h: number,
    color: number,
    x: number,
    y: number,
    z: number,
    emissive = 0x000000,
    emissiveIntensity = 0
  ) => {
    const m = makeCyl(rt, rb, h, color, { emissive, emissiveIntensity });
    m.position.set(x, y, z);
    body.add(m);
    return track(m, color);
  };

  let leftLimb: THREE.Object3D = new THREE.Group();
  let rightLimb: THREE.Object3D = new THREE.Group();
  let frontShield: THREE.Object3D | null = null;
  let rimRadius = 0.9;
  let rimColor = 0xf43f5e;

  if (kind === 'striker') {
    rimRadius = 0.84;
    rimColor = 0xf43f5e;
    root.add(makeShadowDisc(0.74));
    leftLimb = addCyl(0.11, 0.12, 0.5, 0x334155, -0.24, 0.25, 0);
    rightLimb = addCyl(0.11, 0.12, 0.5, 0x334155, 0.24, 0.25, 0);
    addSphere(0.46, 0.42, 0.44, 0xe11d48, 0, 0.96, 0, 0x881337, 0.35);
    addBox(0.56, 0.2, 0.18, 0xfef08a, 0, 1.04, 0.4, 0xfacc15, 1.35);
  } else if (kind === 'vanguard') {
    // Shielded Vanguard: Prominent Glowing Hexagonal Energy Shield in Front!
    rimRadius = 1.15;
    rimColor = 0x38bdf8;
    root.add(makeShadowDisc(1.05));
    leftLimb = addCyl(0.17, 0.19, 0.62, 0x1e293b, -0.34, 0.31, 0);
    rightLimb = addCyl(0.17, 0.19, 0.62, 0x1e293b, 0.34, 0.31, 0);
    addCyl(0.52, 0.58, 1.05, 0x1e3a8a, 0, 1.12, 0, 0x1d4ed8, 0.35);
    addSphere(0.38, 0.34, 0.36, 0x0f172a, 0, 1.82, 0);
    addBox(0.46, 0.16, 0.16, 0x38bdf8, 0, 1.82, 0.32, 0x22d3ee, 1.5);

    const shGroup = new THREE.Group();
    const shieldHex = new THREE.Mesh(
      new THREE.CylinderGeometry(1.05, 1.05, 0.14, 6),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.58,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    shieldHex.rotation.x = Math.PI / 2;
    const shieldBorder = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.1, 6),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe, side: THREE.DoubleSide })
    );
    shieldBorder.position.z = 0.08;
    shGroup.add(shieldHex, shieldBorder);
    shGroup.position.set(0, 1.18, 0.92);
    body.add(shGroup);
    frontShield = shGroup;
  } else if (kind === 'assassin') {
    rimRadius = 0.85;
    rimColor = 0xc084fc;
    root.add(makeShadowDisc(0.75));
    leftLimb = addCyl(0.09, 0.1, 0.56, 0x1e1b4b, -0.22, 0.28, 0);
    rightLimb = addCyl(0.09, 0.1, 0.56, 0x1e1b4b, 0.22, 0.28, 0);
    addCyl(0.28, 0.38, 0.85, 0x3b0764, 0, 0.96, 0, 0x7e22ce, 0.45);
    addSphere(0.32, 0.3, 0.32, 0x0f172a, 0, 1.58, 0);
    addBox(0.38, 0.12, 0.14, 0xf43f5e, 0, 1.58, 0.28, 0xf43f5e, 1.7);
    addBox(0.08, 0.08, 1.25, 0xe879f9, 0.44, 0.95, 0.55, 0xe879f9, 1.5);
    addBox(0.08, 0.08, 1.25, 0xe879f9, -0.44, 0.95, 0.55, 0xe879f9, 1.5);
  } else if (kind === 'prism') {
    // Floating Crystalline Laser Obelisk Turret
    rimRadius = 1.02;
    rimColor = 0x22d3ee;
    root.add(makeShadowDisc(0.88));
    const obelisk = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.68, 0),
      makeMat(0x0284c7, { emissive: 0x22d3ee, emissiveIntensity: 1.1, metalness: 0.7 })
    );
    obelisk.scale.set(0.85, 1.65, 0.85);
    obelisk.position.y = 1.48;
    body.add(obelisk);
    track(obelisk, 0x0284c7);
    leftLimb = addBox(0.18, 0.18, 0.8, 0x38bdf8, -0.65, 1.48, 0, 0x22d3ee, 1.2);
    rightLimb = addBox(0.18, 0.18, 0.8, 0x38bdf8, 0.65, 1.48, 0, 0x22d3ee, 1.2);
  } else if (kind === 'leech') {
    // Time-Leech Siphon Drone
    rimRadius = 0.95;
    rimColor = 0xe879f9;
    root.add(makeShadowDisc(0.8));
    addSphere(0.55, 0.42, 0.55, 0x581c87, 0, 1.55, 0, 0x9333ea, 0.65);
    addSphere(0.28, 0.28, 0.24, 0xfacc15, 0, 1.55, 0.46, 0xfacc15, 1.7);
    leftLimb = addCyl(0.08, 0.04, 0.85, 0xe879f9, -0.32, 0.95, 0, 0xe879f9, 1.1);
    rightLimb = addCyl(0.08, 0.04, 0.85, 0xe879f9, 0.32, 0.95, 0, 0xe879f9, 1.1);
  } else if (kind === 'splitter') {
    // Unstable Plasma Splitter Core
    rimRadius = 1.05;
    rimColor = 0xf97316;
    root.add(makeShadowDisc(0.92));
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.68, 0),
      makeMat(0xea580c, { emissive: 0xf97316, emissiveIntensity: 0.95 })
    );
    core.position.y = 1.25;
    body.add(core);
    track(core, 0xea580c);
    leftLimb = addSphere(0.24, 0.24, 0.24, 0xfacc15, -0.68, 1.25, 0, 0xfacc15, 1.4);
    rightLimb = addSphere(0.24, 0.24, 0.24, 0xfacc15, 0.68, 1.25, 0, 0xfacc15, 1.4);
  } else if (kind === 'crusher') {
    rimRadius = 1.32;
    rimColor = 0xf97316;
    root.add(makeShadowDisc(1.2));
    leftLimb = addCyl(0.22, 0.24, 0.68, 0x431407, -0.46, 0.34, 0);
    rightLimb = addCyl(0.22, 0.24, 0.68, 0x431407, 0.46, 0.34, 0);
    addCyl(0.75, 0.82, 1.18, 0xea580c, 0, 1.24, 0, 0x9a3412, 0.35);
    addSphere(0.46, 0.4, 0.42, 0x1e293b, 0, 2.02, 0);
    addBox(0.68, 0.22, 0.2, 0xfacc15, 0, 2.04, 0.38, 0xfacc15, 1.4);
  } else if (kind === 'sniper') {
    rimRadius = 0.94;
    rimColor = 0xa855f7;
    root.add(makeShadowDisc(0.84));
    leftLimb = addCyl(0.12, 0.13, 0.56, 0x312e81, -0.26, 0.28, 0);
    rightLimb = addCyl(0.12, 0.13, 0.56, 0x312e81, 0.26, 0.28, 0);
    addCyl(0.36, 0.44, 0.92, 0x9333ea, 0, 1.04, 0, 0x6b21a8, 0.35);
    addSphere(0.26, 0.24, 0.24, 0x38bdf8, 0, 1.48, 0.26, 0x22d3ee, 1.45);
    addCyl(0.08, 0.08, 1.45, 0x0f172a, 0.46, 1.04, 0.62);
  } else if (kind === 'carrier') {
    rimRadius = 1.15;
    rimColor = 0xec4899;
    root.add(makeShadowDisc(1.05));
    leftLimb = addSphere(0.22, 0.22, 0.55, 0x7e22ce, -0.82, 1.45, 0, 0x9333ea, 0.6);
    rightLimb = addSphere(0.22, 0.22, 0.55, 0x7e22ce, 0.82, 1.45, 0, 0x9333ea, 0.6);
    addSphere(0.7, 0.46, 0.64, 0x4c1d95, 0, 1.48, 0);
    addSphere(0.34, 0.34, 0.34, 0xf472b6, 0, 1.54, 0.48, 0xec4899, 1.5);
  } else if (kind === 'goldbot') {
    rimRadius = 1.1;
    rimColor = 0xfacc15;
    root.add(makeShadowDisc(1.0));
    leftLimb = addCyl(0.14, 0.16, 0.52, 0x78350f, -0.32, 0.26, 0);
    rightLimb = addCyl(0.14, 0.16, 0.52, 0x78350f, 0.32, 0.26, 0);
    addSphere(0.62, 0.54, 0.56, 0xeab308, 0, 1.06, 0, 0xca8a04, 0.55);
    addBox(0.58, 0.28, 0.18, 0x34d399, 0, 1.16, 0.52, 0x10b981, 1.5);
    addSphere(0.28, 0.24, 0.28, 0xfef08a, 0, 1.78, 0, 0xfacc15, 1.3);
  } else {
    // 4 DISTINCT FLOOR BOSS SILHOUETTES!
    const bSpec = BOSS_SPECS[bossId] || BOSS_SPECS.arbiter;
    rimRadius = 2.35;
    rimColor = bSpec.accentNum;
    root.add(makeShadowDisc(2.2));

    if (bossId === 'onikiri') {
      // Crimson-Pink Horned Samurai Demon Mech with Twin Odachi!
      leftLimb = addCyl(0.32, 0.36, 1.1, 0x3b0764, -0.72, 0.55, 0);
      rightLimb = addCyl(0.32, 0.36, 1.1, 0x3b0764, 0.72, 0.55, 0);
      addCyl(0.95, 1.18, 1.85, 0x881337, 0, 1.92, 0, 0xbe123c, 0.45);
      addSphere(0.68, 0.62, 0.65, 0x0f172a, 0, 3.25, 0);
      addBox(0.86, 0.26, 0.24, 0xf472b6, 0, 3.25, 0.58, 0xf472b6, 1.8);
      // Giant Golden Samurai Crescent Horns
      addBox(0.22, 1.15, 0.2, 0xfacc15, -0.66, 3.85, 0.1, 0xfacc15, 1.2);
      addBox(0.22, 1.15, 0.2, 0xfacc15, 0.66, 3.85, 0.1, 0xfacc15, 1.2);
      // Twin Giant Glowing Pink Odachi Blades
      addBox(0.18, 0.14, 3.4, 0xf472b6, 1.48, 1.95, 1.25, 0xf472b6, 1.65);
      addBox(0.18, 0.14, 3.4, 0xfacc15, -1.48, 1.95, 1.25, 0xfacc15, 1.5);
    } else if (bossId === 'titan') {
      // Heavy Cyan-Steel Storm Juggernaut WITH Massive Frontal Energy Barrier!
      leftLimb = addCyl(0.42, 0.46, 1.15, 0x0f172a, -0.88, 0.58, 0);
      rightLimb = addCyl(0.42, 0.46, 1.15, 0x0f172a, 0.88, 0.58, 0);
      addCyl(1.3, 1.42, 2.05, 0x1e3a8a, 0, 2.05, 0, 0x0284c7, 0.45);
      addSphere(0.74, 0.62, 0.68, 0x0f172a, 0, 3.42, 0);
      addBox(0.92, 0.3, 0.26, 0x38bdf8, 0, 3.42, 0.62, 0x22d3ee, 1.8);
      // Giant Shoulder Mortars
      addCyl(0.36, 0.4, 1.6, 0x334155, -1.6, 2.95, 0.2, 0x38bdf8, 0.6);
      addCyl(0.36, 0.4, 1.6, 0x334155, 1.6, 2.95, 0.2, 0x38bdf8, 0.6);

      const shGroup = new THREE.Group();
      const bigHex = new THREE.Mesh(
        new THREE.CylinderGeometry(1.95, 1.95, 0.22, 6),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.55,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      bigHex.rotation.x = Math.PI / 2;
      const border = new THREE.Mesh(
        new THREE.RingGeometry(1.82, 2.04, 6),
        new THREE.MeshBasicMaterial({ color: 0xe0f2fe, side: THREE.DoubleSide })
      );
      border.position.z = 0.12;
      shGroup.add(bigHex, border);
      shGroup.position.set(0, 2.0, 1.75);
      body.add(shGroup);
      frontShield = shGroup;
    } else if (bossId === 'omega') {
      // Hovering Hexagonal Void Mothership!
      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.35, 0),
        makeMat(0x581c87, { emissive: 0xc084fc, emissiveIntensity: 0.95 })
      );
      core.position.y = 2.4;
      body.add(core);
      track(core, 0x581c87);
      const outerRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.15, 0.22, 8, 6),
        makeMat(0x1e1b4b, { emissive: 0xe879f9, emissiveIntensity: 0.85, metalness: 0.8 })
      );
      outerRing.rotation.x = Math.PI / 2;
      outerRing.position.y = 2.4;
      body.add(outerRing);
      track(outerRing, 0x1e1b4b);
      addSphere(0.62, 0.62, 0.4, 0xfacc15, 0, 2.4, 1.12, 0xfacc15, 1.85);
      leftLimb = addSphere(0.42, 0.42, 0.42, 0xe879f9, -1.95, 2.4, 0, 0xe879f9, 1.3);
      rightLimb = addSphere(0.42, 0.42, 0.42, 0xe879f9, 1.95, 2.4, 0, 0xe879f9, 1.3);
    } else {
      // arbiter: Classic Judgement Mech upgraded with smooth sculpted armor!
      leftLimb = addCyl(0.36, 0.4, 1.1, 0x1e1b4b, -0.8, 0.55, 0);
      rightLimb = addCyl(0.36, 0.4, 1.1, 0x1e1b4b, 0.8, 0.55, 0);
      addCyl(1.15, 1.28, 1.95, 0x9f1239, 0, 2.0, 0, 0x881337, 0.35);
      addCyl(1.42, 1.32, 0.54, 0xfacc15, 0, 2.9, 0, 0xd97706, 0.65);
      addSphere(0.64, 0.58, 0.62, 0x0f172a, 0, 3.52, 0);
      addSphere(0.54, 0.42, 0.22, 0x38bdf8, 0, 2.1, 1.15, 0x22d3ee, 1.65);
      addBox(0.32, 0.34, 2.45, 0xfb7185, 1.55, 1.95, 0.9, 0xe11d48, 1.0);
      addBox(0.32, 0.34, 2.45, 0xfb7185, -1.55, 1.95, 0.9, 0xe11d48, 1.0);
    }
  }

  const rimHalo = new THREE.Mesh(
    new THREE.RingGeometry(rimRadius - 0.12, rimRadius, 24),
    new THREE.MeshBasicMaterial({ color: rimColor, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
  );
  rimHalo.rotation.x = -Math.PI / 2;
  rimHalo.position.y = 0.04;
  root.add(rimHalo);

  // Backstab Vulnerability Arc (glows pink behind enemy during Time Stop or on Shielded enemies!)
  const backstabArc = new THREE.Mesh(
    new THREE.RingGeometry(rimRadius + 0.15, rimRadius + 0.48, 16, 1, Math.PI * 0.65, Math.PI * 0.7),
    new THREE.MeshBasicMaterial({ color: 0xf472b6, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
  );
  backstabArc.rotation.x = -Math.PI / 2;
  backstabArc.position.y = 0.06;
  backstabArc.visible = Boolean(frontShield);
  body.add(backstabArc);

  // Visible Emerald Trojan Virus Ring (for Neon Hacker class mechanic!)
  const trojanAura = new THREE.Mesh(
    new THREE.RingGeometry(rimRadius + 0.04, rimRadius + 0.24, 18),
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    })
  );
  trojanAura.rotation.x = -Math.PI / 2;
  trojanAura.position.y = 0.07;
  trojanAura.visible = false;
  root.add(trojanAura);

  return { root, body, leftLimb, rightLimb, rimHalo, backstabArc, frontShield, trojanAura, materials, baseColors };
}

export function createTreasureChestMesh(tier: 'silver' | 'gold' | 'legendary'): THREE.Group {
  const g = new THREE.Group();
  const baseColor = tier === 'legendary' ? 0xeab308 : tier === 'gold' ? 0xc084fc : 0x38bdf8;
  const trimColor = tier === 'legendary' ? 0xfef08a : tier === 'gold' ? 0xfacc15 : 0xe0f2fe;

  const box = makeBox(1.35, 0.82, 0.98, 0x1e293b, { emissive: baseColor, emissiveIntensity: 0.25 });
  box.position.y = 0.42;
  const lid = makeBox(1.42, 0.34, 1.04, baseColor, { emissive: baseColor, emissiveIntensity: 0.65 });
  lid.position.y = 0.96;
  lid.name = 'chestLid';
  const latch = makeBox(0.28, 0.28, 0.16, trimColor, { emissive: trimColor, emissiveIntensity: 1.4 });
  latch.position.set(0, 0.76, 0.52);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.25, 24),
    new THREE.MeshBasicMaterial({ color: baseColor, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;

  g.add(box, lid, latch, ring);
  return g;
}

export function createNpcCryoPod(): THREE.Group {
  const g = new THREE.Group();
  const pedestal = makeCyl(1.15, 1.28, 0.36, 0x1e293b);
  pedestal.position.y = 0.18;
  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.85, 0.9, 2.4, 18),
    makeMat(0x34d399, { emissive: 0x10b981, emissiveIntensity: 0.5, transparent: true, opacity: 0.45 })
  );
  glass.position.y = 1.5;
  glass.name = 'npcGlass';
  const npcBody = makeCyl(0.26, 0.34, 0.95, 0xf8fafc, { emissive: 0x38bdf8, emissiveIntensity: 0.4 });
  npcBody.position.y = 1.15;
  const npcHead = makeSphere(0.32, 0.3, 0.32, 0xfee5d0);
  npcHead.position.y = 1.98;
  const cap = makeCyl(1.08, 1.02, 0.32, 0x334155, { emissive: 0x34d399, emissiveIntensity: 0.4 });
  cap.position.y = 2.82;
  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.45, 7.2, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  beacon.position.y = 3.6;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.4, 1.75, 28),
    new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  g.add(pedestal, glass, npcBody, npcHead, cap, beacon, ring);
  return g;
}

export function createEventShrineMesh(kind: DungeonEventKind): THREE.Group {
  const g = new THREE.Group();
  const color = kind === 'time_altar' ? 0xfb7185 : kind === 'black_market' ? 0xfacc15 : 0x38bdf8;
  const trim = kind === 'time_altar' ? 0xfef08a : kind === 'black_market' ? 0xc084fc : 0xe0f2fe;

  const base = makeCyl(1.18, 1.38, 0.34, 0x1e293b, { emissive: color, emissiveIntensity: 0.22 });
  base.position.y = 0.17;
  g.add(base);

  if (kind === 'time_altar') {
    // Crimson-Gold Floating Hourglass Altar
    const pillar = makeCyl(0.42, 0.56, 1.05, 0x2a1218, { emissive: color, emissiveIntensity: 0.3 });
    pillar.position.y = 0.82;
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.55, 0),
      makeMat(color, { emissive: color, emissiveIntensity: 1.55 })
    );
    core.position.y = 2.0;
    core.name = 'eventCore';
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.82, 0.055, 8, 24),
      makeMat(trim, { emissive: trim, emissiveIntensity: 1.4 })
    );
    halo.position.y = 2.0;
    halo.rotation.x = Math.PI / 3;
    halo.name = 'eventHalo';
    g.add(pillar, core, halo);
  } else if (kind === 'black_market') {
    // Neon Gold-Violet Hologram Arms Dealer Counter
    const counter = makeBox(1.85, 0.95, 1.05, 0x1e1b4b, { emissive: trim, emissiveIntensity: 0.35 });
    counter.position.y = 0.78;
    const crate = makeBox(0.68, 0.52, 0.52, 0xfacc15, { emissive: 0xfacc15, emissiveIntensity: 1.1 });
    crate.position.set(0, 1.55, 0);
    crate.name = 'eventCore';
    const canopy = makeBox(2.05, 0.16, 1.25, 0x0f172a, { emissive: color, emissiveIntensity: 0.75 });
    canopy.position.y = 2.38;
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.05, 8, 20),
      makeMat(color, { emissive: color, emissiveIntensity: 1.5 })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 1.95;
    halo.name = 'eventHalo';
    g.add(counter, crate, canopy, halo);
  } else {
    // Electric Cyan Trial Monolith Obelisk
    const obelisk = makeBox(0.76, 2.35, 0.76, 0x0f172a, { emissive: color, emissiveIntensity: 0.55 });
    obelisk.position.y = 1.48;
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.58, 0),
      makeMat(color, { emissive: color, emissiveIntensity: 1.65 })
    );
    core.position.y = 3.1;
    core.name = 'eventCore';
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.06, 8, 24),
      makeMat(trim, { emissive: color, emissiveIntensity: 1.45 })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 2.4;
    halo.name = 'eventHalo';
    g.add(obelisk, core, halo);
  }

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.42, 1.72, 28),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.88 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  g.add(ring);
  return g;
}

export function createZeroWarpGate(): THREE.Group {
  const g = new THREE.Group();
  const base = makeBox(3.4, 0.28, 1.5, 0x1e293b);
  base.position.y = 0.14;
  const leftPost = makeBox(0.45, 3.6, 0.55, 0x334155, { emissive: 0xc084fc, emissiveIntensity: 0.5 });
  leftPost.position.set(-1.4, 1.85, 0);
  const rightPost = makeBox(0.45, 3.6, 0.55, 0x334155, { emissive: 0xc084fc, emissiveIntensity: 0.5 });
  rightPost.position.set(1.4, 1.85, 0);
  const ledTex = createGateLedTexture('ZERO DIMENSION', '#e879f9');
  const header = new THREE.Mesh(unitBox, new THREE.MeshBasicMaterial({ map: ledTex }));
  header.scale.set(3.2, 0.78, 0.55);
  header.position.set(0, 3.85, 0);
  const vortex = new THREE.Mesh(
    new THREE.PlaneGeometry(2.35, 3.1),
    new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.58, side: THREE.DoubleSide })
  );
  vortex.position.set(0, 1.8, 0);
  vortex.name = 'portalVortex';
  const pad = new THREE.Mesh(
    new THREE.RingGeometry(1.1, 1.6, 28),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(0, 0.08, 1.4);
  g.add(base, leftPost, rightPost, header, vortex, pad);
  return g;
}

export function createLootBeam(rarity: LootRarity): THREE.Group {
  const meta = RARITY_META[rarity];
  const g = new THREE.Group();
  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.42, 0),
    makeMat(meta.num, { emissive: meta.num, emissiveIntensity: 1.35 })
  );
  crystal.position.y = 0.9;
  crystal.name = 'lootCrystal';
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.46, 6.2, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: meta.num,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  beam.position.y = 3.1;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 1.0, 24),
    new THREE.MeshBasicMaterial({ color: meta.num, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  g.add(crystal, beam, ring);
  return g;
}

// ==================== PROCEDURAL BIOME DUNGEON 3D WORLD BUILDER ====================
export function createProceduralDungeonWorld(plan: ProceduralDungeonPlan): FixedMapLayout {
  const group = new THREE.Group();
  const walkableRects: WalkableRect[] = [];
  const obstacles: PillarObstacle[] = [];
  const bossBarriers: BossBarrierInstance[] = [];
  const biome = plan.biome;

  const midX = (plan.bounds.minX + plan.bounds.maxX) / 2;
  const midZ = (plan.bounds.minZ + plan.bounds.maxZ) / 2;

  const voidGrid = new THREE.GridHelper(160, 60, biome.accentNum, 0x132033);
  voidGrid.position.set(midX, -1.35, midZ);
  (voidGrid.material as THREE.Material).transparent = true;
  (voidGrid.material as THREE.Material).opacity = 0.3;
  group.add(voidGrid);

  const slabSideMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });
  const wallCapMat = new THREE.MeshStandardMaterial({ color: 0x182532, roughness: 0.7 });
  const baseFloorTex = createBiomeFloorTexture(biome, 6);
  const baseWallTex = createBiomeWallTexture(biome);

  const addWallSegment = (
    x: number,
    z: number,
    w: number,
    d: number,
    wallTex: THREE.CanvasTexture,
    accentNum: number,
    tall: boolean
  ) => {
    if (w <= 0.25 || d <= 0.25) return;
    if (tall) {
      const wallFaceMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.55, metalness: 0.35 });
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(w, 3.2, d),
        [wallFaceMat, wallCapMat, wallCapMat, wallCapMat, wallFaceMat, wallCapMat]
      );
      mesh.position.set(x, 1.6, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const neon = makeBox(w + 0.06, 0.14, d + 0.06, accentNum, { emissive: accentNum, emissiveIntensity: 1.0 });
      neon.position.set(x, 3.26, z);
      group.add(mesh, neon);
    } else {
      const curb = makeBox(w, 0.38, d, 0x1e2e3b);
      curb.position.set(x, 0.19, z);
      const trim = makeBox(w + 0.05, 0.08, d + 0.05, accentNum, { emissive: accentNum, emissiveIntensity: 0.75 });
      trim.position.set(x, 0.4, z);
      group.add(curb, trim);
    }
  };

  for (const room of plan.rooms) {
    const roomFloorTex =
      room.role === 'boss'
        ? createBiomeFloorTexture(BIOMES.crimson_reactor, 6)
        : room.role === 'vault'
          ? createBiomeFloorTexture(BIOMES.golden_vault, 6)
          : baseFloorTex;
    const floorMat = new THREE.MeshStandardMaterial({ map: roomFloorTex, roughness: 0.6, metalness: 0.28 });
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(room.halfW * 2 + 0.8, 1.3, room.halfD * 2 + 0.8),
      [slabSideMat, slabSideMat, floorMat, slabSideMat, slabSideMat, slabSideMat]
    );
    slab.position.set(room.cx, -0.65, room.cz);
    slab.receiveShadow = true;
    group.add(slab);

    walkableRects.push({
      minX: room.cx - room.halfW + 0.8,
      maxX: room.cx + room.halfW - 0.8,
      minZ: room.cz - room.halfD + 0.8,
      maxZ: room.cz + room.halfD - 0.8,
      roomId: room.id,
    });

    const badgeTitle =
      room.role === 'boss'
        ? 'BOSS SANCTUM'
        : room.role === 'node'
          ? 'SECURITY NODE'
          : room.role === 'vault'
            ? 'GOLD VAULT'
            : `LV.${room.zoneLevel}`;
    const badgeTex = createFloorBadgeTexture(badgeTitle, room.shortName, room.accentHex);
    const badgePlane = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 2.8),
      new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true, opacity: 0.68, depthWrite: false })
    );
    badgePlane.rotation.x = -Math.PI / 2;
    badgePlane.position.set(room.cx, 0.03, room.cz);
    group.add(badgePlane);

    const op = room.openings;
    const hw = room.halfW;
    const hd = room.halfD;
    const gapHalf = 3.4;

    // North & West walls tall; South & East low glowing curbs so isometric camera view is never blocked!
    if (op.N) {
      const segW = hw - gapHalf;
      addWallSegment(room.cx - gapHalf - segW / 2, room.cz - hd - 0.35, segW, 0.7, baseWallTex, room.accentNum, true);
      addWallSegment(room.cx + gapHalf + segW / 2, room.cz - hd - 0.35, segW, 0.7, baseWallTex, room.accentNum, true);
    } else {
      addWallSegment(room.cx, room.cz - hd - 0.35, hw * 2 + 0.8, 0.7, baseWallTex, room.accentNum, true);
    }
    if (op.W) {
      const segD = hd - gapHalf;
      addWallSegment(room.cx - hw - 0.35, room.cz - gapHalf - segD / 2, 0.7, segD, baseWallTex, room.accentNum, true);
      addWallSegment(room.cx - hw - 0.35, room.cz + gapHalf + segD / 2, 0.7, segD, baseWallTex, room.accentNum, true);
    } else {
      addWallSegment(room.cx - hw - 0.35, room.cz, 0.7, hd * 2 + 0.8, baseWallTex, room.accentNum, true);
    }
    if (op.S) {
      const segW = hw - gapHalf;
      addWallSegment(room.cx - gapHalf - segW / 2, room.cz + hd + 0.25, segW, 0.5, baseWallTex, room.accentNum, false);
      addWallSegment(room.cx + gapHalf + segW / 2, room.cz + hd + 0.25, segW, 0.5, baseWallTex, room.accentNum, false);
    } else {
      addWallSegment(room.cx, room.cz + hd + 0.25, hw * 2 + 0.6, 0.5, baseWallTex, room.accentNum, false);
    }
    if (op.E) {
      const segD = hd - gapHalf;
      addWallSegment(room.cx + hw + 0.25, room.cz - gapHalf - segD / 2, 0.5, segD, baseWallTex, room.accentNum, false);
      addWallSegment(room.cx + hw + 0.25, room.cz + gapHalf + segD / 2, 0.5, segD, baseWallTex, room.accentNum, false);
    } else {
      addWallSegment(room.cx + hw + 0.25, room.cz, 0.5, hd * 2 + 0.6, baseWallTex, room.accentNum, false);
    }

    // Biome-flavored tactical pillars
    for (const p of room.pillars) {
      const body = makeCyl(0.88, 0.96, 2.15, 0x223342, { metalness: 0.45 });
      body.position.set(p.x, 1.08, p.z);
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.95, 0.08, 8, 16),
        makeMat(room.accentNum, { emissive: room.accentNum, emissiveIntensity: 1.15 })
      );
      band.rotation.x = Math.PI / 2;
      band.position.set(p.x, 1.72, p.z);
      const cap = makeCyl(0.96, 0.92, 0.2, biome.accentNum, { emissive: biome.accentNum, emissiveIntensity: 0.45 });
      cap.position.set(p.x, 2.24, p.z);
      group.add(body, band, cap);
      obstacles.push({ x: p.x, z: p.z, halfW: p.halfW, halfD: p.halfD });
    }
  }

  for (const b of plan.bridges) {
    const bMesh = makeBox(b.w, 1.15, b.d, 0x263847);
    bMesh.position.set(b.cx, -0.58, b.cz);
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.max(0.5, b.w - 0.4), Math.max(0.5, b.d - 0.4)),
      new THREE.MeshBasicMaterial({ color: b.colorNum, transparent: true, opacity: 0.22 })
    );
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(b.cx, 0.02, b.cz);

    if (!b.vertical) {
      const nRail = makeBox(b.w, 0.24, 0.24, b.colorNum, { emissive: b.colorNum, emissiveIntensity: 0.9 });
      nRail.position.set(b.cx, 0.14, b.cz - b.d / 2);
      const sRail = makeBox(b.w, 0.24, 0.24, b.colorNum, { emissive: b.colorNum, emissiveIntensity: 0.9 });
      sRail.position.set(b.cx, 0.14, b.cz + b.d / 2);
      group.add(nRail, sRail);
    } else {
      const wRail = makeBox(0.24, 0.24, b.d, b.colorNum, { emissive: b.colorNum, emissiveIntensity: 0.9 });
      wRail.position.set(b.cx - b.w / 2, 0.14, b.cz);
      const eRail = makeBox(0.24, 0.24, b.d, b.colorNum, { emissive: b.colorNum, emissiveIntensity: 0.9 });
      eRail.position.set(b.cx + b.w / 2, 0.14, b.cz);
      group.add(wRail, eRail);
    }

    const signTex = createGateLedTexture(b.label, b.colorHex);
    const signPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 0.8),
      new THREE.MeshBasicMaterial({ map: signTex, transparent: true, opacity: 0.9 })
    );
    signPlane.rotation.x = -Math.PI / 2;
    signPlane.position.set(b.cx, 0.04, b.cz);
    group.add(bMesh, strip, signPlane);

    walkableRects.push({
      minX: b.cx - b.w / 2 - 1.35,
      maxX: b.cx + b.w / 2 + 1.35,
      minZ: b.cz - b.d / 2 - 1.35,
      maxZ: b.cz + b.d / 2 + 1.35,
    });

    // Seal Boss Sanctum bridges behind glowing energy barriers until the 2 Security Nodes are destroyed!
    if (b.leadsToBoss) {
      const barrierMesh = createBossBarrierMesh(b.vertical ? b.w : 0.4, b.vertical ? 0.4 : b.d, b.colorNum);
      barrierMesh.position.set(b.cx, 0, b.cz);
      group.add(barrierMesh);
      const obs: PillarObstacle = {
        x: b.cx,
        z: b.cz,
        halfW: b.vertical ? b.w / 2 : 0.55,
        halfD: b.vertical ? 0.55 : b.d / 2,
      };
      obstacles.push(obs);
      bossBarriers.push({ mesh: barrierMesh, obstacle: obs });
    }
  }

  // Biome-tinted ambient cyber sparks / sakura petals floating gently above the dungeon!
  const emberCount = 150;
  const emberPositions = new Float32Array(emberCount * 3);
  const spanX = Math.max(40, plan.bounds.maxX - plan.bounds.minX + 16);
  const spanZ = Math.max(40, plan.bounds.maxZ - plan.bounds.minZ + 16);
  for (let i = 0; i < emberCount; i += 1) {
    emberPositions[i * 3] = midX + (Math.random() - 0.5) * spanX;
    emberPositions[i * 3 + 1] = 0.6 + Math.random() * 5.8;
    emberPositions[i * 3 + 2] = midZ + (Math.random() - 0.5) * spanZ;
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3));
  const emberPoints = new THREE.Points(
    emberGeo,
    new THREE.PointsMaterial({
      color: biome.emberColor,
      size: 0.25,
      transparent: true,
      opacity: 0.64,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  emberPoints.name = 'ambientEmbers';
  group.add(emberPoints);

  return { group, walkableRects, obstacles, bossBarriers };
}
