import * as THREE from 'three';
import {
  type AvatarId,
  type LootRarity,
  type RoomType,
  type WeaponId,
  AVATARS,
  RARITY_META,
  ROOM_META,
} from '../data/gameData';

export interface VoxelHeroRig {
  root: THREE.Group;
  sprite: THREE.Sprite;
  spriteMat: THREE.SpriteMaterial;
  clockHalo: THREE.Group;
  droneOrbit: THREE.Group;
  shieldDome: THREE.Mesh;
  baseScaleX: number;
  baseScaleY: number;
}

export interface VoxelEnemyRig {
  root: THREE.Group;
  body: THREE.Group;
  leftLimb: THREE.Mesh;
  rightLimb: THREE.Mesh;
  rimHalo: THREE.Mesh;
  materials: THREE.MeshStandardMaterial[];
  baseColors: number[];
}

export interface PillarObstacle {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
}

export const ROOM_HALF_W = 10.0;
export const ROOM_HALF_D = 10.0;

const unitBox = new THREE.BoxGeometry(1, 1, 1);
const texLoader = new THREE.TextureLoader();
const heroTexCache = new Map<string, THREE.Texture>();
const slashTexCache = new Map<number, THREE.CanvasTexture>();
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

// Authentic Ascend to ZERO teal-slate metallic grid floor texture
function createLabFloorTexture(theme: 'lab' | 'boss' | 'shop' | 'zero'): THREE.CanvasTexture {
  const palette =
    theme === 'boss'
      ? { base: '#3d2c36', tile: '#4c3543', seam: '#1f151c', accent: '#fb7185', bolt: '#6b4c5e' }
      : theme === 'shop'
        ? { base: '#254242', tile: '#2f5452', seam: '#122424', accent: '#34d399', bolt: '#477673' }
        : theme === 'zero'
          ? { base: '#2d2b4c', tile: '#3b3764', seam: '#18152b', accent: '#c084fc', bolt: '#56508c' }
          : { base: '#2e454e', tile: '#3a5661', seam: '#17252b', accent: '#38bdf8', bolt: '#577b8a' };

  return createCanvasTexture(
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = palette.seam;
      ctx.fillRect(0, 0, w, h);

      // 2x2 beveled cyber metal tiles
      const half = w / 2;
      for (let gx = 0; gx < 2; gx += 1) {
        for (let gy = 0; gy < 2; gy += 1) {
          const x = gx * half + 3;
          const y = gy * half + 3;
          const s = half - 6;

          ctx.fillStyle = (gx + gy) % 2 === 0 ? palette.tile : palette.base;
          ctx.fillRect(x, y, s, s);

          // Top-left bevel highlight
          ctx.fillStyle = 'rgba(255,255,255,0.1)';
          ctx.fillRect(x, y, s, 2);
          ctx.fillRect(x, y, 2, s);

          // Recessed inner tech panel
          ctx.strokeStyle = 'rgba(0,0,0,0.28)';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 8, y + 8, s - 16, s - 16);

          // Corner rivets
          ctx.fillStyle = palette.bolt;
          ctx.fillRect(x + 4, y + 4, 3, 3);
          ctx.fillRect(x + s - 7, y + 4, 3, 3);
          ctx.fillRect(x + 4, y + s - 7, 3, 3);
          ctx.fillRect(x + s - 7, y + s - 7, 3, 3);

          // Subtle vent grating on one tile
          if (gx === 1 && gy === 0) {
            ctx.fillStyle = 'rgba(0,0,0,0.34)';
            for (let v = 0; v < 4; v += 1) {
              ctx.fillRect(x + 14, y + 14 + v * 8, s - 28, 3);
            }
          }
        }
      }

      // Thin subtle neon tech trace along seam
      ctx.fillStyle = palette.accent;
      ctx.globalAlpha = 0.28;
      ctx.fillRect(0, half - 1, w, 2);
      ctx.fillRect(half - 1, 0, 2, h);
      ctx.globalAlpha = 1;
    },
    { repeatX: 7, repeatY: 7 }
  );
}

