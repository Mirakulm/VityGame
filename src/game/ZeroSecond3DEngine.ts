import * as THREE from 'three';
import {
  type ArmorId,
  type AvatarId,
  type AvatarSpec,
  type GearItem,
  type GearSlot,
  type MapZoneSpec,
  type PetId,
  type PlayerProfile,
  type PlayerVault,
  type RunSummary,
  type TechChipSpec,
  type WeaponId,
  type ZoneId,
  ARMORS,
  MAP_ZONES,
  PETS,
  TECH_CHIPS,
  WEAPONS,
  getAvatarById,
  rollGearLoot,
} from '../data/gameData';
import { soundEngine } from '../audio/soundEngine';
import {
  type PillarObstacle,
  type VoxelEnemyRig,
  type VoxelHeroRig,
  type WalkableRect,
  createEnemyVoxelRig,
  createFixedLabWorld,
  createHeroVoxelRig,
  createLootBeam,
  createNpcCryoPod,
  createPetVoxelMesh,
  createTreasureChestMesh,
  createZeroWarpGate,
  getAnimeSlashTexture,
  getHazardWarningTexture,
} from './VoxelFactory';

export interface CutInEvent {
  avatarId: AvatarId;
  portraitUrl: string;
  accentHex: string;
  skillLabel: string;
  quote: string;
}

export interface MinimapData {
  px: number;
  pz: number;
  zoneId: ZoneId;
  chests: { x: number; z: number; tier: 'silver' | 'gold' | 'legendary' }[];
  npcPos: { x: number; z: number } | null;
  bossPos: { x: number; z: number } | null;
  zeroGatePos: { x: number; z: number } | null;
}

export interface HudSnapshot {
  timeRemaining: number;
  maxTime: number;
  guard: number;
  maxGuard: number;
  zoneName: string;
  zoneShort: string;
  zoneLevel: number;
  zeroDepth: number;
  kills: number;
  gold: number;
  score: number;
  xp: number;
  xpNeeded: number;
  level: number;
  timeStopActive: boolean;
  timeStopGauge: number;
  unfreezeChargePct: number;
  dashCdRatio: number;
  tacticalCdSec: number;
  manualAim: boolean;
  equippedWeapon: GearItem;
  equippedArmor: GearItem | null;
  equippedPet: GearItem | null;
  npcRescued: boolean;
  frozenCount: number;
  bossName: string | null;
  bossHpRatio: number;
  bannerText: string | null;
  nearZeroGate: boolean;
  minimap: MinimapData;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onCutIn: (event: CutInEvent) => void;
  onLevelUpChoices: (choices: TechChipSpec[], rerollCost: number, currentGold: number) => void;
  onGearLootPrompt: (
    dropped: GearItem,
    current: GearItem | null,
    salvageGold: number,
    npcRescued: boolean,
    frozenCount: number
  ) => void;
  onNpcRescued: () => void;
  onGearFrozen: (item: GearItem) => void;
  onRunOver: (summary: RunSummary) => void;
}

interface EnemyEntity {
  id: number;
  kind: 'striker' | 'crusher' | 'sniper' | 'carrier' | 'goldbot' | 'boss';
  zoneId: ZoneId;
  zoneLevel: number;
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
  hitFlash: number;
  scoreValue: number;
  goldValue: number;
  timeValue: number;
  xpValue: number;
  walkCycle: number;
  hpEl: HTMLDivElement;
  tagEl: HTMLDivElement;
}

interface EnemyBullet3D {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  timeDamageSec: number;
  life: number;
  grazed: boolean;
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
  timeDamageSec: number;
  ownerEnemyId: number;
  outerMesh: THREE.Mesh;
  fillMesh: THREE.Mesh;
  onExecute?: () => void;
}

interface PlayerProjectile3D {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  damage: number;
  radius: number;
  life: number;
  isCrit: boolean;
  hitIds: Set<number>;
  pierce: boolean;
  homing: boolean;
}

interface TreasureChest3D {
  id: string;
  zoneId: ZoneId;
  zoneLevel: number;
  tier: 'silver' | 'gold' | 'legendary';
  slotBias: GearSlot | 'any';
  mesh: THREE.Group;
  x: number;
  z: number;
  opened: boolean;
  labelEl: HTMLDivElement;
}

interface NpcPod3D {
  mesh: THREE.Group;
  x: number;
  z: number;
  rescued: boolean;
  labelEl: HTMLDivElement;
}

interface ZeroGate3D {
  mesh: THREE.Group;
  x: number;
  z: number;
  labelEl: HTMLButtonElement;
}

interface GroundLoot3D {
  item: GearItem;
  mesh: THREE.Group;
  x: number;
  z: number;
  labelEl: HTMLDivElement;
  prompted: boolean;
}

interface Pickup3D {
  mesh: THREE.Mesh;
  kind: 'time' | 'gold' | 'xp';
  x: number;
  z: number;
  value: number;
  life: number;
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

interface TransientFx {
  mesh: THREE.Object3D;
  life: number;
  maxLife: number;
  expandRate?: number;
  spinZ?: number;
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
const bulletSphereGeo = new THREE.SphereGeometry(0.32, 10, 8);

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
  private aimReticle: THREE.Mesh;

  private worldGroup: THREE.Group | null = null;
  private walkableRects: WalkableRect[] = [];
  private obstacles: PillarObstacle[] = [];
  private heroRig: VoxelHeroRig | null = null;

  private rafId = 0;
  private lastFrameTime = 0;
  private nextEntityId = 1;

  private avatar: AvatarSpec = getAvatarById('chrono');
  private equippedWeapon: GearItem = rollGearLoot('weapon', 'chrono_twinblade', 1, 0, 0, 'common');
  private equippedArmor: GearItem | null = null;
  private equippedPet: GearItem | null = null;
  private metaLevels = { maxTimeLevel: 0, damageLevel: 0, stopGaugeLevel: 0, goldBoostLevel: 0 };

  private npcRescued = false;
  private npcRescuedThisRun = false;
  private frozenCount = 0;

  private isPlaying = false;
  private isPaused = false;
  private modalLock = false;
  private hitstopTimer = 0;
  private shakeTimer = 0;
  private shakeStrength = 0;

  // Spatial & movement
  private px = 3.5;
  private pz = 4.2;
  private facing = -Math.PI * 0.75;
  private facingScreenLeft = false;
  private walkCycle = 0;
  private swingAnim = 0;

  // Pure Time-Is-Health + Guard system
  private guard = 3;
  private maxGuard = 3;
  private invulnTimer = 0;
  private dashTimer = 0;
  private dashCooldown = 0;
  private dashMaxCooldown = 1.25;
  private dashDirX = -0.707;
  private dashDirZ = -0.707;
  private afterimageTimer = 0;

  private attackTimer = 0;
  private petAttackTimer = 0;
  private petGoldTimer = 4.0;
  private tacticalCd = 0;
  private comboStep = 0;

  // Manual vs Auto aim
  private manualAim = false;
  private manualAimWorldX = 0;
  private manualAimWorldZ = 0;
  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  // Core Time Stop & Unfreeze Burst state
  private timeRemaining = 30.0;
  private maxTime = 30.0;
  private timeStopActive = false;
  private timeStopGauge = 100;
  private unfreezeCharge = 0; // 0..100 built up during Time Stop by dashing / grazing bullets!
  private timeDamageHits = 0;

  // Map & progression
  private currentZone: MapZoneSpec = MAP_ZONES[0];
  private highestZoneLevelReached = 1;
  private zeroDepth = 0;
  private zoneRespawnTimer = 0;

  private kills = 0;
  private gold = 0;
  private score = 0;
  private level = 1;
  private xp = 0;
  private xpNeeded = 32;
  private collectedChips: string[] = [];
  private chipCounts: Record<string, number> = {};
  private rerollCountThisLevel = 0;
  private pendingLootItem: GearItem | null = null;
  private pendingLootGround: GroundLoot3D | null = null;

  // World entities
  private enemies: EnemyEntity[] = [];
  private enemyBullets: EnemyBullet3D[] = [];
  private telegraphs: DangerTelegraph[] = [];
  private playerProjectiles: PlayerProjectile3D[] = [];
  private chests: TreasureChest3D[] = [];
  private npcPod: NpcPod3D | null = null;
  private zeroGate: ZeroGate3D | null = null;
  private groundLoots: GroundLoot3D[] = [];
  private pickups: Pickup3D[] = [];
  private debris: VoxelDebris[] = [];
  private fxList: TransientFx[] = [];
  private floatingTexts: FloatingTextItem[] = [];

  private bannerText: string | null = null;
  private bannerTimer = 0;
  private hudEmitTimer = 0;

  private joyX = 0;
  private joyY = 0;
  private keys = new Set<string>();
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050811);
    this.scene.fog = new THREE.Fog(0x050811, 38, 86);

