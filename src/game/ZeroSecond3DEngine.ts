import * as THREE from 'three';
import {
  type AvatarId,
  type AvatarSpec,
  type PlayerProfile,
  type RoomType,
  type RunSummary,
  type TechChipSpec,
  type WeaponInstance,
  ROOM_META,
  TECH_CHIPS,
  WEAPONS,
  getAvatarById,
  rollWeaponLoot,
} from '../data/gameData';
import { soundEngine } from '../audio/soundEngine';
import {
  type PillarObstacle,
  type VoxelEnemyRig,
  type VoxelHeroRig,
  ROOM_HALF_D,
  ROOM_HALF_W,
  createEnemyVoxelRig,
  createHeroVoxelRig,
  createLootBeam,
  createPortalGate,
  createRoomEnvironment,
  createWeaponMesh,
} from './VoxelFactory';

export interface HudSnapshot {
  timeRemaining: number;
  maxTime: number;
  timeSafePaused: boolean;
  hp: number;
  maxHp: number;
  shield: number;
  roomNumber: number;
  roomType: RoomType;
  roomTitle: string;
  zeroDepth: number;
  enemiesRemaining: number;
  kills: number;
  gold: number;
  score: number;
  xp: number;
  xpNeeded: number;
  level: number;
  timeStopActive: boolean;
  timeStopGauge: number;
  dashCdRatio: number;
  skill1CdSec: number;
  skill1MaxCdSec: number;
  skill2CdSec: number;
  skill2MaxCdSec: number;
  equippedWeapon: WeaponInstance;
  bossName: string | null;
  bossHpRatio: number;
  bannerText: string | null;
  nearbyPortal: { index: number; roomType: RoomType; title: string; subtitle: string; icon: string } | null;
}

export interface ShopItem {
  id: string;
  kind: 'weapon' | 'chip' | 'time' | 'heal';
  title: string;
  description: string;
  cost: number;
  sold: boolean;
  weapon?: WeaponInstance;
  chip?: TechChipSpec;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onLevelUpChoices: (choices: TechChipSpec[], rerollCost: number, currentGold: number) => void;
  onWeaponLootPrompt: (dropped: WeaponInstance, current: WeaponInstance, salvageGold: number) => void;
  onShopOpen: (items: ShopItem[], gold: number, rerollCost: number) => void;
  onRunOver: (summary: RunSummary) => void;
}

interface EnemyEntity {
  id: number;
  kind: 'striker' | 'crusher' | 'sniper' | 'carrier' | 'boss';
  rig: VoxelEnemyRig;
  x: number;
  z: number;
  vx: number;
  vz: number;
  facing: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  state: 'chase' | 'telegraph' | 'recover';
  stateTimer: number;
  attackCooldown: number;
  bossPhaseIdx: number;
  bleedStacks: number;
  bleedTimer: number;
  chronoMarks: number;
  chronoPendingDamage: number;
  hitFlash: number;
  scoreValue: number;
  goldValue: number;
  timeValue: number;
  xpValue: number;
  walkCycle: number;
  hpEl: HTMLDivElement;
  markEl: HTMLDivElement;
}

interface DangerTelegraph {
  kind: 'circle' | 'line';
  x: number;
  z: number;
  angle: number;
  radius: number;
  length: number;
  width: number;
  elapsed: number;
  duration: number;
  damage: number;
  ownerEnemyId: number;
  outerMesh: THREE.Mesh;
  fillMesh: THREE.Mesh;
  onExecute?: () => void;
}

interface Projectile3D {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  damage: number;
  radius: number;
  life: number;
  suspendedInStop: boolean;
  isCrit: boolean;
  hitIds: Set<number>;
  pierce: boolean;
}

interface VoxelDebris {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  life: number;
}

interface Pickup3D {
  mesh: THREE.Mesh;
  kind: 'time' | 'gold' | 'xp';
  x: number;
  z: number;
  value: number;
  life: number;
}

interface Portal3D {
  index: number;
  roomType: RoomType;
  mesh: THREE.Group;
  x: number;
  z: number;
  labelEl: HTMLElement;
}

interface GroundLoot3D {
  weapon: WeaponInstance;
  mesh: THREE.Group;
  x: number;
  z: number;
  labelEl: HTMLDivElement;
  prompted: boolean;
}

interface TransientFx {
  mesh: THREE.Object3D;
  life: number;
  maxLife: number;
  expandRate?: number;
  spinY?: number;
  riseY?: number;
}

interface FloatingTextItem {
  el: HTMLDivElement;
  x: number;
  y: number;
  z: number;
  life: number;
  maxLife: number;
}

const unitCubeGeo = new THREE.BoxGeometry(1, 1, 1);

export class ZeroSecond3DEngine {
  private container: HTMLElement;
  private overlayLayer: HTMLDivElement;
  private callbacks: EngineCallbacks;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private hemiLight: THREE.HemisphereLight;
  private dirLight: THREE.DirectionalLight;
  private heroLight: THREE.PointLight;

  private roomGroup: THREE.Group | null = null;
  private obstacles: PillarObstacle[] = [];
  private heroRig: VoxelHeroRig | null = null;

  private rafId = 0;
  private lastFrameTime = 0;
  private nextEntityId = 1;

  // Game State
  private avatar: AvatarSpec = getAvatarById('chrono');
  private equippedWeapon: WeaponInstance = rollWeaponLoot('chrono_twinblade', 1, 0, 'common');
  private metaLevels = { maxTimeLevel: 0, damageLevel: 0, stopGaugeLevel: 0, goldBoostLevel: 0 };

  private isPlaying = false;
  private isPaused = false;
  private modalLock = false; // chip picker, loot compare, or shop open
  private hitstopTimer = 0;
  private shakeTimer = 0;
  private shakeStrength = 0;

  // Hero spatial & combat state
  private px = 0;
  private pz = 5.4;
  private facing = -Math.PI / 2; // facing north (-Z)
  private walkCycle = 0;
  private swingAnim = 0;
  private hp = 5;
  private maxHp = 5;
  private shield = 0;
  private invulnTimer = 0;
  private dashTimer = 0;
  private dashCooldown = 0;
  private dashMaxCooldown = 1.45;
  private dashDirX = 0;
  private dashDirZ = -1;

  // Skills & Attack
  private attackTimer = 0;
  private skill1Cd = 0;
  private skill2Cd = 0;
  private comboStep = 0;

  // Core Time-Stop & Room state
  private timeRemaining = 30;
  private maxTime = 30;
  private timeStopActive = false;
  private timeStopGauge = 100;
  private timeRevivesUsed = 0;

  private roomNumber = 1;
  private roomType: RoomType = 'combat';
  private roomCleared = false;
  private zeroDepth = 0;
  private pendingSpawns = 0;
  private spawnDelay = 0;

  private kills = 0;
  private gold = 0;
  private score = 0;
  private level = 1;
  private xp = 0;
  private xpNeeded = 60;
  private collectedChips: string[] = [];
  private chipCounts: Record<string, number> = {};
  private rerollCountThisLevel = 0;
  private shopItems: ShopItem[] = [];
  private shopRerollCount = 0;
  private pendingLoot: GroundLoot3D | null = null;

  // Entities
  private enemies: EnemyEntity[] = [];
  private telegraphs: DangerTelegraph[] = [];
  private projectiles: Projectile3D[] = [];
  private debris: VoxelDebris[] = [];
  private pickups: Pickup3D[] = [];
  private portals: Portal3D[] = [];
  private groundLoots: GroundLoot3D[] = [];
  private fxList: TransientFx[] = [];
  private floatingTexts: FloatingTextItem[] = [];

  private bannerText: string | null = null;
  private bannerTimer = 0;
  private hudEmitTimer = 0;