// Cyberpunk Laboratory Wall Texture with server vents, status LEDs, and hazard stripe
function createLabWallTexture(accentHex: string): THREE.CanvasTexture {
  return createCanvasTexture(
    128,
    64,
    (ctx, w, h) => {
      ctx.fillStyle = '#243542';
      ctx.fillRect(0, 0, w, h);

      // Vertical steel columns
      ctx.fillStyle = '#1b2833';
      ctx.fillRect(0, 0, 10, h);
      ctx.fillRect(60, 0, 8, h);
      ctx.fillRect(118, 0, 10, h);

      // Glowing monitor / holographic readout panel
      ctx.fillStyle = '#0c1622';
      ctx.fillRect(16, 12, 38, 22);
      ctx.fillStyle = accentHex;
      ctx.fillRect(20, 16, 22, 3);
      ctx.fillRect(20, 22, 30, 2);
      ctx.fillRect(20, 27, 16, 2);

      // Industrial air vents
      ctx.fillStyle = '#121d26';
      ctx.fillRect(74, 12, 38, 24);
      ctx.fillStyle = '#334d5e';
      for (let i = 0; i < 4; i += 1) {
        ctx.fillRect(78, 15 + i * 5, 30, 2);
      }

      // Top bright neon rail
      ctx.fillStyle = accentHex;
      ctx.fillRect(0, 2, w, 3);

      // Bottom yellow-black caution hazard stripe (Ascend to ZERO signature!)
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
    { repeatX: 5, repeatY: 1 }
  );
}

// Crisp pixel LED portal sign texture
function createGateLedTexture(text: string, colorHex: string): THREE.CanvasTexture {
  return createCanvasTexture(128, 36, (ctx, w, h) => {
    ctx.fillStyle = '#090d18';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = colorHex;
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.fillStyle = colorHex;
    ctx.font = 'bold 19px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 1);
  });
}

// Iconic yellow/crimson ⚠️ floor hazard circle texture (directly matching ref1 & ref2!)
export function getHazardWarningTexture(): THREE.CanvasTexture {
  if (hazardWarningTexCache) return hazardWarningTexCache;
  hazardWarningTexCache = createCanvasTexture(
    128,
    128,
    (ctx, w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      ctx.clearRect(0, 0, w, h);

      // Soft crimson glow ring
      ctx.beginPath();
      ctx.arc(cx, cy, 56, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(244, 63, 94, 0.22)';
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#facc15';
      ctx.stroke();

      // Inner hazard triangle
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

      // Exclamation mark
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(cx - 4, 49, 8, 20);
      ctx.fillRect(cx - 4, 74, 8, 7);
    },
    { pixel: false }
  );
  return hazardWarningTexCache;
}

// Blazing multi-layered anime crescent slash texture (white-hot core + glowing trail like ref2!)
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

      // Outer radiant neon arc
      const grad = ctx.createRadialGradient(cx, cy, 42, cx, cy, 122);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.55, cssHex);
      grad.addColorStop(0.84, '#ffffff');
      grad.addColorStop(0.96, '#fde047');
      grad.addColorStop(1, 'rgba(255,255,255,0)');

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, 120, -1.35, 1.35, false);
      ctx.arc(cx - 16, cy, 78, 1.35, -1.35, true);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // White-hot blazing leading edge
      ctx.beginPath();
      ctx.arc(cx, cy, 108, -1.15, 1.15, false);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.shadowColor = cssHex;
      ctx.shadowBlur = 18;
      ctx.stroke();

      // Flying anime energy sparks along slash
      ctx.fillStyle = '#fef9c3';
      for (let i = 0; i < 10; i += 1) {
        const a = -1.1 + (i / 9) * 2.2;
        const r = 88 + (i % 3) * 14;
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
    roughness: opts?.roughness ?? 0.5,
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
    opacity: 0.52,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.03;
  return mesh;
}

