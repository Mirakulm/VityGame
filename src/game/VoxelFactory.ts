import * as THREE from 'three';
import {
  type AvatarId,
  type LootRarity,
  type PetId,
  type WeaponId,
  type ZoneId,
  AVATARS,
  MAP_ZONES,
  PETS,
  RARITY_META,
} from '../data/gameData';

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
  leftLimb: THREE.Mesh;
  rightLimb: THREE.Mesh;
  rimHalo: THREE.Mesh;
  backstabArc: THREE.Mesh;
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
}

export interface FixedMapLayout {
  group: THREE.Group;
  walkableRects: WalkableRect[];
  obstacles: PillarObstacle[];
}

const unitBox = new THREE.BoxGeometry(1, 1, 1);
unitBox.userData.shared = true;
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
  if (opts?.pixel !== false) {
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestMipmapLinearFilter;
  }
  if (opts?.repeatX || opts?.repeatY) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(opts.repeatX || 1, opts.repeatY || 1);
  }
  return tex;
}

// Expressive stylized anime-chibi face texture for 3D voxel hero heads!
function getHeroFaceTexture(avatarId: AvatarId): THREE.CanvasTexture {
  if (faceTexCache.has(avatarId)) return faceTexCache.get(avatarId)!;
  const eyeColors: Record<AvatarId, { iris: string; glow: string; hair: string; visor?: string }> = {
    chrono: { iris: '#06b6d4', glow: '#67e8f9', hair: '#1e293b' },
    sakura: { iris: '#ec4899', glow: '#fbcfe8', hair: '#4c0519' },
    gilded: { iris: '#eab308', glow: '#fef08a', hair: '#ca8a04' },
    hacker: { iris: '#10b981', glow: '#6ee7b7', hair: '#0f172a', visor: 'rgba(52, 211, 153, 0.34)' },
  };
  const cfg = eyeColors[avatarId];
  const tex = createCanvasTexture(64, 64, (ctx, w, h) => {
    // Warm anime skin base
    ctx.fillStyle = '#fde2cc';
    ctx.fillRect(0, 0, w, h);
    // Subtle cheek blush
    ctx.fillStyle = 'rgba(244, 114, 182, 0.32)';
    ctx.fillRect(7, 42, 10, 5);
    ctx.fillRect(47, 42, 10, 5);

    // Top hair bangs fringe
    ctx.fillStyle = cfg.hair;
    ctx.fillRect(0, 0, w, 15);
    ctx.fillRect(4, 15, 10, 8);
    ctx.fillRect(24, 15, 16, 6);
    ctx.fillRect(50, 15, 10, 8);

    // Crisp expressive anime eyes (left & right)
    for (const ex of [13, 39]) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(ex - 1, 24, 14, 16);
      ctx.fillStyle = cfg.iris;
      ctx.fillRect(ex + 1, 28, 10, 11);
      ctx.fillStyle = cfg.glow;
      ctx.fillRect(ex + 2, 34, 8, 4);
      // White anime eye sparkle
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ex + 2, 27, 4, 4);
      ctx.fillRect(ex + 8, 32, 2, 2);
    }

    // Confident smirk / mouth
    ctx.fillStyle = '#9a3412';
    ctx.fillRect(27, 49, 10, 3);
    if (avatarId === 'hacker') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(28, 49, 8, 2);
    }

    // Neon hacker translucent visor overlay across eyes
    if (cfg.visor) {
      ctx.fillStyle = cfg.visor;
      ctx.fillRect(4, 22, 56, 19);
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2;
      ctx.strokeRect(5, 23, 54, 17);
    }
  });
  faceTexCache.set(avatarId, tex);
  return tex;
}

function createLabFloorTexture(
  theme: 'lab' | 'armory' | 'reactor' | 'vault' | 'boss',
  repeat = 7
): THREE.CanvasTexture {
  const palette =
    theme === 'boss'
      ? { base: '#3d2532', tile: '#4f3041', seam: '#1f121a', accent: '#fb7185', bolt: '#73455d' }
      : theme === 'vault'
        ? { base: '#3b3722', tile: '#4b4528', seam: '#1c1a0f', accent: '#facc15', bolt: '#756b3e' }
        : theme === 'reactor'
          ? { base: '#2c294d', tile: '#3b3668', seam: '#161429', accent: '#c084fc', bolt: '#585199' }
          : theme === 'armory'
            ? { base: '#243a4d', tile: '#2f4b63', seam: '#121f2b', accent: '#38bdf8', bolt: '#4c7596' }
            : { base: '#2b444c', tile: '#37555f', seam: '#152328', accent: '#22d3ee', bolt: '#537b87' };

  return createCanvasTexture(
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = palette.seam;
      ctx.fillRect(0, 0, w, h);
      const half = w / 2;
      for (let gx = 0; gx < 2; gx += 1) {
        for (let gy = 0; gy < 2; gy += 1) {
          const x = gx * half + 3;
          const y = gy * half + 3;
          const s = half - 6;
          ctx.fillStyle = (gx + gy) % 2 === 0 ? palette.tile : palette.base;
          ctx.fillRect(x, y, s, s);
          ctx.fillStyle = 'rgba(255,255,255,0.09)';
          ctx.fillRect(x, y, s, 2);
          ctx.fillRect(x, y, 2, s);
          ctx.strokeStyle = 'rgba(0,0,0,0.28)';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 8, y + 8, s - 16, s - 16);
          ctx.fillStyle = palette.bolt;
          ctx.fillRect(x + 4, y + 4, 3, 3);
          ctx.fillRect(x + s - 7, y + 4, 3, 3);
          ctx.fillRect(x + 4, y + s - 7, 3, 3);
          ctx.fillRect(x + s - 7, y + s - 7, 3, 3);
        }
      }
      ctx.fillStyle = palette.accent;
      ctx.globalAlpha = 0.25;
      ctx.fillRect(0, half - 1, w, 2);
      ctx.fillRect(half - 1, 0, 2, h);
      ctx.globalAlpha = 1;
    },
    { repeatX: repeat, repeatY: repeat }
  );
}

