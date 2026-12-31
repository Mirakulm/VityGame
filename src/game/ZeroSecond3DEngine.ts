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
  type ArticulatedHeroRig,
  type PillarObstacle,
  type VoxelEnemyRig,
  type WalkableRect,
  attachWeaponToHeroRig,
  createAegisShieldMesh,
  createBlackHoleMesh,
  createBreakableCrateMesh,
  createEnemyVoxelRig,
  createFixedLabWorld,
  createGroundScarMesh,
  createHeroAfterimageMesh,
  createHeroVoxelRig,
  createLootBeam,
  createMeteorMesh,
  createMissileMesh,
  createNpcCryoPod,
  createPetVoxelMesh,
  createPhantomSwordMesh,
  createSlashMarkMesh,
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

export interface ActiveSkillBadge {
  id: string;
  icon: string;
  name: string;
  level: number;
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
  comboCount: number;
  comboRank: string;
  timeStopActive: boolean;
  timeStopGauge: number;
  unfreezeChargePct: number;
  dashCdRatio: number;
  skill1CdSec: number;
  skill2CdSec: number;
  skill3CdSec: number;
  manualAim: boolean;
  equippedWeapon: GearItem;
  equippedArmor: GearItem | null;
  equippedPet: GearItem | null;
  activeSkills: ActiveSkillBadge[];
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

type HeroAnimKind =
  | 'none'
  | 'slash1'
  | 'slash2'
  | 'slash3'
  | 'shoot'
  | 'iaido'
  | 'whirlwind'
  | 'leap_slam'
  | 'cast_overdrive';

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
  bossPhase2: boolean;
  slashMarks: number;
  slashMarkMesh: THREE.Group | null;
  markCooldown: number;
  bleedStacks: number;
  bleedTimer: number;
  chillTimer: number;
  hitFlash: number;
  staggerTilt: number;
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
  mesh: THREE.Object3D;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  radius: number;
  life: number;
  isCrit: boolean;
  hitIds: Set<number>;
  pierce: boolean;
  homing: boolean;
  aoeRadius: number;
  color: number;
  label?: string;
}

interface FallingStrike3D {
  mesh: THREE.Object3D;
  x: number;
  y: number;
  z: number;
  fallSpeed: number;
  damage: number;
  radius: number;
  color: number;
  label: string;
}

interface BlackHole3D {
  mesh: THREE.Group;
  x: number;
  z: number;
  radius: number;
  life: number;
  tickTimer: number;
  damage: number;
}

interface PhantomClone3D {
  mesh: THREE.Group;
  x: number;
  z: number;
  yaw: number;
  life: number;
  attackTimer: number;
  damage: number;
  color: number;
}

interface BreakableCrate3D {
  mesh: THREE.Group;
  x: number;
  z: number;
  hp: number;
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
  riseSpeed?: number;
  maxOpacity?: number;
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
unitCubeGeo.userData.shared = true;
const bulletSphereGeo = new THREE.SphereGeometry(0.32, 10, 8);
bulletSphereGeo.userData.shared = true;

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
  private heroRig: ArticulatedHeroRig | null = null;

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
  private cameraZoomPunch = 0;

  // Spatial, movement & Procedural 3D Animation State Machine
  private px = 3.5;
  private pz = 4.2;
  private facing = -Math.PI * 0.75;
  private visualYaw = Math.PI * 1.25;
  private walkCycle = 0;
  private stepDustCooldown = 0;
  private heroAnim: HeroAnimKind = 'none';
  private heroAnimTimer = 0;
  private heroAnimDuration = 0.25;
  private whirlwindTickTimer = 0;
  private shootHandToggle = false;

  // Pure Time-Is-Health + Guard
  private guard = 3;
  private maxGuard = 3;
  private shieldFlashTimer = 0;
  private invulnTimer = 0;
  private dashTimer = 0;
  private dashCooldown = 0;
  private dashMaxCooldown = 1.2;
  private dashDirX = -0.707;
  private dashDirZ = -0.707;
  private afterimageTimer = 0;

  // Combat & 3 Active Skills + Combo Rank
  private attackTimer = 0;
  private petAttackTimer = 0;
  private petGoldTimer = 4.0;
  private skill1Cd = 0;
  private skill2Cd = 0;
  private skill3Cd = 0;
  private comboStep = 0;
  private comboCount = 0;
  private maxCombo = 0;
  private comboResetTimer = 0;

  // Auto-Triggering 3D Skill Module Timers
  private swordHitCooldowns = new Map<number, number>();
  private awakenedSwordTimer = 0;
  private blackHoleStormCounter = 0;
  private lightningTimer = 1.2;
  private missileTimer = 1.6;
  private blackHoleTimer = 3.0;
  private meteorTimer = 2.0;
  private cryoNovaTimer = 2.2;
  private midasLaserTimer = 2.4;

  // Manual vs Auto aim
  private manualAim = false;
  private manualAimWorldX = 0;
  private manualAimWorldZ = 0;
  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  // Core Time Stop & Unfreeze Burst
  private timeRemaining = 30.0;
  private maxTime = 30.0;
  private timeStopActive = false;
  private timeStopGauge = 100;
  private unfreezeCharge = 0;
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
  private xpNeeded = 28;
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
  private fallingStrikes: FallingStrike3D[] = [];
  private blackHoles: BlackHole3D[] = [];
  private clones: PhantomClone3D[] = [];
  private crates: BreakableCrate3D[] = [];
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