// Crisp upright anime-chibi 2.5D hero sprite standing inside the 3D isometric lab!
export function createHeroVoxelRig(avatarId: AvatarId, weaponId: WeaponId): VoxelHeroRig {
  const root = new THREE.Group();
  const av = AVATARS.find((a) => a.id === avatarId) || AVATARS[0];

  root.add(makeShadowDisc(0.95));

  // Crisp glowing player ground indicator ring
  const footRing = new THREE.Mesh(
    new THREE.RingGeometry(0.82, 0.98, 28),
    new THREE.MeshBasicMaterial({
      color: av.accentColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
    })
  );
  footRing.rotation.x = -Math.PI / 2;
  footRing.position.y = 0.04;
  root.add(footRing);

  // Load transparent anime-chibi PNG texture
  let tex = heroTexCache.get(av.portraitUrl);
  if (!tex) {
    tex = texLoader.load(av.portraitUrl);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    heroTexCache.set(av.portraitUrl, tex);
  }

  const spriteMat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    alphaTest: 0.08,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(spriteMat);
  const baseScaleX = 2.65;
  const baseScaleY = 3.25;
  sprite.scale.set(baseScaleX, baseScaleY, 1);
  sprite.position.set(0, 1.52, 0);
  sprite.renderOrder = 6;
  root.add(sprite);

  // Golden Chrono Clock Halo (visible & rotating during Time Stop)
  const clockHalo = new THREE.Group();
  clockHalo.position.y = 0.08;
  const ringMesh = new THREE.Mesh(
    new THREE.RingGeometry(1.25, 1.48, 36),
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    })
  );
  ringMesh.rotation.x = -Math.PI / 2;
  clockHalo.add(ringMesh);
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    const tick = makeBox(0.09, 0.04, 0.28, 0xfef08a, {
      emissive: 0xfacc15,
      emissiveIntensity: 1.2,
    });
    tick.castShadow = false;
    tick.position.set(Math.cos(a) * 1.58, 0.02, Math.sin(a) * 1.58);
    tick.rotation.y = -a + Math.PI / 2;
    clockHalo.add(tick);
  }
  clockHalo.visible = false;
  root.add(clockHalo);

  // Orbiting 3D voxel drones (visible when Frost Drones weapon is equipped)
  const droneOrbit = new THREE.Group();
  droneOrbit.position.y = 1.45;
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2;
    const drone = makeBox(0.38, 0.26, 0.42, 0x818cf8, {
      emissive: 0x6366f1,
      emissiveIntensity: 1.0,
    });
    drone.position.set(Math.cos(a) * 1.85, 0, Math.sin(a) * 1.85);
    droneOrbit.add(drone);
  }
  droneOrbit.visible = weaponId === 'frost_drones';
  root.add(droneOrbit);

  // Quantum Shield dome
  const shieldDome = new THREE.Mesh(
    new THREE.SphereGeometry(1.42, 16, 12),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.24,
      wireframe: true,
    })
  );
  shieldDome.position.y = 1.25;
  shieldDome.visible = false;
  root.add(shieldDome);

  return {
    root,
    sprite,
    spriteMat,
    clockHalo,
    droneOrbit,
    shieldDome,
    baseScaleX,
    baseScaleY,
  };
}