  // Input state
  private joyX = 0;
  private joyY = 0;
  private keys = new Set<string>();
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x060913);
    this.scene.fog = new THREE.Fog(0x060913, 30, 62);

    this.camera = new THREE.PerspectiveCamera(35, Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight), 0.1, 120);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // Projected 3D->2D HTML label layer
    this.overlayLayer = document.createElement('div');
    this.overlayLayer.className = 'world-overlay-layer';
    container.appendChild(this.overlayLayer);

    // Lighting
    this.hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.95);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xf8fafc, 1.35);
    this.dirLight.position.set(10, 22, 12);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 55;
    this.dirLight.shadow.camera.left = -16;
    this.dirLight.shadow.camera.right = 16;
    this.dirLight.shadow.camera.top = 16;
    this.dirLight.shadow.camera.bottom = -16;
    this.scene.add(this.dirLight);

    this.heroLight = new THREE.PointLight(0x22d3ee, 1.8, 12);
    this.heroLight.position.set(0, 2.5, 4);
    this.scene.add(this.heroLight);

    // Build an attractive idle background room right behind the Hangar UI
    const previewEnv = createRoomEnvironment(1, 'combat', 0);
    this.roomGroup = previewEnv.group;
    this.scene.add(this.roomGroup);
    this.updateCamera(0.016, true);

    this.bindKeyboard();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.lastFrameTime = performance.now();
    this.loop(this.lastFrameTime);
  }

  private handleResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private bindKeyboard(): void {
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      this.keys.add(code);
      if (!this.isPlaying || this.isPaused || this.modalLock) return;
      if (code === 'Space') {
        e.preventDefault();
        this.toggleTimeStop();
      } else if (code === 'ShiftLeft' || code === 'ShiftRight') {
        e.preventDefault();
        this.triggerDash();
      } else if (code === 'KeyJ' || code === 'Digit1') {
        this.triggerSkill1();
      } else if (code === 'KeyK' || code === 'Digit2') {
        this.triggerSkill2();
      } else if (code === 'KeyE') {
        this.enterNearbyPortal();
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
  }

  public setJoystickVector(x: number, y: number): void {
    this.joyX = x;
    this.joyY = y;
  }

  public startNewRun(avatarId: AvatarId, profile: PlayerProfile | null): void {
    this.avatar = getAvatarById(avatarId);
    this.metaLevels = {
      maxTimeLevel: profile?.maxTimeLevel || 0,
      damageLevel: profile?.damageLevel || 0,
      stopGaugeLevel: profile?.stopGaugeLevel || 0,
      goldBoostLevel: profile?.goldBoostLevel || 0,
    };

    this.equippedWeapon = rollWeaponLoot(this.avatar.starterWeapon, 1, 0, 'common');
    this.maxHp = this.avatar.baseHp;
    this.hp = this.maxHp;
    this.shield = 0;
    this.invulnTimer = 0.8;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.dashMaxCooldown = this.avatar.id === 'sakura' ? 1.1 : 1.45;
    this.skill1Cd = 0;
    this.skill2Cd = 0;

    this.maxTime = 30 + this.metaLevels.maxTimeLevel * 2;
    this.timeRemaining = this.maxTime;
    this.timeStopActive = false;
    this.timeStopGauge = 100;
    this.timeRevivesUsed = 0;

    this.roomNumber = 1;
    this.zeroDepth = 0;
    this.kills = 0;
    this.gold = 0;
    this.score = 0;
    this.level = 1;
    this.xp = 0;
    this.xpNeeded = 55;
    this.collectedChips = [];
    this.chipCounts = {};

    // Rebuild 3D Hero Rig
    if (this.heroRig) {
      this.scene.remove(this.heroRig.root);
    }
    this.heroRig = createHeroVoxelRig(this.avatar.id, this.equippedWeapon.weaponId);
    this.scene.add(this.heroRig.root);
    this.heroLight.color.setHex(this.avatar.accentColor);

    this.isPlaying = true;
    this.isPaused = false;
    this.modalLock = false;

    this.loadRoom('combat');
  }

  private loadRoom(type: RoomType): void {
    this.clearRoomEntities();
    this.roomType = type;
    this.roomCleared = false;
    this.timeStopActive = false;
    this.applyChronoLighting(false);

    if (this.roomGroup) {
      this.scene.remove(this.roomGroup);
    }
    const built = createRoomEnvironment(this.roomNumber, type, this.zeroDepth);
    this.roomGroup = built.group;
    this.obstacles = built.obstacles;
    this.scene.add(this.roomGroup);

    // Spawn player near south entrance
    this.px = 0;
    this.pz = ROOM_HALF_D - 1.8;
    this.facing = -Math.PI / 2;
    this.invulnTimer = 0.8;
    if (this.heroRig) {
      this.heroRig.root.position.set(this.px, 0, this.pz);
    }
    this.updateCamera(0.016, true);

    const meta = ROOM_META[type];
    if (type === 'shop') {
      this.roomCleared = true;
      this.showBanner(`ROOM ${this.roomNumber}・艾昂補給站（倒數安全暫停）`, 2.4);
      this.openShopRoom();
    } else if (type === 'boss') {
      this.pendingSpawns = 0;
      this.spawnEnemy('boss', 0, -3.4);
      this.spawnEnemy('striker', -5, -4);
      this.spawnEnemy('striker', 5, -4);
      soundEngine.play('boss');
      this.showBanner(
        this.zeroDepth > 0
          ? `ZERO 次元第 ${this.zeroDepth} 層・審判機現身！`
          : `ROOM ${this.roomNumber} BOSS・次元審判機現身！`,
        2.6
      );
    } else {
      const baseCount =
        type === 'elite'
          ? 6 + Math.min(6, Math.floor(this.roomNumber * 0.8))
          : 5 + Math.min(8, Math.floor(this.roomNumber * 0.85));
      const initialBurst = Math.min(4, baseCount);
      this.pendingSpawns = baseCount - initialBurst;
      this.spawnDelay = 1.6;
      for (let i = 0; i < initialBurst; i += 1) {
        this.spawnRoomEnemy(type === 'elite');
      }
      this.showBanner(`ROOM ${this.roomNumber}・${meta.title}`, 1.9);
    }

    this.emitHud();
  }

  private openShopRoom(): void {
    this.shopRerollCount = 0;
    this.rollShopInventory();
    this.modalLock = true;
    this.callbacks.onShopOpen(this.shopItems, this.gold, this.getShopRerollCost());
  }

  private getShopRerollCost(): number {
    return 20 + this.shopRerollCount * 15;
  }

  private rollShopInventory(): void {
    const wpn = rollWeaponLoot(null, this.roomNumber + 1, this.zeroDepth, 'rare');
    const chip = TECH_CHIPS[Math.floor(Math.random() * TECH_CHIPS.length)];
    const wpnCost = wpn.rarity === 'legendary' ? 140 : wpn.rarity === 'epic' ? 95 : 60;

    this.shopItems = [
      {
        id: 'shop_wpn',
        kind: 'weapon',
        title: wpn.name,
        description: `戰力 ${wpn.powerRating}｜傷害 ${wpn.damage}${wpn.affixes.length ? '｜' + wpn.affixes.map((a) => a.label).join('、') : ''}`,
        cost: wpnCost,
        sold: false,
        weapon: wpn,
      },
      {
        id: 'shop_chip',
        kind: 'chip',
        title: `${chip.icon} ${chip.name}`,
        description: chip.description,
        cost: chip.rarity === 'epic' ? 80 : 50,
        sold: false,
        chip,
      },
      {
        id: 'shop_time',
        kind: 'time',
        title: '⏳ 壓縮時間膠囊 (+12.0s)',
        description: '立即補充 12.0 秒倒數時間，大幅降低高層時間壓力。',
        cost: 45,
        sold: false,
      },
      {
        id: 'shop_heal',
        kind: 'heal',
        title: '🛡 機體全修復 (+滿血 & 2 護盾)',
        description: '回復全部生命值並加裝 2 層量子護盾。',
        cost: 40,
        sold: false,
      },
    ];
  }

  public buyShopItem(itemId: string): void {
    const item = this.shopItems.find((s) => s.id === itemId);
    if (!item || item.sold || this.gold < item.cost) return;
    this.gold -= item.cost;
    item.sold = true;
    soundEngine.play('loot');

    if (item.kind === 'weapon' && item.weapon) {
      this.equipWeapon(item.weapon);
    } else if (item.kind === 'chip' && item.chip) {
      this.collectedChips.push(item.chip.id);
      this.chipCounts[item.chip.id] = (this.chipCounts[item.chip.id] || 0) + 1;
    } else if (item.kind === 'time') {
      this.timeRemaining = Math.min(99.9, this.timeRemaining + 12.0);
    } else if (item.kind === 'heal') {
      this.hp = this.maxHp;
      this.shield = Math.min(6, this.shield + 2);
    }

    this.callbacks.onShopOpen(this.shopItems, this.gold, this.getShopRerollCost());
    this.emitHud();
  }

  public rerollShop(): void {
    const cost = this.getShopRerollCost();
    if (this.gold < cost) return;
    this.gold -= cost;
    this.shopRerollCount += 1;
    soundEngine.play('pickup');
    this.rollShopInventory();
    this.callbacks.onShopOpen(this.shopItems, this.gold, this.getShopRerollCost());
    this.emitHud();
  }

  public closeShopAndContinue(): void {
    this.modalLock = false;
    if (this.portals.length === 0) {
      this.spawnNextPortals();
    }
    this.emitHud();
  }

  public setPaused(paused: boolean): void {
    if (!this.isPlaying) return;
    this.isPaused = paused;
  }

  public abortRun(): void {
    if (!this.isPlaying) return;
    this.finishRun('aborted');
  }

  public toggleTimeStop(): void {
    if (!this.isPlaying || this.isPaused || this.modalLock) return;
    if (this.timeStopActive) {
      this.endTimeStop();
    } else if (this.timeStopGauge >= 14) {
      this.beginTimeStop();
    }
  }

  public triggerDash(): void {
    if (!this.isPlaying || this.isPaused || this.modalLock) return;
    if (this.dashCooldown > 0 || this.dashTimer > 0) return;

    const { mx, mz } = this.getMoveInput();
    if (Math.hypot(mx, mz) > 0.1) {
      const len = Math.hypot(mx, mz);
      this.dashDirX = mx / len;
      this.dashDirZ = mz / len;
      this.facing = Math.atan2(this.dashDirZ, this.dashDirX);
    } else {
      this.dashDirX = Math.cos(this.facing);
      this.dashDirZ = Math.sin(this.facing);
    }

    this.dashTimer = 0.18;
    this.dashCooldown = this.dashMaxCooldown;
    this.invulnTimer = Math.max(this.invulnTimer, 0.32);
    soundEngine.play('dash');

    // 3D voxel afterimage cube
    const ghost = new THREE.Mesh(
      unitCubeGeo,
      new THREE.MeshBasicMaterial({ color: this.avatar.accentColor, transparent: true, opacity: 0.6 })
    );
    ghost.scale.set(0.85, 1.5, 0.65);
    ghost.position.set(this.px, 0.85, this.pz);
    this.scene.add(ghost);
    this.fxList.push({ mesh: ghost, life: 0.25, maxLife: 0.25 });
  }

  public triggerSkill1(): void {
    if (!this.isPlaying || this.isPaused || this.modalLock || this.skill1Cd > 0) return;
    const cdMult = Math.pow(0.82, this.chipCounts.rapid_trigger || 0);
    this.skill1Cd = this.avatar.skill1.cooldownSec * cdMult;
    soundEngine.play('skill');

    const nearest = this.findNearestEnemy(this.px, this.pz, 14);
    if (nearest) {
      this.facing = Math.atan2(nearest.z - this.pz, nearest.x - this.px);
    }

    const baseDmg = this.getEffectiveWeaponDamage();

    if (this.avatar.id === 'chrono' || this.avatar.id === 'sakura') {
      // High-speed Blink / Iaido Piercing Dash Slash!
      const isSakura = this.avatar.id === 'sakura';
      const dashDist = isSakura ? 6.4 : 5.8;
      const startX = this.px;
      const startZ = this.pz;
      const dirX = Math.cos(this.facing);
      const dirZ = Math.sin(this.facing);
      const endPos = this.stepWithCollisions(startX, startZ, dirX * dashDist, dirZ * dashDist);
      this.px = endPos.x;
      this.pz = endPos.z;
      this.invulnTimer = Math.max(this.invulnTimer, 0.35);

      // Glowing 3D slash ribbon along path
      const segLen = Math.max(1.2, Math.hypot(this.px - startX, this.pz - startZ));
      const ribbon = new THREE.Mesh(
        unitCubeGeo,
        new THREE.MeshBasicMaterial({
          color: isSakura ? 0xfb7185 : 0x22d3ee,
          transparent: true,
          opacity: 0.88,
        })
      );
      ribbon.scale.set(segLen, 0.22, isSakura ? 1.5 : 1.15);
      ribbon.position.set((startX + this.px) / 2, 0.95, (startZ + this.pz) / 2);
      ribbon.rotation.y = -this.facing;
      this.scene.add(ribbon);
      this.fxList.push({ mesh: ribbon, life: 0.3, maxLife: 0.3 });

      const skillDmg = Math.round(baseDmg * (isSakura ? 2.45 : 2.15));
      let hitCount = 0;
      for (const e of [...this.enemies]) {
        const dLine = this.pointToSegmentDist(e.x, e.z, startX, startZ, this.px, this.pz);
        if (dLine <= e.radius + (isSakura ? 1.65 : 1.4)) {
          hitCount += 1;
          if (isSakura) e.bleedStacks = Math.min(25, e.bleedStacks + 4);
          this.applyHitToEnemy(e, skillDmg, true, 3.2, isSakura ? '緋櫻居合!' : '裂空閃斬!');
        }
      }
      if (hitCount > 0) {
        this.triggerHitstop(0.055);
        this.triggerShake(0.18, 0.28);
      }
    } else {
      // Gilded Gunslinger: 7-shot Golden Fan-Fire (suspends in Time Stop!)
      const fanCount = 7 + (this.chipCounts.multi_shot || 0) * 2;
      for (let i = 0; i < fanCount; i += 1) {
        const spread = (i - (fanCount - 1) / 2) * 0.14;
        this.spawnPlayerBullet(
          this.facing + spread,
          Math.round(baseDmg * 1.45),
          21,
          0xf59e0b,
          true,
          this.timeStopActive,
          true
        );
      }
      this.triggerShake(0.12, 0.16);
    }
    this.emitHud();
  }

  public triggerSkill2(): void {
    if (!this.isPlaying || this.isPaused || this.modalLock || this.skill2Cd > 0) return;
    const cdMult = Math.pow(0.82, this.chipCounts.rapid_trigger || 0);
    this.skill2Cd = this.avatar.skill2.cooldownSec * cdMult;
    soundEngine.play('heavySlam');

    const baseDmg = this.getEffectiveWeaponDamage();

    if (this.avatar.id === 'chrono') {
      // Gravity Time-Collapse Nova: pulls enemies & wipes nearby telegraphs!
      const radius = 6.2;
      this.spawnRingFx(this.px, this.pz, 0x22d3ee, radius, 0.42);
      const dmg = Math.round(baseDmg * 2.9);
      for (const e of [...this.enemies]) {
        const dist = Math.hypot(e.x - this.px, e.z - this.pz);
        if (dist <= radius + e.radius) {
          // Pull slightly inward for combo grouping
          if (!this.timeStopActive && dist > 1.8) {
            const pullAngle = Math.atan2(this.pz - e.z, this.px - e.x);
            e.x += Math.cos(pullAngle) * 1.4;
            e.z += Math.sin(pullAngle) * 1.4;
          }
          e.chronoMarks += 2;
          this.applyHitToEnemy(e, dmg, true, 1.5, '重力塌縮!');
        }
      }
      // Cancel enemy telegraphs inside domain
      this.clearTelegraphsInRadius(this.px, this.pz, radius);
      this.triggerHitstop(0.065);
      this.triggerShake(0.24, 0.35);
    } else if (this.avatar.id === 'sakura') {
      // Thousand Blossom Tempest: 360° cyclone multi-slash
      const radius = 5.6;
      for (let k = 0; k < 3; k += 1) {
        this.spawnRingFx(this.px, this.pz, k === 1 ? 0xffffff : 0xfb7185, radius * (0.7 + k * 0.18), 0.36);
      }
      const dmg = Math.round(baseDmg * 3.15);
      for (const e of [...this.enemies]) {
        const dist = Math.hypot(e.x - this.px, e.z - this.pz);
        if (dist <= radius + e.radius) {
          e.bleedStacks = Math.min(25, e.bleedStacks + 5);
          const bleedExtra = Math.round(e.bleedStacks * baseDmg * 0.35);
          this.applyHitToEnemy(e, dmg + bleedExtra, true, 3.8, '千櫻亂舞!');
        }
      }
      this.triggerHitstop(0.07);
      this.triggerShake(0.26, 0.38);
    } else {
      // Gilded Gunslinger: 5 Orbital Gold Laser Pillars from above!
      const targets = [...this.enemies]
        .sort((a, b) => Math.hypot(a.x - this.px, a.z - this.pz) - Math.hypot(b.x - this.px, b.z - this.pz))
        .slice(0, 5);

      const strikePoints: { x: number; z: number }[] = targets.map((t) => ({ x: t.x, z: t.z }));
      while (strikePoints.length < 5) {
        const a = (strikePoints.length / 5) * Math.PI * 2;
        strikePoints.push({
          x: THREE.MathUtils.clamp(this.px + Math.cos(a) * 4.2, -ROOM_HALF_W + 1, ROOM_HALF_W - 1),
          z: THREE.MathUtils.clamp(this.pz + Math.sin(a) * 4.2, -ROOM_HALF_D + 1, ROOM_HALF_D - 1),
        });
      }

      const dmg = Math.round(baseDmg * 3.1);
      for (const pt of strikePoints) {
        const pillar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.95, 1.15, 14, 14),
          new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.82 })
        );
        pillar.position.set(pt.x, 7, pt.z);
        this.scene.add(pillar);
        this.fxList.push({ mesh: pillar, life: 0.38, maxLife: 0.38 });
        this.spawnRingFx(pt.x, pt.z, 0xf59e0b, 2.6, 0.36);

        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - pt.x, e.z - pt.z) <= 2.7 + e.radius) {
            this.applyHitToEnemy(e, dmg, true, 2.5, '軌道轟炸!');
          }
        }
      }
      this.triggerHitstop(0.065);
      this.triggerShake(0.26, 0.36);
    }
    this.emitHud();
  }

  public applyChipChoice(chipId: string): void {
    this.collectedChips.push(chipId);
    this.chipCounts[chipId] = (this.chipCounts[chipId] || 0) + 1;
    if (chipId === 'aegis_shield') {
      this.shield = Math.min(6, this.shield + 2);
      this.hp = Math.min(this.maxHp, this.hp + 2);
    }
    this.modalLock = false;
    soundEngine.play('pickup');
    this.showBanner('技術晶片安裝完成！', 1.2);
    this.emitHud();
  }

  public rerollChipChoices(): void {
    const cost = this.getChipRerollCost();
    if (this.gold < cost) return;
    this.gold -= cost;
    this.rerollCountThisLevel += 1;
    soundEngine.play('pickup');
    this.openChipSelection();
    this.emitHud();
  }

  private getChipRerollCost(): number {
    return 25 + this.rerollCountThisLevel * 15;
  }

  private openChipSelection(): void {
    this.modalLock = true;
    const choices = [...TECH_CHIPS].sort(() => Math.random() - 0.5).slice(0, 3);
    this.callbacks.onLevelUpChoices(choices, this.getChipRerollCost(), this.gold);
  }

  public equipPendingWeapon(): void {
    if (!this.pendingLoot) return;
    this.equipWeapon(this.pendingLoot.weapon);
    this.removeGroundLoot(this.pendingLoot);
    this.pendingLoot = null;
    this.modalLock = false;
    soundEngine.play('loot');
    this.showBanner(`裝備：${this.equippedWeapon.name}`, 1.6);
    this.emitHud();
  }

  public salvagePendingWeapon(): void {
    if (!this.pendingLoot) return;
    const salvage = this.getSalvageValue(this.pendingLoot.weapon);
    this.gold += salvage;
    this.removeGroundLoot(this.pendingLoot);
    this.pendingLoot = null;
    this.modalLock = false;
    soundEngine.play('pickup');
    this.spawnFloatingText(this.px, 2.2, this.pz, `分解 +◆ ${salvage}`, '#fbbf24', true);
    this.emitHud();
  }

  private getSalvageValue(wpn: WeaponInstance): number {
    return wpn.rarity === 'legendary' ? 65 : wpn.rarity === 'epic' ? 40 : wpn.rarity === 'rare' ? 25 : 15;
  }

  private equipWeapon(wpn: WeaponInstance): void {
    this.equippedWeapon = wpn;
    if (this.heroRig) {
      while (this.heroRig.weaponMount.children.length > 0) {
        this.heroRig.weaponMount.remove(this.heroRig.weaponMount.children[0]);
      }
      this.heroRig.weaponMount.add(createWeaponMesh(wpn.weaponId, wpn.rarityColorNum));
      this.heroRig.droneOrbit.visible = wpn.weaponId === 'frost_drones';
    }
  }

  public enterNearbyPortal(): void {
    if (!this.isPlaying || this.isPaused || this.modalLock || this.portals.length === 0) return;
    const near = this.findNearbyPortal();
    if (!near) return;
    soundEngine.play('portal');
    this.roomNumber += 1;
    this.loadRoom(near.roomType);
  }

  public enterPortalByIndex(idx: number): void {
    if (!this.isPlaying || this.isPaused || this.modalLock) return;
    const p = this.portals.find((pt) => pt.index === idx);
    if (!p) return;
    soundEngine.play('portal');
    this.roomNumber += 1;
    this.loadRoom(p.roomType);
  }

  private beginTimeStop(): void {
    this.timeStopActive = true;
    soundEngine.play('timeStop');
    this.applyChronoLighting(true);
    this.spawnRingFx(this.px, this.pz, 0xfbbf24, 14, 0.48);

    // Freeze enemies visually in crystalline indigo-silver
    for (const e of this.enemies) {
      e.rig.materials.forEach((m) => {
        m.color.setHex(0x94a3b8);
        m.emissive.setHex(0x38bdf8);
        m.emissiveIntensity = 0.32;
      });
    }
    this.emitHud();
  }

  private endTimeStop(): void {
    if (!this.timeStopActive) return;
    this.timeStopActive = false;
    soundEngine.play('timeResume');
    this.applyChronoLighting(false);

    // Restore enemy colors
    for (const e of this.enemies) {
      e.rig.materials.forEach((m, idx) => {
        m.color.setHex(e.rig.baseColors[idx]);
        m.emissive.setHex(0x000000);
        m.emissiveIntensity = 0;
      });
    }

    // Release suspended Gilded bullets at 2x speed!
    for (const p of this.projectiles) {
      if (p.suspendedInStop) {
        p.suspendedInStop = false;
        p.vx *= 1.95;
        p.vz *= 1.95;
        p.damage = Math.round(p.damage * 1.45);
      }
    }

    // Chrono Nova burst (Chrono Walker innate OR chrono_nova chip)
    const novaStacks = (this.avatar.id === 'chrono' ? 1 : 0) + (this.chipCounts.chrono_nova || 0);
    if (novaStacks > 0) {
      const novaRadius = 5.4 + novaStacks * 1.5;
      const novaDmg = Math.round(this.getEffectiveWeaponDamage() * (2.0 + novaStacks * 0.9));
      this.spawnRingFx(this.px, this.pz, 0x22d3ee, novaRadius, 0.4);
      this.clearTelegraphsInRadius(this.px, this.pz, novaRadius);
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - this.px, e.z - this.pz) <= novaRadius + e.radius) {
          this.damageEnemy(e, novaDmg, true, 4.5, '時空崩解!');
        }
      }
    }

    // Detonate ALL stacked Chrono Marks & Bleed stacks simultaneously!
    const affixTimeStopBonus = this.equippedWeapon.affixes.reduce(
      (s, a) => s + (a.timeStopBonusPct || 0),
      0
    );
    let detonated = false;
    for (const e of [...this.enemies]) {
      if (e.hp <= 0) continue;
      let burst = 0;
      if (e.chronoMarks > 0) {
        const mult = 1.15 + Math.min(1.6, e.chronoMarks * 0.16) + affixTimeStopBonus;
        burst += Math.round(e.chronoPendingDamage * mult);
        e.chronoMarks = 0;
        e.chronoPendingDamage = 0;
        e.markEl.style.display = 'none';
      }
      if (e.bleedStacks > 0 && (this.avatar.id === 'sakura' || (this.chipCounts.crimson_bleed || 0) > 0)) {
        burst += Math.round(e.bleedStacks * this.getEffectiveWeaponDamage() * 0.65);
        e.bleedStacks = 0;
      }
      if (burst > 0) {
        detonated = true;
        this.spawnRingFx(e.x, e.z, 0xfbbf24, 2.4, 0.3);
        this.damageEnemy(e, burst, true, 5.2, `時空爆發 ${burst}!`);
      }
    }

    if (detonated || novaStacks > 0) {
      this.triggerHitstop(0.075);
      this.triggerShake(0.28, 0.42);
    }

    this.emitHud();
  }

  private applyChronoLighting(frozen: boolean): void {
    if (frozen) {
      this.scene.background = new THREE.Color(0x130b29);
      this.scene.fog = new THREE.Fog(0x130b29, 26, 56);
      this.hemiLight.color.setHex(0x818cf8);
      this.hemiLight.intensity = 0.65;
      this.dirLight.color.setHex(0xc4b5fd);
      this.dirLight.intensity = 0.85;
      if (this.heroRig) this.heroRig.clockHalo.visible = true;
    } else {
      this.scene.background = new THREE.Color(0x060913);
      this.scene.fog = new THREE.Fog(0x060913, 30, 62);
      this.hemiLight.color.setHex(0x93c5fd);
      this.hemiLight.intensity = 0.95;
      this.dirLight.color.setHex(0xf8fafc);
      this.dirLight.intensity = 1.35;
      if (this.heroRig) this.heroRig.clockHalo.visible = false;
    }
  }

  private loop = (now: number): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const rawDt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;

    if (this.isPlaying && !this.isPaused && !this.modalLock) {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= rawDt;
        this.updateCamera(rawDt, false);
      } else {
        this.stepSimulation(rawDt);
      }
    } else {
      // Gentle idle portal/loot animation even when modal is open
      this.animateAmbientObjects(rawDt);
    }

    this.projectWorldLabels();
    this.renderer.render(this.scene, this.camera);
  };

  private stepSimulation(dt: number): void {
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }

    // Skill & Dash cooldowns (still tick during Time Stop so player feels godlike!)
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.skill1Cd > 0) this.skill1Cd = Math.max(0, this.skill1Cd - dt);
    if (this.skill2Cd > 0) this.skill2Cd = Math.max(0, this.skill2Cd - dt);

    // Core 30.0s Countdown & Time-Stop Gauge
    const timeSafePaused = this.roomType === 'shop' || this.roomCleared;
    if (this.timeStopActive) {
      const eff =
        Math.pow(0.76, this.chipCounts.stop_duration || 0) *
        (1 - this.metaLevels.stopGaugeLevel * 0.045);
      this.timeStopGauge -= this.avatar.stopDrainPerSec * Math.max(0.32, eff) * dt;
      if (this.timeStopGauge <= 0) {
        this.timeStopGauge = 0;
        this.endTimeStop();
      }
    } else {
      const recharge = 8.0 + this.metaLevels.stopGaugeLevel * 1.0;
      this.timeStopGauge = Math.min(100, this.timeStopGauge + recharge * dt);
      if (!timeSafePaused) {
        this.timeRemaining -= dt;
        if (this.timeRemaining <= 0) {
          this.timeRemaining = 0;
          this.finishRun('time_up');
          return;
        }
      }
    }

    // Player Movement & Voxel Animation
    let moveSpeed = this.avatar.moveSpeed * (this.timeStopActive ? 1.24 : 1.0);
    let dx = 0;
    let dz = 0;

    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      moveSpeed = 22.5;
      dx = this.dashDirX * moveSpeed * dt;
      dz = this.dashDirZ * moveSpeed * dt;
    } else {
      const { mx, mz } = this.getMoveInput();
      dx = mx * moveSpeed * dt;
      dz = mz * moveSpeed * dt;
      if (Math.hypot(mx, mz) > 0.12) {
        this.facing = Math.atan2(mz, mx);
      }
    }

    const nextPos = this.stepWithCollisions(this.px, this.pz, dx, dz);
    const movedDist = Math.hypot(nextPos.x - this.px, nextPos.z - this.pz);
    this.px = nextPos.x;
    this.pz = nextPos.z;

    // Auto-target nearest enemy within weapon reach (for crisp action feel on portrait phone!)
    const weaponSpec = WEAPONS[this.equippedWeapon.weaponId];
    const target = this.findNearestEnemy(this.px, this.pz, weaponSpec.range + 1.4);
    if (target) {
      const aimAngle = Math.atan2(target.z - this.pz, target.x - this.px);
      if (movedDist < 0.01 || Math.hypot(target.x - this.px, target.z - this.pz) <= weaponSpec.range + 0.5) {
        this.facing = aimAngle;
      }
      this.attackTimer -= dt * 1000;
      if (this.attackTimer <= 0 && Math.hypot(target.x - this.px, target.z - this.pz) <= weaponSpec.range + target.radius) {
        this.attackTimer = this.getEffectiveAttackCooldownMs();
        this.performWeaponAttack(target);
      }
    } else {
      this.attackTimer = Math.max(0, this.attackTimer - dt * 1000);
    }

    // Animate 3D Hero Rig
    if (this.heroRig) {
      this.heroRig.root.position.set(this.px, 0, this.pz);
      this.heroRig.body.rotation.y = -this.facing + Math.PI / 2;

      if (movedDist > 0.01) {
        this.walkCycle += dt * 15;
        this.heroRig.leftLeg.rotation.x = Math.sin(this.walkCycle) * 0.65;
        this.heroRig.rightLeg.rotation.x = -Math.sin(this.walkCycle) * 0.65;
        this.heroRig.body.position.y = Math.abs(Math.sin(this.walkCycle)) * 0.12;
      } else {
        this.heroRig.leftLeg.rotation.x *= 0.8;
        this.heroRig.rightLeg.rotation.x *= 0.8;
        this.heroRig.body.position.y *= 0.8;
      }

      if (this.swingAnim > 0) {
        this.swingAnim = Math.max(0, this.swingAnim - dt * 6.5);
        this.heroRig.rightArm.rotation.x = -1.25 * Math.sin(this.swingAnim * Math.PI);
        this.heroRig.rightArm.rotation.y = (this.comboStep % 2 === 0 ? 1 : -1) * 0.9 * Math.sin(this.swingAnim * Math.PI);
      } else {
        this.heroRig.rightArm.rotation.x *= 0.8;
        this.heroRig.rightArm.rotation.y *= 0.8;
      }

      if (this.heroRig.clockHalo.visible) {
        this.heroRig.clockHalo.rotation.y += dt * 1.6;
      }
      if (this.heroRig.droneOrbit.visible) {
        this.heroRig.droneOrbit.rotation.y += dt * 2.8;
      }
      this.heroRig.shieldDome.visible = this.shield > 0;
      this.heroRig.root.visible = !(this.invulnTimer > 0 && Math.floor(this.invulnTimer * 20) % 2 === 0);
    }
    this.heroLight.position.set(this.px, 2.8, this.pz);

    // Room enemy reinforcement spawns (paused in Time Stop!)
    if (!this.timeStopActive && this.pendingSpawns > 0) {
      this.spawnDelay -= dt;
      if (this.spawnDelay <= 0 && this.enemies.length < 7) {
        this.spawnRoomEnemy(this.roomType === 'elite');
        this.pendingSpawns -= 1;
        this.spawnDelay = 1.45;
      }
    }

    this.updateEnemies(dt);
    this.updateTelegraphs(dt);
    this.updateProjectiles(dt);
    this.updatePickups(dt);
    this.updateDebris(dt);
    this.updateFx(dt);
    this.updateFloatingTexts(dt);
    this.animateAmbientObjects(dt);
    this.checkGroundLootProximity();
    this.checkPortalWalkIn();
    this.updateCamera(dt, false);

    this.hudEmitTimer -= dt;
    if (this.hudEmitTimer <= 0) {
      this.hudEmitTimer = 0.05;
      this.emitHud();
    }
  }

  private performWeaponAttack(target: EnemyEntity): void {
    const spec = WEAPONS[this.equippedWeapon.weaponId];
    const baseDmg = this.getEffectiveWeaponDamage();
    const affixCrit = this.equippedWeapon.affixes.reduce((s, a) => s + (a.critPct || 0), 0);
    const critChance = 0.12 + affixCrit + (this.chipCounts.crit_overdrive || 0) * 0.16 + (this.timeStopActive ? 0.18 : 0);
    const critMult = 1.7 + (this.chipCounts.crit_overdrive || 0) * 0.4;
    const extraShots = this.chipCounts.multi_shot || 0;

    this.swingAnim = 1.0;
    this.comboStep = (this.comboStep + 1) % 3;

    if (spec.category === 'melee') {
      const isHeavy = spec.id === 'breaker_greatsword';
      soundEngine.play(isHeavy ? 'heavySlam' : 'slash');

      // 3D glowing curved slash arc mesh!
      const arcMesh = new THREE.Mesh(
        new THREE.RingGeometry(spec.range * 0.42, spec.range * 0.96, 18, 1, -spec.arcRad / 2, spec.arcRad),
        new THREE.MeshBasicMaterial({
          color: spec.color,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.84,
        })
      );
      arcMesh.rotation.x = -Math.PI / 2;
      arcMesh.rotation.z = -this.facing;
      arcMesh.position.set(this.px, 0.92, this.pz);
      this.scene.add(arcMesh);
      this.fxList.push({ mesh: arcMesh, life: 0.16, maxLife: 0.16, expandRate: 1.8 });

      let hitAny = false;
      for (const e of [...this.enemies]) {
        const dist = Math.hypot(e.x - this.px, e.z - this.pz);
        if (dist <= spec.range + e.radius) {
          const ang = Math.atan2(e.z - this.pz, e.x - this.px);
          const diff = Math.abs(Math.atan2(Math.sin(ang - this.facing), Math.cos(ang - this.facing)));
          if (diff <= spec.arcRad * 0.62 || dist < 1.8) {
            const isCrit = Math.random() < critChance;
            const comboMult = this.comboStep === 2 ? 1.25 : 1.0;
            const dmg = Math.round(baseDmg * comboMult * (isCrit ? critMult : 1));
            if (spec.id === 'sakura_katana') e.bleedStacks = Math.min(25, e.bleedStacks + 1);
            this.applyHitToEnemy(e, dmg, isCrit, isHeavy ? 3.8 : 1.7);
            hitAny = true;
          }
        }
      }

      if (hitAny && (isHeavy || this.comboStep === 2)) {
        this.triggerHitstop(isHeavy ? 0.048 : 0.024);
        this.triggerShake(0.1, isHeavy ? 0.2 : 0.09);
      }

      // Multi-shot chip or 3rd combo hit fires an extra crescent blade wave
      if (extraShots > 0 || (spec.id === 'chrono_twinblade' && this.comboStep === 2)) {
        const waveCount = Math.max(1, extraShots);
        for (let i = 0; i < waveCount; i += 1) {
          const spread = (i - (waveCount - 1) / 2) * 0.18;
          this.spawnPlayerBullet(
            this.facing + spread,
            Math.round(baseDmg * 0.72),
            18,
            spec.color,
            false,
            false,
            true
          );
        }
      }
      return;
    }

    if (spec.id === 'quantum_railgun') {
      soundEngine.play('skill');
      const dirX = Math.cos(this.facing);
      const dirZ = Math.sin(this.facing);
      const endX = this.px + dirX * spec.range;
      const endZ = this.pz + dirZ * spec.range;

      const beam = new THREE.Mesh(
        unitCubeGeo,
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.92 })
      );
      beam.scale.set(spec.range, 0.24, 0.36);
      beam.position.set(this.px + dirX * (spec.range / 2), 1.0, this.pz + dirZ * (spec.range / 2));
      beam.rotation.y = -this.facing;
      this.scene.add(beam);
      this.fxList.push({ mesh: beam, life: 0.2, maxLife: 0.2 });

      for (const e of [...this.enemies]) {
        const dLine = this.pointToSegmentDist(e.x, e.z, this.px, this.pz, endX, endZ);
        if (dLine <= e.radius + 0.65) {
          const isCrit = Math.random() < critChance;
          this.applyHitToEnemy(e, Math.round(baseDmg * (isCrit ? critMult : 1)), isCrit, 2.2);
        }
      }
      this.triggerShake(0.08, 0.12);
      return;
    }

    // Ranged pistols or Frost Drones
    soundEngine.play('shoot');
    const baseShots = spec.id === 'frost_drones' ? 3 : spec.id === 'gilded_pistols' ? 2 : 1;
    const totalShots = baseShots + extraShots;
    const suspend = this.timeStopActive && (this.avatar.id === 'gilded' || spec.id === 'gilded_pistols');

    for (let i = 0; i < totalShots; i += 1) {
      const spread = totalShots === 1 ? 0 : (i - (totalShots - 1) / 2) * 0.13;
      const isCrit = Math.random() < critChance;
      const dmg = Math.round(baseDmg * (isCrit ? critMult : 1));
      const angle = Math.atan2(target.z - this.pz, target.x - this.px) + spread;
      this.spawnPlayerBullet(angle, dmg, 21, spec.color, isCrit, suspend, false);
    }
  }

  private spawnPlayerBullet(
    angle: number,
    damage: number,
    speed: number,
    color: number,
    isCrit: boolean,
    suspendedInStop: boolean,
    pierce: boolean
  ): void {
    const mesh = new THREE.Mesh(
      unitCubeGeo,
      new THREE.MeshBasicMaterial({ color: isCrit ? 0xfef08a : color })
    );
    mesh.scale.set(0.62, 0.22, 0.22);
    const sx = this.px + Math.cos(angle) * 0.85;
    const sz = this.pz + Math.sin(angle) * 0.85;
    mesh.position.set(sx, 0.98, sz);
    mesh.rotation.y = -angle;
    this.scene.add(mesh);

    this.projectiles.push({
      mesh,
      x: sx,
      y: 0.98,
      z: sz,
      vx: Math.cos(angle) * speed,
      vz: Math.sin(angle) * speed,
      damage,
      radius: 0.42,
      life: suspendedInStop ? 6.0 : 1.15,
      suspendedInStop,
      isCrit,
      hitIds: new Set<number>(),
      pierce,
    });
  }

  private spawnRoomEnemy(isEliteRoom: boolean): void {
    const r = Math.random();
    let kind: EnemyEntity['kind'] = 'striker';
    if (isEliteRoom) {
      if (r < 0.38) kind = 'crusher';
      else if (r < 0.68) kind = 'sniper';
      else if (r < 0.88) kind = 'carrier';
      else kind = 'striker';
    } else {
      if (this.roomNumber >= 3 && r < 0.22) kind = 'carrier';
      else if (this.roomNumber >= 2 && r < 0.46) kind = 'crusher';
      else if (r < 0.7) kind = 'sniper';
      else kind = 'striker';
    }

    // Spawn in north/side half of room away from player
    let sx = (Math.random() - 0.5) * (ROOM_HALF_W * 1.65);
    let sz = -ROOM_HALF_D + 1.8 + Math.random() * (ROOM_HALF_D * 1.1);
    if (Math.hypot(sx - this.px, sz - this.pz) < 4.5) {
      sz = -ROOM_HALF_D + 2.2;
    }
    this.spawnEnemy(kind, sx, sz);
  }

  private spawnEnemy(kind: EnemyEntity['kind'], x: number, z: number): void {
    const rig = createEnemyVoxelRig(kind);
    rig.root.position.set(x, 0, z);
    this.scene.add(rig.root);

    const scale = 1 + (this.roomNumber - 1) * 0.2 + this.zeroDepth * 0.5;
    const stats: Record<
      EnemyEntity['kind'],
      { hp: number; speed: number; radius: number; score: number; gold: number; time: number; xp: number }
    > = {
      striker: { hp: 78, speed: 4.9, radius: 0.75, score: 80, gold: 8, time: 1.5, xp: 18 },
      sniper: { hp: 92, speed: 3.1, radius: 0.82, score: 115, gold: 10, time: 1.9, xp: 24 },
      crusher: { hp: 205, speed: 2.8, radius: 1.15, score: 210, gold: 18, time: 2.8, xp: 38 },
      carrier: { hp: 155, speed: 2.6, radius: 1.0, score: 180, gold: 16, time: 2.5, xp: 34 },
      boss: { hp: 1250, speed: 3.6, radius: 1.85, score: 2200, gold: 140, time: 12.0, xp: 160 },
    };

    const st = stats[kind];
    const maxHp = Math.round(st.hp * scale);

    const hpEl = document.createElement('div');
    hpEl.className = 'enemy-hp-mini';
    hpEl.innerHTML = '<div class="enemy-hp-fill"></div>';
    hpEl.style.display = 'none';
    this.overlayLayer.appendChild(hpEl);

    const markEl = document.createElement('div');
    markEl.className = 'chrono-mark-badge';
    markEl.style.display = 'none';
    this.overlayLayer.appendChild(markEl);

    this.spawnRingFx(x, z, kind === 'boss' ? 0xf43f5e : 0xa78bfa, st.radius * 2.2, 0.32);

    this.enemies.push({
      id: this.nextEntityId++,
      kind,
      rig,
      x,
      z,
      vx: 0,
      vz: 0,
      facing: Math.PI / 2,
      radius: st.radius,
      hp: maxHp,
      maxHp,
      speed: st.speed + Math.min(1.8, this.zeroDepth * 0.35),
      state: 'chase',
      stateTimer: 0,
      attackCooldown: kind === 'boss' ? 1.1 : 1.0 + Math.random() * 0.9,
      bossPhaseIdx: 0,
      bleedStacks: 0,
      bleedTimer: 0.55,
      chronoMarks: 0,
      chronoPendingDamage: 0,
      hitFlash: 0,
      scoreValue: Math.round(st.score * (1 + this.zeroDepth * 0.45)),
      goldValue: st.gold,
      timeValue: st.time,
      xpValue: st.xp,
      walkCycle: Math.random() * 6,
      hpEl,
      markEl,
    });
  }

  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i -= 1) {
      const e = this.enemies[i];
      if (e.hp <= 0) continue;

      // Hit flash decay
      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        if (e.hitFlash <= 0 && !this.timeStopActive) {
          e.rig.materials.forEach((m, idx) => {
            m.color.setHex(e.rig.baseColors[idx]);
            m.emissive.setHex(0x000000);
            m.emissiveIntensity = 0;
          });
        }
      }

      // COMPLETELY FROZEN DURING TIME STOP!
      if (this.timeStopActive) {
        continue;
      }

      // Knockback velocity decay
      if (Math.hypot(e.vx, e.vz) > 0.2) {
        const kbNext = this.stepWithCollisions(e.x, e.z, e.vx * dt, e.vz * dt);
        e.x = kbNext.x;
        e.z = kbNext.z;
        e.vx *= Math.pow(0.05, dt);
        e.vz *= Math.pow(0.05, dt);
      }

      // Bleed ticks
      if (e.bleedStacks > 0) {
        e.bleedTimer -= dt;
        if (e.bleedTimer <= 0) {
          e.bleedTimer = 0.55;
          const bDmg = Math.max(5, Math.round(e.bleedStacks * 8));
          this.damageEnemy(e, bDmg, false, 0);
          if (e.hp <= 0) continue;
        }
      }

      const dist = Math.hypot(this.px - e.x, this.pz - e.z);
      const ang = Math.atan2(this.pz - e.z, this.px - e.x);

      if (e.state === 'telegraph') {
        e.stateTimer -= dt;
        // Dramatic wind-up bounce while telegraphing!
        e.rig.body.position.y = Math.abs(Math.sin(e.stateTimer * 18)) * 0.22;
        if (e.stateTimer <= 0) {
          e.state = 'recover';
          e.stateTimer = e.kind === 'boss' ? 0.55 : 0.45;
          e.rig.body.position.y = 0;
        }
      } else if (e.state === 'recover') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) e.state = 'chase';
      } else {
        // Chase & position
        e.facing = ang;
        e.attackCooldown -= dt;
        const desiredDist = e.kind === 'sniper' ? 7.2 : e.kind === 'carrier' ? 6.0 : e.radius + 1.4;

        if (dist > desiredDist) {
          const mv = this.stepWithCollisions(e.x, e.z, Math.cos(ang) * e.speed * dt, Math.sin(ang) * e.speed * dt);
          e.x = mv.x;
          e.z = mv.z;
          e.walkCycle += dt * 11;
          e.rig.leftLimb.rotation.x = Math.sin(e.walkCycle) * 0.55;
          e.rig.rightLimb.rotation.x = -Math.sin(e.walkCycle) * 0.55;
        }

        // Launch telegraphed action attack!
        const triggerRange = e.kind === 'striker' ? 4.4 : e.kind === 'crusher' ? 3.9 : 14;
        if (e.attackCooldown <= 0 && dist <= triggerRange) {
          this.startEnemyTelegraph(e, ang);
        }
      }

      e.rig.root.position.set(e.x, 0, e.z);
      e.rig.body.rotation.y = -e.facing + Math.PI / 2;
    }
  }

  private startEnemyTelegraph(e: EnemyEntity, angleToPlayer: number): void {
    soundEngine.play('warn');
    e.state = 'telegraph';

    if (e.kind === 'striker') {
      e.stateTimer = 0.65;
      e.attackCooldown = 2.0;
      const len = 4.6;
      const tx = e.x;
      const tz = e.z;
      this.createLineTelegraph(tx, tz, angleToPlayer, len, 1.5, 0.65, 1, e.id, () => {
        if (e.hp <= 0) return;
        const landed = this.stepWithCollisions(e.x, e.z, Math.cos(angleToPlayer) * 3.8, Math.sin(angleToPlayer) * 3.8);
        e.x = landed.x;
        e.z = landed.z;
      });
    } else if (e.kind === 'crusher') {
      e.stateTimer = 0.92;
      e.attackCooldown = 2.6;
      const cx = e.x + Math.cos(angleToPlayer) * 1.4;
      const cz = e.z + Math.sin(angleToPlayer) * 1.4;
      this.createCircleTelegraph(cx, cz, 3.1, 0.92, 1, e.id, () => {
        soundEngine.play('heavySlam');
        this.spawnRingFx(cx, cz, 0xf97316, 3.4, 0.3);
        this.triggerShake(0.16, 0.22);
      });
    } else if (e.kind === 'sniper') {
      e.stateTimer = 0.95;
      e.attackCooldown = 2.7;
      this.createLineTelegraph(e.x, e.z, angleToPlayer, 16, 0.9, 0.95, 1, e.id, () => {
        soundEngine.play('shoot');
        const beam = new THREE.Mesh(
          unitCubeGeo,
          new THREE.MeshBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.95 })
        );
        beam.scale.set(16, 0.26, 0.42);
        beam.position.set(e.x + Math.cos(angleToPlayer) * 8, 0.95, e.z + Math.sin(angleToPlayer) * 8);
        beam.rotation.y = -angleToPlayer;
        this.scene.add(beam);
        this.fxList.push({ mesh: beam, life: 0.22, maxLife: 0.22 });
      });
    } else if (e.kind === 'carrier') {
      e.stateTimer = 0.95;
      e.attackCooldown = 3.0;
      for (let k = 0; k < 3; k += 1) {
        const ox = this.px + (k === 0 ? 0 : (Math.random() - 0.5) * 4.8);
        const oz = this.pz + (k === 0 ? 0 : (Math.random() - 0.5) * 4.8);
        this.createCircleTelegraph(
          THREE.MathUtils.clamp(ox, -ROOM_HALF_W + 1.4, ROOM_HALF_W - 1.4),
          THREE.MathUtils.clamp(oz, -ROOM_HALF_D + 1.4, ROOM_HALF_D - 1.4),
          2.0,
          0.95,
          1,
          e.id
        );
      }
    } else {
      // BOSS: 3 alternating cinematic telegraphed patterns!
      const phase = e.bossPhaseIdx % 3;
      e.bossPhaseIdx += 1;
      e.attackCooldown = 2.0;

      if (phase === 0) {
        // Cross Laser Sweep (4 intersecting lanes!)
        e.stateTimer = 1.05;
        for (let k = 0; k < 4; k += 1) {
          const a = angleToPlayer + (k * Math.PI) / 2;
          this.createLineTelegraph(e.x, e.z, a, 16, 1.25, 1.05, 1, e.id, () => {
            if (k === 0) soundEngine.play('heavySlam');
            const beam = new THREE.Mesh(
              unitCubeGeo,
              new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.92 })
            );
            beam.scale.set(16, 0.36, 0.72);
            beam.position.set(e.x + Math.cos(a) * 8, 1.0, e.z + Math.sin(a) * 8);
            beam.rotation.y = -a;
            this.scene.add(beam);
            this.fxList.push({ mesh: beam, life: 0.25, maxLife: 0.25 });
          });
        }
      } else if (phase === 1) {
        // Triple Meteor Slam Rings!
        e.stateTimer = 1.05;
        const pts = [
          { x: this.px, z: this.pz },
          { x: THREE.MathUtils.clamp(this.px - 3.6, -ROOM_HALF_W + 2, ROOM_HALF_W - 2), z: THREE.MathUtils.clamp(this.pz - 2.4, -ROOM_HALF_D + 2, ROOM_HALF_D - 2) },
          { x: THREE.MathUtils.clamp(this.px + 3.6, -ROOM_HALF_W + 2, ROOM_HALF_W - 2), z: THREE.MathUtils.clamp(this.pz + 2.2, -ROOM_HALF_D + 2, ROOM_HALF_D - 2) },
        ];
        pts.forEach((pt, idx) => {
          this.createCircleTelegraph(pt.x, pt.z, 2.9, 1.05, 1, e.id, () => {
            if (idx === 0) {
              soundEngine.play('heavySlam');
              this.triggerShake(0.22, 0.3);
            }
            this.spawnRingFx(pt.x, pt.z, 0xf43f5e, 3.1, 0.32);
          });
        });
      } else {
        // Giant Boss Charge Cleave!
        e.stateTimer = 0.85;
        this.createLineTelegraph(e.x, e.z, angleToPlayer, 9.5, 2.6, 0.85, 1, e.id, () => {
          if (e.hp <= 0) return;
          soundEngine.play('heavySlam');
          const landed = this.stepWithCollisions(e.x, e.z, Math.cos(angleToPlayer) * 7.2, Math.sin(angleToPlayer) * 7.2);
          e.x = landed.x;
          e.z = landed.z;
          this.spawnRingFx(e.x, e.z, 0xfbbf24, 3.6, 0.3);
        });
      }
    }
  }

  private createCircleTelegraph(
    x: number,
    z: number,
    radius: number,
    duration: number,
    damage: number,
    ownerEnemyId: number,
    onExecute?: () => void
  ): void {
    const outerMesh = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.14, radius, 28),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
    );
    outerMesh.rotation.x = -Math.PI / 2;
    outerMesh.position.set(x, 0.06, z);

    const fillMesh = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 28),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide, transparent: true, opacity: 0.32 })
    );
    fillMesh.rotation.x = -Math.PI / 2;
    fillMesh.position.set(x, 0.05, z);
    fillMesh.scale.set(0.05, 0.05, 1);

    this.scene.add(outerMesh, fillMesh);
    this.telegraphs.push({
      kind: 'circle',
      x,
      z,
      angle: 0,
      radius,
      length: 0,
      width: 0,
      elapsed: 0,
      duration,
      damage,
      ownerEnemyId,
      outerMesh,
      fillMesh,
      onExecute,
    });
  }

  private createLineTelegraph(
    x: number,
    z: number,
    angle: number,
    length: number,
    width: number,
    duration: number,
    damage: number,
    ownerEnemyId: number,
    onExecute?: () => void
  ): void {
    const cx = x + Math.cos(angle) * (length / 2);
    const cz = z + Math.sin(angle) * (length / 2);

    const outerMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(length, width),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide, transparent: true, opacity: 0.24 })
    );
    outerMesh.rotation.x = -Math.PI / 2;
    outerMesh.rotation.z = -angle;
    outerMesh.position.set(cx, 0.05, cz);

    const fillMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(length, width),
      new THREE.MeshBasicMaterial({ color: 0xfb7185, side: THREE.DoubleSide, transparent: true, opacity: 0.5 })
    );
    fillMesh.rotation.x = -Math.PI / 2;
    fillMesh.rotation.z = -angle;
    fillMesh.position.set(cx, 0.06, cz);
    fillMesh.scale.set(1, 0.05, 1);

    this.scene.add(outerMesh, fillMesh);
    this.telegraphs.push({
      kind: 'line',
      x,
      z,
      angle,
      radius: 0,
      length,
      width,
      elapsed: 0,
      duration,
      damage,
      ownerEnemyId,
      outerMesh,
      fillMesh,
      onExecute,
    });
  }

  private updateTelegraphs(dt: number): void {
    for (let i = this.telegraphs.length - 1; i >= 0; i -= 1) {
      const t = this.telegraphs[i];
      // Remove telegraph if owning enemy was shattered before impact!
      const ownerAlive = this.enemies.some((e) => e.id === t.ownerEnemyId && e.hp > 0);
      if (!ownerAlive) {
        this.scene.remove(t.outerMesh, t.fillMesh);
        this.telegraphs.splice(i, 1);
        continue;
      }

      if (this.timeStopActive) {
        (t.outerMesh.material as THREE.MeshBasicMaterial).color.setHex(0xfbbf24);
        continue;
      } else {
        (t.outerMesh.material as THREE.MeshBasicMaterial).color.setHex(0xf43f5e);
      }

      t.elapsed += dt;
      const p = Math.min(1, t.elapsed / t.duration);
      if (t.kind === 'circle') {
        t.fillMesh.scale.set(Math.max(0.05, p), Math.max(0.05, p), 1);
      } else {
        t.fillMesh.scale.set(1, Math.max(0.05, p), 1);
      }

      if (t.elapsed >= t.duration) {
        // Execute strike check against player!
        t.onExecute?.();
        let hitPlayer = false;
        if (t.kind === 'circle') {
          hitPlayer = Math.hypot(this.px - t.x, this.pz - t.z) <= t.radius + 0.45;
        } else {
          const ex = t.x + Math.cos(t.angle) * t.length;
          const ez = t.z + Math.sin(t.angle) * t.length;
          hitPlayer = this.pointToSegmentDist(this.px, this.pz, t.x, t.z, ex, ez) <= t.width * 0.55 + 0.35;
        }
        if (hitPlayer) {
          this.damagePlayer();
        }
        this.scene.remove(t.outerMesh, t.fillMesh);
        this.telegraphs.splice(i, 1);
      }
    }
  }

  private clearTelegraphsInRadius(cx: number, cz: number, radius: number): void {
    for (let i = this.telegraphs.length - 1; i >= 0; i -= 1) {
      const t = this.telegraphs[i];
      if (Math.hypot(t.x - cx, t.z - cz) <= radius + 2) {
        this.scene.remove(t.outerMesh, t.fillMesh);
        this.telegraphs.splice(i, 1);
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i -= 1) {
      const p = this.projectiles[i];
      if (p.suspendedInStop && this.timeStopActive) {
        continue;
      }

      p.life -= dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);

      const out =
        p.life <= 0 ||
        Math.abs(p.x) > ROOM_HALF_W ||
        Math.abs(p.z) > ROOM_HALF_D ||
        this.hitsObstacle(p.x, p.z, 0.2);

      if (out) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }

      let consumed = false;
      for (const e of [...this.enemies]) {
        if (e.hp <= 0 || p.hitIds.has(e.id)) continue;
        if (Math.hypot(e.x - p.x, e.z - p.z) <= e.radius + p.radius) {
          p.hitIds.add(e.id);
          this.applyHitToEnemy(e, p.damage, p.isCrit, 1.4);
          if (!p.pierce) {
            this.scene.remove(p.mesh);
            this.projectiles.splice(i, 1);
            consumed = true;
            break;
          }
        }
      }
      if (consumed) continue;
    }
  }

  private applyHitToEnemy(
    e: EnemyEntity,
    damage: number,
    isCrit: boolean,
    knockback: number,
    customLabel?: string
  ): void {
    const affixBleed = this.equippedWeapon.affixes.reduce((s, a) => s + (a.bleedBonus || 0), 0);
    const chipBleed = this.chipCounts.crimson_bleed || 0;
    if (affixBleed + chipBleed > 0) {
      e.bleedStacks = Math.min(25, e.bleedStacks + affixBleed + chipBleed);
    }

    // Ricochet / Chain Lightning chip arcs to nearby mech!
    const chainStacks = this.chipCounts.ricochet_shot || 0;
    if (chainStacks > 0 && !customLabel?.startsWith('連鎖')) {
      const other = this.enemies.find(
        (o) => o.id !== e.id && o.hp > 0 && Math.hypot(o.x - e.x, o.z - e.z) <= 5.2
      );
      if (other) {
        const chainDmg = Math.round(damage * (0.4 + chainStacks * 0.15));
        this.damageEnemy(other, chainDmg, false, 0.8, `連鎖 ${chainDmg}`);
      }
    }

    if (this.timeStopActive) {
      e.chronoMarks += 1;
      e.chronoPendingDamage += Math.round(damage * 0.95);
      e.markEl.textContent = `⏳ x${e.chronoMarks}`;
      e.markEl.style.display = 'block';
      this.damageEnemy(e, Math.max(4, Math.round(damage * 0.32)), isCrit, 0, customLabel);
    } else {
      this.damageEnemy(e, damage, isCrit, knockback, customLabel);
    }
  }

  private damageEnemy(
    e: EnemyEntity,
    damage: number,
    isCrit: boolean,
    knockback: number,
    customLabel?: string
  ): void {
    if (e.hp <= 0) return;
    e.hp -= damage;
    e.hitFlash = 0.09;
    e.rig.materials.forEach((m) => {
      m.emissive.setHex(0xffffff);
      m.emissiveIntensity = 0.85;
    });

    if (knockback > 0 && !this.timeStopActive) {
      const ka = Math.atan2(e.z - this.pz, e.x - this.px);
      const resist = e.kind === 'boss' ? 0.18 : e.kind === 'crusher' ? 0.4 : 1.0;
      e.vx += Math.cos(ka) * knockback * 3.4 * resist;
      e.vz += Math.sin(ka) * knockback * 3.4 * resist;
    }

    soundEngine.play('hit');
    const txt = customLabel || (isCrit ? `${damage}!` : `${damage}`);
    this.spawnFloatingText(
      e.x + (Math.random() - 0.5) * 0.6,
      2.2,
      e.z,
      txt,
      customLabel ? '#fde047' : isCrit ? '#fb7185' : '#f8fafc',
      isCrit || Boolean(customLabel)
    );

    if (e.hp <= 0) {
      this.shatterEnemy(e);
    }
  }

  private shatterEnemy(e: EnemyEntity): void {
    const wasBoss = e.kind === 'boss';
    soundEngine.play('shatter');

    // Explode into 3D Voxel Cubes!
    const cubeCount = wasBoss ? 28 : e.kind === 'crusher' ? 14 : 9;
    const cubeColor = e.rig.baseColors[2] || 0xf43f5e;
    for (let k = 0; k < cubeCount; k += 1) {
      const size = wasBoss ? 0.35 + Math.random() * 0.35 : 0.22 + Math.random() * 0.22;
      const m = new THREE.Mesh(
        unitCubeGeo,
        new THREE.MeshStandardMaterial({
          color: k % 3 === 0 ? 0xfbbf24 : cubeColor,
          emissive: cubeColor,
          emissiveIntensity: 0.4,
        })
      );
      m.scale.set(size, size, size);
      m.position.set(e.x + (Math.random() - 0.5) * 0.8, 0.9 + Math.random() * 0.9, e.z + (Math.random() - 0.5) * 0.8);
      this.scene.add(m);
      const a = Math.random() * Math.PI * 2;
      const spd = 2.8 + Math.random() * (wasBoss ? 8.5 : 5.5);
      this.debris.push({
        mesh: m,
        vx: Math.cos(a) * spd,
        vy: 4.5 + Math.random() * 5.2,
        vz: Math.sin(a) * spd,
        rx: (Math.random() - 0.5) * 12,
        ry: (Math.random() - 0.5) * 12,
        life: 0.95 + Math.random() * 0.45,
      });
    }

    // Cleanup enemy visuals & overlays
    this.scene.remove(e.rig.root);
    e.hpEl.remove();
    e.markEl.remove();
    const idx = this.enemies.indexOf(e);
    if (idx !== -1) this.enemies.splice(idx, 1);

    this.kills += 1;
    this.score += e.scoreValue;

    // Kill recharges Time Stop
    const recharge = 6 + (this.chipCounts.chrono_recharge || 0) * 9;
    this.timeStopGauge = Math.min(100, this.timeStopGauge + recharge);

    // Spawn pickups
    const goldDrop = Math.round(e.goldValue * this.getGoldMultiplier());
    this.spawnPickup(e.x + 0.45, e.z, 'gold', goldDrop);
    this.spawnPickup(e.x - 0.45, e.z, 'xp', e.xpValue);
    if (wasBoss || e.kind === 'crusher' || Math.random() < 0.6) {
      this.spawnPickup(e.x, e.z - 0.4, 'time', e.timeValue * this.getTimeBonusMultiplier());
    }

    // Check if Room is now CLEARED!
    if (this.enemies.length === 0 && this.pendingSpawns === 0 && !this.roomCleared) {
      this.onRoomCleared(wasBoss);
    }
  }

  private onRoomCleared(wasBoss: boolean): void {
    this.roomCleared = true;
    if (this.timeStopActive) {
      this.endTimeStop();
    }

    const timeBonusBase = wasBoss ? 15.0 : this.roomType === 'elite' ? 12.0 : 6.5;
    const timeBonus = timeBonusBase * this.getTimeBonusMultiplier();
    this.timeRemaining = Math.min(99.9, this.timeRemaining + timeBonus);
    this.score += wasBoss ? 1500 : 350;

    this.spawnFloatingText(this.px, 2.5, this.pz, `清房成功！+${timeBonus.toFixed(1)}s`, '#22d3ee', true);

    if (wasBoss) {
      this.zeroDepth += 1;
      this.showBanner(`突破審判機！晉升 ZERO 次元第 ${this.zeroDepth} 層 (+${timeBonus.toFixed(1)}s)`, 2.8);
      this.spawnWeaponLoot(0, -1.6, rollWeaponLoot(null, this.roomNumber + 2, this.zeroDepth, 'epic'));
    } else if (this.roomType === 'weapon' || this.roomType === 'elite') {
      const minRar = this.roomType === 'elite' ? 'epic' : 'rare';
      this.spawnWeaponLoot(0, -1.6, rollWeaponLoot(null, this.roomNumber, this.zeroDepth, minRar));
      this.showBanner(`房間肅清！拾取 3D 武器光柱並前往傳送門`, 2.2);
    } else if (this.roomType === 'chip') {
      this.showBanner(`晶片實驗室通關！選擇技術晶片`, 2.0);
      this.rerollCountThisLevel = 0;
      this.openChipSelection();
    } else {
      // Standard room still has 45% chance to drop a weapon loot beam!
      if (Math.random() < 0.45) {
        this.spawnWeaponLoot(0, -1.2, rollWeaponLoot(null, this.roomNumber, this.zeroDepth));
      }
      this.showBanner(`房間肅清 (+${timeBonus.toFixed(1)}s)！走進北方傳送門繼續推進`, 2.2);
    }

    this.spawnNextPortals();
    this.emitHud();
  }

  private spawnWeaponLoot(x: number, z: number, weapon: WeaponInstance): void {
    soundEngine.play('loot');
    const mesh = createLootBeam(weapon.rarity);
    mesh.position.set(x, 0, z);
    this.scene.add(mesh);

    const labelEl = document.createElement('div');
    labelEl.className = 'world-loot-tag';
    labelEl.style.borderColor = weapon.rarityColorHex;
    labelEl.style.color = weapon.rarityColorHex;
    labelEl.textContent = `${WEAPONS[weapon.weaponId].icon} ${weapon.name}`;
    this.overlayLayer.appendChild(labelEl);

    this.groundLoots.push({ weapon, mesh, x, z, labelEl, prompted: false });
  }

  private removeGroundLoot(loot: GroundLoot3D): void {
    this.scene.remove(loot.mesh);
    loot.labelEl.remove();
    const idx = this.groundLoots.indexOf(loot);
    if (idx !== -1) this.groundLoots.splice(idx, 1);
  }

  private spawnNextPortals(): void {
    // Every 4th room is a BOSS room!
    const nextRoomNum = this.roomNumber + 1;
    let choices: RoomType[];
    if (nextRoomNum % 4 === 0) {
      choices = ['boss'];
    } else {
      const pool: RoomType[] = ['weapon', 'chip', 'elite', 'shop', 'combat'];
      // Avoid offering shop twice in a row
      const filtered = this.roomType === 'shop' ? pool.filter((t) => t !== 'shop') : pool;
      choices = [...filtered].sort(() => Math.random() - 0.5).slice(0, 3);
      // Guarantee at least one weapon or chip room for fun progression
      if (!choices.includes('weapon') && !choices.includes('chip')) {
        choices[0] = Math.random() < 0.5 ? 'weapon' : 'chip';
      }
    }

    const xs = choices.length === 1 ? [0] : choices.length === 2 ? [-4.2, 4.2] : [-5.8, 0, 5.8];
    const z = -ROOM_HALF_D + 0.9;

    choices.forEach((rType, idx) => {
      const mesh = createPortalGate(rType);
      mesh.position.set(xs[idx], 0, z);
      this.scene.add(mesh);

      const meta = ROOM_META[rType];
      const labelEl = document.createElement('button');
      labelEl.type = 'button';
      labelEl.className = 'world-portal-tag';
      labelEl.style.borderColor = meta.colorHex;
      labelEl.innerHTML = `<span style="color:${meta.colorHex}">${meta.icon} ${meta.title}</span><small>${meta.subtitle}</small>`;
      labelEl.addEventListener('click', () => this.enterPortalByIndex(idx));
      this.overlayLayer.appendChild(labelEl);

      this.portals.push({ index: idx, roomType: rType, mesh, x: xs[idx], z: z + 1.15, labelEl });
    });
  }

  private checkGroundLootProximity(): void {
    if (this.modalLock || this.pendingLoot) return;
    for (const loot of this.groundLoots) {
      if (loot.prompted) continue;
      if (Math.hypot(this.px - loot.x, this.pz - loot.z) <= 1.7) {
        loot.prompted = true;
        this.pendingLoot = loot;
        this.modalLock = true;
        this.callbacks.onWeaponLootPrompt(loot.weapon, this.equippedWeapon, this.getSalvageValue(loot.weapon));
        break;
      }
    }
  }

  private checkPortalWalkIn(): void {
    if (this.modalLock || this.portals.length === 0) return;
    for (const p of this.portals) {
      if (Math.hypot(this.px - p.x, this.pz - p.z) <= 1.35) {
        this.enterPortalByIndex(p.index);
        break;
      }
    }
  }

  private findNearbyPortal(): Portal3D | null {
    let best: Portal3D | null = null;
    let bestD = 3.6;
    for (const p of this.portals) {
      const d = Math.hypot(this.px - p.x, this.pz - p.z);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  private spawnPickup(x: number, z: number, kind: Pickup3D['kind'], value: number): void {
    const color = kind === 'time' ? 0x22d3ee : kind === 'gold' ? 0xf59e0b : 0xa78bfa;
    const mesh = new THREE.Mesh(
      unitCubeGeo,
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9 })
    );
    const s = kind === 'time' ? 0.44 : kind === 'gold' ? 0.36 : 0.28;
    mesh.scale.set(s, s, s);
    mesh.position.set(x, 0.45, z);
    this.scene.add(mesh);
    this.pickups.push({ mesh, kind, x, z, value, life: 20 });
  }

  private updatePickups(dt: number): void {
    const magnetDist = this.roomCleared ? 28 : 4.2 + (this.chipCounts.magnet_field || 0) * 5.0;
    for (let i = this.pickups.length - 1; i >= 0; i -= 1) {
      const pk = this.pickups[i];
      pk.mesh.rotation.y += dt * 3.5;
      if (!this.timeStopActive && !this.roomCleared) pk.life -= dt;
      if (pk.life <= 0) {
        this.scene.remove(pk.mesh);
        this.pickups.splice(i, 1);
        continue;
      }

      const d = Math.hypot(this.px - pk.x, this.pz - pk.z);
      if (d < magnetDist) {
        const a = Math.atan2(this.pz - pk.z, this.px - pk.x);
        const pullSpd = this.roomCleared ? 18 : 13.5;
        pk.x += Math.cos(a) * pullSpd * dt;
        pk.z += Math.sin(a) * pullSpd * dt;
        pk.mesh.position.set(pk.x, 0.45 + Math.sin(pk.life * 6) * 0.1, pk.z);
      }

      if (d < 1.05) {
        if (pk.kind === 'time') {
          this.timeRemaining = Math.min(99.9, this.timeRemaining + pk.value);
          this.score += Math.round(pk.value * 30);
          this.spawnFloatingText(this.px, 2.3, this.pz, `+${pk.value.toFixed(1)}s`, '#22d3ee', false);
        } else if (pk.kind === 'gold') {
          this.gold += pk.value;
          this.score += pk.value * 5;
        } else {
          this.gainXp(pk.value);
        }
        soundEngine.play('pickup');
        this.scene.remove(pk.mesh);
        this.pickups.splice(i, 1);
      }
    }
  }

  private gainXp(amount: number): void {
    this.xp += amount;
    if (this.xp >= this.xpNeeded) {
      this.xp -= this.xpNeeded;
      this.level += 1;
      this.xpNeeded = Math.round(this.xpNeeded * 1.32 + 28);
      this.rerollCountThisLevel = 0;
      soundEngine.play('levelUp');
      this.openChipSelection();
    }
  }

  private damagePlayer(): void {
    if (this.invulnTimer > 0 || this.timeStopActive) return;
    this.invulnTimer = 0.9;
    this.triggerShake(0.2, 0.28);

    if (this.shield > 0) {
      this.shield -= 1;
      soundEngine.play('hit');
      this.spawnFloatingText(this.px, 2.3, this.pz, '護盾抵擋!', '#38bdf8', true);
      this.emitHud();
      return;
    }

    this.hp -= 1;
    soundEngine.play('hurt');
    this.spawnFloatingText(this.px, 2.3, this.pz, '-1 HP', '#fb7185', true);

    if (this.hp <= 0) {
      if (this.timeRemaining > 12.0) {
        this.timeRemaining -= 10.0;
        this.hp = this.maxHp;
        this.invulnTimer = 2.0;
        this.timeRevivesUsed += 1;
        soundEngine.play('revive');
        this.spawnRingFx(this.px, this.pz, 0xfbbf24, 9.0, 0.45);
        this.clearTelegraphsInRadius(this.px, this.pz, 12);
        this.showBanner('時空逆轉復活！消耗 10.0 秒重返戰場', 2.4);
      } else {
        this.finishRun('defeated');
      }
    }
    this.emitHud();
  }

  private updateDebris(dt: number): void {
    if (this.timeStopActive) return;
    for (let i = this.debris.length - 1; i >= 0; i -= 1) {
      const d = this.debris[i];
      d.life -= dt;
      d.vy -= 18 * dt;
      d.mesh.position.x += d.vx * dt;
      d.mesh.position.y += d.vy * dt;
      d.mesh.position.z += d.vz * dt;
      d.mesh.rotation.x += d.rx * dt;
      d.mesh.rotation.y += d.ry * dt;

      if (d.mesh.position.y < 0.16) {
        d.mesh.position.y = 0.16;
        d.vy = Math.abs(d.vy) * 0.42;
        d.vx *= 0.72;
        d.vz *= 0.72;
      }

      if (d.life <= 0) {
        this.scene.remove(d.mesh);
        this.debris.splice(i, 1);
      } else if (d.life < 0.3) {
        const s = d.life / 0.3;
        d.mesh.scale.multiplyScalar(0.95 + s * 0.05);
      }
    }
  }

  private updateFx(dt: number): void {
    for (let i = this.fxList.length - 1; i >= 0; i -= 1) {
      const fx = this.fxList[i];
      fx.life -= dt;
      if (fx.expandRate) {
        const g = 1 + fx.expandRate * dt;
        fx.mesh.scale.multiplyScalar(g);
      }
      if (fx.spinY) fx.mesh.rotation.y += fx.spinY * dt;
      if (fx.riseY) fx.mesh.position.y += fx.riseY * dt;

      if (fx.mesh instanceof THREE.Mesh && fx.mesh.material instanceof THREE.Material && 'opacity' in fx.mesh.material) {
        (fx.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (fx.life / fx.maxLife) * 0.85);
      }

      if (fx.life <= 0) {
        this.scene.remove(fx.mesh);
        this.fxList.splice(i, 1);
      }
    }
  }

  private animateAmbientObjects(dt: number): void {
    const t = performance.now() * 0.003;
    for (const p of this.portals) {
      const vortex = p.mesh.getObjectByName('portalVortex') as THREE.Mesh | undefined;
      if (vortex && vortex.material instanceof THREE.MeshBasicMaterial) {
        vortex.material.opacity = 0.35 + Math.sin(t * 2 + p.index) * 0.14;
      }
    }
    for (const l of this.groundLoots) {
      const cry = l.mesh.getObjectByName('lootCrystal');
      if (cry) {
        cry.rotation.y += dt * 2.4;
        cry.rotation.x += dt * 1.4;
        cry.position.y = 0.78 + Math.sin(t * 1.8) * 0.16;
      }
    }
  }

  private spawnRingFx(x: number, z: number, color: number, targetRadius: number, duration: number): void {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.4, 0.85, 28),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.12, z);
    this.scene.add(mesh);
    this.fxList.push({ mesh, life: duration, maxLife: duration, expandRate: targetRadius * 2.1 });
  }

  private spawnFloatingText(x: number, y: number, z: number, text: string, color: string, big: boolean): void {
    const el = document.createElement('div');
    el.className = `float-dmg${big ? ' big' : ''}`;
    el.textContent = text;
    el.style.color = color;
    this.overlayLayer.appendChild(el);
    this.floatingTexts.push({ el, x, y, z, life: 0.65, maxLife: 0.65 });
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i -= 1) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y += dt * 2.4;
      ft.el.style.opacity = String(Math.max(0, ft.life / ft.maxLife));
      if (ft.life <= 0) {
        ft.el.remove();
        this.floatingTexts.splice(i, 1);
      }
    }
  }

  private projectToScreen(x: number, y: number, z: number): { sx: number; sy: number; visible: boolean } {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    return {
      sx: (v.x * 0.5 + 0.5) * w,
      sy: (-v.y * 0.5 + 0.5) * h,
      visible: v.z < 1,
    };
  }

  private projectWorldLabels(): void {
    for (const e of this.enemies) {
      if (e.kind !== 'boss' && e.hp < e.maxHp) {
        const pos = this.projectToScreen(e.x, e.kind === 'crusher' ? 2.8 : 2.1, e.z);
        e.hpEl.style.display = pos.visible ? 'block' : 'none';
        e.hpEl.style.transform = `translate3d(${pos.sx}px, ${pos.sy}px, 0) translate(-50%, -50%)`;
        const fill = e.hpEl.firstElementChild as HTMLElement | null;
        if (fill) fill.style.width = `${Math.max(0, Math.round((e.hp / e.maxHp) * 100))}%`;
      } else {
        e.hpEl.style.display = 'none';
      }

      if (e.chronoMarks > 0) {
        const mPos = this.projectToScreen(e.x, e.kind === 'boss' ? 4.4 : 2.65, e.z);
        e.markEl.style.display = mPos.visible ? 'block' : 'none';
        e.markEl.style.transform = `translate3d(${mPos.sx}px, ${mPos.sy}px, 0) translate(-50%, -50%)`;
      }
    }

    for (const p of this.portals) {
      const pos = this.projectToScreen(p.x, 3.8, p.z - 0.9);
      p.labelEl.style.display = pos.visible ? 'flex' : 'none';
      p.labelEl.style.transform = `translate3d(${pos.sx}px, ${pos.sy}px, 0) translate(-50%, -50%)`;
    }

    for (const l of this.groundLoots) {
      const pos = this.projectToScreen(l.x, 2.35, l.z);
      l.labelEl.style.display = pos.visible ? 'block' : 'none';
      l.labelEl.style.transform = `translate3d(${pos.sx}px, ${pos.sy}px, 0) translate(-50%, -50%)`;
    }

    for (const ft of this.floatingTexts) {
      const pos = this.projectToScreen(ft.x, ft.y, ft.z);
      ft.el.style.display = pos.visible ? 'block' : 'none';
      ft.el.style.transform = `translate3d(${pos.sx}px, ${pos.sy}px, 0) translate(-50%, -50%)`;
    }
  }

  private updateCamera(dt: number, instant: boolean): void {
    const aspect = this.camera.aspect;
    // Automatically pull camera out slightly on narrow portrait phones so the full 2.5D room reads cleanly!
    const portraitZoom = aspect < 0.72 ? 1.42 : aspect < 0.95 ? 1.18 : 0.96;
    const targetX = this.px * 0.56;
    const targetY = 18.8 * portraitZoom;
    const targetZ = this.pz * 0.58 + 16.5 * portraitZoom;

    let shakeX = 0;
    let shakeZ = 0;
    if (this.shakeTimer > 0) {
      this.shakeTimer -= dt;
      shakeX = (Math.random() - 0.5) * this.shakeStrength;
      shakeZ = (Math.random() - 0.5) * this.shakeStrength;
    }

    if (instant) {
      this.camera.position.set(targetX, targetY, targetZ);
    } else {
      const lerp = 1 - Math.exp(-7.5 * dt);
      this.camera.position.x += (targetX + shakeX - this.camera.position.x) * lerp;
      this.camera.position.y += (targetY - this.camera.position.y) * lerp;
      this.camera.position.z += (targetZ + shakeZ - this.camera.position.z) * lerp;
    }
    this.camera.lookAt(this.px * 0.42, 0.35, this.pz * 0.46 - 0.8);
  }

  private getMoveInput(): { mx: number; mz: number } {
    let mx = this.joyX;
    let mz = this.joyY;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) mz -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) mz += 1;
    const len = Math.hypot(mx, mz);
    if (len > 1) {
      mx /= len;
      mz /= len;
    }
    return { mx, mz };
  }

  private stepWithCollisions(x: number, z: number, dx: number, dz: number): { x: number; z: number } {
    const pad = 0.72;
    let nx = THREE.MathUtils.clamp(x + dx, -ROOM_HALF_W + pad, ROOM_HALF_W - pad);
    if (this.hitsObstacle(nx, z, 0.52)) nx = x;
    let nz = THREE.MathUtils.clamp(z + dz, -ROOM_HALF_D + pad, ROOM_HALF_D - pad);
    if (this.hitsObstacle(nx, nz, 0.52)) nz = z;
    return { x: nx, z: nz };
  }

  private hitsObstacle(x: number, z: number, r: number): boolean {
    for (const o of this.obstacles) {
      if (Math.abs(x - o.x) < o.halfW + r && Math.abs(z - o.z) < o.halfD + r) {
        return true;
      }
    }
    return false;
  }

  private pointToSegmentDist(px: number, pz: number, x1: number, z1: number, x2: number, z2: number): number {
    const vx = x2 - x1;
    const vz = z2 - z1;
    const lenSq = vx * vx + vz * vz;
    if (lenSq < 0.0001) return Math.hypot(px - x1, pz - z1);
    const t = THREE.MathUtils.clamp(((px - x1) * vx + (pz - z1) * vz) / lenSq, 0, 1);
    return Math.hypot(px - (x1 + t * vx), pz - (z1 + t * vz));
  }

  private findNearestEnemy(x: number, z: number, maxRange: number): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestD = maxRange;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const d = Math.hypot(e.x - x, e.z - z);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private getEffectiveWeaponDamage(): number {
    const metaMult = 1 + this.metaLevels.damageLevel * 0.12;
    const goldChip = this.chipCounts.gold_power || 0;
    const goldBonus = goldChip > 0 ? Math.floor(this.gold / 50) * 0.07 * goldChip : 0;
    return this.equippedWeapon.damage * (metaMult + goldBonus);
  }

  private getEffectiveAttackCooldownMs(): number {
    const rapid = this.chipCounts.rapid_trigger || 0;
    let cd = this.equippedWeapon.attackCooldownMs / (1 + rapid * 0.18);
    if (this.timeStopActive && this.avatar.id === 'sakura') cd *= 0.6;
    return Math.max(85, cd);
  }

  private getGoldMultiplier(): number {
    const avatarMult = this.avatar.id === 'gilded' ? 1.35 : 1.0;
    const metaMult = 1 + this.metaLevels.goldBoostLevel * 0.15;
    const chipMult = 1 + (this.chipCounts.gold_power || 0) * 0.35;
    const affixMult = 1 + this.equippedWeapon.affixes.reduce((s, a) => s + (a.goldBonusPct || 0), 0);
    return avatarMult * metaMult * chipMult * affixMult;
  }

  private getTimeBonusMultiplier(): number {
    const chipMult = 1 + (this.chipCounts.time_vampire || 0) * 0.3;
    const affixMult = 1 + this.equippedWeapon.affixes.reduce((s, a) => s + (a.timeDropPct || 0), 0);
    return chipMult * affixMult;
  }

  private triggerHitstop(sec: number): void {
    this.hitstopTimer = Math.max(this.hitstopTimer, sec);
  }

  private triggerShake(duration: number, strength: number): void {
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeStrength = Math.max(this.shakeStrength, strength);
  }

  private showBanner(text: string, sec: number): void {
    this.bannerText = text;
    this.bannerTimer = sec;
  }

  private clearRoomEntities(): void {
    for (const e of this.enemies) {
      this.scene.remove(e.rig.root);
      e.hpEl.remove();
      e.markEl.remove();
    }
    this.enemies = [];
    for (const t of this.telegraphs) this.scene.remove(t.outerMesh, t.fillMesh);
    this.telegraphs = [];
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    this.projectiles = [];
    for (const d of this.debris) this.scene.remove(d.mesh);
    this.debris = [];
    for (const pk of this.pickups) this.scene.remove(pk.mesh);
    this.pickups = [];
    for (const pt of this.portals) {
      this.scene.remove(pt.mesh);
      pt.labelEl.remove();
    }
    this.portals = [];
    for (const l of this.groundLoots) {
      this.scene.remove(l.mesh);
      l.labelEl.remove();
    }
    this.groundLoots = [];
    this.pendingLoot = null;
    for (const fx of this.fxList) this.scene.remove(fx.mesh);
    this.fxList = [];
    for (const ft of this.floatingTexts) ft.el.remove();
    this.floatingTexts = [];
  }

  private finishRun(reason: RunSummary['reason']): void {
    this.isPlaying = false;
    this.isPaused = false;
    this.modalLock = false;
    this.timeStopActive = false;
    this.applyChronoLighting(false);

    const summary: RunSummary = {
      avatarId: this.avatar.id,
      score: Math.round(this.score),
      wave: this.roomNumber,
      zeroDepth: this.zeroDepth,
      kills: this.kills,
      goldEarned: Math.round(this.gold),
      timeRevivesUsed: this.timeRevivesUsed,
      chips: [...this.collectedChips],
      finalWeaponName: this.equippedWeapon.name,
      reason,
    };
    this.emitHud();
    this.callbacks.onRunOver(summary);
  }

  private emitHud(): void {
    const boss = this.enemies.find((e) => e.kind === 'boss' && e.hp > 0);
    const nearPortal = this.findNearbyPortal();
    const cdMult = Math.pow(0.82, this.chipCounts.rapid_trigger || 0);

    this.callbacks.onHudUpdate({
      timeRemaining: this.timeRemaining,
      maxTime: this.maxTime,
      timeSafePaused: this.roomType === 'shop' || this.roomCleared,
      hp: this.hp,
      maxHp: this.maxHp,
      shield: this.shield,
      roomNumber: this.roomNumber,
      roomType: this.roomType,
      roomTitle: ROOM_META[this.roomType].title,
      zeroDepth: this.zeroDepth,
      enemiesRemaining: this.enemies.length + this.pendingSpawns,
      kills: this.kills,
      gold: this.gold,
      score: this.score,
      xp: this.xp,
      xpNeeded: this.xpNeeded,
      level: this.level,
      timeStopActive: this.timeStopActive,
      timeStopGauge: this.timeStopGauge,
      dashCdRatio: this.dashMaxCooldown > 0 ? this.dashCooldown / this.dashMaxCooldown : 0,
      skill1CdSec: this.skill1Cd,
      skill1MaxCdSec: this.avatar.skill1.cooldownSec * cdMult,
      skill2CdSec: this.skill2Cd,
      skill2MaxCdSec: this.avatar.skill2.cooldownSec * cdMult,
      equippedWeapon: this.equippedWeapon,
      bossName: boss ? (this.zeroDepth > 0 ? `ZERO 第 ${this.zeroDepth} 層・次元審判機` : 'BOSS・次元審判機') : null,
      bossHpRatio: boss ? Math.max(0, boss.hp / boss.maxHp) : 0,
      bannerText: this.bannerText,
      nearbyPortal: nearPortal
        ? {
            index: nearPortal.index,
            roomType: nearPortal.roomType,
            title: ROOM_META[nearPortal.roomType].title,
            subtitle: ROOM_META[nearPortal.roomType].subtitle,
            icon: ROOM_META[nearPortal.roomType].icon,
          }
        : null,
    });
  }

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    this.renderer.dispose();
  }
}