    this.camera = new THREE.PerspectiveCamera(
      33,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      160
    );

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight
    );
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.overlayLayer = document.createElement('div');
    this.overlayLayer.className = 'world-overlay-layer';
    container.appendChild(this.overlayLayer);

    this.hemiLight = new THREE.HemisphereLight(0xcffafe, 0x1e293b, 1.38);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xfffbeb, 1.48);
    this.dirLight.position.set(16, 28, 18);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 80;
    this.dirLight.shadow.camera.left = -26;
    this.dirLight.shadow.camera.right = 26;
    this.dirLight.shadow.camera.top = 26;
    this.dirLight.shadow.camera.bottom = -26;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    this.heroLight = new THREE.PointLight(0x22d3ee, 2.2, 16);
    this.heroLight.position.set(0, 3, 0);
    this.scene.add(this.heroLight);

    // Manual aim ground crosshair ring
    this.aimReticle = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.78, 20),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      })
    );
    this.aimReticle.rotation.x = -Math.PI / 2;
    this.aimReticle.position.y = 0.08;
    this.aimReticle.visible = false;
    this.scene.add(this.aimReticle);

    // Preview background world
    const preview = createFixedLabWorld(0);
    this.worldGroup = preview.group;
    this.walkableRects = preview.walkableRects;
    this.obstacles = preview.obstacles;
    this.scene.add(this.worldGroup);
    this.updateCamera(0.016, true);

    this.bindInput();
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

  private bindInput(): void {
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (!this.isPlaying || this.isPaused || this.modalLock) return;
      if (e.code === 'Space') {
        e.preventDefault();
        this.toggleTimeStop();
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        e.preventDefault();
        this.triggerDash();
      } else if (e.code === 'KeyJ' || e.code === 'Digit1') {
        this.triggerTacticalSkill();
      } else if (e.code === 'KeyM') {
        this.toggleManualAim();
      } else if (e.code === 'KeyE') {
        this.tryEnterZeroGate();
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    const updateAimPointer = (clientX: number, clientY: number) => {
      if (!this.isPlaying || !this.manualAim || this.isPaused || this.modalLock) return;
      const rect = this.renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
        -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1
      );
      this.raycaster.setFromCamera(ndc, this.camera);
      const hit = new THREE.Vector3();
      if (this.raycaster.ray.intersectPlane(this.groundPlane, hit)) {
        this.manualAimWorldX = hit.x;
        this.manualAimWorldZ = hit.z;
        this.aimReticle.position.set(hit.x, 0.08, hit.z);
      }
    };

    this.renderer.domElement.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' || e.buttons > 0) updateAimPointer(e.clientX, e.clientY);
    });
    this.renderer.domElement.addEventListener('pointerdown', (e) => {
      if (this.manualAim) updateAimPointer(e.clientX, e.clientY);
    });
  }

  public setJoystickVector(x: number, y: number): void {
    this.joyX = x;
    this.joyY = y;
  }

  public toggleManualAim(): void {
    this.manualAim = !this.manualAim;
    this.aimReticle.visible = this.manualAim;
    if (this.manualAim) {
      this.manualAimWorldX = this.px + Math.cos(this.facing) * 5;
      this.manualAimWorldZ = this.pz + Math.sin(this.facing) * 5;
      this.aimReticle.position.set(this.manualAimWorldX, 0.08, this.manualAimWorldZ);
      this.showBanner('已切換「手動瞄準」（點擊／滑鼠指向鎖定方向）', 1.7);
    } else {
      this.showBanner('已切換「自動索敵」', 1.3);
    }
    this.emitHud();
  }

  public syncVaultSnapshot(vault: PlayerVault): void {
    this.npcRescued = vault.npcRescued;
    this.frozenCount = vault.frozenGear.length;
  }

  public startNewRun(
    avatarId: AvatarId,
    profile: PlayerProfile | null,
    vault: PlayerVault
  ): void {
    this.avatar = getAvatarById(avatarId);
    this.metaLevels = {
      maxTimeLevel: profile?.maxTimeLevel || 0,
      damageLevel: profile?.damageLevel || 0,
      stopGaugeLevel: profile?.stopGaugeLevel || 0,
      goldBoostLevel: profile?.goldBoostLevel || 0,
    };

    this.npcRescued = vault.npcRescued;
    this.npcRescuedThisRun = false;
    this.frozenCount = vault.frozenGear.length;

    // Equip Permanent Gear from Base Vault across any Avatar without re-leveling!
    const permWeapon = vault.permanentGear.find((g) => g.uid === vault.equippedWeaponId && g.slot === 'weapon');
    const permArmor = vault.permanentGear.find((g) => g.uid === vault.equippedArmorId && g.slot === 'armor') || null;
    const permPet = vault.permanentGear.find((g) => g.uid === vault.equippedPetId && g.slot === 'pet') || null;

    this.equippedWeapon = permWeapon
      ? { ...permWeapon }
      : rollGearLoot('weapon', this.avatar.starterWeapon, 1, 0, 0, 'common');
    this.equippedArmor = permArmor ? { ...permArmor } : null;
    this.equippedPet = permPet ? { ...permPet } : null;

    this.recomputeMaxGuard(true);
    this.invulnTimer = 0.9;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.dashMaxCooldown = this.avatar.id === 'sakura' ? 1.0 : 1.25;
    this.tacticalCd = 0;

    this.maxTime = 30.0 + this.metaLevels.maxTimeLevel * 2.0;
    this.timeRemaining = this.maxTime;
    this.timeStopActive = false;
    this.timeStopGauge = 100;
    this.unfreezeCharge = 0;
    this.timeDamageHits = 0;

    this.zeroDepth = 0;
    this.highestZoneLevelReached = 1;
    this.kills = 0;
    this.gold = 0;
    this.score = 0;
    this.level = 1;
    this.xp = 0;
    this.xpNeeded = 32;
    this.collectedChips = [];
    this.chipCounts = {};

    if (this.heroRig) this.scene.remove(this.heroRig.root);
    this.heroRig = createHeroVoxelRig(
      this.avatar.id,
      this.equippedWeapon.itemId as WeaponId,
      this.equippedPet ? (this.equippedPet.itemId as PetId) : null
    );
    this.scene.add(this.heroRig.root);
    this.heroLight.color.setHex(this.avatar.accentColor);

    this.isPlaying = true;
    this.isPaused = false;
    this.modalLock = false;

    this.loadFixedWorldLayer(0);
    const permNotice = permWeapon || permArmor || permPet ? '（已攜帶永久神裝出擊！）' : '';
    this.showBanner(`30.0 秒倒數開始！時停無耗衝刺繞背→解凍爆發${permNotice}`, 2.5);
    this.emitHud();
  }

  private loadFixedWorldLayer(depth: number): void {
    this.clearWorldEntities();
    this.zeroDepth = depth;
    this.timeStopActive = false;
    this.unfreezeCharge = 0;
    this.applyChronoLighting(false);

    if (this.worldGroup) this.scene.remove(this.worldGroup);
    const built = createFixedLabWorld(depth);
    this.worldGroup = built.group;
    this.walkableRects = built.walkableRects;
    this.obstacles = built.obstacles;
    this.scene.add(this.worldGroup);

    // Spawn at Center Sector (LV.1 實驗室外廳)
    this.px = 3.2;
    this.pz = 4.2;
    this.facing = -Math.PI * 0.75;
    this.currentZone = MAP_ZONES[0];
    this.invulnTimer = 1.0;
    if (this.heroRig) this.heroRig.root.position.set(this.px, 0, this.pz);
    this.updateCamera(0.016, true);

    // Populate all 5 fixed sectors strategically!
    this.populateAllZones();
    this.spawnFixedChests();
    if (!this.npcRescued) {
      this.spawnNpcCryoPod();
    }
  }

  private populateAllZones(): void {
    // Zone 1: LV.1 Center (gentle fast-leveling warmup)
    this.spawnEnemyInZone('striker', 'center', 1, -4.5, -2.5);
    this.spawnEnemyInZone('striker', 'center', 1, 1.5, -5.0);
    this.spawnEnemyInZone('striker', 'center', 1, -5.2, 3.2);
    this.spawnEnemyInZone('sniper', 'center', 1, 5.5, -4.2);

    // Zone 2: LV.3 West Armory Wing (Weapon chests + NPC rescue guard)
    this.spawnEnemyInZone('striker', 'west', 3, -21, 3.5);
    this.spawnEnemyInZone('sniper', 'west', 3, -27, -3.5);
    this.spawnEnemyInZone('crusher', 'west', 3, -24, 1.2);
    this.spawnEnemyInZone('striker', 'west', 3, -28, 4.5);

    // Zone 3: LV.5 North Reactor Core (Bullet-hell Snipers & Carriers + big time drops)
    this.spawnEnemyInZone('sniper', 'north', 5, -4.2, -21);
    this.spawnEnemyInZone('sniper', 'north', 5, 4.5, -22);
    this.spawnEnemyInZone('carrier', 'north', 5, 0, -27);
    this.spawnEnemyInZone('crusher', 'north', 5, -2.5, -25);

    // Zone 4: LV.7 East Gold Vault (High-tier Goldbots & Crushing guards — risk/reward!)
    this.spawnEnemyInZone('goldbot', 'east', 7, 22, -4.2);
    this.spawnEnemyInZone('goldbot', 'east', 7, 27, 4.0);
    this.spawnEnemyInZone('carrier', 'east', 7, 25, 0.5);
    this.spawnEnemyInZone('crusher', 'east', 7, 20, 3.0);

    // Zone 5: LV.10 Boss Judgment Hall
    this.spawnEnemyInZone('boss', 'boss', 10, -24, -25);
    this.spawnEnemyInZone('sniper', 'boss', 10, -29, -20);
    this.spawnEnemyInZone('sniper', 'boss', 10, -19, -28);
  }

  private spawnFixedChests(): void {
    const defs: {
      id: string;
      zoneId: ZoneId;
      zoneLevel: number;
      tier: 'silver' | 'gold' | 'legendary';
      slotBias: GearSlot | 'any';
      x: number;
      z: number;
      label: string;
    }[] = [
      { id: 'c_lv1', zoneId: 'center', zoneLevel: 1, tier: 'silver', slotBias: 'weapon', x: -7.5, z: -7.2, label: '📦 LV.1 武器箱' },
      { id: 'c_lv3_w', zoneId: 'west', zoneLevel: 3, tier: 'gold', slotBias: 'weapon', x: -30.5, z: 6.2, label: '🗡️ LV.3 軍械金箱' },
      { id: 'c_lv3_a', zoneId: 'west', zoneLevel: 3, tier: 'silver', slotBias: 'armor', x: -17.5, z: -6.8, label: '🛡️ LV.3 防護箱' },
      { id: 'c_lv5_a', zoneId: 'north', zoneLevel: 5, tier: 'gold', slotBias: 'armor', x: 6.8, z: -30.2, label: '🛡️ LV.5 核心裝甲箱' },
      { id: 'c_lv5_p', zoneId: 'north', zoneLevel: 5, tier: 'gold', slotBias: 'pet', x: -6.5, z: -30.0, label: '🤖 LV.5 浮游寵物箱' },
      { id: 'c_lv7_1', zoneId: 'east', zoneLevel: 7, tier: 'legendary', slotBias: 'weapon', x: 30.2, z: -6.4, label: '👑 LV.7 傳說神兵箱' },
      { id: 'c_lv7_2', zoneId: 'east', zoneLevel: 7, tier: 'legendary', slotBias: 'pet', x: 30.0, z: 6.2, label: '👑 LV.7 傳說寵物金箱' },
    ];

    for (const d of defs) {
      const mesh = createTreasureChestMesh(d.tier);
      mesh.position.set(d.x, 0, d.z);
      this.scene.add(mesh);

      const labelEl = document.createElement('div');
      labelEl.className = `world-loot-tag chest-${d.tier}`;
      labelEl.textContent = d.label;
      this.overlayLayer.appendChild(labelEl);

      this.chests.push({
        id: d.id,
        zoneId: d.zoneId,
        zoneLevel: d.zoneLevel,
        tier: d.tier,
        slotBias: d.slotBias,
        mesh,
        x: d.x,
        z: d.z,
        opened: false,
        labelEl,
      });
    }
  }

  private spawnNpcCryoPod(): void {
    const x = -20.5;
    const z = -6.2;
    const mesh = createNpcCryoPod();
    mesh.position.set(x, 0, z);
    this.scene.add(mesh);

    const labelEl = document.createElement('div');
    labelEl.className = 'world-npc-tag';
    labelEl.textContent = '🆘 救援基地冷凍師・諾娃（解鎖永久裝備庫）';
    this.overlayLayer.appendChild(labelEl);

    this.npcPod = { mesh, x, z, rescued: false, labelEl };
  }

  private spawnZeroWarpGate(): void {
    if (this.zeroGate) return;
    const x = -24;
    const z = -31.8;
    const mesh = createZeroWarpGate();
    mesh.position.set(x, 0, z);
    this.scene.add(mesh);

    const labelEl = document.createElement('button');
    labelEl.type = 'button';
    labelEl.className = 'world-portal-tag';
    labelEl.style.borderColor = '#e879f9';
    labelEl.innerHTML = `<span style="color:#e879f9">🌌 ZERO 次元第 ${this.zeroDepth + 1} 層</span><small>高階掉寶率 UP・全寶箱重置</small>`;
    labelEl.addEventListener('click', () => this.enterZeroNextLayer());
    this.overlayLayer.appendChild(labelEl);

    this.zeroGate = { mesh, x, z: z + 1.4, labelEl };
  }

  public tryEnterZeroGate(): void {
    if (!this.zeroGate || this.modalLock) return;
    if (Math.hypot(this.px - this.zeroGate.x, this.pz - this.zeroGate.z) <= 4.2) {
      this.enterZeroNextLayer();
    }
  }

  public enterZeroNextLayer(): void {
    if (!this.isPlaying || this.modalLock || !this.zeroGate) return;
    soundEngine.play('portal');
    const nextDepth = this.zeroDepth + 1;
    this.timeRemaining = Math.min(99.9, this.timeRemaining + 12.0);
    this.loadFixedWorldLayer(nextDepth);
    this.showBanner(`🌌 晉升 ZERO 次元第 ${nextDepth} 層！全區寶箱重置・傳說掉率激增 (+12.0s)`, 2.8);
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

  // ==================== AUTHENTIC ASCEND TO ZERO TIME STOP ====================
  public toggleTimeStop(): void {
    if (!this.isPlaying || this.isPaused || this.modalLock) return;
    if (this.timeStopActive) {
      this.endTimeStop();
    } else if (this.timeStopGauge >= 14) {
      this.beginTimeStop();
    }
  }

  private beginTimeStop(): void {
    this.timeStopActive = true;
    this.unfreezeCharge = 25; // Baseline ready charge!
    this.dashCooldown = 0; // INSTANT FREE DASHES IN TIME STOP!
    soundEngine.play('timeStop');
    this.applyChronoLighting(true);
    this.spawnRingFx(this.px, this.pz, 0xfacc15, 16, 0.48);

    // Freeze enemies visually + reveal pink backstab flank arcs!
    for (const e of this.enemies) {
      e.rig.backstabArc.visible = true;
      e.rig.materials.forEach((m) => {
        m.color.setHex(0x94a3b8);
        m.emissive.setHex(0x38bdf8);
        m.emissiveIntensity = 0.36;
      });
    }
    // Turn frozen enemy bullets icy cyan-gold
    for (const b of this.enemyBullets) {
      (b.mesh.material as THREE.MeshBasicMaterial).color.setHex(0x7dd3fc);
    }

    this.showBanner('⏸ TIME FROZEN — 零耗衝刺繞背 / 開寶箱 / 撿球，解除瞬間爆發！', 2.0);
    this.emitHud();
  }

  // THE ICONIC MOMENT: UNFREEZING TIME IMMEDIATELY UNLEASHES AVATAR BURST SKILL + ANIME CUT-IN!
  private endTimeStop(): void {
    if (!this.timeStopActive) return;
    this.timeStopActive = false;
    soundEngine.play('timeResume');
    this.applyChronoLighting(false);

    for (const e of this.enemies) {
      e.rig.backstabArc.visible = false;
      e.rig.materials.forEach((m, idx) => {
        m.color.setHex(e.rig.baseColors[idx]);
        m.emissive.setHex(0x000000);
        m.emissiveIntensity = 0;
      });
    }
    for (const b of this.enemyBullets) {
      (b.mesh.material as THREE.MeshBasicMaterial).color.setHex(0xfb7185);
    }

    // Trigger Anime Cut-In Portrait Banner!
    this.callbacks.onCutIn({
      avatarId: this.avatar.id,
      portraitUrl: this.avatar.portraitUrl,
      accentHex: this.avatar.accentHex,
      skillLabel: `解凍爆發・${this.avatar.unfreezeSkillName}`,
      quote: this.avatar.cutInQuote,
    });

    this.executeAvatarUnfreezeBurst();
    this.unfreezeCharge = 0;
    this.emitHud();
  }

  private executeAvatarUnfreezeBurst(): void {
    soundEngine.play('heavySlam');
    const chargeMult = 1 + (this.unfreezeCharge / 100) * 0.85;
    const novaChip = this.chipCounts.chrono_nova || 0;
    const gearBurstBonus = this.getTotalAffix('unfreezeBurstPct');
    const burstScale = chargeMult * (1 + novaChip * 0.45 + gearBurstBonus);
    const radiusScale = 1 + novaChip * 0.25;
    const baseDmg = this.getEffectiveWeaponDamage();

    // Auto-face nearest enemy for instant satisfying unfreeze counterattack!
    const nearest = this.findNearestEnemy(this.px, this.pz, 14);
    if (nearest) {
      this.facing = Math.atan2(nearest.z - this.pz, nearest.x - this.px);
    }

    if (this.avatar.id === 'sakura') {
      // 緋櫻武士：居合・一閃拔刀斬 (Huge crescent slash, BACKSTAB GUARANTEED CRIT + BLEED DETONATION!)
      const range = 7.4 * radiusScale;
      this.spawnAnimeSlashFx(this.px, this.pz, this.facing, 0xf472b6, range * 1.9);
      this.spawnAnimeSlashFx(this.px, this.pz, this.facing + 0.35, 0xfacc15, range * 1.65);
      this.spawnRingFx(this.px, this.pz, 0xf472b6, range * 0.8, 0.38);
      this.clearEnemyBulletsInRadius(this.px, this.pz, range * 0.85);

      for (const e of [...this.enemies]) {
        const dist = Math.hypot(e.x - this.px, e.z - this.pz);
        if (dist <= range + e.radius) {
          const isBackstab = this.isBehindEnemy(e);
          e.bleedStacks = Math.min(25, e.bleedStacks + (isBackstab ? 6 : 3));
          const bleedDetonate = Math.round(e.bleedStacks * baseDmg * 0.55);
          e.bleedStacks = 0;
          const totalDmg = Math.round(baseDmg * 3.1 * burstScale * (isBackstab ? 1.75 : 1.0) + bleedDetonate);
          this.damageEnemy(e, totalDmg, true, 4.6, isBackstab ? `背擊拔刀 ${(totalDmg * 12).toLocaleString()}!` : '居合拔刀!');
        }
      }
    } else if (this.avatar.id === 'chrono') {
      // 時空行者：重力奇點裂破 (Pulls enemies, shatters ALL bullets & telegraphs, massive shockwave!)
      const range = 8.4 * radiusScale;
      this.spawnRingFx(this.px, this.pz, 0x22d3ee, range, 0.45);
      this.spawnRingFx(this.px, this.pz, 0xfacc15, range * 0.72, 0.35);
      this.spawnAnimeSlashFx(this.px, this.pz, this.facing, 0x22d3ee, range * 1.4);
      this.clearEnemyBulletsInRadius(this.px, this.pz, range + 2.0);
      this.clearTelegraphsInRadius(this.px, this.pz, range + 1.5);

      for (const e of [...this.enemies]) {
        const dist = Math.hypot(e.x - this.px, e.z - this.pz);
        if (dist <= range + e.radius) {
          if (dist > 2.2) {
            const pull = Math.atan2(this.pz - e.z, this.px - e.x);
            const moved = this.stepWithCollisions(e.x, e.z, Math.cos(pull) * 2.4, Math.sin(pull) * 2.4);
            e.x = moved.x;
            e.z = moved.z;
          }
          const isBackstab = this.isBehindEnemy(e);
          const dmg = Math.round(baseDmg * 3.0 * burstScale * (isBackstab ? 1.45 : 1.0));
          this.damageEnemy(e, dmg, true, 2.5, '奇點裂破!');
        }
      }
    } else if (this.avatar.id === 'gilded') {
      // 鎏金槍手：黃金時刻・全彈齊射 (12 homing golden bullets + 4 orbital bounty strikes!)
      const range = 11.5 * radiusScale;
      this.clearEnemyBulletsInRadius(this.px, this.pz, 5.5);
      this.spawnRingFx(this.px, this.pz, 0xfacc15, 7.2, 0.4);
      const dmgBullet = Math.round(baseDmg * 1.65 * burstScale);
      for (let i = 0; i < 12; i += 1) {
        const a = this.facing + ((i - 5.5) / 12) * Math.PI * 1.6;
        this.spawnPlayerBullet(a, dmgBullet, 24, 0xfacc15, true, false, true);
      }
      const targets = [...this.enemies]
        .filter((e) => Math.hypot(e.x - this.px, e.z - this.pz) <= range)
        .sort((a, b) => Math.hypot(a.x - this.px, a.z - this.pz) - Math.hypot(b.x - this.px, b.z - this.pz))
        .slice(0, 4);
      const orbitalDmg = Math.round(baseDmg * 2.8 * burstScale);
      for (const t of targets) {
        const pillar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.9, 1.15, 16, 12),
          new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.88 })
        );
        pillar.position.set(t.x, 8, t.z);
        this.scene.add(pillar);
        this.fxList.push({ mesh: pillar, life: 0.36, maxLife: 0.36 });
        this.damageEnemy(t, orbitalDmg, true, 3.0, '黃金軌道砲!');
        this.spawnPickup(t.x + 0.4, t.z, 'gold', Math.round(14 * this.getGoldMultiplier()));
      }
    } else {
      // 霓虹駭客：超頻點金駭入 (Chain emerald lightning + directly mines bonus Gold & Time Shards!)
      const range = 9.8 * radiusScale;
      this.clearEnemyBulletsInRadius(this.px, this.pz, 6.8);
      this.spawnRingFx(this.px, this.pz, 0x34d399, range, 0.45);
      const targets = [...this.enemies]
        .filter((e) => Math.hypot(e.x - this.px, e.z - this.pz) <= range + e.radius)
        .slice(0, 8);
      const hackDmg = Math.round(baseDmg * 2.75 * burstScale);
      for (const t of targets) {
        this.spawnLightningArc(this.px, this.pz, t.x, t.z, 0x34d399);
        const isBackstab = this.isBehindEnemy(t);
        this.damageEnemy(t, Math.round(hackDmg * (isBackstab ? 1.4 : 1)), true, 2.6, '點金駭入!');
        // Hacker signature: mine bonus gold & chance for bonus time shard directly!
        const minedGold = Math.round((12 + t.zoneLevel * 3) * this.getGoldMultiplier());
        this.spawnPickup(t.x + 0.5, t.z, 'gold', minedGold);
        if (Math.random() < 0.38) {
          this.spawnPickup(t.x - 0.5, t.z, 'time', 1.2 * this.getTimeBonusMultiplier());
        }
      }
    }

    // Bonus bleed detonation if player owns Crimson Bleed chip
    if ((this.chipCounts.crimson_bleed || 0) > 0 && this.avatar.id !== 'sakura') {
      for (const e of [...this.enemies]) {
        if (e.hp > 0 && e.bleedStacks > 0 && Math.hypot(e.x - this.px, e.z - this.pz) <= 10) {
          const bDmg = Math.round(e.bleedStacks * baseDmg * 0.5);
          e.bleedStacks = 0;
          this.damageEnemy(e, bDmg, true, 1.5, '流血引爆!');
        }
      }
    }

    this.triggerHitstop(0.08);
    this.triggerShake(0.3, 0.42);
  }

  private isBehindEnemy(e: EnemyEntity): boolean {
    const enemyLookX = Math.cos(e.facing);
    const enemyLookZ = Math.sin(e.facing);
    const toPlayerX = this.px - e.x;
    const toPlayerZ = this.pz - e.z;
    const len = Math.max(0.001, Math.hypot(toPlayerX, toPlayerZ));
    const dot = (enemyLookX * toPlayerX + enemyLookZ * toPlayerZ) / len;
    return dot < -0.15; // Player is in the back hemisphere of enemy!
  }

  public triggerDash(): void {
    if (!this.isPlaying || this.isPaused || this.modalLock) return;
    // FREE ZERO-COOLDOWN DASH DURING TIME STOP!
    if (!this.timeStopActive && (this.dashCooldown > 0 || this.dashTimer > 0)) return;
    if (this.dashTimer > 0.04) return;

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

    this.dashTimer = 0.16;
    if (!this.timeStopActive) {
      this.dashCooldown = this.dashMaxCooldown;
    } else {
      this.unfreezeCharge = Math.min(100, this.unfreezeCharge + 14);
    }
    this.invulnTimer = Math.max(this.invulnTimer, 0.34);
    soundEngine.play('dash');
    this.spawnRingFx(this.px, this.pz, this.timeStopActive ? 0xfacc15 : this.avatar.accentColor, 2.2, 0.22);
  }

  public triggerTacticalSkill(): void {
    if (!this.isPlaying || this.isPaused || this.modalLock) return;
    // Authentic Ascend to ZERO rule: CANNOT attack during Time Stop!
    if (this.timeStopActive) {
      this.showBanner('時停中無法攻擊！請衝刺繞背／開寶箱，解除瞬間自動爆發', 1.4);
      return;
    }
    if (this.tacticalCd > 0) return;

    const cdMult = Math.pow(0.82, this.chipCounts.rapid_trigger || 0);
    this.tacticalCd = this.avatar.tacticalSkill.cooldownSec * cdMult;
    soundEngine.play('skill');

    const aimAngle = this.resolveAimAngle(14);
    this.facing = aimAngle;
    const baseDmg = this.getEffectiveWeaponDamage();

    if (this.avatar.id === 'chrono' || this.avatar.id === 'sakura') {
      const isSakura = this.avatar.id === 'sakura';
      const startX = this.px;
      const startZ = this.pz;
      const endPos = this.stepWithCollisions(
        startX,
        startZ,
        Math.cos(this.facing) * 6.0,
        Math.sin(this.facing) * 6.0
      );
      this.px = endPos.x;
      this.pz = endPos.z;
      this.invulnTimer = Math.max(this.invulnTimer, 0.32);

      this.spawnAnimeSlashFx(this.px, this.pz, this.facing, isSakura ? 0xf472b6 : 0x22d3ee, 7.6);
      const dmg = Math.round(baseDmg * (isSakura ? 2.3 : 2.1));
      for (const e of [...this.enemies]) {
        if (this.pointToSegmentDist(e.x, e.z, startX, startZ, this.px, this.pz) <= e.radius + 1.8) {
          if (isSakura) e.bleedStacks = Math.min(25, e.bleedStacks + 4);
          this.applyHitToEnemy(e, dmg, true, 3.0, isSakura ? '櫻華連閃!' : '裂空閃斬!');
        }
      }
      this.triggerHitstop(0.045);
      this.triggerShake(0.16, 0.24);
    } else if (this.avatar.id === 'gilded') {
      const fanCount = 7 + (this.chipCounts.multi_shot || 0) * 2;
      for (let i = 0; i < fanCount; i += 1) {
        const spread = (i - (fanCount - 1) / 2) * 0.14;
        this.spawnPlayerBullet(this.facing + spread, Math.round(baseDmg * 1.45), 23, 0xfacc15, true, true, false);
      }
      this.triggerShake(0.12, 0.16);
    } else {
      // Hacker Viral Surge
      this.spawnRingFx(this.px, this.pz, 0x34d399, 6.8, 0.35);
      const targets = [...this.enemies]
        .filter((e) => Math.hypot(e.x - this.px, e.z - this.pz) <= 7.8)
        .slice(0, 6);
      for (const t of targets) {
        this.spawnLightningArc(this.px, this.pz, t.x, t.z, 0x34d399);
        this.applyHitToEnemy(t, Math.round(baseDmg * 2.0), true, 2.0, '病毒超頻!');
        this.spawnPickup(t.x, t.z, 'gold', Math.round(8 * this.getGoldMultiplier()));
      }
      this.triggerShake(0.14, 0.18);
    }
    this.emitHud();
  }

  // ==================== GEAR LOOT DECISIONS (EQUIP / FREEZE TO BASE / SALVAGE) ====================
  public equipPendingGear(): void {
    if (!this.pendingLootItem) return;
    const item = this.pendingLootItem;
    this.equipGearItem(item);
    this.cleanupPendingLoot();
    soundEngine.play('loot');
    this.showBanner(`裝備：${item.icon} ${item.name}`, 1.6);
    this.emitHud();
  }

  public freezePendingGearToVault(): void {
    if (!this.pendingLootItem) return;
    if (!this.npcRescued) {
      this.showBanner('請先在 LV.3 軍械區救回冷凍師・諾娃解鎖冷凍倉庫！', 2.0);
      return;
    }
    if (this.frozenCount >= 12) {
      this.showBanner('基地冷凍倉庫已滿（12/12），請回堡壘轉化或分解！', 2.0);
      return;
    }
    const item = this.pendingLootItem;
    this.frozenCount += 1;
    this.callbacks.onGearFrozen(item);
    this.cleanupPendingLoot();
    soundEngine.play('levelUp');
    this.spawnFloatingText(this.px, 2.7, this.pz, `❄️ 已冷凍送回基地！`, '#38bdf8', 'time');
    this.showBanner(`❄️ 已將【${item.name}】冷凍存倉，回基地可轉化為永久裝備！`, 2.4);
    this.emitHud();
  }

  public salvagePendingGear(): void {
    if (!this.pendingLootItem) return;
    const val = this.getSalvageValue(this.pendingLootItem);
    this.gold += val;
    this.cleanupPendingLoot();
    soundEngine.play('pickup');
    this.spawnFloatingText(this.px, 2.5, this.pz, `分解 +◆ ${val}`, '#facc15', 'gold');
    this.emitHud();
  }

  private cleanupPendingLoot(): void {
    if (this.pendingLootGround) {
      this.scene.remove(this.pendingLootGround.mesh);
      this.pendingLootGround.labelEl.remove();
      const idx = this.groundLoots.indexOf(this.pendingLootGround);
      if (idx !== -1) this.groundLoots.splice(idx, 1);
    }
    this.pendingLootGround = null;
    this.pendingLootItem = null;
    this.modalLock = false;
  }

  private equipGearItem(item: GearItem): void {
    if (item.slot === 'weapon') {
      this.equippedWeapon = item;
      if (this.heroRig) {
        this.heroRig.droneOrbit.visible = item.itemId === 'frost_drones';
      }
    } else if (item.slot === 'armor') {
      this.equippedArmor = item;
      this.recomputeMaxGuard(true);
    } else {
      this.equippedPet = item;
      if (this.heroRig) {
        this.heroRig.petContainer.clear();
        this.heroRig.petContainer.add(createPetVoxelMesh(item.itemId as PetId));
      }
    }
  }

  private recomputeMaxGuard(refill: boolean): void {
    const armorGuard = this.equippedArmor ? this.equippedArmor.baseValue : 0;
    const chipGuard = (this.chipCounts.aegis_shield || 0) * 2;
    this.maxGuard = Math.min(8, this.avatar.baseGuard + armorGuard + chipGuard);
    if (refill) this.guard = this.maxGuard;
    else this.guard = Math.min(this.maxGuard, this.guard);
  }

  private getSalvageValue(item: GearItem): number {
    return item.rarity === 'legendary' ? 80 : item.rarity === 'epic' ? 50 : item.rarity === 'rare' ? 30 : 18;
  }

  public applyChipChoice(chipId: string): void {
    this.collectedChips.push(chipId);
    this.chipCounts[chipId] = (this.chipCounts[chipId] || 0) + 1;
    if (chipId === 'aegis_shield') {
      this.recomputeMaxGuard(true);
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

  private applyChronoLighting(frozen: boolean): void {
    if (frozen) {
      this.scene.background = new THREE.Color(0x0f0b24);
      this.scene.fog = new THREE.Fog(0x0f0b24, 30, 68);
      this.hemiLight.color.setHex(0x818cf8);
      this.hemiLight.intensity = 0.72;
      this.dirLight.color.setHex(0xa5b4fc);
      this.dirLight.intensity = 0.85;
      if (this.heroRig) {
        this.heroRig.clockHalo.visible = true;
        this.heroRig.unfreezeChargeRing.visible = true;
      }
    } else {
      this.scene.background = new THREE.Color(0x050811);
      this.scene.fog = new THREE.Fog(0x050811, 38, 86);
      this.hemiLight.color.setHex(0xcffafe);
      this.hemiLight.intensity = 1.38;
      this.dirLight.color.setHex(0xfffbeb);
      this.dirLight.intensity = 1.48;
      if (this.heroRig) {
        this.heroRig.clockHalo.visible = false;
        this.heroRig.unfreezeChargeRing.visible = false;
      }
    }
  }

  // ==================== MAIN SIMULATION LOOP ====================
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
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.tacticalCd > 0) this.tacticalCd = Math.max(0, this.tacticalCd - dt);

    // Core Time-Is-Health & Time Stop Gauge
    if (this.timeStopActive) {
      const armorStopEff = this.equippedArmor ? (ARMORS[this.equippedArmor.itemId as ArmorId]?.stopEffPct || 0) / 100 : 0;
      const eff =
        Math.pow(0.75, this.chipCounts.stop_duration || 0) *
        (1 - this.metaLevels.stopGaugeLevel * 0.045) *
        (1 - armorStopEff);
      this.timeStopGauge -= this.avatar.stopDrainPerSec * Math.max(0.28, eff) * dt;
      this.unfreezeCharge = Math.min(100, this.unfreezeCharge + dt * 16);
      if (this.timeStopGauge <= 0) {
        this.timeStopGauge = 0;
        this.endTimeStop();
      }
    } else {
      const petRecharge = this.equippedPet ? PETS[this.equippedPet.itemId as PetId]?.stopRechargeBonus || 0 : 0;
      const recharge = 9.5 + this.metaLevels.stopGaugeLevel * 1.1 + petRecharge;
      this.timeStopGauge = Math.min(100, this.timeStopGauge + recharge * dt);

      this.timeRemaining -= dt;
      if (this.timeRemaining <= 0) {
        this.timeRemaining = 0;
        this.finishRun('time_up');
        return;
      }
    }

    // Isometric Camera-Aligned Movement + Free Dash during Time Stop!
    const speedBonus = 1 + this.getTotalAffix('moveSpeedPct');
    let moveSpeed = this.avatar.moveSpeed * speedBonus * (this.timeStopActive ? 1.32 : 1.0);
    let dx = 0;
    let dz = 0;

    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      moveSpeed = this.timeStopActive ? 27.0 : 23.5;
      dx = this.dashDirX * moveSpeed * dt;
      dz = this.dashDirZ * moveSpeed * dt;

      // Golden speed-dash afterimage trail during Time Stop!
      this.afterimageTimer -= dt;
      if (this.afterimageTimer <= 0) {
        this.afterimageTimer = 0.04;
        const ghost = new THREE.Mesh(
          unitCubeGeo,
          new THREE.MeshBasicMaterial({
            color: this.timeStopActive ? 0xfacc15 : this.avatar.accentColor,
            transparent: true,
            opacity: 0.55,
          })
        );
        ghost.scale.set(0.95, 1.8, 0.95);
        ghost.position.set(this.px, 1.0, this.pz);
        this.scene.add(ghost);
        this.fxList.push({ mesh: ghost, life: 0.24, maxLife: 0.24 });
      }
    } else {
      const { mx, mz, screenX } = this.getMoveInput();
      dx = mx * moveSpeed * dt;
      dz = mz * moveSpeed * dt;
      if (Math.hypot(mx, mz) > 0.12) {
        this.facing = Math.atan2(mz, mx);
        if (Math.abs(screenX) > 0.12) this.facingScreenLeft = screenX < 0;
      }
    }

    const nextPos = this.stepWithCollisions(this.px, this.pz, dx, dz);
    const movedDist = Math.hypot(nextPos.x - this.px, nextPos.z - this.pz);
    this.px = nextPos.x;
    this.pz = nextPos.z;
    this.updateCurrentZone();

    // Auto-Weapon Attacks (PAUSED DURING TIME STOP — authentic Ascend to ZERO rule!)
    const weaponSpec = WEAPONS[this.equippedWeapon.itemId as WeaponId] || WEAPONS.chrono_twinblade;
    if (!this.timeStopActive) {
      this.attackTimer -= dt * 1000;
      if (this.manualAim) {
        this.facing = Math.atan2(this.manualAimWorldZ - this.pz, this.manualAimWorldX - this.px);
        const projRight = (this.manualAimWorldX - this.px) - (this.manualAimWorldZ - this.pz);
        if (Math.abs(projRight) > 0.2) this.facingScreenLeft = projRight < 0;
        const nearThreat = this.findNearestEnemy(this.px, this.pz, weaponSpec.range + 6);
        if (this.attackTimer <= 0 && nearThreat) {
          this.attackTimer = this.getEffectiveAttackCooldownMs();
          this.performWeaponAttack(nearThreat);
        }
      } else {
        const target = this.findNearestEnemy(this.px, this.pz, weaponSpec.range + 1.4);
        if (target) {
          const aimAngle = Math.atan2(target.z - this.pz, target.x - this.px);
          if (movedDist < 0.01 || Math.hypot(target.x - this.px, target.z - this.pz) <= weaponSpec.range + 0.9) {
            this.facing = aimAngle;
            const projRight = (target.x - this.px) - (target.z - this.pz);
            if (Math.abs(projRight) > 0.2) this.facingScreenLeft = projRight < 0;
          }
          if (
            this.attackTimer <= 0 &&
            Math.hypot(target.x - this.px, target.z - this.pz) <= weaponSpec.range + target.radius
          ) {
            this.attackTimer = this.getEffectiveAttackCooldownMs();
            this.performWeaponAttack(target);
          }
        }
      }

      // Companion 3D Pet automatic support!
      this.updateCompanionPet(dt);
    }

    // Animate 2.5D Anime-Chibi Hero Rig
    if (this.heroRig) {
      this.heroRig.root.position.set(this.px, 0, this.pz);
      const flipSign = this.facingScreenLeft ? -1 : 1;

      if (movedDist > 0.01) {
        this.walkCycle += dt * 16;
        this.heroRig.sprite.position.y = 1.52 + Math.abs(Math.sin(this.walkCycle)) * 0.22;
        this.heroRig.spriteMat.rotation = Math.sin(this.walkCycle) * 0.07;
      } else {
        this.heroRig.sprite.position.y = 1.52 + Math.sin(performance.now() * 0.005) * 0.05;
        this.heroRig.spriteMat.rotation *= 0.85;
      }

      if (this.swingAnim > 0) {
        this.swingAnim = Math.max(0, this.swingAnim - dt * 7.5);
        const punch = 1 + Math.sin(this.swingAnim * Math.PI) * 0.14;
        this.heroRig.sprite.scale.set(this.heroRig.baseScaleX * flipSign * punch, this.heroRig.baseScaleY * punch, 1);
      } else {
        this.heroRig.sprite.scale.set(this.heroRig.baseScaleX * flipSign, this.heroRig.baseScaleY, 1);
      }

      if (this.heroRig.clockHalo.visible) {
        this.heroRig.clockHalo.rotation.y += dt * 2.1;
        const chScale = 0.8 + (this.unfreezeCharge / 100) * 0.55;
        this.heroRig.unfreezeChargeRing.scale.set(chScale, chScale, 1);
      }
      if (this.heroRig.droneOrbit.visible) this.heroRig.droneOrbit.rotation.y += dt * 3.0;
      if (this.equippedPet) {
        const pt = performance.now() * 0.004;
        this.heroRig.petContainer.position.set(Math.cos(pt) * 1.55, 1.6 + Math.sin(pt * 2) * 0.18, Math.sin(pt) * 1.55);
        this.heroRig.petContainer.rotation.y = -pt;
      }
      this.heroRig.shieldDome.visible = this.guard > 0;
      this.heroRig.sprite.visible = !(this.invulnTimer > 0 && Math.floor(this.invulnTimer * 20) % 2 === 0);
    }

    this.heroLight.position.set(this.px, 3.2, this.pz);
    this.dirLight.position.set(this.px + 16, 28, this.pz + 18);
    this.dirLight.target.position.set(this.px, 0, this.pz);

    // Zone enemy respawns (keeps map lively when farming!)
    if (!this.timeStopActive) {
      this.zoneRespawnTimer += dt;
      if (this.zoneRespawnTimer >= 4.2) {
        this.zoneRespawnTimer = 0;
        this.maintainZonePatrols();
      }
    }

    this.updateEnemies(dt);
    this.updateEnemyBullets(dt);
    this.updateTelegraphs(dt);
    this.updatePlayerProjectiles(dt);
    this.updatePickups(dt);
    this.updateDebris(dt);
    this.updateFx(dt);
    this.updateFloatingTexts(dt);
    this.animateAmbientObjects(dt);
    this.checkInteractables();
    this.updateCamera(dt, false);

    this.hudEmitTimer -= dt;
    if (this.hudEmitTimer <= 0) {
      this.hudEmitTimer = 0.06;
      this.emitHud();
    }
  }

  private updateCurrentZone(): void {
    for (const z of MAP_ZONES) {
      if (Math.abs(this.px - z.cx) <= z.halfW && Math.abs(this.pz - z.cz) <= z.halfD) {
        if (this.currentZone.id !== z.id) {
          this.currentZone = z;
          this.highestZoneLevelReached = Math.max(this.highestZoneLevelReached, z.recommendedLevel);
          const warn = z.recommendedLevel > this.level + 2 ? ' ⚠️ 高危越級區！' : '';
          this.showBanner(`進入 ${z.name}${warn}`, 1.7);
        }
        return;
      }
    }
  }

  private maintainZonePatrols(): void {
    if (this.enemies.length >= 22) return;
    const z = this.currentZone;
    if (z.id === 'boss') return;
    const inZone = this.enemies.filter((e) => e.zoneId === z.id).length;
    if (inZone < 4) {
      const pool: EnemyEntity['kind'][] =
        z.id === 'east'
          ? ['goldbot', 'carrier', 'crusher']
          : z.id === 'north'
            ? ['sniper', 'carrier', 'crusher']
            : z.id === 'west'
              ? ['striker', 'sniper', 'crusher']
              : ['striker', 'striker', 'sniper'];
      const kind = pool[Math.floor(Math.random() * pool.length)];
      let sx = z.cx + (Math.random() - 0.5) * 14;
      let sz = z.cz + (Math.random() - 0.5) * 14;
      if (Math.hypot(sx - this.px, sz - this.pz) < 6.5) {
        sx = z.cx + (this.px > z.cx ? -6.5 : 6.5);
        sz = z.cz + (this.pz > z.cz ? -6.5 : 6.5);
      }
      this.spawnEnemyInZone(kind, z.id, z.recommendedLevel, sx, sz);
    }
  }

  private updateCompanionPet(dt: number): void {
    if (!this.equippedPet) return;
    const petSpec = PETS[this.equippedPet.itemId as PetId];
    if (!petSpec) return;

    this.petAttackTimer -= dt;
    if (this.petAttackTimer <= 0) {
      const t = this.findNearestEnemy(this.px, this.pz, 10.5);
      if (t) {
        this.petAttackTimer = 0.72;
        const a = Math.atan2(t.z - this.pz, t.x - this.px);
        const dmg = Math.round(this.equippedPet.baseValue * (1 + this.metaLevels.damageLevel * 0.12));
        this.spawnPlayerBullet(a, dmg, 24, petSpec.color, false, false, true);
      }
    }

    if (petSpec.id === 'bounty_bot') {
      this.petGoldTimer -= dt;
      if (this.petGoldTimer <= 0) {
        this.petGoldTimer = 4.5;
        const t = this.findNearestEnemy(this.px, this.pz, 10);
        if (t) {
          this.spawnPickup(t.x, t.z, 'gold', Math.round(12 * this.getGoldMultiplier()));
        }
      }
    }
  }

  private checkInteractables(): void {
    if (this.modalLock) return;

    // 1. Rescue Base Cryo Engineer NPC Nova (WORKS EVEN DURING TIME STOP!)
    if (this.npcPod && !this.npcPod.rescued) {
      if (Math.hypot(this.px - this.npcPod.x, this.pz - this.npcPod.z) <= 2.7) {
        this.npcPod.rescued = true;
        this.npcRescued = true;
        this.npcRescuedThisRun = true;
        this.scene.remove(this.npcPod.mesh);
        this.npcPod.labelEl.remove();
        this.npcPod = null;
        soundEngine.play('revive');
        this.spawnRingFx(this.px, this.pz, 0x34d399, 8.5, 0.55);
        this.timeRemaining = Math.min(99.9, this.timeRemaining + 8.0);
        this.spawnFloatingText(this.px, 2.8, this.pz, '🎉 救出冷凍師・諾娃 (+8.0s)!', '#34d399', 'time');
        this.showBanner('❄️ 基地冷凍裝備庫已永久解鎖！拾取神裝可冷凍回基地轉化永久裝備！', 3.4);
        this.callbacks.onNpcRescued();
        this.emitHud();
        return;
      }
    }

    // 2. Open 3D Treasure Chests (WORKS EVEN DURING TIME STOP — auto-pauses cleanly on loot modal!)
    for (const c of this.chests) {
      if (c.opened) continue;
      if (Math.hypot(this.px - c.x, this.pz - c.z) <= 2.2) {
        c.opened = true;
        this.scene.remove(c.mesh);
        c.labelEl.remove();
        soundEngine.play('loot');
        this.spawnRingFx(c.x, c.z, c.tier === 'legendary' ? 0xfacc15 : 0x38bdf8, 4.5, 0.4);

        // Chest always drops bonus Time + Gold + Random-Affix Gear!
        const timeGain = (c.tier === 'legendary' ? 6.5 : c.tier === 'gold' ? 4.5 : 3.0) * this.getTimeBonusMultiplier();
        this.timeRemaining = Math.min(99.9, this.timeRemaining + timeGain);
        this.guard = Math.min(this.maxGuard, this.guard + 1);
        this.gold += Math.round((c.tier === 'legendary' ? 55 : c.tier === 'gold' ? 30 : 18) * this.getGoldMultiplier());
        this.spawnFloatingText(c.x, 2.6, c.z, `寶箱 +${timeGain.toFixed(1)}s`, '#34d399', 'time');

        const slot: GearSlot =
          c.slotBias !== 'any'
            ? c.slotBias
            : (['weapon', 'armor', 'pet'] as GearSlot[])[Math.floor(Math.random() * 3)];
        const minRar = c.tier === 'legendary' ? 'epic' : c.tier === 'gold' ? 'rare' : 'rare';
        const rolled = rollGearLoot(slot, null, c.zoneLevel, this.zeroDepth, this.getTotalLuck(), minRar);
        this.openGearPrompt(rolled, null);
        return;
      }
    }

    // 3. Pick up Dropped Loot Beams
    for (const loot of this.groundLoots) {
      if (loot.prompted) continue;
      if (Math.hypot(this.px - loot.x, this.pz - loot.z) <= 1.85) {
        loot.prompted = true;
        this.openGearPrompt(loot.item, loot);
        return;
      }
    }

    // 4. Walk into ZERO Dimension Warp Gate
    if (this.zeroGate && Math.hypot(this.px - this.zeroGate.x, this.pz - this.zeroGate.z) <= 1.6) {
      this.enterZeroNextLayer();
    }
  }

  private openGearPrompt(item: GearItem, groundLoot: GroundLoot3D | null): void {
    this.pendingLootItem = item;
    this.pendingLootGround = groundLoot;
    this.modalLock = true;
    const current =
      item.slot === 'weapon'
        ? this.equippedWeapon
        : item.slot === 'armor'
          ? this.equippedArmor
          : this.equippedPet;
    this.callbacks.onGearLootPrompt(
      item,
      current,
      this.getSalvageValue(item),
      this.npcRescued,
      this.frozenCount
    );
  }

  // ==================== WEAPONS & COMBAT ====================
  private spawnAnimeSlashFx(x: number, z: number, angle: number, colorNum: number, size: number): void {
    const tex = getAnimeSlashTexture(colorNum);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = -angle + (this.comboStep % 2 === 0 ? -0.35 : 0.35);
    mesh.position.set(x, 1.05, z);
    this.scene.add(mesh);
    this.fxList.push({
      mesh,
      life: 0.22,
      maxLife: 0.22,
      expandRate: 1.5,
      spinZ: this.comboStep % 2 === 0 ? 5.2 : -5.2,
    });
  }

  private spawnLightningArc(x1: number, z1: number, x2: number, z2: number, colorNum: number): void {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.max(0.5, Math.hypot(dx, dz));
    const ang = Math.atan2(dz, dx);
    const beam = new THREE.Mesh(
      unitCubeGeo,
      new THREE.MeshBasicMaterial({ color: colorNum, transparent: true, opacity: 0.95 })
    );
    beam.scale.set(len, 0.2, 0.26);
    beam.position.set((x1 + x2) / 2, 1.05, (z1 + z2) / 2);
    beam.rotation.y = -ang;
    this.scene.add(beam);
    this.fxList.push({ mesh: beam, life: 0.2, maxLife: 0.2 });
  }

  private performWeaponAttack(target: EnemyEntity): void {
    const spec = WEAPONS[this.equippedWeapon.itemId as WeaponId] || WEAPONS.chrono_twinblade;
    const baseDmg = this.getEffectiveWeaponDamage();
    const critChance = 0.14 + this.getTotalAffix('critPct') + (this.chipCounts.crit_overdrive || 0) * 0.16;
    const critMult = 1.75 + (this.chipCounts.crit_overdrive || 0) * 0.45;
    const extraShots = this.chipCounts.multi_shot || 0;

    this.swingAnim = 1.0;
    this.comboStep = (this.comboStep + 1) % 3;

    if (spec.category === 'melee') {
      const isHeavy = spec.id === 'breaker_greatsword';
      soundEngine.play(isHeavy ? 'heavySlam' : 'slash');
      this.spawnAnimeSlashFx(this.px, this.pz, this.facing, spec.color, spec.range * 1.9);

      let hitAny = false;
      for (const e of [...this.enemies]) {
        const dist = Math.hypot(e.x - this.px, e.z - this.pz);
        if (dist <= spec.range + e.radius) {
          const ang = Math.atan2(e.z - this.pz, e.x - this.px);
          const diff = Math.abs(Math.atan2(Math.sin(ang - this.facing), Math.cos(ang - this.facing)));
          if (diff <= spec.arcRad * 0.65 || dist < 2.2) {
            const isCrit = Math.random() < critChance;
            const dmg = Math.round(baseDmg * (this.comboStep === 2 ? 1.25 : 1) * (isCrit ? critMult : 1));
            if (spec.id === 'sakura_katana') e.bleedStacks = Math.min(25, e.bleedStacks + 1);
            this.applyHitToEnemy(e, dmg, isCrit, isHeavy ? 3.8 : 1.7);
            hitAny = true;
          }
        }
      }
      if (hitAny && (isHeavy || this.comboStep === 2)) {
        this.triggerHitstop(isHeavy ? 0.045 : 0.02);
        this.triggerShake(0.1, isHeavy ? 0.2 : 0.09);
      }
      if (extraShots > 0 || (spec.id === 'chrono_twinblade' && this.comboStep === 2)) {
        const waveCount = Math.max(1, extraShots);
        for (let i = 0; i < waveCount; i += 1) {
          const spread = (i - (waveCount - 1) / 2) * 0.18;
          this.spawnPlayerBullet(this.facing + spread, Math.round(baseDmg * 0.75), 20, spec.color, false, true, false);
        }
      }
      return;
    }

    if (spec.category === 'chain') {
      // Hacker Cyber Whip — instant emerald code-lightning hopping between enemies!
      soundEngine.play('skill');
      const hitList = [...this.enemies]
        .filter((e) => Math.hypot(e.x - this.px, e.z - this.pz) <= spec.range + e.radius)
        .sort((a, b) => Math.hypot(a.x - this.px, a.z - this.pz) - Math.hypot(b.x - this.px, b.z - this.pz))
        .slice(0, 3 + extraShots);
      let prevX = this.px;
      let prevZ = this.pz;
      for (const e of hitList) {
        this.spawnLightningArc(prevX, prevZ, e.x, e.z, spec.color);
        const isCrit = Math.random() < critChance;
        this.applyHitToEnemy(e, Math.round(baseDmg * (isCrit ? critMult : 1)), isCrit, 1.2);
        prevX = e.x;
        prevZ = e.z;
      }
      return;
    }

    if (spec.id === 'quantum_railgun') {
      soundEngine.play('skill');
      const dirX = Math.cos(this.facing);
      const dirZ = Math.sin(this.facing);
      const endX = this.px + dirX * spec.range;
      const endZ = this.pz + dirZ * spec.range;
      this.spawnLightningArc(this.px, this.pz, endX, endZ, 0x38bdf8);
      for (const e of [...this.enemies]) {
        if (this.pointToSegmentDist(e.x, e.z, this.px, this.pz, endX, endZ) <= e.radius + 0.8) {
          const isCrit = Math.random() < critChance;
          this.applyHitToEnemy(e, Math.round(baseDmg * (isCrit ? critMult : 1)), isCrit, 2.2);
        }
      }
      this.triggerShake(0.08, 0.12);
      return;
    }

    soundEngine.play('shoot');
    const baseShots = spec.id === 'frost_drones' ? 3 : spec.id === 'gilded_pistols' ? 2 : 1;
    const totalShots = baseShots + extraShots;
    const aimBase = this.manualAim ? this.facing : Math.atan2(target.z - this.pz, target.x - this.px);
    for (let i = 0; i < totalShots; i += 1) {
      const spread = totalShots === 1 ? 0 : (i - (totalShots - 1) / 2) * 0.13;
      const isCrit = Math.random() < critChance;
      this.spawnPlayerBullet(
        aimBase + spread,
        Math.round(baseDmg * (isCrit ? critMult : 1)),
        24,
        spec.color,
        isCrit,
        false,
        spec.id === 'frost_drones'
      );
    }
  }

  private spawnPlayerBullet(
    angle: number,
    damage: number,
    speed: number,
    color: number,
    isCrit: boolean,
    pierce: boolean,
    homing: boolean
  ): void {
    const mesh = new THREE.Mesh(
      unitCubeGeo,
      new THREE.MeshBasicMaterial({ color: isCrit ? 0xfef08a : color })
    );
    mesh.scale.set(0.75, 0.24, 0.24);
    const sx = this.px + Math.cos(angle) * 0.9;
    const sz = this.pz + Math.sin(angle) * 0.9;
    mesh.position.set(sx, 1.05, sz);
    mesh.rotation.y = -angle;
    this.scene.add(mesh);

    this.playerProjectiles.push({
      mesh,
      x: sx,
      y: 1.05,
      z: sz,
      vx: Math.cos(angle) * speed,
      vz: Math.sin(angle) * speed,
      damage,
      radius: 0.5,
      life: 1.15,
      isCrit,
      hitIds: new Set<number>(),
      pierce,
      homing,
    });
  }

  // ==================== ENEMIES & 3D BULLET-HELL BARRAGES ====================
  private spawnEnemyInZone(
    kind: EnemyEntity['kind'],
    zoneId: ZoneId,
    zoneLevel: number,
    x: number,
    z: number
  ): void {
    const rig = createEnemyVoxelRig(kind);
    rig.root.position.set(x, 0, z);
    this.scene.add(rig.root);

    const lvScale = 1 + (zoneLevel - 1) * 0.26 + this.zeroDepth * 0.6;
    const stats: Record<
      EnemyEntity['kind'],
      { hp: number; speed: number; radius: number; score: number; gold: number; time: number; xp: number }
    > = {
      striker: { hp: 74, speed: 4.5, radius: 0.78, score: 85, gold: 10, time: 1.6, xp: 18 },
      sniper: { hp: 88, speed: 2.9, radius: 0.85, score: 120, gold: 12, time: 2.0, xp: 24 },
      crusher: { hp: 195, speed: 2.6, radius: 1.18, score: 220, gold: 22, time: 3.4, xp: 38 },
      carrier: { hp: 155, speed: 2.4, radius: 1.05, score: 195, gold: 20, time: 3.0, xp: 34 },
      goldbot: { hp: 175, speed: 3.1, radius: 1.05, score: 260, gold: 48, time: 3.2, xp: 40 },
      boss: { hp: 960, speed: 3.4, radius: 1.95, score: 2800, gold: 180, time: 18.0, xp: 190 },
    };

    const st = stats[kind];
    const maxHp = Math.round(st.hp * lvScale);

    const hpEl = document.createElement('div');
    hpEl.className = 'enemy-hp-mini';
    hpEl.innerHTML = '<div class="enemy-hp-fill"></div>';
    hpEl.style.display = 'none';
    this.overlayLayer.appendChild(hpEl);

    const tagEl = document.createElement('div');
    tagEl.className = 'enemy-lv-tag';
    tagEl.textContent = kind === 'boss' ? 'BOSS' : `LV.${zoneLevel}`;
    tagEl.style.display = 'none';
    this.overlayLayer.appendChild(tagEl);

    this.enemies.push({
      id: this.nextEntityId++,
      kind,
      zoneId,
      zoneLevel,
      rig,
      x,
      z,
      vx: 0,
      vz: 0,
      facing: Math.PI / 4,
      radius: st.radius,
      hp: maxHp,
      maxHp,
      speed: st.speed,
      state: 'chase',
      stateTimer: 0,
      attackCooldown: 1.0 + Math.random() * 1.1,
      bossPhaseIdx: 0,
      bleedStacks: 0,
      bleedTimer: 0.55,
      hitFlash: 0,
      scoreValue: Math.round(st.score * lvScale),
      goldValue: Math.round(st.gold * (1 + (zoneLevel - 1) * 0.14)),
      timeValue: st.time,
      xpValue: Math.round(st.xp * (1 + (zoneLevel - 1) * 0.16)),
      walkCycle: Math.random() * 6,
      hpEl,
      tagEl,
    });
  }

  private spawnEnemyBullet(
    x: number,
    z: number,
    angle: number,
    speed: number,
    timeDamageSec: number,
    color = 0xfb7185
  ): void {
    const mesh = new THREE.Mesh(
      bulletSphereGeo,
      new THREE.MeshBasicMaterial({ color })
    );
    mesh.position.set(x, 1.0, z);
    this.scene.add(mesh);

    this.enemyBullets.push({
      mesh,
      x,
      z,
      vx: Math.cos(angle) * speed,
      vz: Math.sin(angle) * speed,
      radius: 0.36,
      timeDamageSec,
      life: 4.5,
      grazed: false,
    });
  }

  private updateEnemyBullets(dt: number): void {
    for (let i = this.enemyBullets.length - 1; i >= 0; i -= 1) {
      const b = this.enemyBullets[i];

      // During Time Stop: bullets freeze dead in midair, and dashing near them charges Unfreeze Burst!
      if (this.timeStopActive) {
        if (!b.grazed && Math.hypot(this.px - b.x, this.pz - b.z) <= 1.8) {
          b.grazed = true;
          this.unfreezeCharge = Math.min(100, this.unfreezeCharge + 10);
          this.spawnFloatingText(b.x, 1.9, b.z, '蓄力 +10%', '#facc15', 'gold');
        }
        continue;
      }

      b.life -= dt;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.mesh.position.set(b.x, 1.0, b.z);

      if (b.life <= 0 || !this.isPointWalkable(b.x, b.z) || this.hitsObstacle(b.x, b.z, 0.2)) {
        this.scene.remove(b.mesh);
        this.enemyBullets.splice(i, 1);
        continue;
      }

      if (Math.hypot(this.px - b.x, this.pz - b.z) <= b.radius + 0.52) {
        this.damagePlayer(b.timeDamageSec);
        this.scene.remove(b.mesh);
        this.enemyBullets.splice(i, 1);
      }
    }
  }

  private clearEnemyBulletsInRadius(cx: number, cz: number, radius: number): void {
    for (let i = this.enemyBullets.length - 1; i >= 0; i -= 1) {
      const b = this.enemyBullets[i];
      if (Math.hypot(b.x - cx, b.z - cz) <= radius) {
        this.scene.remove(b.mesh);
        this.enemyBullets.splice(i, 1);
      }
    }
  }

  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i -= 1) {
      const e = this.enemies[i];
      if (e.hp <= 0) continue;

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

      if (this.timeStopActive) continue;

      const dist = Math.hypot(this.px - e.x, this.pz - e.z);
      if (dist > 25) continue; // Only wake enemies in nearby zones!

      if (Math.hypot(e.vx, e.vz) > 0.2) {
        const kbNext = this.stepWithCollisions(e.x, e.z, e.vx * dt, e.vz * dt);
        e.x = kbNext.x;
        e.z = kbNext.z;
        e.vx *= Math.pow(0.05, dt);
        e.vz *= Math.pow(0.05, dt);
      }

      if (e.bleedStacks > 0) {
        e.bleedTimer -= dt;
        if (e.bleedTimer <= 0) {
          e.bleedTimer = 0.55;
          this.damageEnemy(e, Math.max(5, Math.round(e.bleedStacks * 8)), false, 0);
          if (e.hp <= 0) continue;
        }
      }

      const ang = Math.atan2(this.pz - e.z, this.px - e.x);
      if (e.state === 'telegraph') {
        e.stateTimer -= dt;
        e.rig.body.position.y = Math.abs(Math.sin(e.stateTimer * 18)) * 0.22;
        if (e.stateTimer <= 0) {
          e.state = 'recover';
          e.stateTimer = e.kind === 'boss' ? 0.5 : 0.4;
          e.rig.body.position.y = 0;
        }
      } else if (e.state === 'recover') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) e.state = 'chase';
      } else {
        e.facing = ang;
        e.attackCooldown -= dt;
        const desiredDist = e.kind === 'sniper' ? 7.5 : e.kind === 'carrier' ? 6.4 : e.radius + 1.5;

        if (dist > desiredDist) {
          const mv = this.stepWithCollisions(e.x, e.z, Math.cos(ang) * e.speed * dt, Math.sin(ang) * e.speed * dt);
          e.x = mv.x;
          e.z = mv.z;
          e.walkCycle += dt * 11;
          e.rig.leftLimb.rotation.x = Math.sin(e.walkCycle) * 0.55;
          e.rig.rightLimb.rotation.x = -Math.sin(e.walkCycle) * 0.55;
        }

        const triggerRange = e.kind === 'striker' ? 4.8 : e.kind === 'crusher' ? 4.2 : 16;
        if (e.attackCooldown <= 0 && dist <= triggerRange) {
          this.startEnemyAttack(e, ang);
        }
      }

      e.rig.root.position.set(e.x, 0, e.z);
      e.rig.body.rotation.y = -e.facing + Math.PI / 2;
    }
  }

  private startEnemyAttack(e: EnemyEntity, ang: number): void {
    const timeDmg = 3.2 + Math.min(2.5, (e.zoneLevel - 1) * 0.22);

    if (e.kind === 'striker') {
      e.state = 'telegraph';
      e.stateTimer = 0.6;
      e.attackCooldown = 2.0;
      this.createLineTelegraph(e.x, e.z, ang, 4.8, 1.45, 0.6, timeDmg, e.id, () => {
        if (e.hp <= 0) return;
        const landed = this.stepWithCollisions(e.x, e.z, Math.cos(ang) * 3.8, Math.sin(ang) * 3.8);
        e.x = landed.x;
        e.z = landed.z;
      });
    } else if (e.kind === 'crusher') {
      soundEngine.play('warn');
      e.state = 'telegraph';
      e.stateTimer = 0.88;
      e.attackCooldown = 2.5;
      const cx = e.x + Math.cos(ang) * 1.4;
      const cz = e.z + Math.sin(ang) * 1.4;
      this.createCircleTelegraph(cx, cz, 3.2, 0.88, timeDmg + 1.2, e.id, () => {
        soundEngine.play('heavySlam');
        this.spawnRingFx(cx, cz, 0xf97316, 3.4, 0.3);
        // Also sprays 6 shock bullets!
        for (let k = 0; k < 6; k += 1) {
          this.spawnEnemyBullet(cx, cz, (k / 6) * Math.PI * 2, 7.2, timeDmg, 0xf97316);
        }
      });
    } else if (e.kind === 'sniper') {
      // Fires crisp 3-way bullet fan that freezes cleanly in Time Stop!
      e.state = 'recover';
      e.stateTimer = 0.35;
      e.attackCooldown = 2.1;
      soundEngine.play('shoot');
      for (let k = -1; k <= 1; k += 1) {
        this.spawnEnemyBullet(e.x, e.z, ang + k * 0.22, 8.8, timeDmg, 0xf43f5e);
      }
    } else if (e.kind === 'carrier' || e.kind === 'goldbot') {
      // Fires 8-way expanding bullet ring!
      e.state = 'recover';
      e.stateTimer = 0.4;
      e.attackCooldown = 2.4;
      soundEngine.play('shoot');
      const count = e.kind === 'goldbot' ? 10 : 8;
      const col = e.kind === 'goldbot' ? 0xfacc15 : 0xe879f9;
      for (let k = 0; k < count; k += 1) {
        this.spawnEnemyBullet(e.x, e.z, ang + (k / count) * Math.PI * 2, 6.6, timeDmg, col);
      }
    } else {
      // BOSS: Alternates 14-way bullet curtain, triple ⚠️ slam zones, and spiral barrage!
      const phase = e.bossPhaseIdx % 3;
      e.bossPhaseIdx += 1;
      e.attackCooldown = 1.9;
      if (phase === 0) {
        soundEngine.play('boss');
        e.state = 'recover';
        e.stateTimer = 0.45;
        for (let k = 0; k < 14; k += 1) {
          this.spawnEnemyBullet(e.x, e.z, ang + (k / 14) * Math.PI * 2, 7.6, 5.2, 0xf43f5e);
        }
      } else if (phase === 1) {
        soundEngine.play('warn');
        e.state = 'telegraph';
        e.stateTimer = 1.0;
        const pts = [
          { x: this.px, z: this.pz },
          { x: this.px - 3.6, z: this.pz - 2.6 },
          { x: this.px + 3.6, z: this.pz + 2.4 },
        ];
        pts.forEach((pt, idx) => {
          this.createCircleTelegraph(pt.x, pt.z, 3.0, 1.0, 5.5, e.id, () => {
            if (idx === 0) soundEngine.play('heavySlam');
            this.spawnRingFx(pt.x, pt.z, 0xf43f5e, 3.2, 0.32);
          });
        });
      } else {
        soundEngine.play('shoot');
        e.state = 'recover';
        e.stateTimer = 0.4;
        for (let k = -3; k <= 3; k += 1) {
          this.spawnEnemyBullet(e.x, e.z, ang + k * 0.17, 9.6, 5.0, 0xfacc15);
        }
      }
    }
  }

  private createCircleTelegraph(
    x: number,
    z: number,
    radius: number,
    duration: number,
    timeDamageSec: number,
    ownerEnemyId: number,
    onExecute?: () => void
  ): void {
    const outerMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(radius * 2, radius * 2),
      new THREE.MeshBasicMaterial({
        map: getHazardWarningTexture(),
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      })
    );
    outerMesh.rotation.x = -Math.PI / 2;
    outerMesh.position.set(x, 0.06, z);

    const fillMesh = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 26),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide, transparent: true, opacity: 0.38 })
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
      timeDamageSec,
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
    timeDamageSec: number,
    ownerEnemyId: number,
    onExecute?: () => void
  ): void {
    const cx = x + Math.cos(angle) * (length / 2);
    const cz = z + Math.sin(angle) * (length / 2);
    const outerMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(length, width),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.25 })
    );
    outerMesh.rotation.x = -Math.PI / 2;
    outerMesh.rotation.z = -angle;
    outerMesh.position.set(cx, 0.05, cz);

    const fillMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(length, width),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide, transparent: true, opacity: 0.52 })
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
      timeDamageSec,
      ownerEnemyId,
      outerMesh,
      fillMesh,
      onExecute,
    });
  }

  private updateTelegraphs(dt: number): void {
    for (let i = this.telegraphs.length - 1; i >= 0; i -= 1) {
      const t = this.telegraphs[i];
      if (!this.enemies.some((e) => e.id === t.ownerEnemyId && e.hp > 0)) {
        this.scene.remove(t.outerMesh, t.fillMesh);
        this.telegraphs.splice(i, 1);
        continue;
      }
      if (this.timeStopActive) continue;

      t.elapsed += dt;
      const p = Math.min(1, t.elapsed / t.duration);
      if (t.kind === 'circle') t.fillMesh.scale.set(Math.max(0.05, p), Math.max(0.05, p), 1);
      else t.fillMesh.scale.set(1, Math.max(0.05, p), 1);

      if (t.elapsed >= t.duration) {
        t.onExecute?.();
        let hit = false;
        if (t.kind === 'circle') {
          hit = Math.hypot(this.px - t.x, this.pz - t.z) <= t.radius + 0.45;
        } else {
          const ex = t.x + Math.cos(t.angle) * t.length;
          const ez = t.z + Math.sin(t.angle) * t.length;
          hit = this.pointToSegmentDist(this.px, this.pz, t.x, t.z, ex, ez) <= t.width * 0.55 + 0.35;
        }
        if (hit) this.damagePlayer(t.timeDamageSec);
        this.scene.remove(t.outerMesh, t.fillMesh);
        this.telegraphs.splice(i, 1);
      }
    }
  }

  private clearTelegraphsInRadius(cx: number, cz: number, radius: number): void {
    for (let i = this.telegraphs.length - 1; i >= 0; i -= 1) {
      const t = this.telegraphs[i];
      if (Math.hypot(t.x - cx, t.z - cz) <= radius + 2.0) {
        this.scene.remove(t.outerMesh, t.fillMesh);
        this.telegraphs.splice(i, 1);
      }
    }
  }

  private updatePlayerProjectiles(dt: number): void {
    for (let i = this.playerProjectiles.length - 1; i >= 0; i -= 1) {
      const p = this.playerProjectiles[i];
      if (p.homing) {
        const t = this.findNearestEnemy(p.x, p.z, 12);
        if (t) {
          const desired = Math.atan2(t.z - p.z, t.x - p.x);
          const spd = Math.hypot(p.vx, p.vz);
          p.vx += (Math.cos(desired) * spd - p.vx) * Math.min(1, dt * 8);
          p.vz += (Math.sin(desired) * spd - p.vz) * Math.min(1, dt * 8);
          p.mesh.rotation.y = -Math.atan2(p.vz, p.vx);
        }
      }
      p.life -= dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);

      if (p.life <= 0 || this.hitsObstacle(p.x, p.z, 0.2)) {
        this.scene.remove(p.mesh);
        this.playerProjectiles.splice(i, 1);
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
            this.playerProjectiles.splice(i, 1);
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
    const affixBleed = this.getTotalAffix('bleedBonus');
    const chipBleed = this.chipCounts.crimson_bleed || 0;
    if (affixBleed + chipBleed > 0) {
      e.bleedStacks = Math.min(25, e.bleedStacks + affixBleed + chipBleed);
    }

    const chainStacks = this.chipCounts.ricochet_shot || 0;
    if (chainStacks > 0 && !customLabel?.startsWith('連鎖')) {
      const other = this.enemies.find(
        (o) => o.id !== e.id && o.hp > 0 && Math.hypot(o.x - e.x, o.z - e.z) <= 5.8
      );
      if (other) {
        const chainDmg = Math.round(damage * (0.42 + chainStacks * 0.15));
        this.spawnLightningArc(e.x, e.z, other.x, other.z, 0x38bdf8);
        this.damageEnemy(other, chainDmg, false, 0.8, `連鎖 ${(chainDmg * 12).toLocaleString()}`);
      }
    }
    this.damageEnemy(e, damage, isCrit, knockback, customLabel);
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
      m.emissiveIntensity = 0.9;
    });

    if (knockback > 0 && !this.timeStopActive) {
      const ka = Math.atan2(e.z - this.pz, e.x - this.px);
      const resist = e.kind === 'boss' ? 0.16 : e.kind === 'crusher' ? 0.4 : 1.0;
      e.vx += Math.cos(ka) * knockback * 3.4 * resist;
      e.vz += Math.sin(ka) * knockback * 3.4 * resist;
    }

    soundEngine.play('hit');
    const displayNum = (damage * 12).toLocaleString();
    const txt = customLabel || (isCrit ? `${displayNum}!` : displayNum);
    this.spawnFloatingText(
      e.x + (Math.random() - 0.5) * 0.7,
      2.3,
      e.z,
      txt,
      customLabel || isCrit ? '#facc15' : '#ffffff',
      customLabel || isCrit ? 'crit' : 'normal'
    );

    if (e.hp <= 0) this.shatterEnemy(e);
  }

  private shatterEnemy(e: EnemyEntity): void {
    const wasBoss = e.kind === 'boss';
    soundEngine.play('shatter');

    const cubeCount = wasBoss ? 28 : e.kind === 'crusher' ? 14 : 9;
    const cubeColor = e.rig.baseColors[2] || 0xf43f5e;
    for (let k = 0; k < cubeCount; k += 1) {
      const size = wasBoss ? 0.36 + Math.random() * 0.36 : 0.22 + Math.random() * 0.24;
      const m = new THREE.Mesh(
        unitCubeGeo,
        new THREE.MeshStandardMaterial({
          color: k % 3 === 0 ? 0xfacc15 : cubeColor,
          emissive: cubeColor,
          emissiveIntensity: 0.45,
        })
      );
      m.scale.set(size, size, size);
      m.position.set(e.x + (Math.random() - 0.5) * 0.8, 0.95 + Math.random() * 0.9, e.z + (Math.random() - 0.5) * 0.8);
      this.scene.add(m);
      const a = Math.random() * Math.PI * 2;
      const spd = 2.8 + Math.random() * (wasBoss ? 8.8 : 5.6);
      this.debris.push({
        mesh: m,
        vx: Math.cos(a) * spd,
        vy: 4.8 + Math.random() * 5.2,
        vz: Math.sin(a) * spd,
        rx: (Math.random() - 0.5) * 12,
        ry: (Math.random() - 0.5) * 12,
        life: 0.9 + Math.random() * 0.4,
      });
    }

    this.scene.remove(e.rig.root);
    e.hpEl.remove();
    e.tagEl.remove();
    const idx = this.enemies.indexOf(e);
    if (idx !== -1) this.enemies.splice(idx, 1);

    this.kills += 1;
    this.score += e.scoreValue;
    const recharge = 7 + (this.chipCounts.chrono_recharge || 0) * 10;
    this.timeStopGauge = Math.min(100, this.timeStopGauge + recharge);

    if (wasBoss || e.kind === 'crusher') {
      this.guard = Math.min(this.maxGuard, this.guard + 1);
    }

    const goldDrop = Math.round(e.goldValue * this.getGoldMultiplier());
    this.spawnPickup(e.x + 0.45, e.z, 'gold', goldDrop);
    this.spawnPickup(e.x - 0.45, e.z, 'xp', e.xpValue);
    if (wasBoss || e.kind === 'crusher' || e.kind === 'goldbot' || Math.random() < 0.65) {
      this.spawnPickup(e.x, e.z - 0.4, 'time', e.timeValue * this.getTimeBonusMultiplier());
    }

    // Random Gear Loot Beam drops from Boss / Elites / Lucky Hacker kills!
    const dropChance = wasBoss ? 1.0 : e.kind === 'crusher' || e.kind === 'goldbot' ? 0.35 + this.getTotalLuck() * 0.3 : 0.08 + this.getTotalLuck() * 0.14;
    if (Math.random() < dropChance && this.groundLoots.length < 5) {
      const slot = (['weapon', 'armor', 'pet'] as GearSlot[])[Math.floor(Math.random() * 3)];
      const minRar = wasBoss ? 'epic' : undefined;
      this.spawnGroundGearLoot(e.x, e.z, rollGearLoot(slot, null, e.zoneLevel, this.zeroDepth, this.getTotalLuck(), minRar));
    }

    if (wasBoss) {
      const bonus = 18.0 * this.getTimeBonusMultiplier();
      this.timeRemaining = Math.min(99.9, this.timeRemaining + bonus);
      this.spawnFloatingText(this.px, 2.9, this.pz, `BOSS 擊破 +${bonus.toFixed(1)}s`, '#34d399', 'time');
      this.showBanner(`💀 次元審判機已擊破！前往北方「ZERO 次元躍遷門」進入更高層！`, 3.2);
      this.spawnZeroWarpGate();
    }
  }

  private spawnGroundGearLoot(x: number, z: number, item: GearItem): void {
    soundEngine.play('loot');
    const mesh = createLootBeam(item.rarity);
    mesh.position.set(x, 0, z);
    this.scene.add(mesh);

    const labelEl = document.createElement('div');
    labelEl.className = 'world-loot-tag';
    labelEl.style.borderColor = item.rarityColorHex;
    labelEl.style.color = item.rarityColorHex;
    labelEl.textContent = `${item.icon} ${item.name}`;
    this.overlayLayer.appendChild(labelEl);

    this.groundLoots.push({ item, mesh, x, z, labelEl, prompted: false });
  }

  private spawnPickup(x: number, z: number, kind: Pickup3D['kind'], value: number): void {
    const color = kind === 'time' ? 0x34d399 : kind === 'gold' ? 0xfacc15 : 0x38bdf8;
    const mesh = new THREE.Mesh(
      unitCubeGeo,
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.0 })
    );
    const s = kind === 'time' ? 0.46 : kind === 'gold' ? 0.38 : 0.3;
    mesh.scale.set(s, s, s);
    mesh.position.set(x, 0.5, z);
    this.scene.add(mesh);
    this.pickups.push({ mesh, kind, x, z, value, life: 24 });
  }

  private updatePickups(dt: number): void {
    const petMagnet = this.equippedPet ? PETS[this.equippedPet.itemId as PetId]?.magnetBonus || 0 : 0;
    // Extra strong orb suction during Time Stop so scooping orbs in frozen world feels awesome!
    const magnetDist = (this.timeStopActive ? 7.5 : 5.2) + petMagnet + (this.chipCounts.magnet_field || 0) * 5.0;

    for (let i = this.pickups.length - 1; i >= 0; i -= 1) {
      const pk = this.pickups[i];
      pk.mesh.rotation.y += dt * 3.8;
      if (!this.timeStopActive) pk.life -= dt;
      if (pk.life <= 0) {
        this.scene.remove(pk.mesh);
        this.pickups.splice(i, 1);
        continue;
      }

      const d = Math.hypot(this.px - pk.x, this.pz - pk.z);
      if (d < magnetDist) {
        const a = Math.atan2(this.pz - pk.z, this.px - pk.x);
        const pullSpd = this.timeStopActive ? 22 : 16;
        pk.x += Math.cos(a) * pullSpd * dt;
        pk.z += Math.sin(a) * pullSpd * dt;
        pk.mesh.position.set(pk.x, 0.5 + Math.sin(pk.life * 6) * 0.1, pk.z);
      }

      if (d < 1.15) {
        if (pk.kind === 'time') {
          this.timeRemaining = Math.min(99.9, this.timeRemaining + pk.value);
          this.score += Math.round(pk.value * 30);
          this.spawnFloatingText(this.px, 2.5, this.pz, `+${pk.value.toFixed(1)}s`, '#34d399', 'time');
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
      this.xpNeeded = Math.round(this.xpNeeded * 1.3 + 22);
      this.rerollCountThisLevel = 0;
      soundEngine.play('levelUp');
      this.openChipSelection();
    }
  }

  // PURE ASCEND TO ZERO RULE: Guard absorbs first; after Guard breaks, hits SUBTRACT REMAINING SECONDS!
  private damagePlayer(timeLossSec: number): void {
    if (this.invulnTimer > 0 || this.timeStopActive) return;
    this.invulnTimer = 1.05;
    this.triggerShake(0.24, 0.34);

    if (this.guard > 0) {
      this.guard -= 1;
      soundEngine.play('hit');
      this.spawnFloatingText(this.px, 2.5, this.pz, '防護盾抵擋!', '#38bdf8', 'crit');
      this.emitHud();
      return;
    }

    const armorReduce = this.equippedArmor
      ? ARMORS[this.equippedArmor.itemId as ArmorId]?.timeLossReductionSec || 0
      : 0;
    const actualLoss = Math.max(1.6, Number((timeLossSec - armorReduce).toFixed(1)));
    this.timeRemaining = Math.max(0, this.timeRemaining - actualLoss);
    this.timeDamageHits += 1;
    soundEngine.play('hurt');
    this.clearEnemyBulletsInRadius(this.px, this.pz, 3.6);
    this.spawnRingFx(this.px, this.pz, 0xf43f5e, 5.5, 0.34);
    this.spawnFloatingText(this.px, 2.6, this.pz, `-${actualLoss.toFixed(1)}s 扣時!`, '#fb7185', 'crit');

    if (this.timeRemaining <= 0) {
      this.finishRun('time_up');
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
      }
    }
  }

  private updateFx(dt: number): void {
    for (let i = this.fxList.length - 1; i >= 0; i -= 1) {
      const fx = this.fxList[i];
      fx.life -= dt;
      if (fx.expandRate) fx.mesh.scale.multiplyScalar(1 + fx.expandRate * dt);
      if (fx.spinZ) fx.mesh.rotation.z += fx.spinZ * dt;
      if (fx.mesh instanceof THREE.Mesh && fx.mesh.material instanceof THREE.Material && 'opacity' in fx.mesh.material) {
        (fx.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (fx.life / fx.maxLife) * 0.92);
      }
      if (fx.life <= 0) {
        this.scene.remove(fx.mesh);
        this.fxList.splice(i, 1);
      }
    }
  }

  private animateAmbientObjects(dt: number): void {
    const t = performance.now() * 0.003;
    for (const c of this.chests) {
      if (c.opened) continue;
      const lid = c.mesh.getObjectByName('chestLid');
      if (lid) lid.position.y = 0.96 + Math.sin(t * 2.2) * 0.05;
    }
    if (this.npcPod && !this.npcPod.rescued) {
      const g = this.npcPod.mesh.getObjectByName('npcGlass') as THREE.Mesh | undefined;
      if (g && g.material instanceof THREE.MeshStandardMaterial) {
        g.material.emissiveIntensity = 0.45 + Math.sin(t * 3) * 0.25;
      }
    }
    if (this.zeroGate) {
      const v = this.zeroGate.mesh.getObjectByName('portalVortex') as THREE.Mesh | undefined;
      if (v && v.material instanceof THREE.MeshBasicMaterial) {
        v.material.opacity = 0.42 + Math.sin(t * 2.5) * 0.16;
      }
    }
    for (const l of this.groundLoots) {
      const cry = l.mesh.getObjectByName('lootCrystal');
      if (cry) {
        cry.rotation.y += dt * 2.5;
        cry.position.y = 0.92 + Math.sin(t * 1.8) * 0.16;
      }
    }
  }

  private spawnRingFx(x: number, z: number, color: number, targetRadius: number, duration: number): void {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.92, 28),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.12, z);
    this.scene.add(mesh);
    this.fxList.push({ mesh, life: duration, maxLife: duration, expandRate: targetRadius * 2.0 });
  }

  private spawnFloatingText(
    x: number,
    y: number,
    z: number,
    text: string,
    color: string,
    style: 'normal' | 'crit' | 'time' | 'gold'
  ): void {
    const el = document.createElement('div');
    el.className = `float-dmg ${style}`;
    el.textContent = text;
    el.style.color = color;
    this.overlayLayer.appendChild(el);
    this.floatingTexts.push({ el, x, y, z, life: 0.72, maxLife: 0.72 });
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i -= 1) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y += dt * 2.5;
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
    const sx = (v.x * 0.5 + 0.5) * w;
    const sy = (-v.y * 0.5 + 0.5) * h;
    // Keep world labels cleanly below top HUD bar (sy >= 122) and inside screen width!
    const visible = v.z < 1 && sx > -40 && sx < w + 40 && sy > 118 && sy < h - 140;
    return { sx: THREE.MathUtils.clamp(sx, 68, w - 68), sy, visible };
  }

  private projectWorldLabels(): void {
    for (const e of this.enemies) {
      const near = Math.hypot(e.x - this.px, e.z - this.pz) < 22;
      if (near && e.kind !== 'boss' && e.hp < e.maxHp) {
        const pos = this.projectToScreen(e.x, e.kind === 'crusher' ? 3.0 : 2.3, e.z);
        e.hpEl.style.display = pos.visible ? 'block' : 'none';
        e.hpEl.style.transform = `translate3d(${pos.sx}px, ${pos.sy}px, 0) translate(-50%, -50%)`;
        const fill = e.hpEl.firstElementChild as HTMLElement | null;
        if (fill) fill.style.width = `${Math.max(0, Math.round((e.hp / e.maxHp) * 100))}%`;
      } else {
        e.hpEl.style.display = 'none';
      }

      if (near && e.zoneLevel > this.level + 1 && e.kind !== 'boss') {
        const tPos = this.projectToScreen(e.x, 2.75, e.z);
        e.tagEl.style.display = tPos.visible ? 'block' : 'none';
        e.tagEl.style.transform = `translate3d(${tPos.sx}px, ${tPos.sy}px, 0) translate(-50%, -50%)`;
      } else {
        e.tagEl.style.display = 'none';
      }
    }

    for (const c of this.chests) {
      if (c.opened) continue;
      if (Math.hypot(c.x - this.px, c.z - this.pz) < 16) {
        const pos = this.projectToScreen(c.x, 2.0, c.z);
        c.labelEl.style.display = pos.visible ? 'block' : 'none';
        c.labelEl.style.transform = `translate3d(${pos.sx}px, ${pos.sy}px, 0) translate(-50%, -50%)`;
      } else {
        c.labelEl.style.display = 'none';
      }
    }

    if (this.npcPod && !this.npcPod.rescued) {
      if (Math.hypot(this.npcPod.x - this.px, this.npcPod.z - this.pz) < 20) {
        const pos = this.projectToScreen(this.npcPod.x, 3.6, this.npcPod.z);
        this.npcPod.labelEl.style.display = pos.visible ? 'block' : 'none';
        this.npcPod.labelEl.style.transform = `translate3d(${pos.sx}px, ${pos.sy}px, 0) translate(-50%, -50%)`;
      } else {
        this.npcPod.labelEl.style.display = 'none';
      }
    }

    if (this.zeroGate) {
      const pos = this.projectToScreen(this.zeroGate.x, 4.3, this.zeroGate.z - 1.2);
      this.zeroGate.labelEl.style.display = pos.visible ? 'flex' : 'none';
      this.zeroGate.labelEl.style.transform = `translate3d(${pos.sx}px, ${pos.sy}px, 0) translate(-50%, -50%)`;
    }

    for (const l of this.groundLoots) {
      const pos = this.projectToScreen(l.x, 2.55, l.z);
      l.labelEl.style.display = pos.visible ? 'block' : 'none';
      l.labelEl.style.transform = `translate3d(${pos.sx}px, ${pos.sy}px, 0) translate(-50%, -50%)`;
    }

    for (const ft of this.floatingTexts) {
      const v = new THREE.Vector3(ft.x, ft.y, ft.z).project(this.camera);
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      const sx = (v.x * 0.5 + 0.5) * w;
      const sy = (-v.y * 0.5 + 0.5) * h;
      ft.el.style.display = v.z < 1 ? 'block' : 'none';
      ft.el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -50%)`;
    }
  }

  private updateCamera(dt: number, instant: boolean): void {
    const aspect = this.camera.aspect;
    const zoom = aspect < 0.72 ? 1.46 : aspect < 0.95 ? 1.22 : 1.0;
    const dist = 16.0 * zoom;
    const targetX = this.px + dist;
    const targetY = 19.2 * zoom;
    const targetZ = this.pz + dist;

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
      const lerp = 1 - Math.exp(-8.0 * dt);
      this.camera.position.x += (targetX + shakeX - this.camera.position.x) * lerp;
      this.camera.position.y += (targetY - this.camera.position.y) * lerp;
      this.camera.position.z += (targetZ + shakeZ - this.camera.position.z) * lerp;
    }
    this.camera.lookAt(this.px, 0.55, this.pz);
  }

  private getMoveInput(): { mx: number; mz: number; screenX: number } {
    let sx = this.joyX;
    let sy = this.joyY;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) sx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) sx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) sy -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) sy += 1;
    const len = Math.hypot(sx, sy);
    if (len > 1) {
      sx /= len;
      sy /= len;
    }
    return { mx: (sx + sy) * 0.7071, mz: (sy - sx) * 0.7071, screenX: sx };
  }

  private isPointWalkable(x: number, z: number): boolean {
    for (const r of this.walkableRects) {
      if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) return true;
    }
    return false;
  }

  private stepWithCollisions(x: number, z: number, dx: number, dz: number): { x: number; z: number } {
    let nx = x + dx;
    if (!this.isPointWalkable(nx, z) || this.hitsObstacle(nx, z, 0.55)) nx = x;
    let nz = z + dz;
    if (!this.isPointWalkable(nx, nz) || this.hitsObstacle(nx, nz, 0.55)) nz = z;
    return { x: nx, z: nz };
  }

  private hitsObstacle(x: number, z: number, r: number): boolean {
    for (const o of this.obstacles) {
      if (Math.abs(x - o.x) < o.halfW + r && Math.abs(z - o.z) < o.halfD + r) return true;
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

  private resolveAimAngle(maxRange: number): number {
    if (this.manualAim) {
      return Math.atan2(this.manualAimWorldZ - this.pz, this.manualAimWorldX - this.px);
    }
    const nearest = this.findNearestEnemy(this.px, this.pz, maxRange);
    return nearest ? Math.atan2(nearest.z - this.pz, nearest.x - this.px) : this.facing;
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

  private getTotalAffix(
    key:
      | 'damagePct'
      | 'critPct'
      | 'attackSpeedPct'
      | 'bleedBonus'
      | 'unfreezeBurstPct'
      | 'goldBonusPct'
      | 'timeDropPct'
      | 'luckBonus'
      | 'moveSpeedPct'
  ): number {
    const items = [this.equippedWeapon, this.equippedArmor, this.equippedPet].filter(Boolean) as GearItem[];
    return items.reduce((sum, it) => sum + it.affixes.reduce((s, a) => s + (a[key] || 0), 0), 0);
  }

  private getTotalLuck(): number {
    const armorLuck = this.equippedArmor ? ARMORS[this.equippedArmor.itemId as ArmorId]?.luckBonus || 0 : 0;
    return (
      this.avatar.luckBonus +
      armorLuck +
      this.getTotalAffix('luckBonus') +
      this.metaLevels.goldBoostLevel * 0.04 +
      (this.chipCounts.gold_power || 0) * 0.14
    );
  }

  private getEffectiveWeaponDamage(): number {
    const metaMult = 1 + this.metaLevels.damageLevel * 0.12;
    const goldPowerMult = 1 + (this.chipCounts.gold_power || 0) * Math.floor(this.gold / 60) * 0.07;
    const affixDmg = 1 + this.getTotalAffix('damagePct');
    const levelMult = 1 + (this.level - 1) * 0.09;
    return Math.round(this.equippedWeapon.baseValue * metaMult * goldPowerMult * affixDmg * levelMult);
  }

  private getEffectiveAttackCooldownMs(): number {
    const baseCd = this.equippedWeapon.attackCooldownMs || 300;
    const rapid = Math.pow(0.82, this.chipCounts.rapid_trigger || 0);
    return Math.max(105, Math.round(baseCd * rapid));
  }

  private getGoldMultiplier(): number {
    const petGold = this.equippedPet ? (PETS[this.equippedPet.itemId as PetId]?.goldBonusPct || 0) / 100 : 0;
    return (
      this.avatar.goldMult +
      petGold +
      this.metaLevels.goldBoostLevel * 0.15 +
      (this.chipCounts.gold_power || 0) * 0.35 +
      this.getTotalAffix('goldBonusPct')
    );
  }

  private getTimeBonusMultiplier(): number {
    return 1 + (this.chipCounts.time_vampire || 0) * 0.3 + this.getTotalAffix('timeDropPct');
  }

  private triggerHitstop(duration: number): void {
    this.hitstopTimer = Math.max(this.hitstopTimer, duration);
  }

  private triggerShake(duration: number, strength: number): void {
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeStrength = Math.max(this.shakeStrength, strength);
  }

  private showBanner(text: string, duration = 2.0): void {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  private clearWorldEntities(): void {
    for (const e of this.enemies) {
      this.scene.remove(e.rig.root);
      e.hpEl.remove();
      e.tagEl.remove();
    }
    for (const b of this.enemyBullets) this.scene.remove(b.mesh);
    for (const t of this.telegraphs) this.scene.remove(t.outerMesh, t.fillMesh);
    for (const p of this.playerProjectiles) this.scene.remove(p.mesh);
    for (const c of this.chests) {
      if (!c.opened) this.scene.remove(c.mesh);
      c.labelEl.remove();
    }
    if (this.npcPod) {
      this.scene.remove(this.npcPod.mesh);
      this.npcPod.labelEl.remove();
      this.npcPod = null;
    }
    if (this.zeroGate) {
      this.scene.remove(this.zeroGate.mesh);
      this.zeroGate.labelEl.remove();
      this.zeroGate = null;
    }
    for (const l of this.groundLoots) {
      this.scene.remove(l.mesh);
      l.labelEl.remove();
    }
    for (const pk of this.pickups) this.scene.remove(pk.mesh);
    for (const d of this.debris) this.scene.remove(d.mesh);
    for (const fx of this.fxList) this.scene.remove(fx.mesh);
    for (const ft of this.floatingTexts) ft.el.remove();

    this.enemies = [];
    this.enemyBullets = [];
    this.telegraphs = [];
    this.playerProjectiles = [];
    this.chests = [];
    this.groundLoots = [];
    this.pickups = [];
    this.debris = [];
    this.fxList = [];
    this.floatingTexts = [];
    this.pendingLootItem = null;
    this.pendingLootGround = null;
  }

  private emitHud(): void {
    const boss = this.enemies.find((e) => e.kind === 'boss' && e.hp > 0);
    const bossNearby = boss && Math.hypot(boss.x - this.px, boss.z - this.pz) < 22 ? boss : null;
    const nearZeroGate = Boolean(
      this.zeroGate && Math.hypot(this.px - this.zeroGate.x, this.pz - this.zeroGate.z) <= 4.2
    );

    this.callbacks.onHudUpdate({
      timeRemaining: Math.max(0, this.timeRemaining),
      maxTime: this.maxTime,
      guard: this.guard,
      maxGuard: this.maxGuard,
      zoneName: this.currentZone.name,
      zoneShort: this.currentZone.shortName,
      zoneLevel: this.currentZone.recommendedLevel,
      zeroDepth: this.zeroDepth,
      kills: this.kills,
      gold: this.gold,
      score: this.score,
      xp: this.xp,
      xpNeeded: this.xpNeeded,
      level: this.level,
      timeStopActive: this.timeStopActive,
      timeStopGauge: this.timeStopGauge,
      unfreezeChargePct: Math.round(this.unfreezeCharge),
      dashCdRatio: this.timeStopActive ? 0 : Math.max(0, this.dashCooldown),
      tacticalCdSec: this.tacticalCd,
      manualAim: this.manualAim,
      equippedWeapon: this.equippedWeapon,
      equippedArmor: this.equippedArmor,
      equippedPet: this.equippedPet,
      npcRescued: this.npcRescued,
      frozenCount: this.frozenCount,
      bossName: bossNearby
        ? this.zeroDepth > 0
          ? `ZERO ${this.zeroDepth} 層 BOSS・零秒審判機`
          : 'LV.10 BOSS・零秒審判機'
        : null,
      bossHpRatio: bossNearby ? Math.max(0, bossNearby.hp / bossNearby.maxHp) : 0,
      bannerText: this.bannerText,
      nearZeroGate,
      minimap: {
        px: this.px,
        pz: this.pz,
        zoneId: this.currentZone.id,
        chests: this.chests.filter((c) => !c.opened).map((c) => ({ x: c.x, z: c.z, tier: c.tier })),
        npcPos: this.npcPod && !this.npcPod.rescued ? { x: this.npcPod.x, z: this.npcPod.z } : null,
        bossPos: boss ? { x: boss.x, z: boss.z } : null,
        zeroGatePos: this.zeroGate ? { x: this.zeroGate.x, z: this.zeroGate.z } : null,
      },
    });
  }

  private finishRun(reason: RunSummary['reason']): void {
    this.isPlaying = false;
    this.modalLock = false;
    this.timeStopActive = false;
    this.applyChronoLighting(false);
    this.aimReticle.visible = false;
    this.clearWorldEntities();

    const summary: RunSummary = {
      avatarId: this.avatar.id,
      score: this.score,
      wave: Math.max(1, this.highestZoneLevelReached),
      zeroDepth: this.zeroDepth,
      kills: this.kills,
      goldEarned: Math.max(15, this.gold),
      timeRevivesUsed: Math.min(50, this.timeDamageHits),
      chips: this.collectedChips.slice(0, 16),
      finalWeaponName: this.equippedWeapon.name,
      frozenCount: this.frozenCount,
      npcRescuedThisRun: this.npcRescuedThisRun,
      reason,
    };
    this.callbacks.onRunOver(summary);
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    this.clearWorldEntities();
    this.renderer.dispose();
  }
}