// High-contrast cyber-alien & mech voxel enemies with crisp glowing golden/crimson ground rims!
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
  } else {
    rimRadius = 2.15;
    rimColor = 0xf43f5e;
    root.add(makeShadowDisc(2.0));
    leftLimb = addPart(0.7, 1.1, 0.72, 0x1e1b4b, -0.8, 0.55, 0);
    rightLimb = addPart(0.7, 1.1, 0.72, 0x1e1b4b, 0.8, 0.55, 0);
    addPart(2.4, 2.0, 1.65, 0x9f1239, 0, 2.0, 0, 0x881337, 0.3);
    addPart(2.9, 0.6, 1.22, 0xfacc15, 0, 2.88, 0, 0xd97706, 0.6);
    addPart(1.12, 0.95, 1.0, 0x0f172a, 0, 3.5, 0);
    addPart(0.92, 0.7, 0.28, 0x38bdf8, 0, 2.1, 0.9, 0x22d3ee, 1.6);
    addPart(0.3, 0.34, 2.45, 0xfb7185, 1.55, 1.95, 0.9, 0xe11d48, 1.0);
    addPart(0.3, 0.34, 2.45, 0xfb7185, -1.55, 1.95, 0.9, 0xe11d48, 1.0);
  }

  // Crisp glowing yellow/crimson silhouette rim ring under enemy feet (makes enemies pop on mobile!)
  const rimHalo = new THREE.Mesh(
    new THREE.RingGeometry(rimRadius - 0.12, rimRadius, 24),
    new THREE.MeshBasicMaterial({
      color: rimColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
    })
  );
  rimHalo.rotation.x = -Math.PI / 2;
  rimHalo.position.y = 0.04;
  root.add(rimHalo);

  return { root, body, leftLimb, rightLimb, rimHalo, materials, baseColors };
}

export function createPortalGate(roomType: RoomType): THREE.Group {
  const meta = ROOM_META[roomType];
  const g = new THREE.Group();

  const base = makeBox(3.1, 0.24, 1.35, 0x1e293b);
  base.position.y = 0.12;
  g.add(base);

  const leftPost = makeBox(0.42, 3.3, 0.5, 0x334155);
  leftPost.position.set(-1.3, 1.72, 0);
  const rightPost = makeBox(0.42, 3.3, 0.5, 0x334155);
  rightPost.position.set(1.3, 1.72, 0);

  // LED Signboard header ("ARMORY", "CHIPS", "SHOP", "BOSS" — inspired by ref2's security door!)
  const ledTex = createGateLedTexture(meta.ledText, meta.colorHex);
  const header = new THREE.Mesh(
    unitBox,
    new THREE.MeshBasicMaterial({ map: ledTex })
  );
  header.scale.set(2.9, 0.72, 0.52);
  header.position.set(0, 3.55, 0);

  const portalPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(2.18, 2.95),
    new THREE.MeshBasicMaterial({
      color: meta.colorNum,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    })
  );
  portalPlane.position.set(0, 1.65, 0);
  portalPlane.name = 'portalVortex';

  const pad = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.38, 24),
    new THREE.MeshBasicMaterial({
      color: meta.colorNum,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    })
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(0, 0.06, 1.25);

  g.add(leftPost, rightPost, header, portalPlane, pad);
  return g;
}