function createLabWallTexture(accentHex: string): THREE.CanvasTexture {
  return createCanvasTexture(
    128,
    64,
    (ctx, w, h) => {
      ctx.fillStyle = '#243542';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#1b2833';
      ctx.fillRect(0, 0, 10, h);
      ctx.fillRect(60, 0, 8, h);
      ctx.fillRect(118, 0, 10, h);
      ctx.fillStyle = '#0c1622';
      ctx.fillRect(16, 12, 38, 22);
      ctx.fillStyle = accentHex;
      ctx.fillRect(20, 16, 22, 3);
      ctx.fillRect(20, 22, 30, 2);
      ctx.fillRect(20, 27, 16, 2);
      ctx.fillStyle = '#121d26';
      ctx.fillRect(74, 12, 38, 24);
      ctx.fillStyle = '#334d5e';
      for (let i = 0; i < 4; i += 1) ctx.fillRect(78, 15 + i * 5, 30, 2);
      ctx.fillStyle = accentHex;
      ctx.fillRect(0, 2, w, 3);
      const sy = h - 10;
      ctx.fillStyle = '#111827';
      ctx.fillRect(0, sy, w, 10);
      ctx.fillStyle = '#eab308';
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
    { repeatX: 3, repeatY: 1 }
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
      ctx.fillStyle = 'rgba(5, 10, 20, 0.52)';
      ctx.fillRect(10, 10, w - 20, h - 20);
      ctx.fillStyle = colorHex;
      ctx.font = 'bold 42px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(title, w / 2, 52);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(subtitle, w / 2, 95);
    },
    { pixel: false }
  );
}

function createGateLedTexture(text: string, colorHex: string): THREE.CanvasTexture {
  return createCanvasTexture(160, 40, (ctx, w, h) => {
    ctx.fillStyle = '#090d18';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = colorHex;
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.fillStyle = colorHex;
    ctx.font = 'bold 20px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 1);
  });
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
      const grad = ctx.createRadialGradient(cx, cy, 42, cx, cy, 122);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.52, cssHex);
      grad.addColorStop(0.84, '#ffffff');
      grad.addColorStop(0.96, '#fde047');
      grad.addColorStop(1, 'rgba(255,255,255,0)');

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, 120, -1.42, 1.42, false);
      ctx.arc(cx - 16, cy, 74, 1.42, -1.42, true);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx, cy, 108, -1.2, 1.2, false);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.shadowColor = cssHex;
      ctx.shadowBlur = 18;
      ctx.stroke();

      ctx.fillStyle = '#fef9c3';
      for (let i = 0; i < 12; i += 1) {
        const a = -1.15 + (i / 11) * 2.3;
        const r = 86 + (i % 3) * 14;
        ctx.fillRect(cx + Math.cos(a) * r - 3, cy + Math.sin(a) * r - 3, 6, 6);
      }
      ctx.restore();
    },
    { pixel: false }
  );
  slashTexCache.set(colorHexNum, tex);
  return tex;
}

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
    metalness: opts?.metalness ?? 0.25,
    roughness: opts?.roughness ?? 0.45,
  });
  const mesh = new THREE.Mesh(unitBox, mat);
  mesh.scale.set(w, h, d);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function makeShadowDisc(radius: number): THREE.Mesh {
  const geo = new THREE.CircleGeometry(radius, 20);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x020617,
    transparent: true,
    opacity: 0.54,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.03;
  return mesh;
}

// ==================== 3D HAND-MOUNTED WEAPON MODELS ====================
function buildBladeMesh(length: number, width: number, bladeColor: number, handleColor = 0x1e293b): THREE.Group {
  const g = new THREE.Group();
  const handle = makeBox(0.11, 0.11, 0.34, handleColor);
  handle.position.set(0, 0, 0.1);
  const guard = makeBox(0.32, 0.12, 0.1, 0xfacc15, { emissive: 0xca8a04, emissiveIntensity: 0.5 });
  guard.position.set(0, 0, 0.28);
  const blade = makeBox(width, 0.07, length, 0xffffff, {
    emissive: bladeColor,
    emissiveIntensity: 1.45,
    metalness: 0.6,
    roughness: 0.15,
  });
  blade.position.set(0, 0, 0.33 + length / 2);
  const edge = makeBox(width * 1.45, 0.035, length * 0.94, bladeColor, {
    emissive: bladeColor,
    emissiveIntensity: 1.2,
  });
  edge.position.set(0, 0, 0.34 + length / 2);
  g.add(handle, guard, blade, edge);
  return g;
}

function buildPistolMesh(accentColor: number): THREE.Group {
  const g = new THREE.Group();
  const grip = makeBox(0.12, 0.26, 0.16, 0x1e293b);
  grip.position.set(0, -0.1, 0.08);
  const barrel = makeBox(0.14, 0.16, 0.62, 0xeab308, {
    emissive: 0xca8a04,
    emissiveIntensity: 0.35,
    metalness: 0.7,
    roughness: 0.25,
  });
  barrel.position.set(0, 0.04, 0.32);
  const muzzle = makeBox(0.11, 0.11, 0.14, accentColor, {
    emissive: accentColor,
    emissiveIntensity: 1.6,
  });
  muzzle.position.set(0, 0.04, 0.66);
  g.add(grip, barrel, muzzle);
  return g;
}