    this.hemiLight = new THREE.HemisphereLight(0xcffafe, 0x1e293b, 1.42);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xfffbeb, 1.55);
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

    this.heroLight = new THREE.PointLight(0x22d3ee, 2.4, 16);
    this.heroLight.position.set(0, 3, 0);
    this.scene.add(this.heroLight);

    this.aimReticle = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.78, 20),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    this.aimReticle.rotation.x = -Math.PI / 2;
    this.aimReticle.position.y = 0.08;
    this.aimReticle.visible = false;
    this.scene.add(this.aimReticle);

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
        this.triggerSkill(1);
      } else if (e.code === 'KeyK' || e.code === 'Digit2') {
        this.triggerSkill(2);
      } else if (e.code === 'KeyL' || e.code === 'Digit3') {
        this.triggerSkill(3);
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
      this.showBanner('已切換「手動瞄準」（點擊／滑鼠指向鎖定）', 1.6);
    } else {
      this.showBanner('已切換「自動索敵」', 1.2);
    }
    this.emitHud();
  }

  public syncVaultSnapshot(vault: PlayerVault): void {
    this.npcRescued = vault.npcRescued;
    this.frozenCount = vault.frozenGear.length;
  }

  public startNewRun(avatarId: AvatarId, profile: PlayerProfile | null, vault: PlayerVault): void {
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

    const permWeapon = vault.permanentGear.find((g) => g.uid === vault.equippedWeaponId && g.slot === 'weapon');
    const permArmor = vault.permanentGear.find((g) => g.uid === vault.equippedArmorId && g.slot === 'armor') || null;
    const permPet = vault.permanentGear.find((g) => g.uid === vault.equippedPetId && g.slot === 'pet') || null;

    this.equippedWeapon = permWeapon
      ? { ...permWeapon }
      : rollGearLoot('weapon', this.avatar.starterWeapon, 1, 0, 0, 'common');
    this.equippedArmor = permArmor ? { ...permArmor } : null;
    this.equippedPet = permPet ? { ...permPet } : null;

    this.recomputeMaxGuard(true);
    this.shieldFlashTimer = 0;
    this.cameraZoomPunch = 0;
    this.awakenedSwordTimer = 0;
    this.blackHoleStormCounter = 0;
    this.invulnTimer = 0.9;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.dashMaxCooldown = this.avatar.id === 'sakura' ? 0.95 : 1.18;
    this.skill1Cd = 0;
    this.skill2Cd = 0;
    this.skill3Cd = 0;
    this.heroAnim = 'none';
    this.heroAnimTimer = 0;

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
    this.xpNeeded = 28;
    this.comboCount = 0;
    this.maxCombo = 0;
    this.comboResetTimer = 0;
    this.collectedChips = [];
    this.chipCounts = {};

    if (this.heroRig) {
      this.scene.remove(this.heroRig.root);
      this.disposeObject3D(this.heroRig.root);
    }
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

    soundEngine.startBgm();
    soundEngine.setTimeStopAudio(false);
    soundEngine.setBossMusic(false);

    this.loadFixedWorldLayer(0);
    this.showBanner(`v6.0 時停預留斬痕＋3 大元素融合・出擊！`, 2.2);
    this.emitHud();
  }

  private loadFixedWorldLayer(depth: number): void {
    this.clearWorldEntities();
    this.zeroDepth = depth;
    this.timeStopActive = false;
    this.unfreezeCharge = 0;
    soundEngine.setTimeStopAudio(false);
    this.applyChronoLighting(false);

    if (this.worldGroup) {
      this.scene.remove(this.worldGroup);
      this.disposeObject3D(this.worldGroup);
    }
    const built = createFixedLabWorld(depth);
    this.worldGroup = built.group;
    this.walkableRects = built.walkableRects;
    this.obstacles = built.obstacles;
    this.scene.add(this.worldGroup);

    this.px = 3.2;
    this.pz = 4.2;
    this.facing = -Math.PI * 0.75;
    this.visualYaw = Math.PI / 2 - this.facing;
    this.currentZone = MAP_ZONES[0];
    this.invulnTimer = 1.0;
    if (this.heroRig) {
      this.heroRig.root.position.set(this.px, 0, this.pz);
      this.heroRig.bodyYaw.rotation.y = this.visualYaw;
    }
    this.updateCamera(0.016, true);

    this.populateAllZones();
    this.spawnFixedChests();
    this.spawnBreakableCrates();
    if (!this.npcRescued) this.spawnNpcCryoPod();
  }

  private populateAllZones(): void {
    // Zone 1: LV.1 Center
    this.spawnEnemyInZone('striker', 'center', 1, -4.5, -2.5);
    this.spawnEnemyInZone('striker', 'center', 1, 1.5, -5.0);
    this.spawnEnemyInZone('striker', 'center', 1, -5.2, 3.2);
    this.spawnEnemyInZone('sniper', 'center', 1, 5.5, -4.2);

    // Zone 2: LV.3 West Armory
    this.spawnEnemyInZone('striker', 'west', 3, -21, 3.5);
    this.spawnEnemyInZone('sniper', 'west', 3, -27, -3.5);
    this.spawnEnemyInZone('crusher', 'west', 3, -24, 1.2);
    this.spawnEnemyInZone('striker', 'west', 3, -28, 4.5);

    // Zone 3: LV.5 North Reactor
    this.spawnEnemyInZone('sniper', 'north', 5, -4.2, -21);
    this.spawnEnemyInZone('sniper', 'north', 5, 4.5, -22);
    this.spawnEnemyInZone('carrier', 'north', 5, 0, -27);
    this.spawnEnemyInZone('crusher', 'north', 5, -2.5, -25);

    // Zone 4: LV.7 East Gold Vault
    this.spawnEnemyInZone('goldbot', 'east', 7, 22, -4.2);
    this.spawnEnemyInZone('goldbot', 'east', 7, 27, 4.0);
    this.spawnEnemyInZone('carrier', 'east', 7, 25, 0.5);
    this.spawnEnemyInZone('crusher', 'east', 7, 20, 3.0);

    // Zone 5: LV.10 Boss Hall
    this.spawnEnemyInZone('boss', 'boss', 10, -24, -25);
    this.spawnEnemyInZone('sniper', 'boss', 10, -29, -20);
    this.spawnEnemyInZone('sniper', 'boss', 10, -19, -28);
  }

  private spawnBreakableCrates(): void {
    const spots = [
      { x: 6.8, z: 6.8 },
      { x: -7.2, z: 6.5 },
      { x: -29.5, z: -6.5 },
      { x: 6.5, z: -18.5 },
      { x: 18.5, z: -6.5 },
      { x: -18.2, z: -19.0 },
    ];
    for (const s of spots) {
      const mesh = createBreakableCrateMesh();
      mesh.position.set(s.x, 0, s.z);
      this.scene.add(mesh);
      this.crates.push({ mesh, x: s.x, z: s.z, hp: 2 });
    }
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
      this.chests.push({ ...d, mesh, opened: false, labelEl });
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
    labelEl.textContent = '🆘 救援冷凍師・諾娃（解鎖永久裝備庫）';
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
    if (Math.hypot(this.px - this.zeroGate.x, this.pz - this.zeroGate.z) <= 4.2) this.enterZeroNextLayer();
  }

  public enterZeroNextLayer(): void {
    if (!this.isPlaying || this.modalLock || !this.zeroGate) return;
    soundEngine.play('portal');
    const nextDepth = this.zeroDepth + 1;
    this.timeRemaining = Math.min(99.9, this.timeRemaining + 12.0);
    this.loadFixedWorldLayer(nextDepth);
    this.rebuildOrbitModules();
    this.showBanner(`🌌 晉升 ZERO 次元第 ${nextDepth} 層！全寶箱重置 (+12.0s)`, 2.6);
    this.emitHud();
  }

  public setPaused(paused: boolean): void {
    if (this.isPlaying) {
      this.isPaused = paused;
      soundEngine.setTimeStopAudio(paused || this.timeStopActive);
    }
  }

  public abortRun(): void {
    if (this.isPlaying) this.finishRun('aborted');
  }

  private playHeroAnim(kind: HeroAnimKind, duration: number): void {
    this.heroAnim = kind;
    this.heroAnimTimer = duration;
    this.heroAnimDuration = duration;
  }

  // ==================== TIME STOP & UNFREEZE BURST ====================
  public toggleTimeStop(): void {
    if (!this.isPlaying || this.isPaused || this.modalLock) return;
    if (this.timeStopActive) this.endTimeStop();
    else if (this.timeStopGauge >= 14) this.beginTimeStop();
  }

  private beginTimeStop(): void {
    this.timeStopActive = true;
    this.unfreezeCharge = 25;
    this.dashCooldown = 0;
    soundEngine.play('timeStop');
    soundEngine.setTimeStopAudio(true);
    this.applyChronoLighting(true);
    this.spawnRingFx(this.px, this.pz, 0xfacc15, 16, 0.48);

    for (const e of this.enemies) {
      e.rig.backstabArc.visible = true;
      e.rig.materials.forEach((m) => {
        m.color.setHex(0x94a3b8);
        m.emissive.setHex(0x38bdf8);
        m.emissiveIntensity = 0.36;
      });
    }
    for (const b of this.enemyBullets) {
      (b.mesh.material as THREE.MeshBasicMaterial).color.setHex(0x7dd3fc);
    }
    this.showBanner('⏸ TIME FROZEN — 零耗衝刺穿梭敵群刻下「時停斬痕」，解除瞬間同步引爆！', 2.0);
    this.emitHud();
  }

  private endTimeStop(): void {
    if (!this.timeStopActive) return;
    this.timeStopActive = false;
    soundEngine.play('timeResume');
    soundEngine.setTimeStopAudio(false);
    this.applyChronoLighting(false);

    for (const e of this.enemies) {
      e.rig.backstabArc.visible = false;
      e.rig.materials.forEach((m, idx) => {
        m.color.setHex(e.rig.baseColors[idx]);
        m.emissive.setHex(e.bossPhase2 ? 0xe11d48 : 0x000000);
        m.emissiveIntensity = e.bossPhase2 ? 0.5 : 0;
      });
    }
    for (const b of this.enemyBullets) {
      (b.mesh.material as THREE.MeshBasicMaterial).color.setHex(0xfb7185);
    }

    // Spawn Chrono Clone on Unfreeze if player owns Chrono Clone skill!
    if ((this.chipCounts.chrono_clone || 0) > 0) {
      this.spawnPhantomClone(this.px, this.pz);
    }

    this.callbacks.onCutIn({
      avatarId: this.avatar.id,
      portraitUrl: this.avatar.portraitUrl,
      accentHex: this.avatar.accentHex,
      skillLabel: `解凍爆發・${this.avatar.unfreezeSkillName}`,
      quote: this.avatar.cutInQuote,
    });

    // Capture burst scaling before unfreezeCharge resets so delayed slash marks scale too!
    const chargeMult = 1 + (this.unfreezeCharge / 100) * 0.85;
    const stopChip = this.chipCounts.stop_duration || 0;
    const gearBurstBonus = this.getTotalAffix('unfreezeBurstPct');
    const burstScale = chargeMult * (1 + stopChip * 0.4 + gearBurstBonus);
    const baseDmg = this.getEffectiveWeaponDamage();

    this.executeAvatarUnfreezeBurst();

    // Detonate all Time-Stop Delayed Slash Marks simultaneously!
    let detonatedAny = false;
    for (const e of [...this.enemies]) {
      if (e.slashMarks > 0) {
        const marks = e.slashMarks;
        e.slashMarks = 0;
        if (e.slashMarkMesh) {
          e.rig.root.remove(e.slashMarkMesh);
          this.disposeObject3D(e.slashMarkMesh);
          e.slashMarkMesh = null;
        }
        if (e.hp > 0) {
          detonatedAny = true;
          const detDmg = Math.round(baseDmg * 1.45 * marks * burstScale);
          const ang = Math.atan2(e.z - this.pz, e.x - this.px);
          this.spawnAnimeSlashFx(e.x, e.z, ang, this.avatar.accentColor, 5.2 + marks * 0.7);
          this.spawnGroundScar(e.x, e.z, this.avatar.accentColor, 2.0 + marks * 0.35);
          this.damageEnemy(e, detDmg, true, 3.4, `斬痕引爆 ×${marks}!`);
        }
      }
    }
    if (detonatedAny) {
      soundEngine.play('slash', 1.35);
      this.cameraZoomPunch = Math.max(this.cameraZoomPunch, 0.28);
    }

    this.unfreezeCharge = 0;
    this.emitHud();
  }

  private executeAvatarUnfreezeBurst(): void {
    soundEngine.play('heavySlam');
    this.cameraZoomPunch = Math.max(this.cameraZoomPunch, 0.26);
    this.spawnGroundScar(this.px, this.pz, this.avatar.accentColor, 4.4);
    const chargeMult = 1 + (this.unfreezeCharge / 100) * 0.85;
    const stopChip = this.chipCounts.stop_duration || 0;
    const gearBurstBonus = this.getTotalAffix('unfreezeBurstPct');
    const burstScale = chargeMult * (1 + stopChip * 0.4 + gearBurstBonus);
    const baseDmg = this.getEffectiveWeaponDamage();

    const nearest = this.findNearestEnemy(this.px, this.pz, 14);
    if (nearest) this.facing = Math.atan2(nearest.z - this.pz, nearest.x - this.px);

    if (this.avatar.id === 'sakura') {
      this.playHeroAnim('iaido', 0.48);
      const range = 7.8;
      this.spawnAnimeSlashFx(this.px, this.pz, this.facing, 0xf472b6, range * 1.95);
      this.spawnAnimeSlashFx(this.px, this.pz, this.facing + 0.35, 0xfacc15, range * 1.65);
      this.spawnRingFx(this.px, this.pz, 0xf472b6, range * 0.85, 0.38);
      this.clearEnemyBulletsInRadius(this.px, this.pz, range * 0.9);
      this.damageCratesInRadius(this.px, this.pz, range);
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - this.px, e.z - this.pz) <= range + e.radius) {
          const isBackstab = this.isBehindEnemy(e);
          e.bleedStacks = Math.min(25, e.bleedStacks + (isBackstab ? 6 : 3));
          const bleedDetonate = Math.round(e.bleedStacks * baseDmg * 0.55);
          e.bleedStacks = 0;
          const totalDmg = Math.round(baseDmg * 3.2 * burstScale * (isBackstab ? 1.75 : 1.0) + bleedDetonate);
          this.damageEnemy(e, totalDmg, true, 4.8, isBackstab ? `背擊拔刀 ${(totalDmg * 12).toLocaleString()}!` : '居合拔刀!');
        }
      }
    } else if (this.avatar.id === 'chrono') {
      this.playHeroAnim('leap_slam', 0.52);
      const range = 8.6;
      this.spawnRingFx(this.px, this.pz, 0x22d3ee, range, 0.45);
      this.spawnRingFx(this.px, this.pz, 0xfacc15, range * 0.72, 0.35);
      this.spawnAnimeSlashFx(this.px, this.pz, this.facing, 0x22d3ee, range * 1.45);
      this.clearEnemyBulletsInRadius(this.px, this.pz, range + 2.0);
      this.clearTelegraphsInRadius(this.px, this.pz, range + 1.5);
      this.damageCratesInRadius(this.px, this.pz, range);
      for (const e of [...this.enemies]) {
        const dist = Math.hypot(e.x - this.px, e.z - this.pz);
        if (dist <= range + e.radius) {
          if (dist > 2.2) {
            const pull = Math.atan2(this.pz - e.z, this.px - e.x);
            const moved = this.stepWithCollisions(e.x, e.z, Math.cos(pull) * 2.5, Math.sin(pull) * 2.5);
            e.x = moved.x;
            e.z = moved.z;
          }
          this.damageEnemy(e, Math.round(baseDmg * 3.1 * burstScale), true, 2.5, '奇點裂破!');
        }
      }
    } else if (this.avatar.id === 'gilded') {
      this.playHeroAnim('whirlwind', 0.55);
      this.clearEnemyBulletsInRadius(this.px, this.pz, 6.2);
      this.spawnRingFx(this.px, this.pz, 0xfacc15, 7.5, 0.4);
      const dmgBullet = Math.round(baseDmg * 1.7 * burstScale);
      for (let i = 0; i < 12; i += 1) {
        const a = this.facing + ((i - 5.5) / 12) * Math.PI * 1.65;
        this.spawnPlayerBullet(a, dmgBullet, 24, 0xfacc15, true, false, true, 0);
      }
      const targets = [...this.enemies]
        .filter((e) => Math.hypot(e.x - this.px, e.z - this.pz) <= 12)
        .sort((a, b) => Math.hypot(a.x - this.px, a.z - this.pz) - Math.hypot(b.x - this.px, b.z - this.pz))
        .slice(0, 4);
      for (const t of targets) {
        this.spawnSkyBeam(t.x, t.z, 0xfacc15, 1.0);
        this.damageEnemy(t, Math.round(baseDmg * 2.8 * burstScale), true, 3.0, '黃金軌道砲!');
        this.spawnPickup(t.x + 0.4, t.z, 'gold', Math.round(14 * this.getGoldMultiplier()));
      }
    } else {
      this.playHeroAnim('cast_overdrive', 0.5);
      const range = 10.2;
      this.clearEnemyBulletsInRadius(this.px, this.pz, 7.0);
      this.spawnRingFx(this.px, this.pz, 0x34d399, range, 0.45);
      this.damageCratesInRadius(this.px, this.pz, range);
      const targets = [...this.enemies]
        .filter((e) => Math.hypot(e.x - this.px, e.z - this.pz) <= range + e.radius)
        .slice(0, 8);
      for (const t of targets) {
        this.spawnLightningArc(this.px, this.pz, t.x, t.z, 0x34d399);
        this.damageEnemy(t, Math.round(baseDmg * 2.85 * burstScale), true, 2.6, '點金駭入!');
        this.spawnPickup(t.x + 0.5, t.z, 'gold', Math.round((14 + t.zoneLevel * 3) * this.getGoldMultiplier()));
        if (Math.random() < 0.42) {
          this.spawnPickup(t.x - 0.5, t.z, 'time', 1.3 * this.getTimeBonusMultiplier());
        }
      }
    }

    this.triggerHitstop(0.08);
    this.triggerShake(0.3, 0.42);
  }

  private isBehindEnemy(e: EnemyEntity): boolean {
    const lx = Math.cos(e.facing);
    const lz = Math.sin(e.facing);
    const tx = this.px - e.x;
    const tz = this.pz - e.z;
    const len = Math.max(0.001, Math.hypot(tx, tz));
    return (lx * tx + lz * tz) / len < -0.15;
  }

  public triggerDash(): void {
    if (!this.isPlaying || this.isPaused || this.modalLock) return;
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

    if ((this.chipCounts.chrono_clone || 0) > 0 && !this.timeStopActive) {
      this.spawnPhantomClone(this.px, this.pz);
    }

    this.dashTimer = 0.18;
    if (!this.timeStopActive) this.dashCooldown = this.dashMaxCooldown;
    else this.unfreezeCharge = Math.min(100, this.unfreezeCharge + 14);
    this.invulnTimer = Math.max(this.invulnTimer, 0.36);
    soundEngine.play('dash');
    this.spawnRingFx(this.px, this.pz, this.timeStopActive ? 0xfacc15 : this.avatar.accentColor, 2.4, 0.24);
  }

  // ==================== 12 UNIQUE CHOREOGRAPHED AVATAR ACTIVE SKILLS (3 PER HERO!) ====================
  public triggerSkill(slot: 1 | 2 | 3): void {
    if (!this.isPlaying || this.isPaused || this.modalLock) return;
    if (this.timeStopActive) {
      this.showBanner('時停中專心免費連衝繞背／開寶箱，解除瞬間自動釋放終極爆發！', 1.4);
      return;
    }

    const cdMult = Math.pow(0.8, this.chipCounts.rapid_trigger || 0);
    if (slot === 1) {
      if (this.skill1Cd > 0) return;
      this.skill1Cd = this.avatar.skill1.cooldownSec * cdMult;
      this.executeSkill1();
    } else if (slot === 2) {
      if (this.skill2Cd > 0) return;
      this.skill2Cd = this.avatar.skill2.cooldownSec * cdMult;
      this.executeSkill2();
    } else {
      if (this.skill3Cd > 0) return;
      this.skill3Cd = this.avatar.skill3.cooldownSec * cdMult;
      this.executeSkill3();
    }
    this.emitHud();
  }

  // Skill 1: High-Mobility Strike / Blink / Slide with Iaido / Dash choreography!
  private executeSkill1(): void {
    soundEngine.play('skill');
    this.facing = this.resolveAimAngle(15);
    this.visualYaw = Math.PI / 2 - this.facing;
    const baseDmg = this.getEffectiveWeaponDamage();

    if (this.avatar.id === 'chrono' || this.avatar.id === 'sakura' || this.avatar.id === 'hacker') {
      const isSakura = this.avatar.id === 'sakura';
      const isHacker = this.avatar.id === 'hacker';
      this.playHeroAnim('iaido', 0.42);

      const startX = this.px;
      const startZ = this.pz;
      const dashDist = isSakura ? 7.2 : 6.4;
      const endPos = this.stepWithCollisions(
        startX,
        startZ,
        Math.cos(this.facing) * dashDist,
        Math.sin(this.facing) * dashDist
      );

      // Leave 3 crisp 3D holographic voxel afterimages along the blink path!
      for (let g = 0; g < 3; g += 1) {
        const t = g / 3;
        this.spawnAfterimageAt(
          startX + (endPos.x - startX) * t,
          startZ + (endPos.z - startZ) * t,
          this.visualYaw,
          this.avatar.accentColor,
          0.35
        );
      }

      this.px = endPos.x;
      this.pz = endPos.z;
      this.invulnTimer = Math.max(this.invulnTimer, 0.36);

      if (isHacker) {
        this.spawnRingFx(startX, startZ, 0x34d399, 4.2, 0.34);
        this.spawnRingFx(this.px, this.pz, 0x34d399, 5.2, 0.38);
        this.spawnLightningArc(startX, startZ, this.px, this.pz, 0x34d399);
        this.damageCratesInRadius(this.px, this.pz, 5.0);
        for (const e of [...this.enemies]) {
          const hitEnd = Math.hypot(e.x - this.px, e.z - this.pz) <= 5.2 + e.radius;
          const hitLine = this.pointToSegmentDist(e.x, e.z, startX, startZ, this.px, this.pz) <= e.radius + 1.8;
          if (hitEnd || hitLine) {
            this.applyHitToEnemy(e, Math.round(baseDmg * 2.25), true, 2.8, '代碼瞬駭!');
            this.spawnPickup(e.x, e.z, 'gold', Math.round(8 * this.getGoldMultiplier()));
          }
        }
      } else {
        this.spawnAnimeSlashFx(this.px, this.pz, this.facing, this.avatar.accentColor, isSakura ? 8.6 : 7.6);
        this.spawnLightningArc(startX, startZ, this.px, this.pz, this.avatar.accentColor);
        this.damageCratesInRadius(this.px, this.pz, 4.5);
        for (const e of [...this.enemies]) {
          if (this.pointToSegmentDist(e.x, e.z, startX, startZ, this.px, this.pz) <= e.radius + 2.1) {
            if (isSakura) e.bleedStacks = Math.min(25, e.bleedStacks + 4);
            this.applyHitToEnemy(e, Math.round(baseDmg * (isSakura ? 2.55 : 2.3)), true, 3.2, isSakura ? '緋櫻居合!' : '裂空閃斬!');
          }
        }
      }
      this.triggerHitstop(0.05);
      this.triggerShake(0.18, 0.25);
    } else {
      // Gilded Gunslinger: Tactical Slide + 9-Bullet Armor-Piercing Fan!
      this.playHeroAnim('shoot', 0.36);
      const slideBack = this.stepWithCollisions(
        this.px,
        this.pz,
        -Math.cos(this.facing) * 3.2,
        -Math.sin(this.facing) * 3.2
      );
      this.spawnAfterimageAt(this.px, this.pz, this.visualYaw, 0xfacc15, 0.3);
      this.px = slideBack.x;
      this.pz = slideBack.z;
      for (let i = 0; i < 9; i += 1) {
        const spread = (i - 4) * 0.12;
        this.spawnPlayerBullet(this.facing + spread, Math.round(baseDmg * 1.55), 25, 0xfacc15, true, true, false, 0);
      }
      this.triggerShake(0.14, 0.2);
    }
  }

  // Skill 2: Airborne 360° Spinning Whirlwind / Bullet Storm / EMP Matrix!
  private executeSkill2(): void {
    soundEngine.play('heavySlam');
    const baseDmg = this.getEffectiveWeaponDamage();
    this.whirlwindTickTimer = 0;

    if (this.avatar.id === 'chrono' || this.avatar.id === 'sakura') {
      this.playHeroAnim('whirlwind', 0.72);
      const col = this.avatar.accentColor;
      this.spawnAnimeSlashFx(this.px, this.pz, this.facing, col, 9.6);
      this.spawnAnimeSlashFx(this.px, this.pz, this.facing + Math.PI, 0xfacc15, 8.8);
      this.spawnRingFx(this.px, this.pz, col, 6.2, 0.45);
      this.clearEnemyBulletsInRadius(this.px, this.pz, 5.8);
      this.damageCratesInRadius(this.px, this.pz, 6.2);
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - this.px, e.z - this.pz) <= 6.2 + e.radius) {
          if (this.avatar.id === 'sakura') e.bleedStacks = Math.min(25, e.bleedStacks + 4);
          this.applyHitToEnemy(
            e,
            Math.round(baseDmg * 2.4),
            true,
            3.4,
            this.avatar.id === 'sakura' ? '千櫻龍捲!' : '時空旋風!'
          );
        }
      }
      this.triggerShake(0.22, 0.28);
    } else if (this.avatar.id === 'gilded') {
      // 360° Spinning Bullet Storm!
      this.playHeroAnim('whirlwind', 0.7);
      this.spawnRingFx(this.px, this.pz, 0xfacc15, 6.0, 0.4);
      for (let i = 0; i < 18; i += 1) {
        const a = (i / 18) * Math.PI * 2;
        this.spawnPlayerBullet(a, Math.round(baseDmg * 1.45), 22, 0xfacc15, i % 2 === 0, false, true, 1.5);
      }
      this.triggerShake(0.2, 0.25);
    } else {
      // Hacker EMP Viral Matrix Field!
      this.playHeroAnim('cast_overdrive', 0.58);
      this.spawnRingFx(this.px, this.pz, 0x34d399, 8.4, 0.5);
      this.clearEnemyBulletsInRadius(this.px, this.pz, 8.2);
      this.damageCratesInRadius(this.px, this.pz, 8.2);
      const targets = [...this.enemies].filter((e) => Math.hypot(e.x - this.px, e.z - this.pz) <= 8.6 + e.radius);
      for (const t of targets) {
        this.spawnLightningArc(this.px, this.pz, t.x, t.z, 0x34d399);
        t.chillTimer = Math.max(t.chillTimer, 2.6);
        this.applyHitToEnemy(t, Math.round(baseDmg * 2.5), true, 2.2, '病毒矩陣!');
      }
      this.triggerShake(0.2, 0.26);
    }
  }

  // Skill 3: Ultimate Overdrive (Leaping Sword Rain / Judgement Dimension Cuts / Orbital Lasers / Jackpot Storm!)
  private executeSkill3(): void {
    soundEngine.play('boss');
    this.cameraZoomPunch = Math.max(this.cameraZoomPunch, 0.22);
    const baseDmg = this.getEffectiveWeaponDamage();

    // Flash Dramatic Cut-In on Skill 3 Ultimate too!
    this.callbacks.onCutIn({
      avatarId: this.avatar.id,
      portraitUrl: this.avatar.portraitUrl,
      accentHex: this.avatar.accentHex,
      skillLabel: `OVERDRIVE・${this.avatar.skill3.name}`,
      quote: `「${this.avatar.skill3.name}——全面釋放！」`,
    });

    if (this.avatar.id === 'chrono') {
      // Leaping high to summon 14 giant falling 3D Light Swords!
      this.playHeroAnim('leap_slam', 0.65);
      this.spawnRingFx(this.px, this.pz, 0x22d3ee, 9.5, 0.55);
      this.spawnGroundScar(this.px, this.pz, 0x22d3ee, 4.6);
      const nearby = [...this.enemies].filter((e) => Math.hypot(e.x - this.px, e.z - this.pz) <= 13);
      for (let i = 0; i < 14; i += 1) {
        const t = nearby[i % Math.max(1, nearby.length)];
        const tx = t ? t.x + (Math.random() - 0.5) * 2.2 : this.px + (Math.random() - 0.5) * 11;
        const tz = t ? t.z + (Math.random() - 0.5) * 2.2 : this.pz + (Math.random() - 0.5) * 11;
        const sword = createPhantomSwordMesh(i % 2 === 0 ? 0x22d3ee : 0xfacc15);
        sword.scale.set(1.5, 1.5, 1.8);
        sword.rotation.x = Math.PI / 2;
        sword.position.set(tx, 14 + i * 1.1, tz);
        this.scene.add(sword);
        this.fallingStrikes.push({
          mesh: sword,
          x: tx,
          y: 14 + i * 1.1,
          z: tz,
          fallSpeed: 36,
          damage: Math.round(baseDmg * 2.4),
          radius: 3.1,
          color: 0x22d3ee,
          label: '穹頂劍雨!',
        });
      }
    } else if (this.avatar.id === 'sakura') {
      // Judgement Dimension Cut: 8 crisscrossing spatial slash beams across the entire area!
      this.playHeroAnim('leap_slam', 0.65);
      const range = 10.5;
      this.clearEnemyBulletsInRadius(this.px, this.pz, range);
      this.damageCratesInRadius(this.px, this.pz, range);
      this.spawnGroundScar(this.px, this.pz, 0xf472b6, 5.2);
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI;
        const cx = this.px + (Math.random() - 0.5) * 4.5;
        const cz = this.pz + (Math.random() - 0.5) * 4.5;
        this.spawnLightningArc(cx - Math.cos(a) * 8, cz - Math.sin(a) * 8, cx + Math.cos(a) * 8, cz + Math.sin(a) * 8, i % 2 === 0 ? 0xf472b6 : 0xfacc15);
      }
      this.spawnAnimeSlashFx(this.px, this.pz, this.facing, 0xf472b6, 15.0);
      this.spawnAnimeSlashFx(this.px, this.pz, this.facing + Math.PI * 0.5, 0xfacc15, 13.5);
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - this.px, e.z - this.pz) <= range + e.radius) {
          const extra = e.bleedStacks * Math.round(baseDmg * 0.45);
          e.bleedStacks = 0;
          this.damageEnemy(e, Math.round(baseDmg * 4.0) + extra, true, 4.5, '次元斬斷!');
        }
      }
      this.triggerHitstop(0.09);
      this.triggerShake(0.32, 0.45);
    } else if (this.avatar.id === 'gilded') {
      // 7 Orbital Satellite Golden Lasers!
      this.playHeroAnim('cast_overdrive', 0.65);
      const nearby = [...this.enemies].filter((e) => Math.hypot(e.x - this.px, e.z - this.pz) <= 14);
      for (let i = 0; i < 7; i += 1) {
        const t = nearby[i % Math.max(1, nearby.length)];
        const tx = t ? t.x : this.px + Math.cos((i / 7) * Math.PI * 2) * 5.2;
        const tz = t ? t.z : this.pz + Math.sin((i / 7) * Math.PI * 2) * 5.2;
        this.spawnSkyBeam(tx, tz, 0xfacc15, 1.35);
        this.spawnRingFx(tx, tz, 0xfacc15, 3.6, 0.42);
        this.spawnGroundScar(tx, tz, 0xfacc15, 2.8);
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - tx, e.z - tz) <= 3.6 + e.radius) {
            this.damageEnemy(e, Math.round(baseDmg * 3.4), true, 3.2, '衛星砲擊!');
            this.spawnPickup(e.x, e.z, 'gold', Math.round(16 * this.getGoldMultiplier()));
          }
        }
      }
      this.triggerHitstop(0.075);
      this.triggerShake(0.3, 0.42);
    } else {
      // Hacker Overclock Jackpot Storm!
      this.playHeroAnim('cast_overdrive', 0.65);
      const range = 12.0;
      this.spawnRingFx(this.px, this.pz, 0x34d399, range, 0.55);
      this.spawnRingFx(this.px, this.pz, 0xfacc15, range * 0.7, 0.45);
      this.spawnGroundScar(this.px, this.pz, 0x34d399, 5.2);
      this.clearEnemyBulletsInRadius(this.px, this.pz, range);
      const targets = [...this.enemies].filter((e) => Math.hypot(e.x - this.px, e.z - this.pz) <= range + e.radius);
      for (const t of targets) {
        this.spawnSkyBeam(t.x, t.z, 0x34d399, 0.9);
        this.damageEnemy(t, Math.round(baseDmg * 3.4), true, 3.0, '點金風暴!');
        this.spawnPickup(t.x + 0.4, t.z, 'gold', Math.round(24 * this.getGoldMultiplier()));
        this.spawnPickup(t.x - 0.4, t.z, 'gold', Math.round(18 * this.getGoldMultiplier()));
        if (Math.random() < 0.45) this.spawnPickup(t.x, t.z + 0.4, 'time', 1.5 * this.getTimeBonusMultiplier());
      }
      this.triggerHitstop(0.08);
      this.triggerShake(0.3, 0.4);
    }
  }

  // ==================== 10 VISIBLE 3D AUTO-TRIGGERING SKILL MODULES ====================
  private rebuildOrbitModules(): void {
    if (!this.heroRig) return;

    // 1. Orbiting 3D Phantom Swords (Awakens at LV.4+ into Crimson-Gold 萬劍覺醒!)
    this.heroRig.swordOrbit.clear();
    const swordLv = this.chipCounts.phantom_swords || 0;
    if (swordLv > 0) {
      const awakened = swordLv >= 4;
      const count = 1 + Math.min(6, swordLv);
      const radius = awakened ? 3.1 : 2.75;
      for (let i = 0; i < count; i += 1) {
        const a = (i / count) * Math.PI * 2;
        const col = awakened
          ? i % 2 === 0
            ? 0xfacc15
            : 0xf97316
          : i % 2 === 0
            ? 0x22d3ee
            : 0xf472b6;
        const sw = createPhantomSwordMesh(col);
        if (awakened) sw.scale.set(1.3, 1.3, 1.3);
        sw.position.set(Math.cos(a) * radius, 0, Math.sin(a) * radius);
        sw.rotation.y = -a;
        this.heroRig.swordOrbit.add(sw);
      }
    }

    // 2. Orbiting 3D Aegis Shields
    this.heroRig.aegisOrbit.clear();
    const aegisLv = this.chipCounts.aegis_orbit || 0;
    if (aegisLv > 0) {
      const count = 1 + Math.min(4, aegisLv);
      for (let i = 0; i < count; i += 1) {
        const a = (i / count) * Math.PI * 2;
        const sh = createAegisShieldMesh();
        sh.position.set(Math.cos(a) * 2.15, 0, Math.sin(a) * 2.15);
        sh.rotation.y = -a + Math.PI / 2;
        this.heroRig.aegisOrbit.add(sh);
      }
    }
  }

  private updateActiveSkillModules(dt: number): void {
    if (!this.heroRig || this.timeStopActive) return;
    const baseDmg = this.getEffectiveWeaponDamage();

    // Module 1: Orbiting 3D Phantom Swords physically slice enemies! (LV.4+ 🔥 萬劍覺醒 shoots piercing homing golden swords!)
    const swordLv = this.chipCounts.phantom_swords || 0;
    if (swordLv > 0) {
      this.heroRig.swordOrbit.rotation.y += dt * (4.0 + swordLv * 0.65);
      for (const [eid, cd] of [...this.swordHitCooldowns.entries()]) {
        if (cd - dt <= 0) this.swordHitCooldowns.delete(eid);
        else this.swordHitCooldowns.set(eid, cd - dt);
      }
      const swordDmg = Math.round(baseDmg * (0.78 + swordLv * 0.22));
      const sliceRadius = swordLv >= 4 ? 3.85 : 3.5;
      for (const e of [...this.enemies]) {
        if (e.hp <= 0 || this.swordHitCooldowns.has(e.id)) continue;
        const d = Math.hypot(e.x - this.px, e.z - this.pz);
        if (d >= 1.4 && d <= sliceRadius + e.radius) {
          this.swordHitCooldowns.set(e.id, 0.42);
          this.damageEnemy(e, swordDmg, swordLv >= 4, 1.2, swordLv >= 4 ? '🔥 覺醒劍氣!' : '飛劍斬!');
        }
      }

      if (swordLv >= 4) {
        this.awakenedSwordTimer -= dt;
        if (this.awakenedSwordTimer <= 0) {
          const target = this.findNearestEnemy(this.px, this.pz, 15);
          if (target) {
            this.awakenedSwordTimer = 0.9;
            const ang = Math.atan2(target.z - this.pz, target.x - this.px);
            const swMesh = createPhantomSwordMesh(0xfacc15);
            swMesh.scale.set(1.22, 1.22, 1.22);
            swMesh.position.set(this.px, 1.2, this.pz);
            swMesh.rotation.y = Math.PI / 2 - ang;
            this.scene.add(swMesh);
            soundEngine.play('slash', 1.35);
            this.playerProjectiles.push({
              mesh: swMesh,
              x: this.px,
              y: 1.2,
              z: this.pz,
              vx: Math.cos(ang) * 26,
              vy: 0,
              vz: Math.sin(ang) * 26,
              damage: Math.round(baseDmg * (1.8 + swordLv * 0.25)),
              radius: 0.72,
              life: 1.5,
              isCrit: true,
              hitIds: new Set<number>(),
              pierce: true,
              homing: true,
              aoeRadius: 0,
              color: 0xfacc15,
              label: '🔥 萬劍覺醒!',
            });
          }
        }
      }
    }

    // Module 2: Orbiting Aegis Shields physically delete incoming enemy bullets!
    const aegisLv = this.chipCounts.aegis_orbit || 0;
    if (aegisLv > 0) {
      this.heroRig.aegisOrbit.rotation.y -= dt * 3.2;
      for (let i = this.enemyBullets.length - 1; i >= 0; i -= 1) {
        const b = this.enemyBullets[i];
        const d = Math.hypot(b.x - this.px, b.z - this.pz);
        if (d <= 2.65) {
          this.spawnRingFx(b.x, b.z, 0x38bdf8, 1.4, 0.2);
          this.scene.remove(b.mesh);
          this.disposeObject3D(b.mesh);
          this.enemyBullets.splice(i, 1);
        }
      }
    }

    // Module 3: Orbital Chain Lightning Matrix!
    const lightLv = this.chipCounts.orbital_lightning || 0;
    if (lightLv > 0) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = Math.max(1.1, 2.2 - lightLv * 0.18);
        const targets = [...this.enemies]
          .filter((e) => e.hp > 0 && Math.hypot(e.x - this.px, e.z - this.pz) <= 13)
          .sort(() => Math.random() - 0.5)
          .slice(0, 1 + lightLv);
        for (const t of targets) {
          this.spawnSkyBeam(t.x, t.z, 0x38bdf8, 0.55);
          this.spawnRingFx(t.x, t.z, 0x38bdf8, 2.6, 0.3);
          this.damageEnemy(t, Math.round(baseDmg * (1.8 + lightLv * 0.35)), true, 1.5, '天譴落雷!');
        }
      }
    }

    // Module 4: Homing Micro-Missiles!
    const misLv = this.chipCounts.homing_missiles || 0;
    if (misLv > 0) {
      this.missileTimer -= dt;
      if (this.missileTimer <= 0) {
        const near = this.findNearestEnemy(this.px, this.pz, 14);
        if (near) {
          this.missileTimer = Math.max(1.2, 2.3 - misLv * 0.16);
          const count = 2 + misLv;
          soundEngine.play('shoot');
          for (let i = 0; i < count; i += 1) {
            const a = this.facing + ((i - (count - 1) / 2) * 0.55);
            const mMesh = createMissileMesh();
            mMesh.position.set(this.px, 1.7, this.pz);
            this.scene.add(mMesh);
            this.playerProjectiles.push({
              mesh: mMesh,
              x: this.px,
              y: 1.7,
              z: this.pz,
              vx: Math.cos(a) * 15,
              vy: 4.5,
              vz: Math.sin(a) * 15,
              damage: Math.round(baseDmg * (1.35 + misLv * 0.25)),
              radius: 0.65,
              life: 2.2,
              isCrit: false,
              hitIds: new Set<number>(),
              pierce: false,
              homing: true,
              aoeRadius: 2.6,
              color: 0xf97316,
            });
          }
        }
      }
    }

    // Module 5: Singularity Black Hole!
    const bhLv = this.chipCounts.black_hole || 0;
    if (bhLv > 0) {
      this.blackHoleTimer -= dt;
      if (this.blackHoleTimer <= 0) {
        const target = this.findNearestEnemy(this.px, this.pz, 13);
        if (target) {
          this.blackHoleTimer = Math.max(3.2, 5.2 - bhLv * 0.35);
          const mesh = createBlackHoleMesh();
          mesh.position.set(target.x, 0, target.z);
          this.scene.add(mesh);
          this.blackHoles.push({
            mesh,
            x: target.x,
            z: target.z,
            radius: 5.5 + bhLv * 0.8,
            life: 3.0,
            tickTimer: 0.25,
            damage: Math.round(baseDmg * (0.7 + bhLv * 0.22)),
          });
          soundEngine.play('skill');
        }
      }
    }

    // Module 6: Meteor Rain!
    const metLv = this.chipCounts.meteor_rain || 0;
    if (metLv > 0) {
      this.meteorTimer -= dt;
      if (this.meteorTimer <= 0) {
        const targets = [...this.enemies]
          .filter((e) => e.hp > 0 && Math.hypot(e.x - this.px, e.z - this.pz) <= 13)
          .slice(0, 1 + metLv);
        if (targets.length > 0) {
          this.meteorTimer = Math.max(1.8, 3.2 - metLv * 0.2);
          for (let i = 0; i < targets.length; i += 1) {
            const t = targets[i];
            const meteor = createMeteorMesh();
            meteor.position.set(t.x, 15 + i * 2, t.z);
            this.scene.add(meteor);
            this.fallingStrikes.push({
              mesh: meteor,
              x: t.x,
              y: 15 + i * 2,
              z: t.z,
              fallSpeed: 28,
              damage: Math.round(baseDmg * (2.3 + metLv * 0.4)),
              radius: 3.4,
              color: 0xf97316,
              label: '炎爆流星!',
            });
          }
        }
      }
    }

    // Module 7: Cryo Frost Nova!
    const cryoLv = this.chipCounts.cryo_nova || 0;
    if (cryoLv > 0) {
      this.cryoNovaTimer -= dt;
      if (this.cryoNovaTimer <= 0) {
        this.cryoNovaTimer = Math.max(1.8, 3.2 - cryoLv * 0.22);
        const rad = 5.4 + cryoLv * 0.9;
        this.spawnRingFx(this.px, this.pz, 0x7dd3fc, rad, 0.42);
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - this.px, e.z - this.pz) <= rad + e.radius) {
            e.chillTimer = 2.8;
            this.damageEnemy(e, Math.round(baseDmg * (1.2 + cryoLv * 0.3)), false, 2.0, '絕對零度!');
          }
        }
      }
    }

    // Module 8: Midas Bounty Laser!
    const midasLv = this.chipCounts.midas_laser || 0;
    if (midasLv > 0) {
      this.midasLaserTimer -= dt;
      if (this.midasLaserTimer <= 0) {
        const t = this.findNearestEnemy(this.px, this.pz, 14);
        if (t) {
          this.midasLaserTimer = Math.max(1.8, 3.4 - midasLv * 0.25);
          const a = Math.atan2(t.z - this.pz, t.x - this.px);
          const ex = this.px + Math.cos(a) * 14;
          const ez = this.pz + Math.sin(a) * 14;
          this.spawnLightningArc(this.px, this.pz, ex, ez, 0xfacc15);
          for (const e of [...this.enemies]) {
            if (this.pointToSegmentDist(e.x, e.z, this.px, this.pz, ex, ez) <= e.radius + 1.0) {
              this.damageEnemy(e, Math.round(baseDmg * (1.7 + midasLv * 0.35)), true, 1.8, '點金雷射!');
              this.spawnPickup(e.x, e.z, 'gold', Math.round(10 * this.getGoldMultiplier()));
            }
          }
        }
      }
    }
  }

  private spawnPhantomClone(x: number, z: number): void {
    const lv = this.chipCounts.chrono_clone || 1;
    const mesh = createHeroAfterimageMesh(this.avatar.accentColor, 0.72);
    mesh.position.set(x, 0, z);
    mesh.rotation.y = this.visualYaw;
    this.scene.add(mesh);
    this.clones.push({
      mesh,
      x,
      z,
      yaw: this.visualYaw,
      life: 4.5,
      attackTimer: 0.35,
      damage: Math.round(this.getEffectiveWeaponDamage() * (0.85 + lv * 0.25)),
      color: this.avatar.accentColor,
    });
  }

  private updateSpecialEntities(dt: number): void {
    if (this.timeStopActive) return;

    // Update Falling Strikes (Sword Rain & Meteors)
    for (let i = this.fallingStrikes.length - 1; i >= 0; i -= 1) {
      const f = this.fallingStrikes[i];
      f.y -= f.fallSpeed * dt;
      f.mesh.position.y = f.y;
      if (f.y <= 0.4) {
        soundEngine.play('heavySlam');
        this.spawnRingFx(f.x, f.z, f.color, f.radius, 0.36);
        this.spawnGroundScar(f.x, f.z, f.color, f.radius * 0.85);
        this.damageCratesInRadius(f.x, f.z, f.radius);
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - f.x, e.z - f.z) <= f.radius + e.radius) {
            this.damageEnemy(e, f.damage, true, 3.0, f.label);
          }
        }
        this.triggerShake(0.12, 0.2);
        this.scene.remove(f.mesh);
        this.disposeObject3D(f.mesh);
        this.fallingStrikes.splice(i, 1);
      }
    }

    // Update Black Holes (+ ⚡ 磁暴黑洞 Synergy when Orbital Lightning is unlocked!)
    for (let i = this.blackHoles.length - 1; i >= 0; i -= 1) {
      const bh = this.blackHoles[i];
      bh.life -= dt;
      bh.mesh.rotation.y += dt * 4.5;
      this.clearEnemyBulletsInRadius(bh.x, bh.z, bh.radius * 0.75);
      for (const e of this.enemies) {
        const d = Math.hypot(bh.x - e.x, bh.z - e.z);
        if (d > 0.8 && d <= bh.radius) {
          const a = Math.atan2(bh.z - e.z, bh.x - e.x);
          const pull = (e.kind === 'boss' ? 2.2 : 5.6) * dt;
          const mv = this.stepWithCollisions(e.x, e.z, Math.cos(a) * pull, Math.sin(a) * pull);
          e.x = mv.x;
          e.z = mv.z;
        }
      }
      bh.tickTimer -= dt;
      if (bh.tickTimer <= 0) {
        bh.tickTimer = 0.36;
        this.blackHoleStormCounter += 1;
        const stormSynergy =
          (this.chipCounts.orbital_lightning || 0) > 0 && this.blackHoleStormCounter % 2 === 0;
        let stormHits = 0;
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - bh.x, e.z - bh.z) <= bh.radius * 0.85 + e.radius) {
            if (stormSynergy && stormHits < 3) {
              stormHits += 1;
              this.spawnSkyBeam(e.x, e.z, 0xc084fc, 0.65);
              this.damageEnemy(e, Math.round(bh.damage * 2.15), true, 0, '⚡ 磁暴黑洞!');
            } else {
              this.damageEnemy(e, bh.damage, false, 0, '奇點吸引');
            }
          }
        }
      }
      if (bh.life <= 0) {
        this.scene.remove(bh.mesh);
        this.disposeObject3D(bh.mesh);
        this.blackHoles.splice(i, 1);
      }
    }

    // Update Chrono Phantom Clones!
    for (let i = this.clones.length - 1; i >= 0; i -= 1) {
      const cl = this.clones[i];
      cl.life -= dt;
      cl.attackTimer -= dt;
      if (cl.attackTimer <= 0) {
        cl.attackTimer = 0.55;
        const target = this.findNearestEnemy(cl.x, cl.z, 9.0);
        if (target) {
          const ang = Math.atan2(target.z - cl.z, target.x - cl.x);
          cl.mesh.rotation.y = Math.PI / 2 - ang;
          this.spawnAnimeSlashFx(cl.x, cl.z, ang, cl.color, 5.2);
          this.damageEnemy(target, cl.damage, false, 1.0, '殘影斬!');
        }
      }
      if (cl.life <= 0) {
        this.scene.remove(cl.mesh);
        this.disposeObject3D(cl.mesh);
        this.clones.splice(i, 1);
      }
    }
  }

  // ==================== FULL PROCEDURAL 3D HERO ANIMATION STATE MACHINE ====================
  private updateHeroAnimation(dt: number, movedDist: number): void {
    if (!this.heroRig) return;
    const rig = this.heroRig;
    rig.root.position.set(this.px, 0, this.pz);

    // Smooth 3D yaw rotation toward movement/target facing
    const targetYaw = Math.PI / 2 - this.facing;
    const yawDiff = Math.atan2(Math.sin(targetYaw - this.visualYaw), Math.cos(targetYaw - this.visualYaw));
    this.visualYaw += yawDiff * Math.min(1, dt * 18);

    const nowSec = performance.now() * 0.001;
    let pelvisY = 0.64;
    let torsoPitch = 0;
    let torsoYaw = 0;
    let lArmX = 0;
    let rArmX = 0;
    let lArmZ = 0.14;
    let rArmZ = -0.14;
    let lLegX = 0;
    let rLegX = 0;
    let capeX = 0.18 + Math.sin(nowSec * 3.2) * 0.08;
    let extraSpinY = 0;

    if (this.dashTimer > 0) {
      // Aerodynamic Sprint-Dash Lunge!
      pelvisY = 0.56;
      torsoPitch = 0.56;
      lArmX = 0.95;
      rArmX = 0.95;
      lLegX = -0.65;
      rLegX = 0.72;
      capeX = 1.2;
    } else if (movedDist > 0.01) {
      // Lively Articulated 3D Running Stride + Boot Dust Puffs!
      this.walkCycle += dt * (this.timeStopActive ? 19 : 15.5);
      const stride = Math.sin(this.walkCycle);
      const lift = Math.abs(Math.cos(this.walkCycle));
      pelvisY = 0.64 + lift * 0.15;
      torsoPitch = 0.24;
      torsoYaw = stride * 0.18;
      lLegX = stride * 0.95;
      rLegX = -stride * 0.95;
      lArmX = -stride * 0.78;
      rArmX = stride * 0.78;
      capeX = 0.58 + Math.sin(this.walkCycle * 2) * 0.18;

      this.stepDustCooldown -= dt;
      if (this.stepDustCooldown <= 0) {
        this.stepDustCooldown = 0.17;
        this.spawnStepDust(this.px, this.pz);
      }
    } else if (this.timeStopActive) {
      // Awesome Chrono Levitation Stance during Time Stop!
      pelvisY = 0.9 + Math.sin(nowSec * 4.5) * 0.08;
      torsoPitch = -0.06;
      lArmZ = 0.55;
      rArmZ = -0.55;
      lArmX = -0.3;
      rArmX = -0.3;
      lLegX = 0.22;
      rLegX = -0.18;
      capeX = 0.45 + Math.sin(nowSec * 6) * 0.14;
    } else {
      // Ready Combat Idle Breathing!
      pelvisY = 0.64 + Math.sin(nowSec * 3.8) * 0.04;
      rArmX = -0.55 + Math.sin(nowSec * 3.8) * 0.06;
      lArmX = -0.32 - Math.sin(nowSec * 3.8) * 0.06;
    }

    // Layer Active Attack & Choreographed Skill Poses cleanly on top!
    if (this.heroAnimTimer > 0) {
      this.heroAnimTimer = Math.max(0, this.heroAnimTimer - dt);
      const p = 1 - this.heroAnimTimer / Math.max(0.01, this.heroAnimDuration);

      if (this.heroAnim === 'slash1') {
        torsoYaw = THREE.MathUtils.lerp(-0.95, 1.05, p);
        torsoPitch += 0.2;
        rArmX = -1.25;
        rArmZ = THREE.MathUtils.lerp(-1.35, 1.1, p);
        lArmX = 0.45;
      } else if (this.heroAnim === 'slash2') {
        torsoYaw = THREE.MathUtils.lerp(1.0, -1.0, p);
        torsoPitch += 0.12;
        rArmX = THREE.MathUtils.lerp(-0.4, -2.1, p);
        lArmX = -1.1;
        lArmZ = THREE.MathUtils.lerp(1.2, -0.9, p);
      } else if (this.heroAnim === 'slash3') {
        // 360° Finisher Spin!
        pelvisY += Math.sin(p * Math.PI) * 0.72;
        extraSpinY = p * Math.PI * 2;
        rArmX = -1.35;
        lArmX = -1.35;
        rArmZ = -0.95;
        lArmZ = 0.95;
        capeX = 1.1;
      } else if (this.heroAnim === 'shoot') {
        const kick = Math.sin(p * Math.PI) * 0.48;
        torsoPitch = -0.14 * Math.sin(p * Math.PI);
        if (this.shootHandToggle) {
          rArmX = -1.55 - kick;
          lArmX = -1.35;
        } else {
          lArmX = -1.55 - kick;
          rArmX = -1.35;
        }
      } else if (this.heroAnim === 'iaido') {
        // Dramatic Low Iaido Crouch -> Lightning Draw Finish!
        pelvisY = p < 0.3 ? 0.42 : THREE.MathUtils.lerp(0.46, 0.64, (p - 0.3) / 0.7);
        torsoPitch = 0.52;
        torsoYaw = p < 0.25 ? -1.1 : 1.15;
        rArmX = p < 0.25 ? -0.4 : -1.55;
        rArmZ = p < 0.25 ? 0.85 : -1.35;
        lArmX = -0.7;
        capeX = 1.25;
      } else if (this.heroAnim === 'whirlwind') {
        // High-Speed Airborne 720° Tornado Spin!
        pelvisY = 1.28 + Math.sin(p * Math.PI) * 0.55;
        extraSpinY = p * Math.PI * 6;
        rArmX = -1.5;
        lArmX = -1.5;
        rArmZ = -1.2;
        lArmZ = 1.2;
        capeX = 1.3;
        // Mid-spin extra damage pulse!
        this.whirlwindTickTimer += dt;
        if (this.whirlwindTickTimer >= 0.24 && !this.timeStopActive) {
          this.whirlwindTickTimer = 0;
          this.spawnAnimeSlashFx(this.px, this.pz, extraSpinY, this.avatar.accentColor, 8.2);
          for (const e of [...this.enemies]) {
            if (Math.hypot(e.x - this.px, e.z - this.pz) <= 5.8 + e.radius) {
              this.damageEnemy(e, Math.round(this.getEffectiveWeaponDamage() * 1.15), false, 1.5);
            }
          }
        }
      } else if (this.heroAnim === 'leap_slam') {
        // Heroic High Jump Overhead Slam!
        const arc = Math.sin(p * Math.PI);
        pelvisY = 0.64 + arc * 2.45;
        torsoPitch = p < 0.55 ? -0.35 : 0.65;
        rArmX = p < 0.55 ? -2.7 : -0.7;
        lArmX = p < 0.55 ? -2.7 : -0.7;
        lLegX = -0.45 * arc;
        rLegX = 0.55 * arc;
        capeX = 1.35;
      } else if (this.heroAnim === 'cast_overdrive') {
        pelvisY = 1.05 + Math.sin(p * Math.PI) * 0.45;
        torsoPitch = -0.22;
        rArmX = -2.25;
        lArmX = -2.25;
        rArmZ = -0.65;
        lArmZ = 0.65;
        capeX = 1.1;
      }

      if (this.heroAnimTimer <= 0) this.heroAnim = 'none';
    }

    rig.bodyYaw.rotation.y = this.visualYaw + extraSpinY;
    rig.pelvis.position.y = pelvisY;
    rig.torso.rotation.x = torsoPitch;
    rig.torso.rotation.y = torsoYaw;
    rig.headPivot.rotation.y = -torsoYaw * 0.45;
    rig.capePivot.rotation.x = capeX;
    rig.leftShoulder.rotation.set(lArmX, 0, lArmZ);
    rig.rightShoulder.rotation.set(rArmX, 0, rArmZ);
    rig.leftHip.rotation.x = lLegX;
    rig.rightHip.rotation.x = rLegX;

    if (rig.clockHalo.visible) {
      rig.clockHalo.rotation.y += dt * 2.2;
      const chScale = 0.8 + (this.unfreezeCharge / 100) * 0.55;
      rig.unfreezeChargeRing.scale.set(chScale, chScale, 1);
    }
    if (rig.droneOrbit.visible) rig.droneOrbit.rotation.y += dt * 3.2;
    if (this.equippedPet) {
      const pt = nowSec * 3.8;
      rig.petContainer.position.set(Math.cos(pt) * 1.6, 1.62 + Math.sin(pt * 2) * 0.18, Math.sin(pt) * 1.6);
      rig.petContainer.rotation.y = -pt;
    }

    // Sleek floor hex guard ring + brief impact shield flash (keeps hero face 100% crisp!)
    rig.guardHexRing.visible = this.guard > 0;
    if (rig.guardHexRing.visible) {
      rig.guardHexRing.rotation.z += dt * 1.4;
    }
    if (this.shieldFlashTimer > 0) {
      this.shieldFlashTimer = Math.max(0, this.shieldFlashTimer - dt);
      rig.shieldFlash.visible = true;
      const sfScale = 1 + (0.26 - this.shieldFlashTimer) * 1.6;
      rig.shieldFlash.scale.set(sfScale, sfScale, sfScale);
      (rig.shieldFlash.material as THREE.MeshBasicMaterial).opacity = (this.shieldFlashTimer / 0.26) * 0.42;
    } else {
      rig.shieldFlash.visible = false;
    }

    // 3D Objective Guidance Chevron orbiting hero's feet (NPC Nova -> ZERO Gate -> Boss)
    let guideTarget: { x: number; z: number; color: number } | null = null;
    if (this.npcPod && !this.npcPod.rescued) {
      guideTarget = { x: this.npcPod.x, z: this.npcPod.z, color: 0x34d399 };
    } else if (this.zeroGate) {
      guideTarget = { x: this.zeroGate.x, z: this.zeroGate.z, color: 0xe879f9 };
    } else {
      const bossAlive = this.enemies.find((en) => en.kind === 'boss' && en.hp > 0);
      if (bossAlive) guideTarget = { x: bossAlive.x, z: bossAlive.z, color: 0xfb7185 };
    }
    if (guideTarget && Math.hypot(guideTarget.x - this.px, guideTarget.z - this.pz) >= 6.5) {
      rig.guideArrow.visible = true;
      rig.guideArrowMat.color.setHex(guideTarget.color);
      rig.guideArrow.rotation.y = Math.PI / 2 - Math.atan2(guideTarget.z - this.pz, guideTarget.x - this.px);
    } else {
      rig.guideArrow.visible = false;
    }

    rig.bodyYaw.visible = !(this.invulnTimer > 0 && Math.floor(this.invulnTimer * 20) % 2 === 0);
  }

  private spawnStepDust(x: number, z: number): void {
    const dust = new THREE.Mesh(
      unitCubeGeo,
      new THREE.MeshBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.48 })
    );
    const s = 0.16 + Math.random() * 0.12;
    dust.scale.set(s, s, s);
    dust.position.set(x + (Math.random() - 0.5) * 0.4, 0.12, z + (Math.random() - 0.5) * 0.4);
    this.scene.add(dust);
    this.fxList.push({ mesh: dust, life: 0.28, maxLife: 0.28, expandRate: 1.8, riseSpeed: 1.2 });
  }

  private spawnAfterimageAt(x: number, z: number, yaw: number, colorHex: number, life = 0.24): void {
    const ghost = createHeroAfterimageMesh(colorHex, 0.52);
    ghost.position.set(x, 0, z);
    ghost.rotation.y = yaw;
    this.scene.add(ghost);
    this.fxList.push({ mesh: ghost, life, maxLife: life });
  }

  private spawnSkyBeam(x: number, z: number, colorNum: number, radius: number): void {
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.72, radius, 16, 12),
      new THREE.MeshBasicMaterial({
        color: colorNum,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    pillar.position.set(x, 8, z);
    this.scene.add(pillar);
    this.fxList.push({ mesh: pillar, life: 0.34, maxLife: 0.34 });
  }

  // ==================== GEAR & CHIPS ====================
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
      this.showBanner('基地冷凍倉庫已滿（12/12）！', 2.0);
      return;
    }
    const item = this.pendingLootItem;
    this.frozenCount += 1;
    this.callbacks.onGearFrozen(item);
    this.cleanupPendingLoot();
    soundEngine.play('levelUp');
    this.spawnFloatingText(this.px, 2.7, this.pz, `❄️ 已冷凍存倉！`, '#38bdf8', 'time');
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
      this.disposeObject3D(this.pendingLootGround.mesh);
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
      if (this.heroRig) attachWeaponToHeroRig(this.heroRig, item.itemId as WeaponId);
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
    const aegisGuard = this.chipCounts.aegis_orbit || 0;
    this.maxGuard = Math.min(8, this.avatar.baseGuard + armorGuard + aegisGuard);
    if (refill) this.guard = this.maxGuard;
    else this.guard = Math.min(this.maxGuard, this.guard);
  }

  private getSalvageValue(item: GearItem): number {
    return item.rarity === 'legendary' ? 80 : item.rarity === 'epic' ? 50 : item.rarity === 'rare' ? 30 : 18;
  }

  public applyChipChoice(chipId: string): void {
    this.collectedChips.push(chipId);
    this.chipCounts[chipId] = (this.chipCounts[chipId] || 0) + 1;
    if (chipId === 'aegis_orbit') this.recomputeMaxGuard(true);
    if (chipId === 'phantom_swords' || chipId === 'aegis_orbit') this.rebuildOrbitModules();
    this.modalLock = false;
    soundEngine.play('pickup');
    const spec = TECH_CHIPS.find((c) => c.id === chipId);
    const lv = this.chipCounts[chipId];
    if (chipId === 'phantom_swords' && lv === 4) {
      this.showBanner('🔥 萬劍覺醒！LV.4 幻影飛劍進化為金紅追蹤貫穿劍雨！', 2.6);
    } else {
      this.showBanner(`⚡ 習得技能：${spec ? `${spec.icon} ${spec.name} LV.${lv}` : chipId}`, 1.6);
    }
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
      this.hemiLight.intensity = 1.42;
      this.dirLight.color.setHex(0xfffbeb);
      this.dirLight.intensity = 1.55;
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
    if (this.skill1Cd > 0) this.skill1Cd = Math.max(0, this.skill1Cd - dt);
    if (this.skill2Cd > 0) this.skill2Cd = Math.max(0, this.skill2Cd - dt);
    if (this.skill3Cd > 0) this.skill3Cd = Math.max(0, this.skill3Cd - dt);

    if (this.comboCount > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) this.comboCount = 0;
    }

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
      const comboBonus = Math.min(5, this.comboCount * 0.15);
      const recharge = 9.5 + this.metaLevels.stopGaugeLevel * 1.1 + petRecharge + comboBonus;
      this.timeStopGauge = Math.min(100, this.timeStopGauge + recharge * dt);

      this.timeRemaining -= dt;
      if (this.timeRemaining <= 0) {
        this.timeRemaining = 0;
        this.finishRun('time_up');
        return;
      }
    }

    // Movement & Free Dash
    const rapidSpd = 1 + (this.chipCounts.rapid_trigger || 0) * 0.1;
    const speedBonus = (1 + this.getTotalAffix('moveSpeedPct')) * rapidSpd;
    let moveSpeed = this.avatar.moveSpeed * speedBonus * (this.timeStopActive ? 1.32 : 1.0);
    let dx = 0;
    let dz = 0;

    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      moveSpeed = this.timeStopActive ? 27.5 : 24.0;
      dx = this.dashDirX * moveSpeed * dt;
      dz = this.dashDirZ * moveSpeed * dt;

      this.afterimageTimer -= dt;
      if (this.afterimageTimer <= 0) {
        this.afterimageTimer = 0.036;
        this.spawnAfterimageAt(this.px, this.pz, this.visualYaw, this.timeStopActive ? 0xfacc15 : this.avatar.accentColor, 0.24);
      }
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
    this.updateCurrentZone();

    // Time-Stop Delayed Slash Marks: dashing or weaving past frozen enemies etches glowing 3D X-marks!
    if (this.timeStopActive) {
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        if (e.markCooldown > 0) e.markCooldown = Math.max(0, e.markCooldown - dt);
        if (e.slashMarkMesh) e.slashMarkMesh.rotation.y += dt * 3.4;
        if (e.markCooldown <= 0 && e.slashMarks < 5 && Math.hypot(this.px - e.x, this.pz - e.z) <= 2.75 + e.radius) {
          e.slashMarks += 1;
          e.markCooldown = 0.38;
          this.unfreezeCharge = Math.min(100, this.unfreezeCharge + 10);
          soundEngine.play('mark', 1 + e.slashMarks * 0.09);
          if (!e.slashMarkMesh) {
            e.slashMarkMesh = createSlashMarkMesh(this.avatar.accentColor);
            e.slashMarkMesh.position.set(0, e.kind === 'boss' ? 2.2 : 1.35, 0);
            e.rig.root.add(e.slashMarkMesh);
          }
          const sc = (e.kind === 'boss' ? 1.55 : 1.0) * (0.9 + e.slashMarks * 0.16);
          e.slashMarkMesh.scale.set(sc, sc, sc);
          this.spawnFloatingText(e.x, 2.55, e.z, `⏳ 斬痕 ×${e.slashMarks}`, '#38bdf8', 'crit');
        }
      }
    }

    // Auto-Weapon Attacks (PAUSED DURING TIME STOP!)
    const weaponSpec = WEAPONS[this.equippedWeapon.itemId as WeaponId] || WEAPONS.chrono_twinblade;
    if (!this.timeStopActive) {
      this.attackTimer -= dt * 1000;
      if (this.manualAim) {
        this.facing = Math.atan2(this.manualAimWorldZ - this.pz, this.manualAimWorldX - this.px);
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
          }
          if (this.attackTimer <= 0 && Math.hypot(target.x - this.px, target.z - this.pz) <= weaponSpec.range + target.radius) {
            this.attackTimer = this.getEffectiveAttackCooldownMs();
            this.performWeaponAttack(target);
          }
        }
      }
      this.updateCompanionPet(dt);
    }

    // Update Articulated 3D Hero Skeleton Pose!
    this.updateHeroAnimation(dt, movedDist);
    this.updateActiveSkillModules(dt);
    this.updateSpecialEntities(dt);

    this.heroLight.position.set(this.px, 3.2, this.pz);
    this.dirLight.position.set(this.px + 16, 28, this.pz + 18);
    this.dirLight.target.position.set(this.px, 0, this.pz);

    if (!this.timeStopActive) {
      this.zoneRespawnTimer += dt;
      if (this.zoneRespawnTimer >= 4.0) {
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
        this.petAttackTimer = 0.7;
        const a = Math.atan2(t.z - this.pz, t.x - this.px);
        const dmg = Math.round(this.equippedPet.baseValue * (1 + this.metaLevels.damageLevel * 0.12));
        this.spawnPlayerBullet(a, dmg, 24, petSpec.color, false, false, true, 0);
      }
    }

    if (petSpec.id === 'bounty_bot') {
      this.petGoldTimer -= dt;
      if (this.petGoldTimer <= 0) {
        this.petGoldTimer = 4.5;
        const t = this.findNearestEnemy(this.px, this.pz, 10);
        if (t) this.spawnPickup(t.x, t.z, 'gold', Math.round(12 * this.getGoldMultiplier()));
      }
    }
  }

  private damageCratesInRadius(x: number, z: number, radius: number): void {
    for (let i = this.crates.length - 1; i >= 0; i -= 1) {
      const cr = this.crates[i];
      if (Math.hypot(cr.x - x, cr.z - z) <= radius + 0.9) {
        cr.hp -= 1;
        if (cr.hp <= 0) {
          soundEngine.play('shatter');
          this.spawnRingFx(cr.x, cr.z, 0x22d3ee, 2.5, 0.28);
          this.spawnPickup(cr.x + 0.3, cr.z, 'gold', Math.round(16 * this.getGoldMultiplier()));
          this.spawnPickup(cr.x - 0.3, cr.z, 'xp', 20);
          this.spawnPickup(cr.x, cr.z + 0.3, 'time', 2.0 * this.getTimeBonusMultiplier());
          this.scene.remove(cr.mesh);
          this.disposeObject3D(cr.mesh);
          this.crates.splice(i, 1);
        }
      }
    }
  }

  private checkInteractables(): void {
    if (this.modalLock) return;

    if (this.npcPod && !this.npcPod.rescued) {
      if (Math.hypot(this.px - this.npcPod.x, this.pz - this.npcPod.z) <= 2.7) {
        this.npcPod.rescued = true;
        this.npcRescued = true;
        this.npcRescuedThisRun = true;
        this.scene.remove(this.npcPod.mesh);
        this.disposeObject3D(this.npcPod.mesh);
        this.npcPod.labelEl.remove();
        this.npcPod = null;
        soundEngine.play('revive');
        this.spawnRingFx(this.px, this.pz, 0x34d399, 8.5, 0.55);
        this.timeRemaining = Math.min(99.9, this.timeRemaining + 8.0);
        this.spawnFloatingText(this.px, 2.8, this.pz, '🎉 救出冷凍師・諾娃 (+8.0s)!', '#34d399', 'time');
        this.showBanner('❄️ 基地冷凍裝備庫已永久解鎖！神裝可冷凍回基地轉永久！', 3.2);
        this.callbacks.onNpcRescued();
        this.emitHud();
        return;
      }
    }

    for (const c of this.chests) {
      if (c.opened) continue;
      if (Math.hypot(this.px - c.x, this.pz - c.z) <= 2.2) {
        c.opened = true;
        this.scene.remove(c.mesh);
        this.disposeObject3D(c.mesh);
        c.labelEl.remove();
        soundEngine.play('loot');
        this.spawnRingFx(c.x, c.z, c.tier === 'legendary' ? 0xfacc15 : 0x38bdf8, 4.5, 0.4);

        const timeGain = (c.tier === 'legendary' ? 6.5 : c.tier === 'gold' ? 4.5 : 3.0) * this.getTimeBonusMultiplier();
        this.timeRemaining = Math.min(99.9, this.timeRemaining + timeGain);
        this.guard = Math.min(this.maxGuard, this.guard + 1);
        this.gold += Math.round((c.tier === 'legendary' ? 55 : c.tier === 'gold' ? 30 : 18) * this.getGoldMultiplier());
        this.spawnFloatingText(c.x, 2.6, c.z, `寶箱 +${timeGain.toFixed(1)}s`, '#34d399', 'time');

        const slot: GearSlot =
          c.slotBias !== 'any'
            ? c.slotBias
            : (['weapon', 'armor', 'pet'] as GearSlot[])[Math.floor(Math.random() * 3)];
        const minRar = c.tier === 'legendary' ? 'epic' : 'rare';
        const rolled = rollGearLoot(slot, null, c.zoneLevel, this.zeroDepth, this.getTotalLuck(), minRar);
        this.openGearPrompt(rolled, null);
        return;
      }
    }

    for (const loot of this.groundLoots) {
      if (loot.prompted) continue;
      if (Math.hypot(this.px - loot.x, this.pz - loot.z) <= 1.85) {
        loot.prompted = true;
        this.openGearPrompt(loot.item, loot);
        return;
      }
    }

    if (this.zeroGate && Math.hypot(this.px - this.zeroGate.x, this.pz - this.zeroGate.z) <= 1.6) {
      this.enterZeroNextLayer();
    }
  }

  private openGearPrompt(item: GearItem, groundLoot: GroundLoot3D | null): void {
    this.pendingLootItem = item;
    this.pendingLootGround = groundLoot;
    this.modalLock = true;
    const current =
      item.slot === 'weapon' ? this.equippedWeapon : item.slot === 'armor' ? this.equippedArmor : this.equippedPet;
    this.callbacks.onGearLootPrompt(item, current, this.getSalvageValue(item), this.npcRescued, this.frozenCount);
  }

  // ==================== WEAPONS & 3-HIT COMBO ATTACKS ====================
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
    beam.scale.set(len, 0.22, 0.28);
    beam.position.set((x1 + x2) / 2, 1.05, (z1 + z2) / 2);
    beam.rotation.y = -ang;
    this.scene.add(beam);
    this.fxList.push({ mesh: beam, life: 0.22, maxLife: 0.22 });
  }

  private performWeaponAttack(target: EnemyEntity): void {
    const spec = WEAPONS[this.equippedWeapon.itemId as WeaponId] || WEAPONS.chrono_twinblade;
    const baseDmg = this.getEffectiveWeaponDamage();
    const critChance = 0.16 + this.getTotalAffix('critPct');
    const critMult = 1.8;
    const waveLv = this.chipCounts.sakura_waves || 0;

    this.comboStep = (this.comboStep + 1) % 3;

    // Fire piercing Sakura Energy Waves if module unlocked!
    if (waveLv > 0) {
      for (let i = 0; i < waveLv; i += 1) {
        const spread = (i - (waveLv - 1) / 2) * 0.24;
        this.spawnPlayerBullet(this.facing + spread, Math.round(baseDmg * 0.95), 22, 0xf472b6, false, true, false, 0);
      }
    }

    if (spec.category === 'melee') {
      const isHeavy = spec.id === 'breaker_greatsword';
      soundEngine.play(isHeavy ? 'heavySlam' : 'slash');

      // Trigger distinct 3-hit choreographed 3D skeletal slash pose!
      if (this.heroAnim === 'none' || this.heroAnim.startsWith('slash')) {
        this.playHeroAnim(this.comboStep === 0 ? 'slash1' : this.comboStep === 1 ? 'slash2' : 'slash3', this.comboStep === 2 ? 0.34 : 0.24);
      }

      this.spawnAnimeSlashFx(this.px, this.pz, this.facing, spec.color, spec.range * (this.comboStep === 2 ? 2.25 : 1.9));
      this.damageCratesInRadius(this.px, this.pz, spec.range);

      let hitAny = false;
      for (const e of [...this.enemies]) {
        const dist = Math.hypot(e.x - this.px, e.z - this.pz);
        if (dist <= spec.range + e.radius) {
          const ang = Math.atan2(e.z - this.pz, e.x - this.px);
          const diff = Math.abs(Math.atan2(Math.sin(ang - this.facing), Math.cos(ang - this.facing)));
          if (this.comboStep === 2 || diff <= spec.arcRad * 0.65 || dist < 2.2) {
            const isCrit = Math.random() < critChance || this.comboStep === 2;
            const dmg = Math.round(baseDmg * (this.comboStep === 2 ? 1.35 : 1) * (isCrit ? critMult : 1));
            if (spec.id === 'sakura_katana') e.bleedStacks = Math.min(25, e.bleedStacks + 1);
            this.applyHitToEnemy(e, dmg, isCrit, isHeavy ? 3.8 : 1.8);
            hitAny = true;
          }
        }
      }
      if (hitAny && (isHeavy || this.comboStep === 2)) {
        this.triggerHitstop(isHeavy ? 0.045 : 0.025);
        this.triggerShake(0.11, isHeavy ? 0.22 : 0.11);
        if (this.comboStep === 2) {
          this.cameraZoomPunch = Math.max(this.cameraZoomPunch, 0.11);
        }
      }
      if (spec.id === 'chrono_twinblade' && this.comboStep === 2) {
        this.spawnPlayerBullet(this.facing, Math.round(baseDmg * 0.9), 21, spec.color, true, true, false, 0);
      }
      return;
    }

    if (spec.category === 'chain') {
      soundEngine.play('skill');
      if (this.heroAnim === 'none' || this.heroAnim.startsWith('slash')) {
        this.playHeroAnim(this.comboStep % 2 === 0 ? 'slash1' : 'slash2', 0.24);
      }
      const hitList = [...this.enemies]
        .filter((e) => Math.hypot(e.x - this.px, e.z - this.pz) <= spec.range + e.radius)
        .sort((a, b) => Math.hypot(a.x - this.px, a.z - this.pz) - Math.hypot(b.x - this.px, b.z - this.pz))
        .slice(0, 3 + waveLv);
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
      this.shootHandToggle = !this.shootHandToggle;
      if (this.heroAnim === 'none' || this.heroAnim === 'shoot') this.playHeroAnim('shoot', 0.24);
      const dirX = Math.cos(this.facing);
      const dirZ = Math.sin(this.facing);
      const endX = this.px + dirX * spec.range;
      const endZ = this.pz + dirZ * spec.range;
      this.spawnLightningArc(this.px, this.pz, endX, endZ, 0x38bdf8);
      for (const e of [...this.enemies]) {
        if (this.pointToSegmentDist(e.x, e.z, this.px, this.pz, endX, endZ) <= e.radius + 0.85) {
          const isCrit = Math.random() < critChance;
          this.applyHitToEnemy(e, Math.round(baseDmg * (isCrit ? critMult : 1)), isCrit, 2.2);
        }
      }
      this.triggerShake(0.08, 0.12);
      return;
    }

    soundEngine.play('shoot');
    this.shootHandToggle = !this.shootHandToggle;
    if (this.heroAnim === 'none' || this.heroAnim === 'shoot') this.playHeroAnim('shoot', 0.18);
    const totalShots = (spec.id === 'frost_drones' ? 3 : spec.id === 'gilded_pistols' ? 2 : 1) + (this.comboStep === 2 ? 1 : 0);
    const aimBase = this.manualAim ? this.facing : Math.atan2(target.z - this.pz, target.x - this.px);
    for (let i = 0; i < totalShots; i += 1) {
      const spread = totalShots === 1 ? 0 : (i - (totalShots - 1) / 2) * 0.13;
      const isCrit = Math.random() < critChance;
      this.spawnPlayerBullet(
        aimBase + spread,
        Math.round(baseDmg * (isCrit ? critMult : 1)),
        25,
        spec.color,
        isCrit,
        this.comboStep === 2,
        spec.id === 'frost_drones',
        0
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
    homing: boolean,
    aoeRadius: number
  ): void {
    const mesh = new THREE.Mesh(unitCubeGeo, new THREE.MeshBasicMaterial({ color: isCrit ? 0xfef08a : color }));
    mesh.scale.set(0.8, 0.24, 0.26);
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
      vy: 0,
      vz: Math.sin(angle) * speed,
      damage,
      radius: 0.52,
      life: 1.2,
      isCrit,
      hitIds: new Set<number>(),
      pierce,
      homing,
      aoeRadius,
      color,
    });
  }

  // ==================== ENEMIES & BULLETS ====================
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
      bossPhase2: false,
      slashMarks: 0,
      slashMarkMesh: null,
      markCooldown: 0,
      bleedStacks: 0,
      bleedTimer: 0.55,
      chillTimer: 0,
      hitFlash: 0,
      staggerTilt: 0,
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
    const mesh = new THREE.Mesh(bulletSphereGeo, new THREE.MeshBasicMaterial({ color }));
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
        this.disposeObject3D(b.mesh);
        this.enemyBullets.splice(i, 1);
        continue;
      }

      if (Math.hypot(this.px - b.x, this.pz - b.z) <= b.radius + 0.52) {
        this.damagePlayer(b.timeDamageSec);
        this.scene.remove(b.mesh);
        this.disposeObject3D(b.mesh);
        this.enemyBullets.splice(i, 1);
      }
    }
  }

  private clearEnemyBulletsInRadius(cx: number, cz: number, radius: number): void {
    for (let i = this.enemyBullets.length - 1; i >= 0; i -= 1) {
      const b = this.enemyBullets[i];
      if (Math.hypot(b.x - cx, b.z - cz) <= radius) {
        this.scene.remove(b.mesh);
        this.disposeObject3D(b.mesh);
        this.enemyBullets.splice(i, 1);
      }
    }
  }

  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i -= 1) {
      const e = this.enemies[i];
      if (e.hp <= 0) continue;

      if (e.staggerTilt > 0) {
        e.staggerTilt = Math.max(0, e.staggerTilt - dt * 6);
        e.rig.body.rotation.x = -e.staggerTilt * 0.35;
      } else {
        e.rig.body.rotation.x = 0;
      }

      if (e.chillTimer > 0) e.chillTimer = Math.max(0, e.chillTimer - dt);

      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        if (e.hitFlash <= 0 && !this.timeStopActive) {
          e.rig.materials.forEach((m, idx) => {
            m.color.setHex(e.chillTimer > 0 ? 0x7dd3fc : e.rig.baseColors[idx]);
            m.emissive.setHex(e.bossPhase2 ? 0xe11d48 : e.chillTimer > 0 ? 0x0284c7 : 0x000000);
            m.emissiveIntensity = e.bossPhase2 ? 0.5 : e.chillTimer > 0 ? 0.35 : 0;
          });
        }
      }

      if (this.timeStopActive) continue;

      const dist = Math.hypot(this.px - e.x, this.pz - e.z);
      if (dist > 25) continue;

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
      const chillMult = e.chillTimer > 0 ? 0.55 : 1.0;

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
        e.attackCooldown -= dt * chillMult;
        const desiredDist = e.kind === 'sniper' ? 7.5 : e.kind === 'carrier' ? 6.4 : e.radius + 1.5;

        if (dist > desiredDist) {
          const mv = this.stepWithCollisions(
            e.x,
            e.z,
            Math.cos(ang) * e.speed * chillMult * dt,
            Math.sin(ang) * e.speed * chillMult * dt
          );
          e.x = mv.x;
          e.z = mv.z;
          e.walkCycle += dt * 11 * chillMult;
          e.rig.leftLimb.rotation.x = Math.sin(e.walkCycle) * 0.6;
          e.rig.rightLimb.rotation.x = -Math.sin(e.walkCycle) * 0.6;
        }

        const triggerRange = e.kind === 'striker' ? 4.8 : e.kind === 'crusher' ? 4.2 : 16;
        if (e.attackCooldown <= 0 && dist <= triggerRange) {
          this.startEnemyAttack(e, ang);
        }
      }

      e.rig.root.position.set(e.x, 0, e.z);
      e.rig.body.rotation.y = Math.PI / 2 - e.facing;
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
        this.spawnGroundScar(cx, cz, 0xf97316, 2.8);
        for (let k = 0; k < 6; k += 1) this.spawnEnemyBullet(cx, cz, (k / 6) * Math.PI * 2, 7.2, timeDmg, 0xf97316);
      });
    } else if (e.kind === 'sniper') {
      e.state = 'recover';
      e.stateTimer = 0.35;
      e.attackCooldown = 2.1;
      soundEngine.play('shoot');
      for (let k = -1; k <= 1; k += 1) this.spawnEnemyBullet(e.x, e.z, ang + k * 0.22, 8.8, timeDmg, 0xf43f5e);
    } else if (e.kind === 'carrier' || e.kind === 'goldbot') {
      e.state = 'recover';
      e.stateTimer = 0.4;
      e.attackCooldown = 2.4;
      soundEngine.play('shoot');
      const count = e.kind === 'goldbot' ? 10 : 8;
      const col = e.kind === 'goldbot' ? 0xfacc15 : 0xe879f9;
      for (let k = 0; k < count; k += 1) this.spawnEnemyBullet(e.x, e.z, ang + (k / count) * Math.PI * 2, 6.6, timeDmg, col);
    } else {
      const phase = e.bossPhaseIdx % (e.bossPhase2 ? 4 : 3);
      e.bossPhaseIdx += 1;
      e.attackCooldown = e.bossPhase2 ? 1.45 : 1.9;
      if (phase === 0) {
        soundEngine.play('boss');
        e.state = 'recover';
        e.stateTimer = 0.45;
        const bulletCount = e.bossPhase2 ? 18 : 14;
        const bulletSpd = e.bossPhase2 ? 8.6 : 7.6;
        const spinOffset = e.bossPhase2 ? e.bossPhaseIdx * 0.22 : 0;
        for (let k = 0; k < bulletCount; k += 1) {
          this.spawnEnemyBullet(
            e.x,
            e.z,
            ang + spinOffset + (k / bulletCount) * Math.PI * 2,
            bulletSpd,
            5.2,
            e.bossPhase2 ? 0xfb7185 : 0xf43f5e
          );
        }
      } else if (phase === 1) {
        soundEngine.play('warn');
        e.state = 'telegraph';
        e.stateTimer = e.bossPhase2 ? 0.85 : 1.0;
        const pts = [
          { x: this.px, z: this.pz },
          { x: this.px - 3.6, z: this.pz - 2.6 },
          { x: this.px + 3.6, z: this.pz + 2.4 },
        ];
        pts.forEach((pt, idx) => {
          this.createCircleTelegraph(pt.x, pt.z, 3.0, e.bossPhase2 ? 0.85 : 1.0, 5.5, e.id, () => {
            if (idx === 0) soundEngine.play('heavySlam');
            this.spawnRingFx(pt.x, pt.z, 0xf43f5e, 3.2, 0.32);
            this.spawnGroundScar(pt.x, pt.z, 0xf43f5e, 2.7);
          });
        });
      } else if (phase === 2) {
        soundEngine.play('shoot');
        e.state = 'recover';
        e.stateTimer = 0.4;
        const half = e.bossPhase2 ? 4 : 3;
        for (let k = -half; k <= half; k += 1) {
          this.spawnEnemyBullet(e.x, e.z, ang + k * 0.16, e.bossPhase2 ? 10.4 : 9.6, 5.0, 0xfacc15);
        }
      } else {
        // Boss Phase 2 Signature: 4-Way Rotating Cross Laser Sweep!
        soundEngine.play('warn');
        e.state = 'telegraph';
        e.stateTimer = 0.92;
        const baseAngle = ang + (e.bossPhaseIdx % 2 === 0 ? 0 : Math.PI / 4);
        for (let k = 0; k < 4; k += 1) {
          const la = baseAngle + (k * Math.PI) / 2;
          this.createLineTelegraph(e.x, e.z, la, 15.5, 1.55, 0.92, 6.0, e.id, () => {
            if (k === 0) {
              soundEngine.play('heavySlam');
              this.triggerShake(0.24, 0.34);
            }
            this.spawnLightningArc(e.x, e.z, e.x + Math.cos(la) * 15.5, e.z + Math.sin(la) * 15.5, 0xf43f5e);
          });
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
      new THREE.MeshBasicMaterial({ map: getHazardWarningTexture(), transparent: true, opacity: 0.92, depthWrite: false })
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
        this.disposeObject3D(t.outerMesh);
        this.disposeObject3D(t.fillMesh);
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
        if (t.kind === 'circle') hit = Math.hypot(this.px - t.x, this.pz - t.z) <= t.radius + 0.45;
        else {
          const ex = t.x + Math.cos(t.angle) * t.length;
          const ez = t.z + Math.sin(t.angle) * t.length;
          hit = this.pointToSegmentDist(this.px, this.pz, t.x, t.z, ex, ez) <= t.width * 0.55 + 0.35;
        }
        if (hit) this.damagePlayer(t.timeDamageSec);
        this.scene.remove(t.outerMesh, t.fillMesh);
        this.disposeObject3D(t.outerMesh);
        this.disposeObject3D(t.fillMesh);
        this.telegraphs.splice(i, 1);
      }
    }
  }

  private clearTelegraphsInRadius(cx: number, cz: number, radius: number): void {
    for (let i = this.telegraphs.length - 1; i >= 0; i -= 1) {
      const t = this.telegraphs[i];
      if (Math.hypot(t.x - cx, t.z - cz) <= radius + 2.0) {
        this.scene.remove(t.outerMesh, t.fillMesh);
        this.disposeObject3D(t.outerMesh);
        this.disposeObject3D(t.fillMesh);
        this.telegraphs.splice(i, 1);
      }
    }
  }

  private updatePlayerProjectiles(dt: number): void {
    for (let i = this.playerProjectiles.length - 1; i >= 0; i -= 1) {
      const p = this.playerProjectiles[i];
      if (p.homing) {
        const t = this.findNearestEnemy(p.x, p.z, 13);
        if (t) {
          const desired = Math.atan2(t.z - p.z, t.x - p.x);
          const spd = Math.max(18, Math.hypot(p.vx, p.vz));
          p.vx += (Math.cos(desired) * spd - p.vx) * Math.min(1, dt * 9);
          p.vz += (Math.sin(desired) * spd - p.vz) * Math.min(1, dt * 9);
          p.mesh.rotation.y = Math.PI / 2 - Math.atan2(p.vz, p.vx);
        }
      }
      p.life -= dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      if (p.vy !== 0) {
        p.vy -= 11 * dt;
        p.y = Math.max(1.0, p.y + p.vy * dt);
      }
      p.mesh.position.set(p.x, p.y, p.z);

      if (p.life <= 0 || this.hitsObstacle(p.x, p.z, 0.2)) {
        this.scene.remove(p.mesh);
        this.disposeObject3D(p.mesh);
        this.playerProjectiles.splice(i, 1);
        continue;
      }

      this.damageCratesInRadius(p.x, p.z, 0.6);

      let consumed = false;
      for (const e of [...this.enemies]) {
        if (e.hp <= 0 || p.hitIds.has(e.id)) continue;
        if (Math.hypot(e.x - p.x, e.z - p.z) <= e.radius + p.radius) {
          p.hitIds.add(e.id);
          if (p.aoeRadius > 0) {
            this.spawnRingFx(p.x, p.z, p.color, p.aoeRadius, 0.28);
            for (const o of [...this.enemies]) {
              if (Math.hypot(o.x - p.x, o.z - p.z) <= p.aoeRadius + o.radius) {
                this.applyHitToEnemy(o, p.damage, p.isCrit, 1.8, p.label || '爆裂飛彈!');
              }
            }
          } else {
            this.applyHitToEnemy(e, p.damage, p.isCrit, 1.4, p.label);
          }
          if (!p.pierce) {
            this.scene.remove(p.mesh);
            this.disposeObject3D(p.mesh);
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
    if (affixBleed > 0) e.bleedStacks = Math.min(25, e.bleedStacks + affixBleed);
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

    // Elemental Synergy 1: ❄️ 碎冰爆擊 (Crit or Skill hitting a Chilled target shatters frost for 1.65x burst!)
    let finalDamage = damage;
    let finalLabel = customLabel;
    if (
      e.chillTimer > 0 &&
      (isCrit || Boolean(customLabel)) &&
      !customLabel?.includes('絕對零度') &&
      !customLabel?.includes('碎冰')
    ) {
      finalDamage = Math.round(damage * 1.65);
      e.chillTimer *= 0.4;
      finalLabel = `❄️ 碎冰爆擊 ${(finalDamage * 12).toLocaleString()}!`;
      this.spawnRingFx(e.x, e.z, 0x7dd3fc, 3.1, 0.28);
      this.spawnGroundScar(e.x, e.z, 0x7dd3fc, 2.2);
      soundEngine.play('shatter', 1.25);
    }

    e.hp -= finalDamage;
    e.hitFlash = 0.09;
    e.staggerTilt = 1.0;
    e.rig.materials.forEach((m) => {
      m.emissive.setHex(0xffffff);
      m.emissiveIntensity = 0.9;
    });

    // Increment Combo Counter!
    this.comboCount += 1;
    this.maxCombo = Math.max(this.maxCombo, this.comboCount);
    this.comboResetTimer = 3.5;

    // Boss Phase 2 Enrage Transition at <= 50% HP!
    if (e.kind === 'boss' && !e.bossPhase2 && e.hp > 0 && e.hp <= e.maxHp * 0.5) {
      e.bossPhase2 = true;
      e.speed *= 1.22;
      soundEngine.play('boss');
      this.cameraZoomPunch = Math.max(this.cameraZoomPunch, 0.24);
      this.triggerShake(0.35, 0.48);
      this.spawnSkyBeam(e.x, e.z, 0xf43f5e, 1.8);
      this.spawnRingFx(e.x, e.z, 0xf43f5e, 9.5, 0.52);
      this.spawnGroundScar(e.x, e.z, 0xf43f5e, 5.2);
      e.rig.materials.forEach((m) => {
        m.emissive.setHex(0xe11d48);
        m.emissiveIntensity = 0.55;
      });
      this.showBanner('⚠️ BOSS 二階段狂暴！旋轉十字雷射與 18 連螺旋彈幕啟動！', 2.8);
    }

    if (knockback > 0 && !this.timeStopActive) {
      const ka = Math.atan2(e.z - this.pz, e.x - this.px);
      const resist = e.kind === 'boss' ? 0.16 : e.kind === 'crusher' ? 0.4 : 1.0;
      e.vx += Math.cos(ka) * knockback * 3.4 * resist;
      e.vz += Math.sin(ka) * knockback * 3.4 * resist;
    }

    soundEngine.play('hit', 1 + Math.min(0.45, this.comboCount * 0.015));
    const displayNum = (finalDamage * 12).toLocaleString();
    const txt = finalLabel || (isCrit ? `${displayNum}!` : displayNum);
    this.spawnFloatingText(
      e.x + (Math.random() - 0.5) * 0.7,
      2.3,
      e.z,
      txt,
      finalLabel || isCrit ? '#facc15' : '#ffffff',
      finalLabel || isCrit ? 'crit' : 'normal'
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

    e.slashMarkMesh = null;
    this.scene.remove(e.rig.root);
    this.disposeObject3D(e.rig.root);
    e.hpEl.remove();
    e.tagEl.remove();
    const idx = this.enemies.indexOf(e);
    if (idx !== -1) this.enemies.splice(idx, 1);

    this.kills += 1;
    this.score += Math.round(e.scoreValue * (1 + Math.min(1.5, this.comboCount * 0.02)));
    const recharge = 7 + (this.chipCounts.stop_duration || 0) * 12;
    this.timeStopGauge = Math.min(100, this.timeStopGauge + recharge);

    if (wasBoss || e.kind === 'crusher') this.guard = Math.min(this.maxGuard, this.guard + 1);

    const goldDrop = Math.round(e.goldValue * this.getGoldMultiplier());
    this.spawnPickup(e.x + 0.45, e.z, 'gold', goldDrop);
    this.spawnPickup(e.x - 0.45, e.z, 'xp', e.xpValue);
    if (wasBoss || e.kind === 'crusher' || e.kind === 'goldbot' || Math.random() < 0.65) {
      this.spawnPickup(e.x, e.z - 0.4, 'time', e.timeValue * this.getTimeBonusMultiplier());
    }

    const dropChance = wasBoss
      ? 1.0
      : e.kind === 'crusher' || e.kind === 'goldbot'
        ? 0.35 + this.getTotalLuck() * 0.3
        : 0.09 + this.getTotalLuck() * 0.14;
    if (Math.random() < dropChance && this.groundLoots.length < 5) {
      const slot = (['weapon', 'armor', 'pet'] as GearSlot[])[Math.floor(Math.random() * 3)];
      this.spawnGroundGearLoot(e.x, e.z, rollGearLoot(slot, null, e.zoneLevel, this.zeroDepth, this.getTotalLuck(), wasBoss ? 'epic' : undefined));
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
    const magnetDist = (this.timeStopActive ? 7.8 : 5.4) + petMagnet;

    for (let i = this.pickups.length - 1; i >= 0; i -= 1) {
      const pk = this.pickups[i];
      pk.mesh.rotation.y += dt * 3.8;
      if (!this.timeStopActive) pk.life -= dt;
      if (pk.life <= 0) {
        this.scene.remove(pk.mesh);
        this.disposeObject3D(pk.mesh);
        this.pickups.splice(i, 1);
        continue;
      }

      const d = Math.hypot(this.px - pk.x, this.pz - pk.z);
      if (d < magnetDist) {
        const a = Math.atan2(this.pz - pk.z, this.px - pk.x);
        const pullSpd = this.timeStopActive ? 23 : 17;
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
        this.disposeObject3D(pk.mesh);
        this.pickups.splice(i, 1);
      }
    }
  }

  private gainXp(amount: number): void {
    this.xp += amount;
    if (this.xp >= this.xpNeeded) {
      this.xp -= this.xpNeeded;
      this.level += 1;
      this.xpNeeded = Math.round(this.xpNeeded * 1.28 + 20);
      this.rerollCountThisLevel = 0;
      soundEngine.play('levelUp');
      this.openChipSelection();
    }
  }

  private damagePlayer(timeLossSec: number): void {
    if (this.invulnTimer > 0 || this.timeStopActive) return;
    this.invulnTimer = 1.05;
    this.triggerShake(0.24, 0.34);

    if (this.guard > 0) {
      this.guard -= 1;
      this.shieldFlashTimer = 0.26;
      soundEngine.play('hit', 1.2);
      this.spawnFloatingText(this.px, 2.5, this.pz, '防護盾抵擋!', '#38bdf8', 'crit');
      this.emitHud();
      return;
    }

    const armorReduce = this.equippedArmor ? ARMORS[this.equippedArmor.itemId as ArmorId]?.timeLossReductionSec || 0 : 0;
    const actualLoss = Math.max(1.6, Number((timeLossSec - armorReduce).toFixed(1)));
    this.timeRemaining = Math.max(0, this.timeRemaining - actualLoss);
    this.timeDamageHits += 1;
    soundEngine.play('hurt');
    this.clearEnemyBulletsInRadius(this.px, this.pz, 3.6);
    this.spawnRingFx(this.px, this.pz, 0xf43f5e, 5.5, 0.34);
    this.spawnFloatingText(this.px, 2.6, this.pz, `-${actualLoss.toFixed(1)}s 扣時!`, '#fb7185', 'crit');

    if (this.timeRemaining <= 0) this.finishRun('time_up');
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
        this.disposeObject3D(d.mesh);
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
      if (fx.riseSpeed) fx.mesh.position.y += fx.riseSpeed * dt;
      if (fx.mesh instanceof THREE.Mesh && fx.mesh.material instanceof THREE.Material && 'opacity' in fx.mesh.material) {
        const cap = fx.maxOpacity ?? 0.92;
        (fx.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (fx.life / fx.maxLife) * cap);
      }
      if (fx.life <= 0) {
        this.scene.remove(fx.mesh);
        this.disposeObject3D(fx.mesh);
        this.fxList.splice(i, 1);
      }
    }
  }

  private animateAmbientObjects(dt: number): void {
    const t = performance.now() * 0.003;
    const embers = this.worldGroup?.getObjectByName('ambientEmbers');
    if (embers && !this.timeStopActive) {
      embers.position.y = Math.sin(t * 0.6) * 0.35;
      embers.rotation.y += dt * 0.025;
    }
    for (const c of this.chests) {
      if (c.opened) continue;
      const lid = c.mesh.getObjectByName('chestLid');
      if (lid) lid.position.y = 0.96 + Math.sin(t * 2.2) * 0.05;
    }
    if (this.npcPod && !this.npcPod.rescued) {
      const g = this.npcPod.mesh.getObjectByName('npcGlass') as THREE.Mesh | undefined;
      if (g && g.material instanceof THREE.MeshStandardMaterial) g.material.emissiveIntensity = 0.45 + Math.sin(t * 3) * 0.25;
    }
    if (this.zeroGate) {
      const v = this.zeroGate.mesh.getObjectByName('portalVortex') as THREE.Mesh | undefined;
      if (v && v.material instanceof THREE.MeshBasicMaterial) v.material.opacity = 0.42 + Math.sin(t * 2.5) * 0.16;
    }
    for (const l of this.groundLoots) {
      const cry = l.mesh.getObjectByName('lootCrystal');
      if (cry) {
        cry.rotation.y += dt * 2.5;
        cry.position.y = 0.92 + Math.sin(t * 1.8) * 0.16;
      }
    }
  }

  private spawnGroundScar(x: number, z: number, color: number, radius: number): void {
    const mesh = createGroundScarMesh(color, radius);
    mesh.position.set(x, 0.045, z);
    this.scene.add(mesh);
    this.fxList.push({ mesh, life: 1.85, maxLife: 1.85, maxOpacity: 0.42 });
  }

  private disposeObject3D(obj: THREE.Object3D): void {
    obj.traverse((child) => {
      const renderable = child as THREE.Mesh | THREE.Points | THREE.Line;
      if (renderable.geometry && !renderable.geometry.userData?.shared) {
        renderable.geometry.dispose();
      }
      const mat = renderable.material;
      if (Array.isArray(mat)) {
        for (const m of mat) m.dispose();
      } else if (mat) {
        mat.dispose();
      }
    });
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
    const visible = v.z < 1 && sx > -40 && sx < w + 40 && sy > 122 && sy < h - 160;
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
    this.cameraZoomPunch = Math.max(0, this.cameraZoomPunch - dt * 1.1);
    const aspect = this.camera.aspect;
    const baseZoom = aspect < 0.72 ? 1.44 : aspect < 0.95 ? 1.2 : 0.98;
    const zoom = baseZoom * (1 - this.cameraZoomPunch);
    const dist = 15.8 * zoom;
    const targetX = this.px + dist;
    const targetY = 18.8 * zoom;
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
      const lerp = 1 - Math.exp(-8.5 * dt);
      this.camera.position.x += (targetX + shakeX - this.camera.position.x) * lerp;
      this.camera.position.y += (targetY - this.camera.position.y) * lerp;
      this.camera.position.z += (targetZ + shakeZ - this.camera.position.z) * lerp;
    }
    this.camera.lookAt(this.px, 0.7, this.pz);
  }

  private getMoveInput(): { mx: number; mz: number } {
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
    return { mx: (sx + sy) * 0.7071, mz: (sy - sx) * 0.7071 };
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
    if (this.manualAim) return Math.atan2(this.manualAimWorldZ - this.pz, this.manualAimWorldX - this.px);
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
    return this.avatar.luckBonus + armorLuck + this.getTotalAffix('luckBonus') + this.metaLevels.goldBoostLevel * 0.04;
  }

  private getEffectiveWeaponDamage(): number {
    const metaMult = 1 + this.metaLevels.damageLevel * 0.12;
    const affixDmg = 1 + this.getTotalAffix('damagePct');
    const levelMult = 1 + (this.level - 1) * 0.1;
    return Math.round(this.equippedWeapon.baseValue * metaMult * affixDmg * levelMult);
  }

  private getEffectiveAttackCooldownMs(): number {
    const baseCd = this.equippedWeapon.attackCooldownMs || 300;
    const rapid = Math.pow(0.78, this.chipCounts.rapid_trigger || 0);
    return Math.max(100, Math.round(baseCd * rapid));
  }

  private getGoldMultiplier(): number {
    const petGold = this.equippedPet ? (PETS[this.equippedPet.itemId as PetId]?.goldBonusPct || 0) / 100 : 0;
    return this.avatar.goldMult + petGold + this.metaLevels.goldBoostLevel * 0.15 + this.getTotalAffix('goldBonusPct');
  }

  private getTimeBonusMultiplier(): number {
    return 1 + (this.chipCounts.rapid_trigger || 0) * 0.2 + this.getTotalAffix('timeDropPct');
  }

  private getComboRank(hits: number): string {
    if (hits >= 50) return 'ZERO';
    if (hits >= 35) return 'SS';
    if (hits >= 22) return 'S';
    if (hits >= 14) return 'A';
    if (hits >= 8) return 'B';
    if (hits >= 4) return 'C';
    return 'D';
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
      e.slashMarkMesh = null;
      this.scene.remove(e.rig.root);
      this.disposeObject3D(e.rig.root);
      e.hpEl.remove();
      e.tagEl.remove();
    }
    for (const b of this.enemyBullets) {
      this.scene.remove(b.mesh);
      this.disposeObject3D(b.mesh);
    }
    for (const t of this.telegraphs) {
      this.scene.remove(t.outerMesh, t.fillMesh);
      this.disposeObject3D(t.outerMesh);
      this.disposeObject3D(t.fillMesh);
    }
    for (const p of this.playerProjectiles) {
      this.scene.remove(p.mesh);
      this.disposeObject3D(p.mesh);
    }
    for (const f of this.fallingStrikes) {
      this.scene.remove(f.mesh);
      this.disposeObject3D(f.mesh);
    }
    for (const bh of this.blackHoles) {
      this.scene.remove(bh.mesh);
      this.disposeObject3D(bh.mesh);
    }
    for (const cl of this.clones) {
      this.scene.remove(cl.mesh);
      this.disposeObject3D(cl.mesh);
    }
    for (const cr of this.crates) {
      this.scene.remove(cr.mesh);
      this.disposeObject3D(cr.mesh);
    }
    for (const c of this.chests) {
      if (!c.opened) {
        this.scene.remove(c.mesh);
        this.disposeObject3D(c.mesh);
      }
      c.labelEl.remove();
    }
    if (this.npcPod) {
      this.scene.remove(this.npcPod.mesh);
      this.disposeObject3D(this.npcPod.mesh);
      this.npcPod.labelEl.remove();
      this.npcPod = null;
    }
    if (this.zeroGate) {
      this.scene.remove(this.zeroGate.mesh);
      this.disposeObject3D(this.zeroGate.mesh);
      this.zeroGate.labelEl.remove();
      this.zeroGate = null;
    }
    for (const l of this.groundLoots) {
      this.scene.remove(l.mesh);
      this.disposeObject3D(l.mesh);
      l.labelEl.remove();
    }
    for (const pk of this.pickups) {
      this.scene.remove(pk.mesh);
      this.disposeObject3D(pk.mesh);
    }
    for (const d of this.debris) {
      this.scene.remove(d.mesh);
      this.disposeObject3D(d.mesh);
    }
    for (const fx of this.fxList) {
      this.scene.remove(fx.mesh);
      this.disposeObject3D(fx.mesh);
    }
    for (const ft of this.floatingTexts) ft.el.remove();

    this.enemies = [];
    this.enemyBullets = [];
    this.telegraphs = [];
    this.playerProjectiles = [];
    this.fallingStrikes = [];
    this.blackHoles = [];
    this.clones = [];
    this.crates = [];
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
    soundEngine.setBossMusic(Boolean(bossNearby));
    const nearZeroGate = Boolean(
      this.zeroGate && Math.hypot(this.px - this.zeroGate.x, this.pz - this.zeroGate.z) <= 4.2
    );

    const activeSkills: ActiveSkillBadge[] = Object.entries(this.chipCounts)
      .map(([id, lv]) => {
        const spec = TECH_CHIPS.find((c) => c.id === id);
        return { id, icon: spec?.icon || '✦', name: spec?.name || id, level: lv };
      })
      .slice(0, 6);

    const bossTitleBase =
      this.zeroDepth > 0 ? `ZERO ${this.zeroDepth} 層 BOSS・零秒審判機` : 'LV.10 BOSS・零秒審判機';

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
      comboCount: this.comboCount,
      comboRank: this.getComboRank(this.comboCount),
      timeStopActive: this.timeStopActive,
      timeStopGauge: this.timeStopGauge,
      unfreezeChargePct: Math.round(this.unfreezeCharge),
      dashCdRatio: this.timeStopActive ? 0 : Math.max(0, this.dashCooldown),
      skill1CdSec: this.skill1Cd,
      skill2CdSec: this.skill2Cd,
      skill3CdSec: this.skill3Cd,
      manualAim: this.manualAim,
      equippedWeapon: this.equippedWeapon,
      equippedArmor: this.equippedArmor,
      equippedPet: this.equippedPet,
      activeSkills,
      npcRescued: this.npcRescued,
      frozenCount: this.frozenCount,
      bossName: bossNearby ? (bossNearby.bossPhase2 ? `🔥 二階段狂暴・${bossTitleBase}` : bossTitleBase) : null,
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
    soundEngine.stopBgm();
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
      maxCombo: this.maxCombo,
      reason,
    };
    this.callbacks.onRunOver(summary);
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    soundEngine.stopBgm();
    this.clearWorldEntities();
    this.renderer.dispose();
  }
}