export function createLootBeam(rarity: LootRarity): THREE.Group {
  const meta = RARITY_META[rarity];
  const g = new THREE.Group();

  const crystal = makeBox(0.62, 0.62, 0.62, meta.num, {
    emissive: meta.num,
    emissiveIntensity: 1.2,
  });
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
    new THREE.MeshBasicMaterial({
      color: meta.num,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;

  g.add(crystal, beam, ring);
  return g;
}

// Authentic Ascend to ZERO 45° Diagonal Isometric Sci-Fi Laboratory Room!
// Camera sits at Southeast (+X, +Y, +Z), looking Northwest (-X, 0, -Z):
// So North (-Z) and West (-X) walls are tall detailed lab facades, while South (+Z) and East (+X) are cutaway curbs!
export function createRoomEnvironment(
  roomNumber: number,
  roomType: RoomType,
  zeroDepth: number
): { group: THREE.Group; obstacles: PillarObstacle[] } {
  const group = new THREE.Group();
  const obstacles: PillarObstacle[] = [];

  const theme =
    roomType === 'boss'
      ? 'boss'
      : roomType === 'shop'
        ? 'shop'
        : zeroDepth > 0
          ? 'zero'
          : 'lab';

  const accentHex =
    roomType === 'boss'
      ? '#fb7185'
      : roomType === 'shop'
        ? '#34d399'
        : zeroDepth > 0
          ? '#c084fc'
          : '#22d3ee';
  const accentNum = parseInt(accentHex.slice(1), 16);

  // Outer Cyberpunk Void Blueprint Grid (just like ref1 & ref2 outer void!)
  const voidGrid = new THREE.GridHelper(64, 32, accentNum, 0x162436);
  voidGrid.position.y = -1.3;
  (voidGrid.material as THREE.Material).transparent = true;
  (voidGrid.material as THREE.Material).opacity = 0.34;
  group.add(voidGrid);

  // Thick textured metallic voxel floor slab
  const floorTex = createLabFloorTexture(theme);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.62,
    metalness: 0.28,
  });
  const slabSideMat = new THREE.MeshStandardMaterial({
    color: 0x101924,
    roughness: 0.85,
  });
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(ROOM_HALF_W * 2 + 1.2, 1.3, ROOM_HALF_D * 2 + 1.2),
    [slabSideMat, slabSideMat, floorMat, slabSideMat, slabSideMat, slabSideMat]
  );
  slab.position.set(0, -0.65, 0);
  slab.receiveShadow = true;
  group.add(slab);

  // Glowing floor center walkway strip
  const walkway = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, ROOM_HALF_D * 1.9),
    new THREE.MeshBasicMaterial({
      color: accentNum,
      transparent: true,
      opacity: 0.14,
    })
  );
  walkway.rotation.x = -Math.PI / 2;
  walkway.position.y = 0.02;
  group.add(walkway);

  // Tall Detailed North (-Z) and West (-X) Cyberpunk Lab Walls
  const wallTex = createLabWallTexture(accentHex);
  const wallFaceMat = new THREE.MeshStandardMaterial({
    map: wallTex,
    roughness: 0.55,
    metalness: 0.35,
  });
  const wallCapMat = new THREE.MeshStandardMaterial({
    color: 0x182532,
    roughness: 0.7,
  });

  const northWall = new THREE.Mesh(
    new THREE.BoxGeometry(ROOM_HALF_W * 2 + 1.6, 3.4, 0.9),
    [wallCapMat, wallCapMat, wallCapMat, wallCapMat, wallFaceMat, wallCapMat]
  );
  northWall.position.set(0, 1.7, -ROOM_HALF_D - 0.45);
  northWall.castShadow = true;
  northWall.receiveShadow = true;

  const westWall = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 3.4, ROOM_HALF_D * 2 + 1.6),
    [wallFaceMat, wallCapMat, wallCapMat, wallCapMat, wallCapMat, wallCapMat]
  );
  westWall.position.set(-ROOM_HALF_W - 0.45, 1.7, 0);
  westWall.castShadow = true;
  westWall.receiveShadow = true;

  // Bright top neon trim along North & West walls
  const northNeon = makeBox(ROOM_HALF_W * 2 + 1.6, 0.16, 0.98, accentNum, {
    emissive: accentNum,
    emissiveIntensity: 1.1,
  });
  northNeon.position.set(0, 3.46, -ROOM_HALF_D - 0.45);

  const westNeon = makeBox(0.98, 0.16, ROOM_HALF_D * 2 + 1.6, accentNum, {
    emissive: accentNum,
    emissiveIntensity: 1.1,
  });
  westNeon.position.set(-ROOM_HALF_W - 0.45, 3.46, 0);

  // Low cutaway South (+Z) and East (+X) steel curbs so 45° SE camera NEVER gets blocked!
  const southCurb = makeBox(ROOM_HALF_W * 2 + 1.6, 0.42, 0.6, 0x1e2e3b);
  southCurb.position.set(0, 0.21, ROOM_HALF_D + 0.3);
  const eastCurb = makeBox(0.6, 0.42, ROOM_HALF_D * 2 + 1.6, 0x1e2e3b);
  eastCurb.position.set(ROOM_HALF_W + 0.3, 0.21, 0);

  const southGoldLine = makeBox(ROOM_HALF_W * 2 + 1.4, 0.08, 0.66, 0xfacc15, {
    emissive: 0xfacc15,
    emissiveIntensity: 0.75,
  });
  southGoldLine.position.set(0, 0.44, ROOM_HALF_D + 0.3);

  const eastGoldLine = makeBox(0.66, 0.08, ROOM_HALF_D * 2 + 1.4, 0xfacc15, {
    emissive: 0xfacc15,
    emissiveIntensity: 0.75,
  });
  eastGoldLine.position.set(ROOM_HALF_W + 0.3, 0.44, 0);

  group.add(
    northWall,
    westWall,
    northNeon,
    westNeon,
    southCurb,
    eastCurb,
    southGoldLine,
    eastGoldLine
  );

  // Decorative Cyberpunk Lab Consoles & Server Racks along West Wall (inspired by ref1 & ref2!)
  for (const cz of [-6.2, -1.2, 4.2]) {
    const consoleBase = makeBox(0.95, 1.5, 1.6, 0x1e293b);
    consoleBase.position.set(-ROOM_HALF_W + 0.5, 0.75, cz);
    const screen = makeBox(0.12, 0.7, 1.2, accentNum, {
      emissive: accentNum,
      emissiveIntensity: 1.0,
    });
    screen.position.set(-ROOM_HALF_W + 1.0, 1.05, cz);
    group.add(consoleBase, screen);
  }

  // Decorative Stepped Tech Stairway in Northwest Corner (like ref2's facility steps!)
  for (let s = 0; s < 5; s += 1) {
    const step = makeBox(1.8, 0.28, 0.55, 0x334e5e);
    step.position.set(-ROOM_HALF_W + 1.8, 0.14 + s * 0.28, -ROOM_HALF_D + 2.6 - s * 0.48);
    group.add(step);
  }

  // Tactical Lab Cover Pillars / Energy Cores
  if (roomType !== 'shop') {
    const layout = roomType === 'boss' ? 2 : roomNumber % 3;
    const coords: [number, number][] =
      layout === 0
        ? [
            [-4.6, -3.2],
            [4.6, -3.2],
            [-4.6, 3.4],
            [4.6, 3.4],
          ]
        : layout === 1
          ? [
              [-4.2, 0.2],
              [4.2, 0.2],
            ]
          : [
              [-5.8, -4.0],
              [5.8, -4.0],
              [-5.8, 4.0],
              [5.8, 4.0],
            ];

    for (const [px, pz] of coords) {
      const pBase = makeBox(1.5, 2.25, 1.5, 0x243847);
      pBase.position.set(px, 1.12, pz);
      const pTrim = makeBox(1.62, 0.18, 1.62, 0xfacc15, {
        emissive: 0xfacc15,
        emissiveIntensity: 0.8,
      });
      pTrim.position.set(px, 2.28, pz);
      const pCore = makeBox(1.56, 0.55, 1.56, accentNum, {
        emissive: accentNum,
        emissiveIntensity: 0.65,
      });
      pCore.position.set(px, 1.1, pz);
      group.add(pBase, pTrim, pCore);
      obstacles.push({ x: px, z: pz, halfW: 0.85, halfD: 0.85 });
    }
  } else {
    // Shop Room Center Holographic Merchant Kiosk ("艾昂")
    const desk = makeBox(3.6, 1.05, 1.7, 0x064e3b);
    desk.position.set(0, 0.52, -2.0);
    const holo = makeBox(1.3, 1.5, 1.3, 0x34d399, {
      emissive: 0x10b981,
      emissiveIntensity: 1.1,
    });
    holo.position.set(0, 2.0, -2.0);
    holo.rotation.y = Math.PI / 4;
    group.add(desk, holo);
    obstacles.push({ x: 0, z: -2.0, halfW: 1.9, halfD: 1.0 });
  }

  return { group, obstacles };
}