export function attachWeaponToHeroRig(rig: ArticulatedHeroRig, weaponId: WeaponId): void {
  rig.leftWeaponMount.clear();
  rig.rightWeaponMount.clear();
  rig.droneOrbit.visible = weaponId === 'frost_drones';

  if (weaponId === 'chrono_twinblade') {
    rig.rightWeaponMount.add(buildBladeMesh(1.35, 0.13, 0x22d3ee));
    rig.leftWeaponMount.add(buildBladeMesh(1.22, 0.12, 0x38bdf8));
  } else if (weaponId === 'sakura_katana') {
    rig.rightWeaponMount.add(buildBladeMesh(1.95, 0.11, 0xf472b6, 0x881337));
    // Left hand holds glowing sakura sheath!
    const sheath = makeBox(0.12, 0.12, 1.35, 0x311022, { emissive: 0xf472b6, emissiveIntensity: 0.3 });
    sheath.position.set(0, -0.05, 0.35);
    rig.leftWeaponMount.add(sheath);
  } else if (weaponId === 'gilded_pistols') {
    rig.rightWeaponMount.add(buildPistolMesh(0xfacc15));
    rig.leftWeaponMount.add(buildPistolMesh(0xfacc15));
  } else if (weaponId === 'cyber_whip') {
    const emitter = makeBox(0.24, 0.24, 0.34, 0x0f172a, { emissive: 0x34d399, emissiveIntensity: 0.85 });
    emitter.position.set(0, 0, 0.18);
    const whipSeg = makeBox(0.08, 0.08, 1.45, 0x34d399, { emissive: 0x10b981, emissiveIntensity: 1.5 });
    whipSeg.position.set(0, 0, 0.95);
    rig.rightWeaponMount.add(emitter, whipSeg);
    const holoPad = makeBox(0.32, 0.08, 0.38, 0x34d399, { emissive: 0x34d399, emissiveIntensity: 1.1 });
    holoPad.position.set(0, 0.05, 0.22);
    rig.leftWeaponMount.add(holoPad);
  } else if (weaponId === 'breaker_greatsword') {
    rig.rightWeaponMount.add(buildBladeMesh(2.25, 0.34, 0xf97316, 0x292524));
  } else if (weaponId === 'quantum_railgun') {
    const body = makeBox(0.24, 0.26, 1.85, 0x1e293b, { metalness: 0.65, roughness: 0.25 });
    body.position.set(0, 0.04, 0.78);
    const core = makeBox(0.14, 0.12, 1.92, 0x38bdf8, { emissive: 0x22d3ee, emissiveIntensity: 1.6 });
    core.position.set(0, 0.12, 0.84);
    rig.rightWeaponMount.add(body, core);
  } else {
    // Frost Drones controller rod
    const rod = makeBox(0.14, 0.14, 1.05, 0x312e81, { emissive: 0xa78bfa, emissiveIntensity: 1.0 });
    rod.position.set(0, 0, 0.45);
    rig.rightWeaponMount.add(rod);
  }
}

// ==================== HIGH-DETAIL ARTICULATED 3D CHIBI-VOXEL HEROES ====================
export function createHeroVoxelRig(
  avatarId: AvatarId,
  weaponId: WeaponId,
  petId: PetId | null
): ArticulatedHeroRig {
  const av = AVATARS.find((a) => a.id === avatarId) || AVATARS[0];
  const root = new THREE.Group();

  root.add(makeShadowDisc(0.92));

  const footRing = new THREE.Mesh(
    new THREE.RingGeometry(0.76, 0.92, 28),
    new THREE.MeshBasicMaterial({
      color: av.accentColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
    })
  );
  footRing.rotation.x = -Math.PI / 2;
  footRing.position.y = 0.04;
  root.add(footRing);

  const bodyYaw = new THREE.Group();
  root.add(bodyYaw);

  const pelvis = new THREE.Group();
  pelvis.position.y = 0.64;
  bodyYaw.add(pelvis);

  // Palette per avatar
  const pal: Record<
    AvatarId,
    { coat: number; inner: number; pants: number; boot: number; hair: number; trim: number }
  > = {
    chrono: { coat: 0xe2e8f0, inner: 0x0f172a, pants: 0x1e293b, boot: 0x0f172a, hair: 0x1e293b, trim: 0x22d3ee },
    sakura: { coat: 0xfff1f2, inner: 0x3b0764, pants: 0x1f1221, boot: 0x3f1022, hair: 0x881337, trim: 0xf472b6 },
    gilded: { coat: 0x1e1b2e, inner: 0x27272a, pants: 0x18181b, boot: 0x422006, hair: 0xeab308, trim: 0xfacc15 },
    hacker: { coat: 0x111827, inner: 0x064e3b, pants: 0x1e293b, boot: 0x065f46, hair: 0x0f172a, trim: 0x34d399 },
  };
  const c = pal[avatarId];

  // Articulated Legs
  const makeLeg = (xOffset: number): THREE.Group => {
    const hip = new THREE.Group();
    hip.position.set(xOffset, 0, 0);
    const thigh = makeBox(0.24, 0.32, 0.26, c.pants);
    thigh.position.y = -0.18;
    const boot = makeBox(0.27, 0.3, 0.34, c.boot);
    boot.position.set(0, -0.46, 0.04);
    const sole = makeBox(0.28, 0.07, 0.36, c.trim, { emissive: c.trim, emissiveIntensity: 0.9 });
    sole.position.set(0, -0.6, 0.04);
    hip.add(thigh, boot, sole);
    return hip;
  };
  const leftHip = makeLeg(-0.2);
  const rightHip = makeLeg(0.2);
  pelvis.add(leftHip, rightHip);

  // Articulated Torso
  const torso = new THREE.Group();
  torso.position.y = 0.06;
  pelvis.add(torso);

  const chest = makeBox(0.7, 0.68, 0.44, c.coat);
  chest.position.y = 0.34;
  const innerVest = makeBox(0.34, 0.64, 0.46, c.inner);
  innerVest.position.y = 0.34;
  const coreBadge = makeBox(0.18, 0.22, 0.08, c.trim, { emissive: c.trim, emissiveIntensity: 1.3 });
  coreBadge.position.set(0, 0.4, 0.24);
  const belt = makeBox(0.74, 0.14, 0.48, 0x0f172a);
  belt.position.y = 0.06;
  const buckle = makeBox(0.2, 0.15, 0.1, 0xfacc15, { emissive: 0xeab308, emissiveIntensity: 0.8 });
  buckle.position.set(0, 0.06, 0.23);
  const collar = makeBox(0.74, 0.16, 0.5, c.trim, { emissive: c.trim, emissiveIntensity: 0.45 });
  collar.position.y = 0.66;
  torso.add(chest, innerVest, coreBadge, belt, buckle, collar);

  // Articulated Fluttering Cape / Coat-Tail / Scarf
  const capePivot = new THREE.Group();
  capePivot.position.set(0, 0.62, -0.22);
  const capeBody = makeBox(0.66, 0.72, 0.09, c.coat);
  capeBody.position.set(0, -0.36, -0.05);
  const capeTrim = makeBox(0.68, 0.12, 0.11, c.trim, { emissive: c.trim, emissiveIntensity: 0.95 });
  capeTrim.position.set(0, -0.68, -0.05);
  capePivot.add(capeBody, capeTrim);
  torso.add(capePivot);

  // Articulated Chibi Head with Crisp Anime Face Texture & Signature Hair/Headgear!
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.74, 0);
  torso.add(headPivot);

  const faceMat = new THREE.MeshStandardMaterial({ map: getHeroFaceTexture(avatarId), roughness: 0.55 });
  const skinSideMat = new THREE.MeshStandardMaterial({ color: 0xfde2cc, roughness: 0.6 });
  const hairMat = new THREE.MeshStandardMaterial({ color: c.hair, roughness: 0.5 });
  const headBox = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.78, 0.78), [
    skinSideMat,
    skinSideMat,
    hairMat,
    skinSideMat,
    faceMat, // +Z is front!
    hairMat,
  ]);
  headBox.position.y = 0.4;
  headBox.castShadow = true;
  headPivot.add(headBox);

  // Layered 3D Hair Crown + Side Locks + Avatar-Specific Headgear
  const hairTop = makeBox(0.92, 0.24, 0.88, c.hair);
  hairTop.position.set(0, 0.8, -0.03);
  const hairBack = makeBox(0.9, 0.62, 0.22, c.hair);
  hairBack.position.set(0, 0.45, -0.38);
  const sideL = makeBox(0.14, 0.52, 0.28, c.hair);
  sideL.position.set(-0.44, 0.46, 0.14);
  const sideR = makeBox(0.14, 0.52, 0.28, c.hair);
  sideR.position.set(0.44, 0.46, 0.14);
  headPivot.add(hairTop, hairBack, sideL, sideR);

  if (avatarId === 'chrono') {
    const spike1 = makeBox(0.22, 0.34, 0.24, 0x22d3ee, { emissive: 0x06b6d4, emissiveIntensity: 0.6 });
    spike1.position.set(0.15, 0.98, 0.05);
    spike1.rotation.z = -0.3;
    const ahoge = makeBox(0.16, 0.28, 0.18, c.hair);
    ahoge.position.set(-0.14, 0.96, 0.1);
    ahoge.rotation.z = 0.35;
    headPivot.add(spike1, ahoge);
  } else if (avatarId === 'sakura') {
    // High samurai ponytail + glowing pink ribbon!
    const ribbon = makeBox(0.54, 0.22, 0.18, 0xf472b6, { emissive: 0xec4899, emissiveIntensity: 0.95 });
    ribbon.position.set(0, 0.92, -0.25);
    const tail = makeBox(0.32, 0.68, 0.26, 0x9f1239);
    tail.position.set(0, 0.48, -0.58);
    tail.rotation.x = 0.35;
    headPivot.add(ribbon, tail);
  } else if (avatarId === 'gilded') {
    // Wide-brim cyber-cowboy hat with golden neon band!
    const brim = makeBox(1.36, 0.1, 1.28, 0x18181b);
    brim.position.set(0, 0.86, 0);
    const hatCrown = makeBox(0.82, 0.34, 0.82, 0x27272a);
    hatCrown.position.set(0, 1.06, 0);
    const band = makeBox(0.86, 0.1, 0.86, 0xfacc15, { emissive: 0xeab308, emissiveIntensity: 1.2 });
    band.position.set(0, 0.95, 0);
    headPivot.add(brim, hatCrown, band);
  } else {
    // Neon Hacker oversized emerald-gold cyber headphones + floating gold coin!
    const headband = makeBox(1.04, 0.14, 0.24, 0x34d399, { emissive: 0x10b981, emissiveIntensity: 0.85 });
    headband.position.set(0, 0.94, 0);
    const earL = makeBox(0.18, 0.36, 0.36, 0xfacc15, { emissive: 0x34d399, emissiveIntensity: 0.75 });
    earL.position.set(-0.52, 0.5, 0);
    const earR = makeBox(0.18, 0.36, 0.36, 0xfacc15, { emissive: 0x34d399, emissiveIntensity: 0.75 });
    earR.position.set(0.52, 0.5, 0);
    headPivot.add(headband, earL, earR);
  }

  // Articulated Left & Right Arms + Weapon Mounts
  const makeArm = (xOffset: number): { shoulder: THREE.Group; mount: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(xOffset, 0.58, 0);
    const upper = makeBox(0.22, 0.42, 0.24, c.coat);
    upper.position.y = -0.18;
    const cuff = makeBox(0.25, 0.14, 0.26, c.trim, { emissive: c.trim, emissiveIntensity: 0.75 });
    cuff.position.y = -0.4;
    const hand = makeBox(0.2, 0.18, 0.2, 0xfde2cc);
    hand.position.y = -0.52;
    const mount = new THREE.Group();
    mount.position.set(0, -0.52, 0.08);
    shoulder.add(upper, cuff, hand, mount);
    return { shoulder, mount };
  };
  const left = makeArm(-0.48);
  const right = makeArm(0.48);
  torso.add(left.shoulder, right.shoulder);

  // Golden Chrono Clock Halo (visible during Time Stop)
  const clockHalo = new THREE.Group();
  clockHalo.position.y = 0.08;
  const ringMesh = new THREE.Mesh(
    new THREE.RingGeometry(1.3, 1.55, 36),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.94 })
  );
  ringMesh.rotation.x = -Math.PI / 2;
  clockHalo.add(ringMesh);
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    const tick = makeBox(0.09, 0.04, 0.28, 0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 1.3 });
    tick.castShadow = false;
    tick.position.set(Math.cos(a) * 1.65, 0.02, Math.sin(a) * 1.65);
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
    const drone = makeBox(0.38, 0.26, 0.42, 0x818cf8, { emissive: 0x6366f1, emissiveIntensity: 1.0 });
    drone.position.set(Math.cos(a) * 1.85, 0, Math.sin(a) * 1.85);
    droneOrbit.add(drone);
  }
  droneOrbit.visible = weaponId === 'frost_drones';
  root.add(droneOrbit);

  // Dynamic Orbiting Phantom Swords Container (populated as player upgrades Phantom Swords module!)
  const swordOrbit = new THREE.Group();
  swordOrbit.position.y = 1.15;
  root.add(swordOrbit);

  // Dynamic Orbiting Aegis Shields Container
  const aegisOrbit = new THREE.Group();
  aegisOrbit.position.y = 1.1;
  root.add(aegisOrbit);

  // Sleek non-obstructing hexagonal Guard Ring on the floor (replaces face-covering wireframe sphere!)
  const guardHexRing = new THREE.Mesh(
    new THREE.RingGeometry(1.06, 1.19, 6),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    })
  );
  guardHexRing.rotation.x = -Math.PI / 2;
  guardHexRing.position.y = 0.055;
  root.add(guardHexRing);

  // Brief impact energy shield flash (ONLY visible for 0.25s when blocking a hit!)
  const shieldFlash = new THREE.Mesh(
    new THREE.SphereGeometry(1.42, 16, 12),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  shieldFlash.position.y = 1.15;
  shieldFlash.visible = false;
  root.add(shieldFlash);

  // Futuristic Objective Guidance Chevron orbiting hero's feet (points to NPC / Boss / ZERO Gate!)
  const guideArrow = new THREE.Group();
  guideArrow.position.y = 0.12;
  const guideArrowMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const chevron = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.56, 4), guideArrowMat);
  chevron.rotation.x = Math.PI / 2;
  chevron.scale.set(1, 1, 0.35);
  chevron.position.set(0, 0, 1.62);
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
  return rig;
}

// Holographic 3D Translucent Afterimage / Chrono Phantom Clone silhouette!
export function createHeroAfterimageMesh(colorHex: number, opacity = 0.58): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const head = new THREE.Mesh(unitBox, mat);
  head.scale.set(0.82, 0.76, 0.76);
  head.position.y = 1.82;
  const torso = new THREE.Mesh(unitBox, mat);
  torso.scale.set(0.68, 0.72, 0.44);
  torso.position.y = 1.06;
  const legL = new THREE.Mesh(unitBox, mat);
  legL.scale.set(0.24, 0.62, 0.28);
  legL.position.set(-0.2, 0.36, 0.14);
  legL.rotation.x = 0.35;
  const legR = new THREE.Mesh(unitBox, mat);
  legR.scale.set(0.24, 0.62, 0.28);
  legR.position.set(0.2, 0.36, -0.14);
  legR.rotation.x = -0.35;
  const blade = new THREE.Mesh(unitBox, mat);
  blade.scale.set(0.14, 0.1, 1.5);
  blade.position.set(0.54, 1.0, 0.65);
  g.add(head, torso, legL, legR, blade);
  return g;
}

// ==================== 3D SKILL VFX PREFABS ====================
// Iconic Time-Stop Delayed Slash Mark etched onto frozen enemies!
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
  bar1.scale.set(2.3, 0.09, 0.09);
  bar1.rotation.z = 0.68;
  const glow1 = new THREE.Mesh(unitBox, mat2);
  glow1.scale.set(2.5, 0.22, 0.14);
  glow1.rotation.z = 0.68;
  const bar2 = new THREE.Mesh(unitBox, mat1);
  bar2.scale.set(2.1, 0.08, 0.08);
  bar2.rotation.z = -0.68;
  const glow2 = new THREE.Mesh(unitBox, mat2);
  glow2.scale.set(2.3, 0.2, 0.14);
  glow2.rotation.z = -0.68;
  g.add(glow1, bar1, glow2, bar2);
  return g;
}

// Glowing scorch / frost impact scar left on lab floor after heavy strikes!
export function createGroundScarMesh(colorNum: number, radius: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 20),
    new THREE.MeshBasicMaterial({
      color: colorNum,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.045;
  return m;
}

export function createPhantomSwordMesh(colorNum: number): THREE.Group {
  const g = new THREE.Group();
  const blade = makeBox(0.16, 0.08, 1.55, 0xffffff, { emissive: colorNum, emissiveIntensity: 1.7 });
  blade.castShadow = false;
  const aura = makeBox(0.28, 0.04, 1.68, colorNum, { emissive: colorNum, emissiveIntensity: 1.2 });
  aura.castShadow = false;
  const hilt = makeBox(0.36, 0.1, 0.12, 0xfacc15, { emissive: 0xfacc15, emissiveIntensity: 1.0 });
  hilt.position.z = -0.7;
  hilt.castShadow = false;
  g.add(blade, aura, hilt);
  return g;
}

export function createAegisShieldMesh(): THREE.Mesh {
  const m = makeBox(0.76, 0.92, 0.16, 0x38bdf8, { emissive: 0x22d3ee, emissiveIntensity: 1.3 });
  m.castShadow = false;
  return m;
}

export function createMissileMesh(): THREE.Group {
  const g = new THREE.Group();
  const body = makeBox(0.22, 0.22, 0.72, 0xf8fafc, { emissive: 0xf97316, emissiveIntensity: 0.4 });
  const tip = makeBox(0.18, 0.18, 0.24, 0xef4444, { emissive: 0xef4444, emissiveIntensity: 1.3 });
  tip.position.z = 0.42;
  const flame = makeBox(0.16, 0.16, 0.34, 0xfacc15, { emissive: 0xfacc15, emissiveIntensity: 1.8 });
  flame.position.z = -0.48;
  g.add(body, tip, flame);
  return g;
}

export function createBlackHoleMesh(): THREE.Group {
  const g = new THREE.Group();
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.92, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0x05020d })
  );
  core.position.y = 1.05;
  const ring1 = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 2.35, 32),
    new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  ring1.rotation.x = -Math.PI / 2;
  ring1.position.y = 0.16;
  const ring2 = new THREE.Mesh(
    new THREE.RingGeometry(1.0, 1.55, 28),
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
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
  const m = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.85, 0),
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xfacc15,
      emissiveIntensity: 1.5,
      roughness: 0.3,
    })
  );
  return m;
}

export function createBreakableCrateMesh(): THREE.Group {
  const g = new THREE.Group();
  const box = makeBox(1.15, 1.1, 1.15, 0x1e293b);
  box.position.y = 0.55;
  const glowBand = makeBox(1.22, 0.24, 1.22, 0x22d3ee, { emissive: 0x22d3ee, emissiveIntensity: 1.1 });
  glowBand.position.y = 0.58;
  const cap = makeBox(0.75, 0.16, 0.75, 0xfacc15, { emissive: 0xeab308, emissiveIntensity: 0.85 });
  cap.position.y = 1.16;
  g.add(box, glowBand, cap);
  return g;
}

export function createPetVoxelMesh(petId: PetId): THREE.Group {
  const spec = PETS[petId];
  const g = new THREE.Group();
  const body = makeBox(0.58, 0.48, 0.58, 0x1e293b, { emissive: spec.color, emissiveIntensity: 0.35 });
  const eye = makeBox(0.32, 0.16, 0.12, spec.color, { emissive: spec.color, emissiveIntensity: 1.5 });
  eye.position.set(0, 0.04, 0.28);
  const crown = makeBox(0.24, 0.2, 0.24, 0xfacc15, { emissive: 0xfacc15, emissiveIntensity: 0.9 });
  crown.position.set(0, 0.34, 0);
  g.add(body, eye, crown);
  return g;
}

// ==================== ENEMIES, CHESTS, NPC POD, ZERO GATE & 5-ZONE WORLD ====================
export function createEnemyVoxelRig(
  kind: 'striker' | 'crusher' | 'sniper' | 'carrier' | 'goldbot' | 'boss'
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
  let rimRadius = 0.9;
  let rimColor = 0xfacc15;

  if (kind === 'striker') {
    rimRadius = 0.85;
    root.add(makeShadowDisc(0.78));
    leftLimb = addPart(0.26, 0.48, 0.28, 0x1e293b, -0.24, 0.24, 0);
    rightLimb = addPart(0.26, 0.48, 0.28, 0x1e293b, 0.24, 0.24, 0);
    addPart(0.92, 0.78, 0.68, 0x84cc16, 0, 0.88, 0, 0x4d7c0f, 0.25);
    addPart(0.54, 0.24, 0.16, 0xfef08a, 0, 0.98, 0.36, 0xfacc15, 1.3);
    addPart(0.16, 0.22, 1.05, 0xfb7185, 0.58, 0.78, 0.44, 0xf43f5e, 0.9);
  } else if (kind === 'crusher') {
    rimRadius = 1.35;
    rimColor = 0xf97316;
    root.add(makeShadowDisc(1.22));
    leftLimb = addPart(0.45, 0.68, 0.48, 0x1e293b, -0.45, 0.34, 0);
    rightLimb = addPart(0.45, 0.68, 0.48, 0x1e293b, 0.45, 0.34, 0);
    addPart(1.55, 1.32, 1.12, 0xbe123c, 0, 1.32, 0, 0x881337, 0.25);
    addPart(0.68, 0.55, 0.58, 0x1e1b4b, 0, 2.12, 0);
    addPart(0.6, 0.32, 0.18, 0xfacc15, 0, 1.4, 0.6, 0xfacc15, 1.4);
    addPart(0.22, 1.3, 0.22, 0x475569, 0.98, 1.45, 0.35);
    addPart(0.72, 0.62, 0.88, 0xf97316, 0.98, 2.15, 0.35, 0xea580c, 0.8);
  } else if (kind === 'sniper') {
    rimRadius = 0.95;
    rimColor = 0xe879f9;
    root.add(makeShadowDisc(0.85));
    leftLimb = addPart(0.28, 0.58, 0.28, 0x312e81, -0.28, 0.29, 0);
    rightLimb = addPart(0.28, 0.58, 0.28, 0x312e81, 0.28, 0.29, 0);
    addPart(0.88, 0.9, 0.82, 0x9333ea, 0, 1.02, 0, 0x6b21a8, 0.3);
    addPart(0.38, 0.36, 0.2, 0x38bdf8, 0, 1.18, 0.44, 0x22d3ee, 1.4);
    addPart(0.2, 0.2, 1.45, 0x0f172a, 0.5, 1.04, 0.7);
  } else if (kind === 'carrier') {
    rimRadius = 1.15;
    rimColor = 0xec4899;
    root.add(makeShadowDisc(1.05));
    leftLimb = addPart(0.32, 0.32, 0.98, 0x7e22ce, -0.84, 1.45, 0, 0x9333ea, 0.55);
    rightLimb = addPart(0.32, 0.32, 0.98, 0x7e22ce, 0.84, 1.45, 0, 0x9333ea, 0.55);
    addPart(1.3, 0.78, 1.18, 0x4c1d95, 0, 1.48, 0);
    addPart(0.62, 0.62, 0.62, 0xf472b6, 0, 1.54, 0.45, 0xec4899, 1.4);
  } else if (kind === 'goldbot') {
    rimRadius = 1.1;
    rimColor = 0xfacc15;
    root.add(makeShadowDisc(1.0));
    leftLimb = addPart(0.3, 0.52, 0.32, 0x78350f, -0.32, 0.26, 0);
    rightLimb = addPart(0.3, 0.52, 0.32, 0x78350f, 0.32, 0.26, 0);
    addPart(1.22, 1.02, 0.98, 0xeab308, 0, 1.05, 0, 0xca8a04, 0.5);
    addPart(0.62, 0.32, 0.2, 0x34d399, 0, 1.16, 0.52, 0x10b981, 1.5);
    addPart(0.45, 0.42, 0.45, 0xfef08a, 0, 1.75, 0, 0xfacc15, 1.2);
  } else {
    rimRadius = 2.25;
    rimColor = 0xf43f5e;
    root.add(makeShadowDisc(2.1));
    leftLimb = addPart(0.7, 1.1, 0.72, 0x1e1b4b, -0.8, 0.55, 0);
    rightLimb = addPart(0.7, 1.1, 0.72, 0x1e1b4b, 0.8, 0.55, 0);
    addPart(2.4, 2.0, 1.65, 0x9f1239, 0, 2.0, 0, 0x881337, 0.35);
    addPart(2.9, 0.6, 1.22, 0xfacc15, 0, 2.88, 0, 0xd97706, 0.65);
    addPart(1.12, 0.95, 1.0, 0x0f172a, 0, 3.5, 0);
    addPart(0.92, 0.7, 0.28, 0x38bdf8, 0, 2.1, 0.9, 0x22d3ee, 1.6);
    addPart(0.3, 0.34, 2.45, 0xfb7185, 1.55, 1.95, 0.9, 0xe11d48, 1.0);
    addPart(0.3, 0.34, 2.45, 0xfb7185, -1.55, 1.95, 0.9, 0xe11d48, 1.0);
  }

  const rimHalo = new THREE.Mesh(
    new THREE.RingGeometry(rimRadius - 0.12, rimRadius, 24),
    new THREE.MeshBasicMaterial({ color: rimColor, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
  );
  rimHalo.rotation.x = -Math.PI / 2;
  rimHalo.position.y = 0.04;
  root.add(rimHalo);

  const backstabArc = new THREE.Mesh(
    new THREE.RingGeometry(rimRadius + 0.15, rimRadius + 0.48, 16, 1, Math.PI * 0.65, Math.PI * 0.7),
    new THREE.MeshBasicMaterial({ color: 0xf472b6, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
  );
  backstabArc.rotation.x = -Math.PI / 2;
  backstabArc.position.y = 0.06;
  backstabArc.visible = false;
  body.add(backstabArc);

  return { root, body, leftLimb, rightLimb, rimHalo, backstabArc, materials, baseColors };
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
  const pedestal = makeBox(2.2, 0.35, 2.2, 0x1e293b);
  pedestal.position.y = 0.18;
  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.85, 0.9, 2.4, 16),
    new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 0.5,
      transparent: true,
      opacity: 0.45,
    })
  );
  glass.position.y = 1.5;
  glass.name = 'npcGlass';
  const npcBody = makeBox(0.65, 1.05, 0.45, 0xf8fafc, { emissive: 0x38bdf8, emissiveIntensity: 0.4 });
  npcBody.position.y = 1.15;
  const npcHead = makeBox(0.55, 0.55, 0.5, 0xfde68a);
  npcHead.position.y = 1.98;
  const cap = makeBox(2.0, 0.32, 2.0, 0x334155, { emissive: 0x34d399, emissiveIntensity: 0.4 });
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
  const crystal = makeBox(0.62, 0.62, 0.62, meta.num, { emissive: meta.num, emissiveIntensity: 1.25 });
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

export function createFixedLabWorld(zeroDepth: number): FixedMapLayout {
  const group = new THREE.Group();
  const walkableRects: WalkableRect[] = [];
  const obstacles: PillarObstacle[] = [];

  const voidGrid = new THREE.GridHelper(130, 52, zeroDepth > 0 ? 0xc084fc : 0x22d3ee, 0x132033);
  voidGrid.position.set(-4, -1.35, -6);
  (voidGrid.material as THREE.Material).transparent = true;
  (voidGrid.material as THREE.Material).opacity = 0.3;
  group.add(voidGrid);

  const slabSideMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });
  const wallCapMat = new THREE.MeshStandardMaterial({ color: 0x182532, roughness: 0.7 });

  const addWallSegment = (
    x: number,
    z: number,
    w: number,
    d: number,
    wallTex: THREE.CanvasTexture,
    accentNum: number,
    tall: boolean
  ) => {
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
      const trim = makeBox(w + 0.05, 0.08, d + 0.05, 0xfacc15, { emissive: 0xfacc15, emissiveIntensity: 0.7 });
      trim.position.set(x, 0.4, z);
      group.add(curb, trim);
    }
  };

  const openings: Record<ZoneId, { N?: boolean; S?: boolean; W?: boolean; E?: boolean }> = {
    center: { N: true, W: true, E: true },
    west: { E: true, N: true },
    north: { S: true, W: true },
    east: { W: true },
    boss: { S: true, E: true },
  };

  for (const zSpec of MAP_ZONES) {
    const floorTex = createLabFloorTexture(zSpec.theme, 7);
    const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.62, metalness: 0.28 });
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(zSpec.halfW * 2 + 0.8, 1.3, zSpec.halfD * 2 + 0.8),
      [slabSideMat, slabSideMat, floorMat, slabSideMat, slabSideMat, slabSideMat]
    );
    slab.position.set(zSpec.cx, -0.65, zSpec.cz);
    slab.receiveShadow = true;
    group.add(slab);

    walkableRects.push({
      minX: zSpec.cx - zSpec.halfW + 0.8,
      maxX: zSpec.cx + zSpec.halfW - 0.8,
      minZ: zSpec.cz - zSpec.halfD + 0.8,
      maxZ: zSpec.cz + zSpec.halfD - 0.8,
      zoneId: zSpec.id,
    });

    const badgeTex = createFloorBadgeTexture(
      zSpec.id === 'boss' ? 'LV.10 BOSS' : `LV.${zSpec.recommendedLevel}`,
      zSpec.shortName,
      zSpec.accentHex
    );
    const badgePlane = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 2.8),
      new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true, opacity: 0.72, depthWrite: false })
    );
    badgePlane.rotation.x = -Math.PI / 2;
    badgePlane.position.set(zSpec.cx, 0.03, zSpec.cz);
    group.add(badgePlane);

    const wallTex = createLabWallTexture(zSpec.accentHex);
    const op = openings[zSpec.id];
    const hw = zSpec.halfW;
    const hd = zSpec.halfD;
    const gapHalf = 3.5;

    if (op.N) {
      const segW = hw - gapHalf;
      addWallSegment(zSpec.cx - gapHalf - segW / 2, zSpec.cz - hd - 0.35, segW, 0.7, wallTex, zSpec.accentNum, true);
      addWallSegment(zSpec.cx + gapHalf + segW / 2, zSpec.cz - hd - 0.35, segW, 0.7, wallTex, zSpec.accentNum, true);
    } else {
      addWallSegment(zSpec.cx, zSpec.cz - hd - 0.35, hw * 2 + 0.8, 0.7, wallTex, zSpec.accentNum, true);
    }
    if (op.W) {
      const segD = hd - gapHalf;
      addWallSegment(zSpec.cx - hw - 0.35, zSpec.cz - gapHalf - segD / 2, 0.7, segD, wallTex, zSpec.accentNum, true);
      addWallSegment(zSpec.cx - hw - 0.35, zSpec.cz + gapHalf + segD / 2, 0.7, segD, wallTex, zSpec.accentNum, true);
    } else {
      addWallSegment(zSpec.cx - hw - 0.35, zSpec.cz, 0.7, hd * 2 + 0.8, wallTex, zSpec.accentNum, true);
    }
    if (op.S) {
      const segW = hw - gapHalf;
      addWallSegment(zSpec.cx - gapHalf - segW / 2, zSpec.cz + hd + 0.25, segW, 0.5, wallTex, zSpec.accentNum, false);
      addWallSegment(zSpec.cx + gapHalf + segW / 2, zSpec.cz + hd + 0.25, segW, 0.5, wallTex, zSpec.accentNum, false);
    } else {
      addWallSegment(zSpec.cx, zSpec.cz + hd + 0.25, hw * 2 + 0.6, 0.5, wallTex, zSpec.accentNum, false);
    }
    if (op.E) {
      const segD = hd - gapHalf;
      addWallSegment(zSpec.cx + hw + 0.25, zSpec.cz - gapHalf - segD / 2, 0.5, segD, wallTex, zSpec.accentNum, false);
      addWallSegment(zSpec.cx + hw + 0.25, zSpec.cz + gapHalf + segD / 2, 0.5, segD, wallTex, zSpec.accentNum, false);
    } else {
      addWallSegment(zSpec.cx + hw + 0.25, zSpec.cz, 0.5, hd * 2 + 0.6, wallTex, zSpec.accentNum, false);
    }

    const pillarOffsets =
      zSpec.id === 'boss'
        ? [
            { ox: -5.4, oz: -5.4 },
            { ox: 5.4, oz: -5.4 },
          ]
        : [
            { ox: -5.2, oz: -4.8 },
            { ox: 5.2, oz: 4.8 },
          ];
    for (const po of pillarOffsets) {
      const px = zSpec.cx + po.ox;
      const pz = zSpec.cz + po.oz;
      const body = makeBox(1.85, 2.15, 1.85, 0x223342);
      body.position.set(px, 1.08, pz);
      const band = makeBox(1.98, 0.24, 1.98, zSpec.accentNum, { emissive: zSpec.accentNum, emissiveIntensity: 1.0 });
      band.position.set(px, 1.72, pz);
      const cap = makeBox(2.0, 0.22, 2.0, 0xeab308, { emissive: 0xca8a04, emissiveIntensity: 0.45 });
      cap.position.set(px, 2.25, pz);
      group.add(body, band, cap);
      obstacles.push({ x: px, z: pz, halfW: 1.02, halfD: 1.02 });
    }
  }

  const bridges: {
    cx: number;
    cz: number;
    w: number;
    d: number;
    label: string;
    colorHex: string;
    colorNum: number;
  }[] = [
    { cx: -12.5, cz: 0, w: 4.2, d: 6.4, label: 'LV.3 ARMORY', colorHex: '#38bdf8', colorNum: 0x38bdf8 },
    { cx: 12.5, cz: 0, w: 4.2, d: 6.4, label: 'LV.7 VAULT', colorHex: '#facc15', colorNum: 0xfacc15 },
    { cx: 0, cz: -12.5, w: 6.4, d: 4.2, label: 'LV.5 REACTOR', colorHex: '#c084fc', colorNum: 0xc084fc },
    { cx: -24, cz: -12.5, w: 6.4, d: 4.2, label: 'LV.10 BOSS', colorHex: '#fb7185', colorNum: 0xfb7185 },
    { cx: -12.5, cz: -24, w: 4.2, d: 6.4, label: 'LV.10 BOSS', colorHex: '#fb7185', colorNum: 0xfb7185 },
  ];

  for (const b of bridges) {
    const bMesh = makeBox(b.w, 1.15, b.d, 0x263847);
    bMesh.position.set(b.cx, -0.58, b.cz);
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(b.w - 0.4, b.d - 0.4),
      new THREE.MeshBasicMaterial({ color: b.colorNum, transparent: true, opacity: 0.22 })
    );
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(b.cx, 0.02, b.cz);

    if (b.w < b.d) {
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
      minX: b.cx - b.w / 2 - 1.2,
      maxX: b.cx + b.w / 2 + 1.2,
      minZ: b.cz - b.d / 2 - 1.2,
      maxZ: b.cz + b.d / 2 + 1.2,
    });
  }

  // Subtle ambient neon cyber-sparks hovering above the 5-zone lab!
  const emberCount = 140;
  const emberPositions = new Float32Array(emberCount * 3);
  for (let i = 0; i < emberCount; i += 1) {
    emberPositions[i * 3] = -36 + Math.random() * 72;
    emberPositions[i * 3 + 1] = 0.6 + Math.random() * 5.8;
    emberPositions[i * 3 + 2] = -36 + Math.random() * 52;
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3));
  const emberPoints = new THREE.Points(
    emberGeo,
    new THREE.PointsMaterial({
      color: zeroDepth > 0 ? 0xe879f9 : 0x67e8f9,
      size: 0.24,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  emberPoints.name = 'ambientEmbers';
  group.add(emberPoints);

  return { group, walkableRects, obstacles };
}
