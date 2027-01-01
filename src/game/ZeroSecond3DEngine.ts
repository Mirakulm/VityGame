import * as THREE from 'three';
import {
  type ArmorId,
  type AvatarId,
  type AvatarSpec,
  type BossArchetypeId,
  type DailyChallengeSpec,
  type DungeonEventKind,
  type DungeonEventPrompt,
  type EnemyKind,
  type GearItem,
  type GearSlot,
  type PetId,
  type PlayerProfile,
  type PlayerVault,
  type RunSummary,
  type SkinId,
  type SlashVfxId,
  type SuperEvolutionId,
  type SuperEvolutionSpec,
  type TechChipSpec,
  type WeaponId,
  ARMORS,
  BOSS_SPECS,
  PETS,
  SUPER_EVOLUTIONS,
  TECH_CHIPS,
  WEAPONS,
  findNewlyAwakenedEvolution,
  getAvatarById,
  getEvolutionById,
  getSlashVfxById,
  rollGearLoot,
} from '../data/gameData';
import { soundEngine } from '../audio/soundEngine';
import {
  generateProceduralDungeon,
  type ProceduralDungeonPlan,
  type ProceduralRoom,
  type RoomRole,
} from './DungeonGenerator';
import {
  type ArticulatedHeroRig,
  type BossBarrierInstance,
  type PillarObstacle,
  type VoxelEnemyRig,
  type WalkableRect,
  attachArmorToHeroRig,
  attachWeaponToHeroRig,
  createAegisShieldMesh,
  createBlackHoleMesh,
  createBreakableCrateMesh,
  createEnemyVoxelRig,
  createEventShrineMesh,
  createGroundScarMesh,
  createHeroAfterimageMesh,
  createHeroVoxelRig,
  createLootBeam,
  createMeteorMesh,
  createMissileMesh,
  createNpcCryoPod,
  createPetVoxelMesh,
  createPhantomSwordMesh,
  createProceduralDungeonWorld,
  createRicochetCoinMesh,
  createSecurityNodeMesh,
  createSlashMarkMesh,
  createStasisAnchorMesh,
  createTreasureChestMesh,
  createZeroWarpGate,
  getAnimeSlashTexture,
  getHazardWarningTexture,
} from './VoxelFactory';

export interface RunOptions {
  dailySpec?: DailyChallengeSpec | null;
  skinId?: SkinId;
  vfxId?: SlashVfxId;
  vipPrivilege?: boolean;
  codexDmgBonusPct?: number;
  codexLuckBonusPct?: number;
}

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
  currentRoomId: string;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  rooms: {
    id: string;
    cx: number;
    cz: number;
    halfW: number;
    halfD: number;
    role: RoomRole;
    accentHex: string;
  }[];
  bridges: { cx: number; cz: number; w: number; d: number; locked: boolean }[];
  nodes: { x: number; z: number }[];
  events: { x: number; z: number; kind: DungeonEventKind }[];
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
  isEvolution?: boolean;
}

export interface EquipmentSnapshot {
  weapon: GearItem;
  armor: GearItem | null;
  pet: GearItem | null;
  npcRescued: boolean;
  frozenCount: number;
  cryoCap: number;
  avatarName: string;
  classMechanicName: string;
  classMechanicDesc: string;
  stats: {
    effectiveDamage: number;
    attacksPerSec: string;
    critPct: number;
    moveSpeed: string;
    maxGuard: number;
    luckPct: number;
    goldMult: string;
    unfreezeBonusPct: number;
  };
  activeSynergies: string[];
}

export interface HudSnapshot {
  timeRemaining: number;
  maxTime: number;
  guard: number;
  maxGuard: number;
  biomeName: string;
  zoneName: string;
  zoneShort: string;
  zoneLevel: number;
  zeroDepth: number;
  nodesRemaining: number;
  nodesTotal: number;
  bossLocked: boolean;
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
  classGaugeLabel: string;
  classGaugeValue: number;
  classGaugeMax: number;
  classGaugeReady: boolean;
  classBonusText: string | null;
  equippedWeapon: GearItem;
  equippedArmor: GearItem | null;
  equippedPet: GearItem | null;
  activeSkills: ActiveSkillBadge[];
  npcRescued: boolean;
  frozenCount: number;
  cryoCap: number;
  freeRerollsLeft: number;
  isDailyMode: boolean;
  dailyLabel: string | null;
  activeTrialText: string | null;
  bossName: string | null;
  bossHpRatio: number;
  bossBreakRatio: number;
  bossBroken: boolean;
  bannerText: string | null;
  nearZeroGate: boolean;
  minimap: MinimapData;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onCutIn: (event: CutInEvent) => void;
  onLevelUpChoices: (choices: TechChipSpec[], rerollCost: number, currentGold: number, freeRerollsLeft: number) => void;
  onGearLootPrompt: (
    dropped: GearItem,
    current: GearItem | null,
    salvageGold: number,
    npcRescued: boolean,
    frozenCount: number,
    cryoCap: number
  ) => void;
  onEventPrompt: (prompt: DungeonEventPrompt) => void;
  onEvolutionAwakened: (evo: SuperEvolutionSpec) => void;
  onBossDefeated: (bossId: BossArchetypeId) => void;
  onMiracleRevivePrompt: (bossHpRemainingPct: number | null, vipFree: boolean) => void;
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
  kind: EnemyKind;
  bossId: BossArchetypeId;
  roomId: string;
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
  hasFrontShield: boolean;
  frontShieldBroken: boolean;
  breakValue: number; // 0..100 for Boss Stagger / Break!
  brokenTimer: number;
  stunTimer: number;
  trojanStacks: number; // Neon Hacker class mechanic!
  slashMarks: number;
  slashMarkMesh: THREE.Group | null;
  markCooldown: number;
  bleedStacks: number;
  bleedTimer: number;
  chillTimer: number;
  leechTetherTimer: number;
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

interface SecurityNode3D {
  id: number;
  roomId: string;
  mesh: THREE.Group;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  labelEl: HTMLDivElement;
  hpEl: HTMLDivElement;
}

interface StasisAnchor3D {
  mesh: THREE.Group;
  x: number;
  z: number;
  life: number;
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
  ignoreShield?: boolean;
  breakPower?: number;
  isActiveSkill?: boolean;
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
  isActiveSkill?: boolean;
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

interface DamageOptions {
  isCrit?: boolean;
  knockback?: number;
  label?: string;
  ignoreShield?: boolean;
  breakPower?: number;
  isPassiveChip?: boolean;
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

  private dungeonPlan: ProceduralDungeonPlan;
  private currentRoom: ProceduralRoom;
  private worldGroup: THREE.Group | null = null;
  private walkableRects: WalkableRect[] = [];
  private obstacles: PillarObstacle[] = [];
  private bossBarriers: BossBarrierInstance[] = [];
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
  private px = 3.2;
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

  // Pure Time-Is-Health + Guard + Perfect Dodge
  private guard = 3;
  private maxGuard = 3;
  private shieldFlashTimer = 0;
  private invulnTimer = 0;
  private dashTimer = 0;
  private dashCooldown = 0;
  private dashMaxCooldown = 1.1;
  private dashDirX = -0.707;
  private dashDirZ = -0.707;
  private afterimageTimer = 0;
  private perfectDodgeCooldown = 0;

  // 4 Distinct Class Mechanic States!
  private stasisAnchors: StasisAnchor3D[] = []; // Chrono: up to 3 stasis nodes
  private sakuraFocus = 0; // Sakura: 0..5 Iaido Focus stacks
  private sakuraParryTimer = 0; // Sakura Skill 2 parry window
  private gildedAmmo = 6; // Gilded: 6-chamber revolver cylinder
  private gildedReloadTimer = 0;
  private gildedOverclockTimer = 0; // Tactical reload fire-rate surge!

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
  private lightningTimer = 1.5;
  private missileTimer = 1.9;
  private blackHoleTimer = 3.5;
  private meteorTimer = 2.4;
  private cryoNovaTimer = 2.4;
  private midasLaserTimer = 2.6;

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

  // Floor & progression
  private highestZoneLevelReached = 1;
  private zeroDepth = 0;
  private zoneRespawnTimer = 0;
  private nodesTotal = 2;
  private bossUnlocked = false;

  private kills = 0;
  private gold = 0;
  private score = 0;
  private level = 1;
  private xp = 0;
  private xpNeeded = 30;
  private collectedChips: string[] = [];
  private chipCounts: Record<string, number> = {};
  private rerollCountThisLevel = 0;
  private pendingLootItem: GearItem | null = null;
  private pendingLootGround: GroundLoot3D | null = null;

  // v8.0 Retention, Evolution, Events, Daily Seed, Skin/VFX & VIP state
  private dailySpec: DailyChallengeSpec | null = null;
  private activeSkinId: SkinId = 'default';
  private activeVfxColor: number | null = null;
  private vipPrivilege = false;
  private cryoCap = 12;
  private freeRerollsLeft = 0;
  private codexDmgBonusPct = 0;
  private codexLuckBonusPct = 0;
  private awakenedEvolutions = new Set<SuperEvolutionId>();
  private defeatedBosses = new Set<BossArchetypeId>();
  private miracleReviveUsed = false;
  private evoPulseTimer = 1.9;
  private bonusGuardFromMarket = 0;
  private eventShrines: {
    id: string;
    kind: DungeonEventKind;
    roomId: string;
    zoneLevel: number;
    x: number;
    z: number;
    mesh: THREE.Group;
    labelEl: HTMLDivElement;
    used: boolean;
  }[] = [];
  private pendingEventShrine: {
    id: string;
    kind: DungeonEventKind;
    roomId: string;
    zoneLevel: number;
    x: number;
    z: number;
    mesh: THREE.Group;
    labelEl: HTMLDivElement;
    used: boolean;
  } | null = null;
  private activeTrial: {
    remainingSec: number;
    killsNeeded: number;
    killsDone: number;
    zoneLevel: number;
  } | null = null;

  // World entities
  private enemies: EnemyEntity[] = [];
  private securityNodes: SecurityNode3D[] = [];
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

    this.dungeonPlan = generateProceduralDungeon(0);
    this.currentRoom = this.dungeonPlan.startRoom;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.dungeonPlan.biome.bgHex);
    this.scene.fog = new THREE.Fog(this.dungeonPlan.biome.fogHex, 36, 84);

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

    this.hemiLight = new THREE.HemisphereLight(
      this.dungeonPlan.biome.hemiSky,
      this.dungeonPlan.biome.hemiGround,
      1.44
    );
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

    this.heroLight = new THREE.PointLight(0x22d3ee, 2.5, 16);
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

    const preview = createProceduralDungeonWorld(this.dungeonPlan);
    this.worldGroup = preview.group;
    this.walkableRects = preview.walkableRects;
    this.obstacles = preview.obstacles;
    this.bossBarriers = preview.bossBarriers;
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
      this.showBanner('已切換「手動瞄準」（點擊／滑鼠指向精準弱點鎖定）', 1.6);
    } else {
      this.showBanner('已切換「自動索敵」', 1.2);
    }
    this.emitHud();
  }

  public syncVaultSnapshot(vault: PlayerVault): void {
    this.npcRescued = vault.npcRescued;
    this.frozenCount = vault.frozenGear.length;
  }

  // ==================== IN-RUN EQUIPMENT INSPECTION & DIRECT FREEZE ====================
  public getEquipmentSnapshot(): EquipmentSnapshot {
    const activeSynergies: string[] = [];
    this.awakenedEvolutions.forEach((evoId) => {
      const evo = getEvolutionById(evoId);
      if (evo) activeSynergies.push(`★ 超武覺醒：${evo.icon} ${evo.name}（${evo.description}）`);
    });
    if ((this.chipCounts.cryo_nova || 0) > 0) activeSynergies.push('❄️ 碎冰爆擊（冰緩目標受暴擊／技能觸發 1.65× 爆破）');
    if ((this.chipCounts.black_hole || 0) > 0 && (this.chipCounts.orbital_lightning || 0) > 0) {
      activeSynergies.push('⚡ 磁暴黑洞（黑洞吸怪同步引動紫金天雷連鎖）');
    }
    if ((this.chipCounts.phantom_swords || 0) >= 4) {
      activeSynergies.push('🔥 萬劍覺醒（LV.4+ 金紅巨劍陣＋追蹤貫穿劍雨）');
    }

    const rapidSpd = 1 + (this.chipCounts.rapid_trigger || 0) * 0.1;
    const speedVal = this.avatar.moveSpeed * (1 + this.getTotalAffix('moveSpeedPct')) * rapidSpd;

    return {
      weapon: this.equippedWeapon,
      armor: this.equippedArmor,
      pet: this.equippedPet,
      npcRescued: this.npcRescued,
      frozenCount: this.frozenCount,
      cryoCap: this.cryoCap,
      avatarName: this.avatar.name,
      classMechanicName: this.avatar.classMechanicName,
      classMechanicDesc: this.avatar.classMechanicDesc,
      stats: {
        effectiveDamage: this.getEffectiveWeaponDamage(),
        attacksPerSec: (1000 / this.getEffectiveAttackCooldownMs()).toFixed(1),
        critPct: Math.round((0.16 + this.getTotalAffix('critPct')) * 100),
        moveSpeed: speedVal.toFixed(1),
        maxGuard: this.maxGuard,
        luckPct: Math.round(this.getTotalLuck() * 100),
        goldMult: `${this.getGoldMultiplier().toFixed(2)}×`,
        unfreezeBonusPct: Math.round((this.getTotalAffix('unfreezeBurstPct') + (this.chipCounts.stop_duration || 0) * 0.4) * 100),
      },
      activeSynergies,
    };
  }

  public freezeEquippedSlot(slot: GearSlot): { ok: boolean; message: string } {
    const item = slot === 'weapon' ? this.equippedWeapon : slot === 'armor' ? this.equippedArmor : this.equippedPet;
    if (!item) return { ok: false, message: '該欄位尚未裝備任何物品。' };
    if (item.isPermanent) return { ok: false, message: '這件裝備已經是永久裝備囉！' };
    if (!this.npcRescued) {
      return { ok: false, message: '請先解救地城中的「冷凍師・諾娃」解鎖冷凍存倉！' };
    }
    if (this.frozenCount >= this.cryoCap) {
      return { ok: false, message: `基地冷凍倉庫已滿（${this.cryoCap}/${this.cryoCap}）！` };
    }
    this.frozenCount += 1;
    this.callbacks.onGearFrozen({ ...item });
    soundEngine.play('levelUp');
    this.emitHud();
    return { ok: true, message: `❄️ 已將「${item.name}」冷凍備份回基地倉庫！` };
  }

  // ==================== START RUN & PROCEDURAL FLOOR GENERATION ====================
  public startNewRun(
    avatarId: AvatarId,
    profile: PlayerProfile | null,
    vault: PlayerVault,
    opts: RunOptions = {}
  ): void {
    this.avatar = getAvatarById(avatarId);
    this.metaLevels = {
      maxTimeLevel: profile?.maxTimeLevel || 0,
      damageLevel: profile?.damageLevel || 0,
      stopGaugeLevel: profile?.stopGaugeLevel || 0,
      goldBoostLevel: profile?.goldBoostLevel || 0,
    };

    // Apply v8.0 RunOptions (Daily Challenge Seed, 3D Skin, Slash VFX, VIP Privilege, Codex Mastery)
    this.dailySpec = opts.dailySpec || null;
    this.activeSkinId = opts.skinId || 'default';
    const vfxSpec = getSlashVfxById(opts.vfxId || 'default');
    this.activeVfxColor = vfxSpec.colorNum;
    this.vipPrivilege = Boolean(opts.vipPrivilege);
    this.cryoCap = this.vipPrivilege ? 36 : 12;
    this.freeRerollsLeft = this.vipPrivilege ? 2 : 0;
    this.codexDmgBonusPct = opts.codexDmgBonusPct || 0;
    this.codexLuckBonusPct = opts.codexLuckBonusPct || 0;
    this.awakenedEvolutions = new Set();
    this.defeatedBosses = new Set();
    this.miracleReviveUsed = false;
    this.evoPulseTimer = 1.9;
    this.bonusGuardFromMarket = 0;
    this.activeTrial = null;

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
    this.perfectDodgeCooldown = 0;
    this.sakuraFocus = 0;
    this.sakuraParryTimer = 0;
    this.gildedAmmo = 6;
    this.gildedReloadTimer = 0;
    this.gildedOverclockTimer = 0;
    this.invulnTimer = 0.9;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.dashMaxCooldown = this.avatar.id === 'sakura' ? 0.9 : 1.12;
    this.skill1Cd = 0;
    this.skill2Cd = 0;
    this.skill3Cd = 0;
    this.heroAnim = 'none';
    this.heroAnimTimer = 0;

    const dailyAdjust = this.dailySpec ? this.dailySpec.startTimeAdjust : 0;
    this.maxTime = Math.max(22.0, 32.0 + this.metaLevels.maxTimeLevel * 2.0 + dailyAdjust);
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
    this.xpNeeded = 30;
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
      this.equippedPet ? (this.equippedPet.itemId as PetId) : null,
      this.equippedArmor ? (this.equippedArmor.itemId as ArmorId) : null,
      this.equippedArmor ? this.equippedArmor.rarityColorNum : 0x38bdf8,
      this.activeSkinId
    );
    this.scene.add(this.heroRig.root);
    this.heroLight.color.setHex(this.activeVfxColor ?? this.avatar.accentColor);

    this.isPlaying = true;
    this.isPaused = false;
    this.modalLock = false;

    soundEngine.startBgm();
    soundEngine.setTimeStopAudio(false);
    soundEngine.setBossMusic(false);

    this.loadProceduralFloor(0);
    if (this.dailySpec) {
      this.showBanner(
        `📅 每日同種子挑戰【${this.dailySpec.mutatorIcon} ${this.dailySpec.mutatorName}】！破壞 2 節點挑戰【${this.dungeonPlan.bossSpec.name}】`,
        3.6
      );
    } else {
      this.showBanner(
        `🎲 隨機迷宮「${this.dungeonPlan.biome.name}」生成！探索事件祭壇並破壞 2 座防禦節點解鎖【${this.dungeonPlan.bossSpec.name}】`,
        3.2
      );
    }
    this.emitHud();
  }

  private getTimeHardCap(): number {
    return 62.0 + this.metaLevels.maxTimeLevel * 2.5;
  }

  private addTime(sec: number): void {
    this.timeRemaining = Math.min(this.getTimeHardCap(), this.timeRemaining + sec);
  }

  private loadProceduralFloor(depth: number): void {
    this.clearWorldEntities();
    this.zeroDepth = depth;
    this.timeStopActive = false;
    this.unfreezeCharge = 0;
    this.bossUnlocked = false;
    this.activeTrial = null;
    soundEngine.setTimeStopAudio(false);

    // Generate brand-new randomized dungeon topology (or deterministic Daily Global Seed!)
    const seedOverride = this.dailySpec
      ? ((this.dailySpec.seed ^ ((depth + 1) * 0x9e3779b1)) >>> 0)
      : undefined;
    this.dungeonPlan = generateProceduralDungeon(depth, seedOverride);
    this.currentRoom = this.dungeonPlan.startRoom;

    if (this.worldGroup) {
      this.scene.remove(this.worldGroup);
      this.disposeObject3D(this.worldGroup);
    }
    const built = createProceduralDungeonWorld(this.dungeonPlan);
    this.worldGroup = built.group;
    this.walkableRects = built.walkableRects;
    this.obstacles = built.obstacles;
    this.bossBarriers = built.bossBarriers;
    this.scene.add(this.worldGroup);
    this.applyChronoLighting(false);

    this.px = this.dungeonPlan.startRoom.cx + 3.2;
    this.pz = this.dungeonPlan.startRoom.cz + 4.2;
    this.facing = -Math.PI * 0.75;
    this.visualYaw = Math.PI / 2 - this.facing;
    this.invulnTimer = 1.0;
    if (this.heroRig) {
      this.heroRig.root.position.set(this.px, 0, this.pz);
      this.heroRig.bodyYaw.rotation.y = this.visualYaw;
    }
    this.updateCamera(0.016, true);

    // Populate procedural rooms: enemies, security nodes, chests, crates, event shrines, NPC Nova
    this.nodesTotal = 0;
    for (const room of this.dungeonPlan.rooms) {
      for (const sp of room.spawns) {
        this.spawnEnemyInRoom(sp.kind, room.id, room.zoneLevel, sp.x, sp.z);
      }
      for (const ch of room.chests) {
        const mesh = createTreasureChestMesh(ch.tier);
        mesh.position.set(ch.x, 0, ch.z);
        this.scene.add(mesh);
        const labelEl = document.createElement('div');
        labelEl.className = `world-loot-tag chest-${ch.tier}`;
        labelEl.textContent = ch.label;
        this.overlayLayer.appendChild(labelEl);
        this.chests.push({
          id: ch.id,
          zoneLevel: room.zoneLevel,
          tier: ch.tier,
          slotBias: ch.slotBias,
          mesh,
          x: ch.x,
          z: ch.z,
          opened: false,
          labelEl,
        });
      }
      for (const cr of room.crates) {
        const mesh = createBreakableCrateMesh();
        mesh.position.set(cr.x, 0, cr.z);
        this.scene.add(mesh);
        this.crates.push({ mesh, x: cr.x, z: cr.z, hp: 2 });
      }
      if (room.nodePos) {
        this.spawnSecurityNode(room.id, room.nodePos.x, room.nodePos.z, room.zoneLevel);
        this.nodesTotal += 1;
      }
      if (room.eventShrine) {
        const ev = room.eventShrine;
        const mesh = createEventShrineMesh(ev.kind);
        mesh.position.set(ev.x, 0, ev.z);
        this.scene.add(mesh);
        const labelEl = document.createElement('div');
        labelEl.className = `world-event-tag ev-${ev.kind}`;
        labelEl.textContent = ev.label;
        this.overlayLayer.appendChild(labelEl);
        this.eventShrines.push({
          id: ev.id,
          kind: ev.kind,
          roomId: room.id,
          zoneLevel: room.zoneLevel,
          x: ev.x,
          z: ev.z,
          mesh,
          labelEl,
          used: false,
        });
      }
    }

    if (this.nodesTotal === 0) this.unlockBossSanctum();
    if (!this.npcRescued) {
      const nr = this.dungeonPlan.npcRoom;
      this.spawnNpcCryoPod(nr.cx + 4.4, nr.cz + 4.4);
    }
  }

  private spawnSecurityNode(roomId: string, x: number, z: number, zoneLevel: number): void {
    const mesh = createSecurityNodeMesh(0xfb923c);
    mesh.position.set(x, 0, z);
    this.scene.add(mesh);

    const maxHp = Math.round(280 * (1 + (zoneLevel - 1) * 0.28) * Math.pow(1.32, this.zeroDepth));
    const labelEl = document.createElement('div');
    labelEl.className = 'world-node-tag';
    labelEl.textContent = '🔶 防禦節點（破壞解鎖 BOSS 房）';
    this.overlayLayer.appendChild(labelEl);

    const hpEl = document.createElement('div');
    hpEl.className = 'enemy-hp-mini node-hp';
    hpEl.innerHTML = '<div class="enemy-hp-fill"></div>';
    this.overlayLayer.appendChild(hpEl);

    this.securityNodes.push({
      id: this.nextEntityId++,
      roomId,
      mesh,
      x,
      z,
      hp: maxHp,
      maxHp,
      destroyed: false,
      labelEl,
      hpEl,
    });
  }

  private damageSecurityNodesInRadius(x: number, z: number, radius: number, damage: number): void {
    for (const node of this.securityNodes) {
      if (node.destroyed) continue;
      if (Math.hypot(node.x - x, node.z - z) <= radius + 1.35) {
        node.hp -= damage;
        soundEngine.play('hit', 1.15);
        this.spawnFloatingText(node.x, 2.6, node.z, `節點 -${(damage * 10).toLocaleString()}`, '#fb923c', 'crit');
        if (node.hp <= 0) {
          this.destroySecurityNode(node);
        }
      }
    }
  }

  private destroySecurityNode(node: SecurityNode3D): void {
    if (node.destroyed) return;
    node.destroyed = true;
    soundEngine.play('revive');
    this.scene.remove(node.mesh);
    this.disposeObject3D(node.mesh);
    node.labelEl.remove();
    node.hpEl.remove();

    this.spawnRingFx(node.x, node.z, 0xfb923c, 7.5, 0.5);
    this.spawnGroundScar(node.x, node.z, 0xfb923c, 4.0);
    this.triggerShake(0.24, 0.34);

    const timeGain = 6.5 * this.getTimeBonusMultiplier();
    this.addTime(timeGain);
    this.guard = Math.min(this.maxGuard, this.guard + 1);
    this.spawnPickup(node.x + 0.5, node.z, 'gold', Math.round(45 * this.getGoldMultiplier()));
    this.spawnPickup(node.x - 0.5, node.z, 'xp', 55);
    this.spawnFloatingText(node.x, 3.0, node.z, `節點瓦解 +${timeGain.toFixed(1)}s!`, '#34d399', 'time');

    // Drop a guaranteed Rare+ gear item!
    const slot = (['weapon', 'armor', 'pet'] as GearSlot[])[Math.floor(Math.random() * 3)];
    this.spawnGroundGearLoot(
      node.x,
      node.z,
      rollGearLoot(slot, null, this.currentRoom.zoneLevel + 1, this.zeroDepth, this.getTotalLuck(), 'rare')
    );

    const left = this.securityNodes.filter((n) => !n.destroyed).length;
    if (left === 0) {
      this.unlockBossSanctum();
    } else {
      this.showBanner(`🔶 防禦節點已破壞！剩餘 ${left} 座節點即可解封 BOSS 聖殿！`, 2.6);
    }
    this.emitHud();
  }

  private unlockBossSanctum(): void {
    if (this.bossUnlocked) return;
    this.bossUnlocked = true;
    for (const br of this.bossBarriers) {
      this.worldGroup?.remove(br.mesh);
      this.disposeObject3D(br.mesh);
      const oIdx = this.obstacles.indexOf(br.obstacle);
      if (oIdx !== -1) this.obstacles.splice(oIdx, 1);
    }
    this.bossBarriers = [];
    soundEngine.play('boss');
    this.showBanner(`🔓 能量封鎖已解除！沿紅色箭頭前往挑戰【${this.dungeonPlan.bossSpec.name}】！`, 3.2);
  }

  private spawnNpcCryoPod(x: number, z: number): void {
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
    const br = this.dungeonPlan.bossRoom;
    const x = br.cx;
    const z = br.cz - br.halfD + 2.4;
    const mesh = createZeroWarpGate();
    mesh.position.set(x, 0, z);
    this.scene.add(mesh);
    const labelEl = document.createElement('button');
    labelEl.type = 'button';
    labelEl.className = 'world-portal-tag';
    labelEl.style.borderColor = '#e879f9';
    labelEl.innerHTML = `<span style="color:#e879f9">🌌 躍遷 ZERO 第 ${this.zeroDepth + 1} 層</span><small>全新隨機迷宮・新場景與輪換 BOSS</small>`;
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
    this.addTime(14.0);
    this.loadProceduralFloor(nextDepth);
    this.rebuildOrbitModules();
    this.showBanner(
      `🌌 ZERO 第 ${nextDepth} 層「${this.dungeonPlan.biome.name}」｜BOSS：${this.dungeonPlan.bossSpec.name}`,
      3.0
    );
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

  // ==================== TIME STOP, STASIS ANCHORS & UNFREEZE BURST ====================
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
    this.spawnRingFx(this.px, this.pz, 0xfacc15, 14, 0.44);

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
    const hint =
      this.avatar.id === 'chrono'
        ? '⏸ TIME FROZEN — 衝刺布下「靜止奇點」，解凍反噬全場彈幕！'
        : '⏸ TIME FROZEN — 零耗繞背刻「時停斬痕」破盾，解凍同步引爆！';
    this.showBanner(hint, 2.0);
    this.emitHud();
  }

  private endTimeStop(): void {
    if (!this.timeStopActive) return;
    this.timeStopActive = false;
    soundEngine.play('timeResume');
    soundEngine.setTimeStopAudio(false);
    this.applyChronoLighting(false);

    for (const e of this.enemies) {
      e.rig.backstabArc.visible = e.hasFrontShield && !e.frontShieldBroken;
      e.rig.materials.forEach((m, idx) => {
        m.color.setHex(e.rig.baseColors[idx]);
        m.emissive.setHex(e.bossPhase2 ? 0xe11d48 : 0x000000);
        m.emissiveIntensity = e.bossPhase2 ? 0.5 : 0;
      });
    }
    for (const b of this.enemyBullets) {
      (b.mesh.material as THREE.MeshBasicMaterial).color.setHex(0xfb7185);
    }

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

    const chargeMult = 1 + (this.unfreezeCharge / 100) * 0.85;
    const stopChip = this.chipCounts.stop_duration || 0;
    const gearBurstBonus = this.getTotalAffix('unfreezeBurstPct');
    const burstScale = chargeMult * (1 + stopChip * 0.35 + gearBurstBonus);
    const baseDmg = this.getEffectiveWeaponDamage();

    this.executeAvatarUnfreezeBurst(burstScale, baseDmg);

    // Detonate all Time-Stop Delayed Slash Marks simultaneously (pierces shields + builds heavy Boss Break!)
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
          const detDmg = Math.round(baseDmg * 1.55 * marks * burstScale);
          const ang = Math.atan2(e.z - this.pz, e.x - this.px);
          this.spawnAnimeSlashFx(e.x, e.z, ang, this.avatar.accentColor, 5.0 + marks * 0.65);
          this.spawnGroundScar(e.x, e.z, this.avatar.accentColor, 2.0 + marks * 0.3);
          this.damageEnemy(e, detDmg, {
            isCrit: true,
            knockback: 3.4,
            label: `斬痕引爆 ×${marks}!`,
            ignoreShield: true,
            breakPower: 12 * marks,
          });
        }
      }
    }
    if (detonatedAny) {
      soundEngine.play('slash', 1.35);
      this.cameraZoomPunch = Math.max(this.cameraZoomPunch, 0.24);
    }

    this.unfreezeCharge = 0;
    this.emitHud();
  }

  private reflectBulletsIntoCounterBolts(cx: number, cz: number, radius: number, damage: number): number {
    let reflected = 0;
    for (let i = this.enemyBullets.length - 1; i >= 0; i -= 1) {
      const b = this.enemyBullets[i];
      if (Math.hypot(b.x - cx, b.z - cz) <= radius) {
        reflected += 1;
        const t = this.findNearestEnemy(b.x, b.z, 18);
        const ang = t ? Math.atan2(t.z - b.z, t.x - b.x) : Math.atan2(-b.vz, -b.vx);
        this.spawnPlayerBulletAt(b.x, b.z, ang, damage, 26, 0x22d3ee, true, false, true, 0, true, 8, '彈幕反噬!');
        this.scene.remove(b.mesh);
        this.disposeObject3D(b.mesh);
        this.enemyBullets.splice(i, 1);
      }
    }
    return reflected;
  }

  private executeAvatarUnfreezeBurst(burstScale: number, baseDmg: number): void {
    soundEngine.play('heavySlam');
    this.cameraZoomPunch = Math.max(this.cameraZoomPunch, 0.22);
    this.spawnGroundScar(this.px, this.pz, this.avatar.accentColor, 4.0);

    const nearest = this.findNearestEnemy(this.px, this.pz, 14);
    if (nearest) this.facing = Math.atan2(nearest.z - this.pz, nearest.x - this.px);

    if (this.avatar.id === 'chrono') {
      // Chrono Class Signature: Detonate all Stasis Anchors + Reflect ALL nearby frozen bullets back at enemies!
      this.playHeroAnim('leap_slam', 0.5);
      const range = 8.6;
      this.spawnRingFx(this.px, this.pz, 0x22d3ee, range, 0.42);
      const reflected = this.reflectBulletsIntoCounterBolts(this.px, this.pz, range + 3.5, Math.round(baseDmg * 1.45 * burstScale));
      this.clearTelegraphsInRadius(this.px, this.pz, range + 1.5);
      this.damageCratesInRadius(this.px, this.pz, range);
      this.damageSecurityNodesInRadius(this.px, this.pz, range, Math.round(baseDmg * 3.0 * burstScale));

      // Detonate placed Stasis Anchors
      for (const anchor of this.stasisAnchors) {
        this.spawnRingFx(anchor.x, anchor.z, 0x22d3ee, 6.2, 0.36);
        this.spawnGroundScar(anchor.x, anchor.z, 0x22d3ee, 3.0);
        this.reflectBulletsIntoCounterBolts(anchor.x, anchor.z, 7.0, Math.round(baseDmg * 1.55 * burstScale));
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - anchor.x, e.z - anchor.z) <= 6.2 + e.radius) {
            this.damageEnemy(e, Math.round(baseDmg * 2.4 * burstScale), {
              isCrit: true,
              knockback: 2.0,
              label: '奇點爆裂!',
              ignoreShield: true,
              breakPower: 22,
            });
          }
        }
        this.scene.remove(anchor.mesh);
        this.disposeObject3D(anchor.mesh);
      }
      this.stasisAnchors = [];

      for (const e of [...this.enemies]) {
        const dist = Math.hypot(e.x - this.px, e.z - this.pz);
        if (dist <= range + e.radius) {
          this.damageEnemy(e, Math.round(baseDmg * 2.8 * burstScale), {
            isCrit: true,
            knockback: 2.4,
            label: reflected > 0 ? `奇點反噬 (${reflected}彈)!` : '奇點裂破!',
            ignoreShield: true,
            breakPower: 28,
          });
        }
      }
    } else if (this.avatar.id === 'sakura') {
      // Sakura Class Signature: Consumes Iaido Focus (0..5) for Armor-Piercing Backstab Execution!
      this.playHeroAnim('iaido', 0.46);
      const focusMult = 1 + this.sakuraFocus * 0.3;
      const usedFocus = this.sakuraFocus;
      this.sakuraFocus = 0;
      const range = 8.0;
      this.spawnAnimeSlashFx(this.px, this.pz, this.facing, 0xf472b6, range * 1.75);
      this.spawnRingFx(this.px, this.pz, 0xf472b6, range * 0.85, 0.36);
      this.clearEnemyBulletsInRadius(this.px, this.pz, range * 0.9);
      this.damageCratesInRadius(this.px, this.pz, range);
      this.damageSecurityNodesInRadius(this.px, this.pz, range, Math.round(baseDmg * 3.4 * burstScale * focusMult));
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - this.px, e.z - this.pz) <= range + e.radius) {
          const isBackstab = this.isBehindEnemy(e);
          e.bleedStacks = Math.min(25, e.bleedStacks + (isBackstab ? 6 : 3));
          const bleedDetonate = Math.round(e.bleedStacks * baseDmg * 0.55);
          e.bleedStacks = 0;
          const totalDmg = Math.round(baseDmg * 3.2 * burstScale * focusMult * (isBackstab ? 1.85 : 1.0) + bleedDetonate);
          this.damageEnemy(e, totalDmg, {
            isCrit: true,
            knockback: 4.5,
            label: isBackstab ? `極・背擊拔刀 (${usedFocus}層)!` : `櫻吹雪拔刀!`,
            ignoreShield: true,
            breakPower: 25 + usedFocus * 6,
          });
        }
      }
      if (usedFocus >= 3) this.dashCooldown = 0;
    } else if (this.avatar.id === 'gilded') {
      // Gilded Class Signature: Tosses 3 Golden Coins -> Ricochets Armor-Piercing Lasers + Instant Full Reload!
      this.playHeroAnim('whirlwind', 0.5);
      this.gildedAmmo = 6;
      this.gildedOverclockTimer = 3.0;
      this.clearEnemyBulletsInRadius(this.px, this.pz, 6.2);
      this.spawnRingFx(this.px, this.pz, 0xfacc15, 7.2, 0.38);
      this.damageSecurityNodesInRadius(this.px, this.pz, 10, Math.round(baseDmg * 3.0 * burstScale));
      this.fireRicochetCoinSalvo(3, Math.round(baseDmg * 2.75 * burstScale));
    } else {
      // Hacker Class Signature: ROOT Overdrive Detonates EVERY Trojan Virus Stack across the room!
      this.playHeroAnim('cast_overdrive', 0.48);
      const range = 12.0;
      this.clearEnemyBulletsInRadius(this.px, this.pz, 7.5);
      this.spawnRingFx(this.px, this.pz, 0x34d399, range, 0.42);
      this.damageCratesInRadius(this.px, this.pz, range);
      this.damageSecurityNodesInRadius(this.px, this.pz, range, Math.round(baseDmg * 3.0 * burstScale));
      const targets = [...this.enemies].filter((e) => Math.hypot(e.x - this.px, e.z - this.pz) <= range + e.radius);
      for (const t of targets) {
        const stacks = Math.max(1, t.trojanStacks);
        t.trojanStacks = 0;
        t.rig.trojanAura.visible = false;
        this.shatterEnemyFrontShield(t);
        this.spawnLightningArc(this.px, this.pz, t.x, t.z, 0x34d399);
        this.damageEnemy(t, Math.round(baseDmg * (2.2 + stacks * 0.65) * burstScale), {
          isCrit: true,
          knockback: 2.6,
          label: `ROOT引爆 (${stacks}毒)!`,
          ignoreShield: true,
          breakPower: 18 + stacks * 5,
        });
        this.spawnPickup(t.x + 0.5, t.z, 'gold', Math.round((12 + stacks * 4) * this.getGoldMultiplier()));
        if (stacks >= 3) this.spawnPickup(t.x - 0.5, t.z, 'time', 1.1 * this.getTimeBonusMultiplier());
      }
    }

    this.triggerHitstop(0.065);
    this.triggerShake(0.24, 0.36);
  }

  private isBehindEnemy(e: EnemyEntity): boolean {
    const lx = Math.cos(e.facing);
    const lz = Math.sin(e.facing);
    const tx = this.px - e.x;
    const tz = this.pz - e.z;
    const len = Math.max(0.001, Math.hypot(tx, tz));
    return (lx * tx + lz * tz) / len < -0.1;
  }

  private shatterEnemyFrontShield(e: EnemyEntity): void {
    if (e.hasFrontShield && !e.frontShieldBroken) {
      e.frontShieldBroken = true;
      if (e.rig.frontShield) e.rig.frontShield.visible = false;
      e.rig.backstabArc.visible = this.timeStopActive;
      e.stunTimer = Math.max(e.stunTimer, 1.5);
      soundEngine.play('shatter', 0.85);
      this.spawnRingFx(e.x, e.z, 0x38bdf8, 3.6, 0.3);
      this.spawnFloatingText(e.x, 2.8, e.z, '💥 正面重盾碎裂！', '#38bdf8', 'crit');
    }
  }

  // ==================== DASH + PERFECT DODGE + CLASS DASH PERKS ====================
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

    // Check for PERFECT DODGE (極限閃避): dashing right next to an enemy bullet or imminent telegraph!
    if (!this.timeStopActive && this.perfectDodgeCooldown <= 0) {
      let nearDanger = false;
      for (const b of this.enemyBullets) {
        if (Math.hypot(this.px - b.x, this.pz - b.z) <= 2.7) {
          nearDanger = true;
          break;
        }
      }
      if (!nearDanger) {
        for (const t of this.telegraphs) {
          if (t.elapsed / t.duration < 0.45) continue;
          if (t.kind === 'circle' && Math.hypot(this.px - t.x, this.pz - t.z) <= t.radius + 1.0) {
            nearDanger = true;
            break;
          }
          if (t.kind === 'line') {
            const ex = t.x + Math.cos(t.angle) * t.length;
            const ez = t.z + Math.sin(t.angle) * t.length;
            if (this.pointToSegmentDist(this.px, this.pz, t.x, t.z, ex, ez) <= t.width * 0.75 + 0.8) {
              nearDanger = true;
              break;
            }
          }
        }
      }

      if (nearDanger) {
        this.perfectDodgeCooldown = 1.6;
        this.timeStopGauge = Math.min(100, this.timeStopGauge + 25);
        this.addTime(1.2);
        this.skill1Cd = 0;
        this.cameraZoomPunch = Math.max(this.cameraZoomPunch, 0.14);
        this.triggerHitstop(0.055);
        soundEngine.play('revive', 1.35);
        this.spawnRingFx(this.px, this.pz, 0xfacc15, 4.5, 0.32);
        this.spawnFloatingText(this.px, 2.8, this.pz, '⚡ 極限閃避！+1.2s / 技1刷新', '#facc15', 'time');
        if (this.avatar.id === 'sakura') {
          this.sakuraFocus = Math.min(5, this.sakuraFocus + 2);
        }
      }
    }

    // Class-Specific Dash Mechanics!
    if (this.avatar.id === 'chrono' && this.timeStopActive && this.stasisAnchors.length < 3) {
      const mesh = createStasisAnchorMesh(0x22d3ee);
      mesh.position.set(this.px, 0, this.pz);
      this.scene.add(mesh);
      this.stasisAnchors.push({ mesh, x: this.px, z: this.pz, life: 12 });
      soundEngine.play('mark', 1.25);
      this.spawnFloatingText(this.px, 2.4, this.pz, `⏳ 布下奇點 (${this.stasisAnchors.length}/3)`, '#22d3ee', 'crit');
    } else if (this.avatar.id === 'gilded') {
      // Tactical Roll Instant Reload + Fire-Rate Surge!
      const wasLow = this.gildedAmmo < 6;
      this.gildedAmmo = 6;
      this.gildedReloadTimer = 0;
      this.gildedOverclockTimer = 2.6;
      if (wasLow) {
        soundEngine.play('pickup', 1.3);
        this.spawnFloatingText(this.px, 2.4, this.pz, '🔫 翻滾完美裝填 6/6！', '#facc15', 'gold');
      }
    } else if (this.avatar.id === 'hacker') {
      // Infect nearby enemies on dash!
      for (const e of this.enemies) {
        if (e.hp > 0 && Math.hypot(e.x - this.px, e.z - this.pz) <= 4.0 + e.radius) {
          this.applyTrojanStack(e, 1);
        }
      }
    }

    if ((this.chipCounts.chrono_clone || 0) > 0 && !this.timeStopActive) {
      this.spawnPhantomClone(this.px, this.pz);
    }

    this.dashTimer = 0.18;
    if (!this.timeStopActive) this.dashCooldown = this.dashMaxCooldown;
    else this.unfreezeCharge = Math.min(100, this.unfreezeCharge + 14);
    this.invulnTimer = Math.max(this.invulnTimer, 0.36);
    soundEngine.play('dash');
    this.spawnRingFx(this.px, this.pz, this.timeStopActive ? 0xfacc15 : this.avatar.accentColor, 2.3, 0.24);
  }

  private applyTrojanStack(e: EnemyEntity, stacks: number): void {
    e.trojanStacks = Math.min(5, e.trojanStacks + stacks);
    e.rig.trojanAura.visible = e.trojanStacks > 0;
    const sc = 0.92 + e.trojanStacks * 0.08;
    e.rig.trojanAura.scale.set(sc, sc, 1);
  }

  private fireRicochetCoinSalvo(coinCount: number, dmgPerRay: number): void {
    const candidates = [...this.enemies]
      .filter((e) => e.hp > 0 && Math.hypot(e.x - this.px, e.z - this.pz) <= 15)
      .sort((a, b) => (b.hasFrontShield && !b.frontShieldBroken ? 1 : 0) - (a.hasFrontShield && !a.frontShieldBroken ? 1 : 0));

    for (let i = 0; i < coinCount; i += 1) {
      const ang = this.facing + (i - (coinCount - 1) / 2) * 0.55;
      const cx = this.px + Math.cos(ang) * 3.4;
      const cz = this.pz + Math.sin(ang) * 3.4;
      const coin = createRicochetCoinMesh();
      coin.position.set(cx, 2.5, cz);
      this.scene.add(coin);
      this.fxList.push({ mesh: coin, life: 0.45, maxLife: 0.45, spinZ: 12, riseSpeed: 1.5 });
      this.spawnLightningArc(this.px, this.pz, cx, cz, 0xfef08a);

      const t = candidates[i % Math.max(1, candidates.length)];
      if (t) {
        this.spawnLightningArc(cx, cz, t.x, t.z, 0xfacc15);
        this.shatterEnemyFrontShield(t);
        this.damageEnemy(t, dmgPerRay, {
          isCrit: true,
          knockback: 2.2,
          label: '🪙 硬幣折射破盾!',
          ignoreShield: true,
          breakPower: 24,
        });
        this.spawnPickup(t.x, t.z, 'gold', Math.round(12 * this.getGoldMultiplier()));
      }
    }
  }

  // ==================== 12 DISTINCT CLASS-DRIVEN ACTIVE SKILLS ====================
  public triggerSkill(slot: 1 | 2 | 3): void {
    if (!this.isPlaying || this.isPaused || this.modalLock) return;
    if (this.timeStopActive) {
      this.showBanner('時停中專心免費衝刺繞背／布奇點，解除瞬間自動釋放終極爆發！', 1.4);
      return;
    }

    const cdMult = Math.pow(0.84, this.chipCounts.rapid_trigger || 0);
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

  private executeSkill1(): void {
    soundEngine.play('skill');
    this.facing = this.resolveAimAngle(15);
    this.visualYaw = Math.PI / 2 - this.facing;
    const baseDmg = this.getEffectiveWeaponDamage();

    if (this.avatar.id === 'chrono') {
      // Blink directly THROUGH enemies to flank behind them + drop a Stasis Anchor!
      this.playHeroAnim('iaido', 0.4);
      const startX = this.px;
      const startZ = this.pz;
      const endPos = this.stepWithCollisions(startX, startZ, Math.cos(this.facing) * 6.8, Math.sin(this.facing) * 6.8);
      for (let g = 0; g < 3; g += 1) {
        const t = g / 3;
        this.spawnAfterimageAt(startX + (endPos.x - startX) * t, startZ + (endPos.z - startZ) * t, this.visualYaw, 0x22d3ee, 0.3);
      }
      this.px = endPos.x;
      this.pz = endPos.z;
      this.invulnTimer = Math.max(this.invulnTimer, 0.38);
      this.spawnAnimeSlashFx(this.px, this.pz, this.facing, 0x22d3ee, 7.2);
      this.damageCratesInRadius(this.px, this.pz, 4.5);
      this.damageSecurityNodesInRadius(this.px, this.pz, 4.8, Math.round(baseDmg * 2.5));

      for (const e of [...this.enemies]) {
        if (this.pointToSegmentDist(e.x, e.z, startX, startZ, this.px, this.pz) <= e.radius + 2.1) {
          this.shatterEnemyFrontShield(e);
          this.damageEnemy(e, Math.round(baseDmg * 2.4), {
            isCrit: true,
            knockback: 2.6,
            label: '⚡ 折躍破盾!',
            ignoreShield: true,
            breakPower: 22,
          });
        }
      }
      if (this.stasisAnchors.length < 3) {
        const mesh = createStasisAnchorMesh(0x22d3ee);
        mesh.position.set(this.px, 0, this.pz);
        this.scene.add(mesh);
        this.stasisAnchors.push({ mesh, x: this.px, z: this.pz, life: 12 });
      }
      this.triggerShake(0.16, 0.22);
    } else if (this.avatar.id === 'sakura') {
      // Backstab Iaido Blink: builds +2 Focus (or consumes 5 Focus for 2.5x Armor-Piercing Execution + Dash Reset!)
      this.playHeroAnim('iaido', 0.42);
      const isFullFocus = this.sakuraFocus >= 5;
      if (isFullFocus) {
        this.sakuraFocus = 0;
        this.dashCooldown = 0;
      } else {
        this.sakuraFocus = Math.min(5, this.sakuraFocus + 2);
      }

      const startX = this.px;
      const startZ = this.pz;
      const endPos = this.stepWithCollisions(startX, startZ, Math.cos(this.facing) * 7.6, Math.sin(this.facing) * 7.6);
      for (let g = 0; g < 3; g += 1) {
        const t = g / 3;
        this.spawnAfterimageAt(startX + (endPos.x - startX) * t, startZ + (endPos.z - startZ) * t, this.visualYaw, 0xf472b6, 0.34);
      }
      this.px = endPos.x;
      this.pz = endPos.z;
      this.invulnTimer = Math.max(this.invulnTimer, 0.4);
      this.spawnAnimeSlashFx(this.px, this.pz, this.facing, isFullFocus ? 0xfacc15 : 0xf472b6, isFullFocus ? 10.5 : 8.0);
      this.damageCratesInRadius(this.px, this.pz, 4.8);
      this.damageSecurityNodesInRadius(this.px, this.pz, 5.0, Math.round(baseDmg * (isFullFocus ? 5.2 : 2.6)));

      for (const e of [...this.enemies]) {
        if (this.pointToSegmentDist(e.x, e.z, startX, startZ, this.px, this.pz) <= e.radius + 2.2) {
          e.bleedStacks = Math.min(25, e.bleedStacks + (isFullFocus ? 8 : 4));
          this.shatterEnemyFrontShield(e);
          this.damageEnemy(e, Math.round(baseDmg * (isFullFocus ? 5.2 : 2.65)), {
            isCrit: true,
            knockback: 3.4,
            label: isFullFocus ? '🌸 極・櫻魂一閃!' : '緋櫻背刺!',
            ignoreShield: true,
            breakPower: isFullFocus ? 42 : 22,
          });
        }
      }
      if (isFullFocus) this.cameraZoomPunch = Math.max(this.cameraZoomPunch, 0.2);
      this.triggerHitstop(isFullFocus ? 0.07 : 0.045);
      this.triggerShake(0.2, isFullFocus ? 0.32 : 0.22);
    } else if (this.avatar.id === 'gilded') {
      // Tactical Slide + Golden Ricochet Coin Laser + Instant 6/6 Reload!
      this.playHeroAnim('shoot', 0.34);
      this.gildedAmmo = 6;
      this.gildedOverclockTimer = 2.6;
      const slideBack = this.stepWithCollisions(this.px, this.pz, -Math.cos(this.facing) * 3.0, -Math.sin(this.facing) * 3.0);
      this.spawnAfterimageAt(this.px, this.pz, this.visualYaw, 0xfacc15, 0.28);
      this.px = slideBack.x;
      this.pz = slideBack.z;
      this.damageSecurityNodesInRadius(this.px, this.pz, 10, Math.round(baseDmg * 2.5));
      this.fireRicochetCoinSalvo(2, Math.round(baseDmg * 2.75));
      this.triggerShake(0.14, 0.2);
    } else {
      // Hacker Trojan Blink: infects everyone crossed with +3 Trojan stacks!
      this.playHeroAnim('iaido', 0.38);
      const startX = this.px;
      const startZ = this.pz;
      const endPos = this.stepWithCollisions(startX, startZ, Math.cos(this.facing) * 6.6, Math.sin(this.facing) * 6.6);
      this.px = endPos.x;
      this.pz = endPos.z;
      this.invulnTimer = Math.max(this.invulnTimer, 0.38);
      this.spawnRingFx(startX, startZ, 0x34d399, 4.0, 0.32);
      this.spawnRingFx(this.px, this.pz, 0x34d399, 5.0, 0.36);
      this.spawnLightningArc(startX, startZ, this.px, this.pz, 0x34d399);
      this.damageCratesInRadius(this.px, this.pz, 5.0);
      this.damageSecurityNodesInRadius(this.px, this.pz, 5.2, Math.round(baseDmg * 2.4));
      for (const e of [...this.enemies]) {
        const hitEnd = Math.hypot(e.x - this.px, e.z - this.pz) <= 5.2 + e.radius;
        const hitLine = this.pointToSegmentDist(e.x, e.z, startX, startZ, this.px, this.pz) <= e.radius + 1.9;
        if (hitEnd || hitLine) {
          this.applyTrojanStack(e, 3);
          this.damageEnemy(e, Math.round(baseDmg * 2.1), {
            isCrit: true,
            knockback: 2.0,
            label: `🦠 植入木馬 (${e.trojanStacks}層)!`,
            ignoreShield: true,
            breakPower: 16,
          });
        }
      }
      this.triggerShake(0.14, 0.2);
    }
  }

  private executeSkill2(): void {
    soundEngine.play('heavySlam');
    const baseDmg = this.getEffectiveWeaponDamage();
    this.whirlwindTickTimer = 0;

    if (this.avatar.id === 'chrono') {
      // Gravity Reversal Field: Reflects ALL nearby bullets into homing counter-bolts + pulls enemies!
      this.playHeroAnim('whirlwind', 0.65);
      this.spawnRingFx(this.px, this.pz, 0x22d3ee, 7.2, 0.44);
      const count = this.reflectBulletsIntoCounterBolts(this.px, this.pz, 7.6, Math.round(baseDmg * 1.6));
      this.damageCratesInRadius(this.px, this.pz, 6.5);
      this.damageSecurityNodesInRadius(this.px, this.pz, 6.5, Math.round(baseDmg * 2.6));
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - this.px, e.z - this.pz) <= 6.8 + e.radius) {
          this.damageEnemy(e, Math.round(baseDmg * 2.45), {
            isCrit: true,
            knockback: -2.2,
            label: count > 0 ? `重力彈反 (${count})!` : '重力反轉!',
            ignoreShield: true,
            breakPower: 26,
          });
        }
      }
      this.triggerShake(0.2, 0.26);
    } else if (this.avatar.id === 'sakura') {
      // Mikiri Parry Counter Storm: 0.6s Invuln + Parrying bullets grants up to +3 Sakura Focus!
      this.playHeroAnim('whirlwind', 0.66);
      this.invulnTimer = Math.max(this.invulnTimer, 0.62);
      this.sakuraParryTimer = 0.62;
      this.spawnAnimeSlashFx(this.px, this.pz, this.facing, 0xf472b6, 8.8);
      this.spawnRingFx(this.px, this.pz, 0xf472b6, 6.0, 0.4);
      this.damageCratesInRadius(this.px, this.pz, 6.0);
      this.damageSecurityNodesInRadius(this.px, this.pz, 6.0, Math.round(baseDmg * 2.6));
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - this.px, e.z - this.pz) <= 6.0 + e.radius) {
          e.bleedStacks = Math.min(25, e.bleedStacks + 4);
          this.damageEnemy(e, Math.round(baseDmg * 2.55), {
            isCrit: true,
            knockback: 3.2,
            label: '🌪️ 見切反擊!',
            ignoreShield: true,
            breakPower: 24,
          });
        }
      }
      this.triggerShake(0.2, 0.26);
    } else if (this.avatar.id === 'gilded') {
      // Fan-the-Hammer 16 Armor-Piercing Homing Rounds!
      this.playHeroAnim('whirlwind', 0.62);
      this.gildedAmmo = 6;
      this.spawnRingFx(this.px, this.pz, 0xfacc15, 5.8, 0.38);
      for (let i = 0; i < 16; i += 1) {
        const a = (i / 16) * Math.PI * 2;
        this.spawnPlayerBulletAt(
          this.px,
          this.pz,
          a,
          Math.round(baseDmg * 1.45),
          23,
          0xfacc15,
          i % 2 === 0,
          false,
          true,
          1.4,
          true,
          6
        );
      }
      this.triggerShake(0.18, 0.24);
    } else {
      // Hacker System Hijack: Shatters ALL Frontal Shields + 2s Stun + Clears Bullets!
      this.playHeroAnim('cast_overdrive', 0.54);
      this.spawnRingFx(this.px, this.pz, 0x34d399, 9.2, 0.45);
      this.clearEnemyBulletsInRadius(this.px, this.pz, 8.8);
      this.damageCratesInRadius(this.px, this.pz, 8.8);
      this.damageSecurityNodesInRadius(this.px, this.pz, 9.0, Math.round(baseDmg * 2.8));
      for (const t of [...this.enemies]) {
        if (Math.hypot(t.x - this.px, t.z - this.pz) <= 9.2 + t.radius) {
          this.applyTrojanStack(t, 2);
          this.shatterEnemyFrontShield(t);
          t.stunTimer = Math.max(t.stunTimer, 2.0);
          t.chillTimer = Math.max(t.chillTimer, 2.6);
          this.spawnLightningArc(this.px, this.pz, t.x, t.z, 0x34d399);
          this.damageEnemy(t, Math.round(baseDmg * (2.2 + t.trojanStacks * 0.35)), {
            isCrit: true,
            knockback: 2.0,
            label: '🔓 系統劫持・破盾!',
            ignoreShield: true,
            breakPower: 32,
          });
        }
      }
      this.triggerShake(0.18, 0.25);
    }
  }

  private executeSkill3(): void {
    soundEngine.play('boss');
    this.cameraZoomPunch = Math.max(this.cameraZoomPunch, 0.2);
    const baseDmg = this.getEffectiveWeaponDamage();

    this.callbacks.onCutIn({
      avatarId: this.avatar.id,
      portraitUrl: this.avatar.portraitUrl,
      accentHex: this.avatar.accentHex,
      skillLabel: `OVERDRIVE・${this.avatar.skill3.name}`,
      quote: `「${this.avatar.skill3.name}——全面釋放！」`,
    });

    if (this.avatar.id === 'chrono') {
      this.playHeroAnim('leap_slam', 0.62);
      this.spawnRingFx(this.px, this.pz, 0x22d3ee, 9.0, 0.48);
      this.spawnGroundScar(this.px, this.pz, 0x22d3ee, 4.4);
      const nearby = [...this.enemies].filter((e) => Math.hypot(e.x - this.px, e.z - this.pz) <= 14);
      for (let i = 0; i < 12; i += 1) {
        const t = nearby[i % Math.max(1, nearby.length)];
        const tx = t ? t.x + (Math.random() - 0.5) * 1.8 : this.px + (Math.random() - 0.5) * 10;
        const tz = t ? t.z + (Math.random() - 0.5) * 1.8 : this.pz + (Math.random() - 0.5) * 10;
        const sword = createPhantomSwordMesh(i % 2 === 0 ? 0x22d3ee : 0xfacc15);
        sword.scale.set(1.4, 1.4, 1.7);
        sword.rotation.x = Math.PI / 2;
        sword.position.set(tx, 14 + i * 1.0, tz);
        this.scene.add(sword);
        this.fallingStrikes.push({
          mesh: sword,
          x: tx,
          y: 14 + i * 1.0,
          z: tz,
          fallSpeed: 38,
          damage: Math.round(baseDmg * 2.7),
          radius: 3.1,
          color: 0x22d3ee,
          label: '穹頂劍雨!',
          isActiveSkill: true,
        });
      }
    } else if (this.avatar.id === 'sakura') {
      this.playHeroAnim('leap_slam', 0.62);
      const focusMult = 1 + this.sakuraFocus * 0.3;
      const usedFocus = this.sakuraFocus;
      this.sakuraFocus = 0;
      const range = 10.5;
      this.clearEnemyBulletsInRadius(this.px, this.pz, range);
      this.damageCratesInRadius(this.px, this.pz, range);
      this.damageSecurityNodesInRadius(this.px, this.pz, range, Math.round(baseDmg * 4.5 * focusMult));
      this.spawnGroundScar(this.px, this.pz, 0xf472b6, 5.0);
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI;
        const cx = this.px + (Math.random() - 0.5) * 4.0;
        const cz = this.pz + (Math.random() - 0.5) * 4.0;
        this.spawnLightningArc(cx - Math.cos(a) * 7.5, cz - Math.sin(a) * 7.5, cx + Math.cos(a) * 7.5, cz + Math.sin(a) * 7.5, i % 2 === 0 ? 0xf472b6 : 0xfacc15);
      }
      this.spawnAnimeSlashFx(this.px, this.pz, this.facing, 0xf472b6, 13.5);
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - this.px, e.z - this.pz) <= range + e.radius) {
          const extra = e.bleedStacks * Math.round(baseDmg * 0.45);
          e.bleedStacks = 0;
          this.shatterEnemyFrontShield(e);
          this.damageEnemy(e, Math.round(baseDmg * 4.2 * focusMult) + extra, {
            isCrit: true,
            knockback: 4.4,
            label: usedFocus > 0 ? `次元斬斷 (${usedFocus}層)!` : '次元斬斷!',
            ignoreShield: true,
            breakPower: 38 + usedFocus * 8,
          });
        }
      }
      this.triggerHitstop(0.08);
      this.triggerShake(0.28, 0.4);
    } else if (this.avatar.id === 'gilded') {
      this.playHeroAnim('cast_overdrive', 0.62);
      this.gildedAmmo = 6;
      const nearby = [...this.enemies].filter((e) => Math.hypot(e.x - this.px, e.z - this.pz) <= 14);
      this.damageSecurityNodesInRadius(this.px, this.pz, 13, Math.round(baseDmg * 4.2));
      for (let i = 0; i < 6; i += 1) {
        const t = nearby[i % Math.max(1, nearby.length)];
        const tx = t ? t.x : this.px + Math.cos((i / 6) * Math.PI * 2) * 5.0;
        const tz = t ? t.z : this.pz + Math.sin((i / 6) * Math.PI * 2) * 5.0;
        this.spawnSkyBeam(tx, tz, 0xfacc15, 1.25);
        this.spawnRingFx(tx, tz, 0xfacc15, 3.5, 0.4);
        this.spawnGroundScar(tx, tz, 0xfacc15, 2.7);
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - tx, e.z - tz) <= 3.6 + e.radius) {
            this.shatterEnemyFrontShield(e);
            this.damageEnemy(e, Math.round(baseDmg * 3.6), {
              isCrit: true,
              knockback: 3.0,
              label: '🛰️ 衛星破盾砲!',
              ignoreShield: true,
              breakPower: 32,
            });
            this.spawnPickup(e.x, e.z, 'gold', Math.round(16 * this.getGoldMultiplier()));
          }
        }
      }
      this.triggerHitstop(0.07);
      this.triggerShake(0.26, 0.38);
    } else {
      // Hacker ROOT Nuclear Detonation!
      this.playHeroAnim('cast_overdrive', 0.62);
      const range = 13.0;
      this.spawnRingFx(this.px, this.pz, 0x34d399, range, 0.5);
      this.spawnGroundScar(this.px, this.pz, 0x34d399, 4.8);
      this.clearEnemyBulletsInRadius(this.px, this.pz, range);
      this.damageSecurityNodesInRadius(this.px, this.pz, range, Math.round(baseDmg * 4.2));
      const targets = [...this.enemies].filter((e) => Math.hypot(e.x - this.px, e.z - this.pz) <= range + e.radius);
      for (const t of targets) {
        const stacks = Math.max(1, t.trojanStacks);
        t.trojanStacks = 0;
        t.rig.trojanAura.visible = false;
        this.shatterEnemyFrontShield(t);
        this.spawnSkyBeam(t.x, t.z, 0x34d399, 0.85);
        this.damageEnemy(t, Math.round(baseDmg * (2.8 + stacks * 0.85)), {
          isCrit: true,
          knockback: 2.8,
          label: `💻 ROOT核爆 (${stacks}層)!`,
          ignoreShield: true,
          breakPower: 25 + stacks * 6,
        });
        this.spawnPickup(t.x + 0.4, t.z, 'gold', Math.round((16 + stacks * 5) * this.getGoldMultiplier()));
        if (stacks >= 2) this.spawnPickup(t.x, t.z + 0.4, 'time', 1.2 * this.getTimeBonusMultiplier());
      }
      this.triggerHitstop(0.075);
      this.triggerShake(0.26, 0.36);
    }
  }

  // ==================== REBALANCED 3D SKILL MODULES (SUPPORT & SYNERGY, NOT AFK WIN!) ====================
  private getChipScale(lv: number): number {
    // Diminishing returns past LV.4 so high-level chips feel strong without letting players AFK walk through Z24!
    return 1 + Math.min(4, lv) * 0.22 + Math.max(0, lv - 4) * 0.08;
  }

  private rebuildOrbitModules(): void {
    if (!this.heroRig) return;

    this.heroRig.swordOrbit.clear();
    const swordLv = this.chipCounts.phantom_swords || 0;
    if (swordLv > 0) {
      const awakened = swordLv >= 4;
      const count = 1 + Math.min(5, swordLv);
      const radius = awakened ? 3.05 : 2.7;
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
        if (awakened) sw.scale.set(1.25, 1.25, 1.25);
        sw.position.set(Math.cos(a) * radius, 0, Math.sin(a) * radius);
        sw.rotation.y = -a;
        this.heroRig.swordOrbit.add(sw);
      }
    }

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

    // Module 1: Orbiting 3D Phantom Swords (LV.4+ 🔥 萬劍覺醒!)
    const swordLv = this.chipCounts.phantom_swords || 0;
    if (swordLv > 0) {
      this.heroRig.swordOrbit.rotation.y += dt * (3.8 + Math.min(4, swordLv) * 0.55);
      for (const [eid, cd] of [...this.swordHitCooldowns.entries()]) {
        if (cd - dt <= 0) this.swordHitCooldowns.delete(eid);
        else this.swordHitCooldowns.set(eid, cd - dt);
      }
      const swordDmg = Math.round(baseDmg * 0.45 * this.getChipScale(swordLv));
      const sliceRadius = swordLv >= 4 ? 3.8 : 3.45;
      for (const e of [...this.enemies]) {
        if (e.hp <= 0 || this.swordHitCooldowns.has(e.id)) continue;
        const d = Math.hypot(e.x - this.px, e.z - this.pz);
        if (d >= 1.3 && d <= sliceRadius + e.radius) {
          this.swordHitCooldowns.set(e.id, 0.5);
          this.damageEnemy(e, swordDmg, {
            isCrit: swordLv >= 4,
            knockback: 1.0,
            label: swordLv >= 4 ? '🔥 覺醒劍氣' : undefined,
            isPassiveChip: true,
          });
        }
      }

      if (swordLv >= 4) {
        this.awakenedSwordTimer -= dt;
        if (this.awakenedSwordTimer <= 0) {
          const target = this.findNearestEnemy(this.px, this.pz, 14);
          if (target) {
            this.awakenedSwordTimer = 1.25;
            const ang = Math.atan2(target.z - this.pz, target.x - this.px);
            const swMesh = createPhantomSwordMesh(0xfacc15);
            swMesh.scale.set(1.15, 1.15, 1.15);
            swMesh.position.set(this.px, 1.2, this.pz);
            swMesh.rotation.y = Math.PI / 2 - ang;
            this.scene.add(swMesh);
            soundEngine.play('slash', 1.35);
            this.playerProjectiles.push({
              mesh: swMesh,
              x: this.px,
              y: 1.2,
              z: this.pz,
              vx: Math.cos(ang) * 25,
              vy: 0,
              vz: Math.sin(ang) * 25,
              damage: Math.round(baseDmg * 1.1 * this.getChipScale(swordLv)),
              radius: 0.7,
              life: 1.4,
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

    // Module 2: Orbiting Aegis Shields (blocks enemy bullets cleanly!)
    const aegisLv = this.chipCounts.aegis_orbit || 0;
    if (aegisLv > 0) {
      this.heroRig.aegisOrbit.rotation.y -= dt * 3.0;
      for (let i = this.enemyBullets.length - 1; i >= 0; i -= 1) {
        const b = this.enemyBullets[i];
        if (Math.hypot(b.x - this.px, b.z - this.pz) <= 2.45) {
          this.spawnRingFx(b.x, b.z, 0x38bdf8, 1.3, 0.18);
          this.scene.remove(b.mesh);
          this.disposeObject3D(b.mesh);
          this.enemyBullets.splice(i, 1);
        }
      }
    }

    // Module 3: Orbital Chain Lightning (rebalanced cadence so it assists rather than AFK-clearing!)
    const lightLv = this.chipCounts.orbital_lightning || 0;
    if (lightLv > 0) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = Math.max(1.7, 2.7 - Math.min(4, lightLv) * 0.18);
        const targets = [...this.enemies]
          .filter((e) => e.hp > 0 && Math.hypot(e.x - this.px, e.z - this.pz) <= 12)
          .sort(() => Math.random() - 0.5)
          .slice(0, 1 + Math.min(3, lightLv));
        for (const t of targets) {
          this.spawnSkyBeam(t.x, t.z, 0x38bdf8, 0.45);
          this.spawnRingFx(t.x, t.z, 0x38bdf8, 2.2, 0.28);
          this.damageEnemy(t, Math.round(baseDmg * 0.95 * this.getChipScale(lightLv)), {
            isCrit: true,
            knockback: 1.2,
            label: '落雷',
            isPassiveChip: true,
          });
        }
      }
    }

    // Module 4: Homing Micro-Missiles
    const misLv = this.chipCounts.homing_missiles || 0;
    if (misLv > 0) {
      this.missileTimer -= dt;
      if (this.missileTimer <= 0) {
        const near = this.findNearestEnemy(this.px, this.pz, 13);
        if (near) {
          this.missileTimer = Math.max(1.8, 2.8 - Math.min(4, misLv) * 0.18);
          const count = 1 + Math.min(4, misLv);
          soundEngine.play('shoot');
          for (let i = 0; i < count; i += 1) {
            const a = this.facing + (i - (count - 1) / 2) * 0.55;
            const mMesh = createMissileMesh();
            mMesh.position.set(this.px, 1.7, this.pz);
            this.scene.add(mMesh);
            this.playerProjectiles.push({
              mesh: mMesh,
              x: this.px,
              y: 1.7,
              z: this.pz,
              vx: Math.cos(a) * 15,
              vy: 4.2,
              vz: Math.sin(a) * 15,
              damage: Math.round(baseDmg * 0.72 * this.getChipScale(misLv)),
              radius: 0.62,
              life: 2.1,
              isCrit: false,
              hitIds: new Set<number>(),
              pierce: false,
              homing: true,
              aoeRadius: 2.3,
              color: 0xf97316,
            });
          }
        }
      }
    }

    // Module 5: Singularity Black Hole
    const bhLv = this.chipCounts.black_hole || 0;
    if (bhLv > 0) {
      this.blackHoleTimer -= dt;
      if (this.blackHoleTimer <= 0) {
        const target = this.findNearestEnemy(this.px, this.pz, 12);
        if (target) {
          this.blackHoleTimer = Math.max(4.0, 5.8 - Math.min(4, bhLv) * 0.32);
          const mesh = createBlackHoleMesh();
          mesh.position.set(target.x, 0, target.z);
          this.scene.add(mesh);
          this.blackHoles.push({
            mesh,
            x: target.x,
            z: target.z,
            radius: 5.0 + Math.min(4, bhLv) * 0.65,
            life: 2.8,
            tickTimer: 0.3,
            damage: Math.round(baseDmg * 0.42 * this.getChipScale(bhLv)),
          });
          soundEngine.play('skill');
        }
      }
    }

    // Module 6: Meteor Rain
    const metLv = this.chipCounts.meteor_rain || 0;
    if (metLv > 0) {
      this.meteorTimer -= dt;
      if (this.meteorTimer <= 0) {
        const targets = [...this.enemies]
          .filter((e) => e.hp > 0 && Math.hypot(e.x - this.px, e.z - this.pz) <= 12)
          .slice(0, 1 + Math.min(3, metLv));
        if (targets.length > 0) {
          this.meteorTimer = Math.max(2.4, 3.8 - Math.min(4, metLv) * 0.24);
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
              damage: Math.round(baseDmg * 1.18 * this.getChipScale(metLv)),
              radius: 3.1,
              color: 0xf97316,
              label: '流星',
              isActiveSkill: false,
            });
          }
        }
      }
    }

    // Module 7: Cryo Frost Nova (prime targets for ❄️ 碎冰爆擊!)
    const cryoLv = this.chipCounts.cryo_nova || 0;
    if (cryoLv > 0) {
      this.cryoNovaTimer -= dt;
      if (this.cryoNovaTimer <= 0) {
        this.cryoNovaTimer = Math.max(2.4, 3.8 - Math.min(4, cryoLv) * 0.24);
        const rad = 5.2 + Math.min(4, cryoLv) * 0.7;
        this.spawnRingFx(this.px, this.pz, 0x7dd3fc, rad, 0.38);
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - this.px, e.z - this.pz) <= rad + e.radius) {
            e.chillTimer = 3.2;
            this.damageEnemy(e, Math.round(baseDmg * 0.65 * this.getChipScale(cryoLv)), {
              knockback: 1.5,
              label: '絕對零度',
              isPassiveChip: true,
            });
          }
        }
      }
    }

    // Module 8: Midas Bounty Laser
    const midasLv = this.chipCounts.midas_laser || 0;
    if (midasLv > 0) {
      this.midasLaserTimer -= dt;
      if (this.midasLaserTimer <= 0) {
        const t = this.findNearestEnemy(this.px, this.pz, 13);
        if (t) {
          this.midasLaserTimer = Math.max(2.4, 4.0 - Math.min(4, midasLv) * 0.25);
          const a = Math.atan2(t.z - this.pz, t.x - this.px);
          const ex = this.px + Math.cos(a) * 13;
          const ez = this.pz + Math.sin(a) * 13;
          this.spawnLightningArc(this.px, this.pz, ex, ez, 0xfacc15);
          for (const e of [...this.enemies]) {
            if (this.pointToSegmentDist(e.x, e.z, this.px, this.pz, ex, ez) <= e.radius + 0.9) {
              this.damageEnemy(e, Math.round(baseDmg * 0.95 * this.getChipScale(midasLv)), {
                isCrit: true,
                knockback: 1.4,
                label: '點金光束',
                isPassiveChip: true,
              });
              this.spawnPickup(e.x, e.z, 'gold', Math.round(8 * this.getGoldMultiplier()));
            }
          }
        }
      }
    }
  }

  private spawnPhantomClone(x: number, z: number): void {
    const lv = this.chipCounts.chrono_clone || 1;
    const mesh = createHeroAfterimageMesh(this.avatar.accentColor, 0.68);
    mesh.position.set(x, 0, z);
    mesh.rotation.y = this.visualYaw;
    this.scene.add(mesh);
    this.clones.push({
      mesh,
      x,
      z,
      yaw: this.visualYaw,
      life: 4.0,
      attackTimer: 0.4,
      damage: Math.round(this.getEffectiveWeaponDamage() * 0.62 * this.getChipScale(lv)),
      color: this.avatar.accentColor,
    });
  }

  private updateSpecialEntities(dt: number): void {
    if (this.timeStopActive) return;

    // Spin active Stasis Anchors
    for (let i = this.stasisAnchors.length - 1; i >= 0; i -= 1) {
      const a = this.stasisAnchors[i];
      a.life -= dt;
      a.mesh.rotation.y += dt * 3.2;
      if (a.life <= 0) {
        this.scene.remove(a.mesh);
        this.disposeObject3D(a.mesh);
        this.stasisAnchors.splice(i, 1);
      }
    }

    // Falling Strikes (Sword Rain & Meteors)
    for (let i = this.fallingStrikes.length - 1; i >= 0; i -= 1) {
      const f = this.fallingStrikes[i];
      f.y -= f.fallSpeed * dt;
      f.mesh.position.y = f.y;
      if (f.y <= 0.4) {
        soundEngine.play('heavySlam');
        this.spawnRingFx(f.x, f.z, f.color, f.radius, 0.34);
        this.spawnGroundScar(f.x, f.z, f.color, f.radius * 0.8);
        this.damageCratesInRadius(f.x, f.z, f.radius);
        this.damageSecurityNodesInRadius(f.x, f.z, f.radius, f.damage);
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - f.x, e.z - f.z) <= f.radius + e.radius) {
            this.damageEnemy(e, f.damage, {
              isCrit: true,
              knockback: 2.6,
              label: f.label,
              ignoreShield: Boolean(f.isActiveSkill),
              breakPower: f.isActiveSkill ? 10 : 4,
              isPassiveChip: !f.isActiveSkill,
            });
          }
        }
        this.triggerShake(0.1, 0.18);
        this.scene.remove(f.mesh);
        this.disposeObject3D(f.mesh);
        this.fallingStrikes.splice(i, 1);
      }
    }

    // Black Holes (+ ⚡ 磁暴黑洞 Synergy)
    for (let i = this.blackHoles.length - 1; i >= 0; i -= 1) {
      const bh = this.blackHoles[i];
      bh.life -= dt;
      bh.mesh.rotation.y += dt * 4.5;
      this.clearEnemyBulletsInRadius(bh.x, bh.z, bh.radius * 0.7);
      for (const e of this.enemies) {
        const d = Math.hypot(bh.x - e.x, bh.z - e.z);
        if (d > 0.8 && d <= bh.radius) {
          const a = Math.atan2(bh.z - e.z, bh.x - e.x);
          const pull = (e.kind === 'boss' ? 1.8 : 5.2) * dt;
          const mv = this.stepWithCollisions(e.x, e.z, Math.cos(a) * pull, Math.sin(a) * pull);
          e.x = mv.x;
          e.z = mv.z;
        }
      }
      bh.tickTimer -= dt;
      if (bh.tickTimer <= 0) {
        bh.tickTimer = 0.42;
        this.blackHoleStormCounter += 1;
        const stormSynergy =
          (this.chipCounts.orbital_lightning || 0) > 0 && this.blackHoleStormCounter % 2 === 0;
        let stormHits = 0;
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - bh.x, e.z - bh.z) <= bh.radius * 0.85 + e.radius) {
            if (stormSynergy && stormHits < 3) {
              stormHits += 1;
              this.spawnSkyBeam(e.x, e.z, 0xc084fc, 0.55);
              this.damageEnemy(e, Math.round(bh.damage * 2.1), {
                isCrit: true,
                label: '⚡ 磁暴黑洞!',
                isPassiveChip: true,
              });
            } else {
              this.damageEnemy(e, bh.damage, { isPassiveChip: true });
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

    // Chrono Phantom Clones
    for (let i = this.clones.length - 1; i >= 0; i -= 1) {
      const cl = this.clones[i];
      cl.life -= dt;
      cl.attackTimer -= dt;
      if (cl.attackTimer <= 0) {
        cl.attackTimer = 0.6;
        const target = this.findNearestEnemy(cl.x, cl.z, 8.5);
        if (target) {
          const ang = Math.atan2(target.z - cl.z, target.x - cl.x);
          cl.mesh.rotation.y = Math.PI / 2 - ang;
          this.spawnAnimeSlashFx(cl.x, cl.z, ang, cl.color, 4.6);
          this.damageEnemy(target, cl.damage, { knockback: 0.8, label: '殘影斬', isPassiveChip: true });
        }
      }
      if (cl.life <= 0) {
        this.scene.remove(cl.mesh);
        this.disposeObject3D(cl.mesh);
        this.clones.splice(i, 1);
      }
    }
  }

  // ==================== PROCEDURAL 3D HERO ANIMATION + OBJECTIVE CHEVRON ====================
  private updateHeroAnimation(dt: number, movedDist: number): void {
    if (!this.heroRig) return;
    const rig = this.heroRig;
    rig.root.position.set(this.px, 0, this.pz);

    const targetYaw = Math.PI / 2 - this.facing;
    const yawDiff = Math.atan2(Math.sin(targetYaw - this.visualYaw), Math.cos(targetYaw - this.visualYaw));
    this.visualYaw += yawDiff * Math.min(1, dt * 18);

    const nowSec = performance.now() * 0.001;
    let pelvisY = 0.66;
    let torsoPitch = 0;
    let torsoYaw = 0;
    let lArmX = 0;
    let rArmX = 0;
    let lArmZ = 0.16;
    let rArmZ = -0.16;
    let lLegX = 0;
    let rLegX = 0;
    let capeX = 0.2 + Math.sin(nowSec * 3.2) * 0.08;
    let extraSpinY = 0;

    if (this.dashTimer > 0) {
      pelvisY = 0.56;
      torsoPitch = 0.56;
      lArmX = 0.95;
      rArmX = 0.95;
      lLegX = -0.65;
      rLegX = 0.72;
      capeX = 1.25;
    } else if (movedDist > 0.01) {
      this.walkCycle += dt * (this.timeStopActive ? 19 : 15.5);
      const stride = Math.sin(this.walkCycle);
      const lift = Math.abs(Math.cos(this.walkCycle));
      pelvisY = 0.66 + lift * 0.14;
      torsoPitch = 0.22;
      torsoYaw = stride * 0.18;
      lLegX = stride * 0.92;
      rLegX = -stride * 0.92;
      lArmX = -stride * 0.75;
      rArmX = stride * 0.75;
      capeX = 0.6 + Math.sin(this.walkCycle * 2) * 0.18;

      this.stepDustCooldown -= dt;
      if (this.stepDustCooldown <= 0) {
        this.stepDustCooldown = 0.18;
        this.spawnStepDust(this.px, this.pz);
      }
    } else if (this.timeStopActive) {
      pelvisY = 0.92 + Math.sin(nowSec * 4.5) * 0.08;
      torsoPitch = -0.06;
      lArmZ = 0.55;
      rArmZ = -0.55;
      lArmX = -0.3;
      rArmX = -0.3;
      lLegX = 0.22;
      rLegX = -0.18;
      capeX = 0.45 + Math.sin(nowSec * 6) * 0.14;
    } else {
      pelvisY = 0.66 + Math.sin(nowSec * 3.8) * 0.04;
      rArmX = -0.52 + Math.sin(nowSec * 3.8) * 0.06;
      lArmX = -0.3 - Math.sin(nowSec * 3.8) * 0.06;
    }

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
        pelvisY += Math.sin(p * Math.PI) * 0.7;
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
        pelvisY = p < 0.3 ? 0.44 : THREE.MathUtils.lerp(0.48, 0.66, (p - 0.3) / 0.7);
        torsoPitch = 0.52;
        torsoYaw = p < 0.25 ? -1.1 : 1.15;
        rArmX = p < 0.25 ? -0.4 : -1.55;
        rArmZ = p < 0.25 ? 0.85 : -1.35;
        lArmX = -0.7;
        capeX = 1.25;
      } else if (this.heroAnim === 'whirlwind') {
        pelvisY = 1.25 + Math.sin(p * Math.PI) * 0.5;
        extraSpinY = p * Math.PI * 6;
        rArmX = -1.5;
        lArmX = -1.5;
        rArmZ = -1.2;
        lArmZ = 1.2;
        capeX = 1.3;
        this.whirlwindTickTimer += dt;
        if (this.whirlwindTickTimer >= 0.24 && !this.timeStopActive) {
          this.whirlwindTickTimer = 0;
          this.spawnAnimeSlashFx(this.px, this.pz, extraSpinY, this.avatar.accentColor, 7.2);
          for (const e of [...this.enemies]) {
            if (Math.hypot(e.x - this.px, e.z - this.pz) <= 5.6 + e.radius) {
              this.damageEnemy(e, Math.round(this.getEffectiveWeaponDamage() * 1.05), { knockback: 1.4, breakPower: 8 });
            }
          }
        }
      } else if (this.heroAnim === 'leap_slam') {
        const arc = Math.sin(p * Math.PI);
        pelvisY = 0.66 + arc * 2.35;
        torsoPitch = p < 0.55 ? -0.35 : 0.65;
        rArmX = p < 0.55 ? -2.7 : -0.7;
        lArmX = p < 0.55 ? -2.7 : -0.7;
        lLegX = -0.45 * arc;
        rLegX = 0.55 * arc;
        capeX = 1.35;
      } else if (this.heroAnim === 'cast_overdrive') {
        pelvisY = 1.05 + Math.sin(p * Math.PI) * 0.42;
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
      rig.petContainer.position.set(Math.cos(pt) * 1.65, 1.62 + Math.sin(pt * 2) * 0.18, Math.sin(pt) * 1.65);
      rig.petContainer.rotation.y = -pt;
    }

    rig.guardHexRing.visible = this.guard > 0;
    if (rig.guardHexRing.visible) rig.guardHexRing.rotation.z += dt * 1.4;
    if (this.shieldFlashTimer > 0) {
      this.shieldFlashTimer = Math.max(0, this.shieldFlashTimer - dt);
      rig.shieldFlash.visible = true;
      const sfScale = 1 + (0.26 - this.shieldFlashTimer) * 1.6;
      rig.shieldFlash.scale.set(sfScale, sfScale, sfScale);
      (rig.shieldFlash.material as THREE.MeshBasicMaterial).opacity = (this.shieldFlashTimer / 0.26) * 0.42;
    } else {
      rig.shieldFlash.visible = false;
    }

    // 3D Objective Guidance Chevron: Active Security Node (amber) -> NPC Nova (emerald) -> ZERO Gate (purple) -> Boss (rose)
    let guideTarget: { x: number; z: number; color: number } | null = null;
    const aliveNodes = this.securityNodes
      .filter((n) => !n.destroyed)
      .sort((a, b) => Math.hypot(a.x - this.px, a.z - this.pz) - Math.hypot(b.x - this.px, b.z - this.pz));
    if (aliveNodes.length > 0) {
      guideTarget = { x: aliveNodes[0].x, z: aliveNodes[0].z, color: 0xfb923c };
    } else if (this.zeroGate) {
      guideTarget = { x: this.zeroGate.x, z: this.zeroGate.z, color: 0xe879f9 };
    } else {
      const bossAlive = this.enemies.find((en) => en.kind === 'boss' && en.hp > 0);
      if (bossAlive) guideTarget = { x: bossAlive.x, z: bossAlive.z, color: 0xfb7185 };
      else if (this.npcPod && !this.npcPod.rescued) {
        guideTarget = { x: this.npcPod.x, z: this.npcPod.z, color: 0x34d399 };
      }
    }

    if (guideTarget && Math.hypot(guideTarget.x - this.px, guideTarget.z - this.pz) >= 5.2) {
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
      new THREE.MeshBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.45 })
    );
    const s = 0.16 + Math.random() * 0.1;
    dust.scale.set(s, s, s);
    dust.position.set(x + (Math.random() - 0.5) * 0.4, 0.12, z + (Math.random() - 0.5) * 0.4);
    this.scene.add(dust);
    this.fxList.push({ mesh: dust, life: 0.26, maxLife: 0.26, expandRate: 1.7, riseSpeed: 1.1 });
  }

  private spawnAfterimageAt(x: number, z: number, yaw: number, colorHex: number, life = 0.24): void {
    const ghost = createHeroAfterimageMesh(colorHex, 0.48);
    ghost.position.set(x, 0, z);
    ghost.rotation.y = yaw;
    this.scene.add(ghost);
    this.fxList.push({ mesh: ghost, life, maxLife: life });
  }

  private spawnSkyBeam(x: number, z: number, colorNum: number, radius: number): void {
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.72, radius, 14, 12),
      new THREE.MeshBasicMaterial({
        color: colorNum,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    pillar.position.set(x, 7, z);
    this.scene.add(pillar);
    this.fxList.push({ mesh: pillar, life: 0.3, maxLife: 0.3, maxOpacity: 0.78 });
  }

  // ==================== GEAR & CHIPS ====================
  public equipPendingGear(): void {
    if (!this.pendingLootItem) return;
    const item = this.pendingLootItem;
    this.equipGearItem(item);
    this.cleanupPendingLoot();
    soundEngine.play('loot');
    this.showBanner(`裝備穿戴：${item.icon} ${item.name}（外觀已同步！）`, 1.8);
    this.emitHud();
  }

  public freezePendingGearToVault(): void {
    if (!this.pendingLootItem) return;
    if (!this.npcRescued) {
      this.showBanner('請先在地城內解救「冷凍師・諾娃」解鎖冷凍倉庫！', 2.0);
      return;
    }
    if (this.frozenCount >= this.cryoCap) {
      this.showBanner(`基地冷凍倉庫已滿（${this.cryoCap}/${this.cryoCap}）！`, 2.0);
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
      this.checkSuperEvolutions();
    } else if (item.slot === 'armor') {
      this.equippedArmor = item;
      this.recomputeMaxGuard(true);
      if (this.heroRig) attachArmorToHeroRig(this.heroRig, item.itemId as ArmorId, item.rarityColorNum);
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
    this.maxGuard = Math.min(8, this.avatar.baseGuard + armorGuard + aegisGuard + this.bonusGuardFromMarket);
    if (refill) this.guard = this.maxGuard;
    else this.guard = Math.min(this.maxGuard, this.guard);
  }

  private getSalvageValue(item: GearItem): number {
    if (item.rarity === 'mythic') return 145;
    return item.rarity === 'legendary' ? 85 : item.rarity === 'epic' ? 50 : item.rarity === 'rare' ? 30 : 18;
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
    const awakened = this.checkSuperEvolutions();
    if (!awakened) {
      if (chipId === 'phantom_swords' && lv === 4) {
        this.showBanner('🔥 萬劍覺醒！LV.4 幻影飛劍進化為金紅追蹤貫穿劍雨！', 2.4);
      } else {
        this.showBanner(`⚡ 習得技能：${spec ? `${spec.icon} ${spec.name} LV.${lv}` : chipId}`, 1.5);
      }
    }
    this.emitHud();
  }

  private checkSuperEvolutions(): boolean {
    const evo = findNewlyAwakenedEvolution(
      this.avatar.id,
      this.equippedWeapon.itemId as WeaponId,
      this.chipCounts,
      this.awakenedEvolutions
    );
    if (!evo) return false;
    this.awakenedEvolutions.add(evo.id);
    if (evo.id === 'crimson_senbonzakura') {
      this.chipCounts.phantom_swords = Math.max(this.chipCounts.phantom_swords || 3, 5);
      this.rebuildOrbitModules();
    }
    soundEngine.play('revive');
    this.spawnSkyBeam(this.px, this.pz, evo.accentNum, 2.2);
    this.spawnRingFx(this.px, this.pz, evo.accentNum, 10.5, 0.55);
    this.triggerShake(0.32, 0.42);
    this.score += 650;
    this.addTime(4.0);
    this.spawnFloatingText(this.px, 3.0, this.pz, `★ 超武覺醒：${evo.name} (+4.0s)`, evo.accentHex, 'crit');
    this.showBanner(`⚡ 超武覺醒！【${evo.icon} ${evo.name}】${evo.description}`, 3.4);
    this.callbacks.onCutIn({
      avatarId: this.avatar.id,
      portraitUrl: this.avatar.portraitUrl,
      accentHex: evo.accentHex,
      skillLabel: `★ 超武覺醒・${evo.name}`,
      quote: evo.description.slice(0, 36),
    });
    this.callbacks.onEvolutionAwakened(evo);
    return true;
  }

  private updateEvolutionPowers(dt: number): void {
    if (this.awakenedEvolutions.size === 0 || this.timeStopActive) return;
    this.evoPulseTimer -= dt;
    if (this.evoPulseTimer > 0) return;
    this.evoPulseTimer = 1.85;

    const baseDmg = this.getEffectiveWeaponDamage();
    const nearby = this.enemies
      .filter((e) => Math.hypot(e.x - this.px, e.z - this.pz) < 16)
      .sort((a, b) => b.hp - a.hp);
    if (nearby.length === 0) return;

    if (this.awakenedEvolutions.has('crimson_senbonzakura')) {
      const target = nearby[0];
      const baseAng = Math.atan2(target.z - this.pz, target.x - this.px);
      for (const offset of [-0.28, 0, 0.28]) {
        this.spawnPlayerBulletAt(
          this.px,
          this.pz,
          baseAng + offset,
          Math.round(baseDmg * 1.45),
          24,
          0xfb7185,
          true,
          true,
          true,
          0,
          true,
          10,
          '🌸 千本櫻!'
        );
      }
      target.bleedStacks = Math.min(8, target.bleedStacks + 2);
      target.bleedTimer = Math.max(target.bleedTimer, 4.5);
      this.spawnAnimeSlashFx(this.px, this.pz, baseAng, 0xfb7185, 6.2);
    }

    if (this.awakenedEvolutions.has('golden_starfall')) {
      const targets = nearby.slice(0, 3);
      for (const t of targets) {
        this.spawnSkyBeam(t.x, t.z, 0xfacc15, 1.45);
        this.spawnRingFx(t.x, t.z, 0xfacc15, 3.8, 0.3);
        this.damageEnemy(t, Math.round(baseDmg * 2.15), {
          isCrit: true,
          ignoreShield: true,
          breakPower: 18,
          label: '☄️ 黃金星隕!',
        });
        this.spawnPickup(t.x, t.z, 'gold', Math.round(14 * this.getGoldMultiplier()));
      }
      soundEngine.play('timeResume', 1.2);
    }

    if (this.awakenedEvolutions.has('chrono_singularity')) {
      const t = nearby[0];
      this.spawnRingFx(t.x, t.z, 0x22d3ee, 6.4, 0.42);
      this.reflectBulletsIntoCounterBolts(t.x, t.z, 6.8, Math.round(baseDmg * 1.5));
      for (const e of nearby) {
        if (Math.hypot(e.x - t.x, e.z - t.z) <= 6.2) {
          this.damageEnemy(e, Math.round(baseDmg * 1.4), {
            ignoreShield: true,
            breakPower: 16,
            label: '🌌 奇點脈衝',
          });
        }
      }
      this.addTime(0.6);
      this.spawnFloatingText(this.px, 2.7, this.pz, '🌌 奇點回時 +0.6s', '#22d3ee', 'time');
    }

    if (this.awakenedEvolutions.has('root_storm_overdrive')) {
      for (let i = 0; i < 4; i += 1) {
        const t = nearby[i % nearby.length];
        const ang = Math.atan2(t.z - this.pz, t.x - this.px) + (i - 1.5) * 0.24;
        this.spawnPlayerBulletAt(
          this.px,
          this.pz,
          ang,
          Math.round(baseDmg * 1.35),
          21,
          0x34d399,
          false,
          false,
          true,
          2.8,
          true,
          8,
          '⚡ ROOT風暴'
        );
        this.applyTrojanStack(t, 2);
      }
    }

    if (this.awakenedEvolutions.has('solar_cataclysm')) {
      for (const t of nearby.slice(0, 3)) {
        this.spawnSkyBeam(t.x, t.z, 0xf97316, 1.85);
        this.spawnGroundScar(t.x, t.z, 0xf97316, 3.6);
        for (const e of nearby) {
          if (Math.hypot(e.x - t.x, e.z - t.z) <= 4.2) {
            this.damageEnemy(e, Math.round(baseDmg * 2.05), {
              isCrit: true,
              ignoreShield: true,
              breakPower: 28,
              label: '☀️ 日輪天罰!',
            });
          }
        }
      }
    }

    if (this.awakenedEvolutions.has('absolute_zero_aegis')) {
      this.spawnRingFx(this.px, this.pz, 0x38bdf8, 8.8, 0.44);
      for (const e of nearby) {
        if (Math.hypot(e.x - this.px, e.z - this.pz) <= 8.6) {
          e.chillTimer = Math.max(e.chillTimer, 4.2);
          this.damageEnemy(e, Math.round(baseDmg * 1.75), {
            isCrit: true,
            ignoreShield: true,
            breakPower: 16,
            label: '❄️ 絕對零度!',
          });
        }
      }
    }
  }

  public rerollChipChoices(): void {
    if (this.freeRerollsLeft > 0) {
      this.freeRerollsLeft -= 1;
      soundEngine.play('pickup');
      this.openChipSelection();
      this.emitHud();
      return;
    }
    const cost = this.getChipRerollCost();
    if (this.gold < cost) return;
    this.gold -= cost;
    this.rerollCountThisLevel += 1;
    soundEngine.play('pickup');
    this.openChipSelection();
    this.emitHud();
  }

  private getChipRerollCost(): number {
    if (this.freeRerollsLeft > 0) return 0;
    return 25 + this.rerollCountThisLevel * 15;
  }

  private openChipSelection(): void {
    this.modalLock = true;
    const pool = [...TECH_CHIPS];
    // Slightly favor chips that advance an unawakened Super Evolution matching current avatar/weapon!
    const matchingEvo = SUPER_EVOLUTIONS.find(
      (evo) =>
        !this.awakenedEvolutions.has(evo.id) &&
        (evo.matchingWeapons.includes(this.equippedWeapon.itemId as WeaponId) ||
          evo.matchingAvatars.includes(this.avatar.id))
    );
    const shuffled = pool.sort(() => Math.random() - 0.5);
    const choices = shuffled.slice(0, 3);
    if (matchingEvo && Math.random() < 0.55 && !choices.some((c) => c.id === matchingEvo.requiredChipId)) {
      const evoChip = TECH_CHIPS.find((c) => c.id === matchingEvo.requiredChipId);
      if (evoChip) choices[0] = evoChip;
    }
    this.callbacks.onLevelUpChoices(choices, this.getChipRerollCost(), this.gold, this.freeRerollsLeft);
  }

  private openEventShrinePrompt(shrine: (typeof this.eventShrines)[number]): void {
    this.pendingEventShrine = shrine;
    this.modalLock = true;
    if (shrine.kind === 'time_altar') {
      this.callbacks.onEventPrompt({
        eventId: shrine.id,
        kind: 'time_altar',
        kicker: 'HIGH RISK・HIGH REWARD・倒數已暫停',
        title: '🩸 禁忌時間祭壇',
        icon: '🩸',
        description: '以剩餘秒數作為代價，換取瞬間改寫戰局的傳說神裝或超武技能等級！',
        choices: [
          {
            id: 'altar_gear',
            title: '獻祭 6.0 秒 → 祈求【傳說／神話神裝】',
            subtitle: '必出傳說裝備（25% 機率直出神話紅裝！）',
            badge: '-6.0s',
            disabled: this.timeRemaining <= 7.0,
            tone: 'danger',
          },
          {
            id: 'altar_chips',
            title: '獻祭 4.0 秒 → 隨機技能直接 +2 級',
            subtitle: '優先強化可觸發超武覺醒的核心技能，加速流派成型！',
            badge: '-4.0s',
            disabled: this.timeRemaining <= 5.0,
            tone: 'cyan',
          },
          {
            id: 'leave',
            title: '保留時間離開祭壇',
            subtitle: '穩健推進不承擔風險',
            badge: '安全',
            tone: 'neutral',
          },
        ],
      });
    } else if (shrine.kind === 'black_market') {
      this.callbacks.onEventPrompt({
        eventId: shrine.id,
        kind: 'black_market',
        kicker: 'BLACK MARKET・目前持有 ◆ ' + this.gold,
        title: '🕶️ 地下黑市軍火商',
        icon: '🕶️',
        description: '「特工，金幣帶不進墳墓——趁現在現場換成保命秒數與神裝吧！」',
        choices: [
          {
            id: 'market_chrono',
            title: '時空充能膠囊（+8.0 秒 ＋ 時停 100%）',
            subtitle: '瞬間逆轉危急倒數並回滿時停核心！',
            badge: '◆ 80',
            disabled: this.gold < 80,
            tone: 'cyan',
          },
          {
            id: 'market_loot',
            title: '黑市機密傳說箱（必出史詩～傳說）',
            subtitle: '立刻開箱並可現場穿戴或冷凍存倉！',
            badge: '◆ 110',
            disabled: this.gold < 110,
            tone: 'gold',
          },
          {
            id: 'market_guard',
            title: '奈米強化護盾核心（護盾上限 +1 並補滿）',
            subtitle: '大幅提升容錯率，扛住 Boss 狂暴彈幕！',
            badge: '◆ 60',
            disabled: this.gold < 60,
            tone: 'gold',
          },
          {
            id: 'leave',
            title: '謝謝，暫時不需要',
            subtitle: '關閉黑市繼續探索',
            badge: '離開',
            tone: 'neutral',
          },
        ],
      });
    } else {
      this.callbacks.onEventPrompt({
        eventId: shrine.id,
        kind: 'trial_monolith',
        kicker: 'ZERO TRIAL・高壓賞金試煉',
        title: '⚡ 零秒極限試煉碑',
        icon: '⚡',
        description: '啟動後立即召喚 4 名試煉菁英！14 秒內全部斬殺即可抱走海量秒數、金幣與神裝！',
        choices: [
          {
            id: 'trial_start',
            title: '啟動試煉！14 秒內斬殺 4 名試煉菁英',
            subtitle: '成功獎勵：+10.0 秒、◆ 160 金幣、必出史詩／傳說裝備！',
            badge: '高報酬',
            tone: 'gold',
          },
          {
            id: 'leave',
            title: '先去打防禦節點，暫不啟動',
            subtitle: '跳過試煉保留狀態',
            badge: '略過',
            tone: 'neutral',
          },
        ],
      });
    }
  }

  public resolveEventChoice(choiceId: string): void {
    const shrine = this.pendingEventShrine;
    this.pendingEventShrine = null;
    this.modalLock = false;
    if (!shrine) return;

    shrine.used = true;
    this.scene.remove(shrine.mesh);
    this.disposeObject3D(shrine.mesh);
    shrine.labelEl.remove();

    if (choiceId === 'altar_gear' && this.timeRemaining > 7.0) {
      this.timeRemaining = Math.max(1.0, this.timeRemaining - 6.0);
      soundEngine.play('loot');
      this.spawnRingFx(shrine.x, shrine.z, 0xfb7185, 6.2, 0.45);
      const slot = (['weapon', 'armor', 'pet'] as GearSlot[])[Math.floor(Math.random() * 3)];
      const minRar = Math.random() < 0.28 ? 'mythic' : 'legendary';
      const rolled = rollGearLoot(slot, null, shrine.zoneLevel + 2, this.zeroDepth, this.getTotalLuck() + 0.3, minRar);
      this.openGearPrompt(rolled, null);
    } else if (choiceId === 'altar_chips' && this.timeRemaining > 5.0) {
      this.timeRemaining = Math.max(1.0, this.timeRemaining - 4.0);
      const matchingEvo = SUPER_EVOLUTIONS.find(
        (evo) =>
          !this.awakenedEvolutions.has(evo.id) &&
          (evo.matchingWeapons.includes(this.equippedWeapon.itemId as WeaponId) ||
            evo.matchingAvatars.includes(this.avatar.id))
      );
      const targetChipId = matchingEvo ? matchingEvo.requiredChipId : TECH_CHIPS[Math.floor(Math.random() * 10)].id;
      this.collectedChips.push(targetChipId, targetChipId);
      this.chipCounts[targetChipId] = (this.chipCounts[targetChipId] || 0) + 2;
      if (targetChipId === 'aegis_orbit') this.recomputeMaxGuard(true);
      if (targetChipId === 'phantom_swords' || targetChipId === 'aegis_orbit') this.rebuildOrbitModules();
      soundEngine.play('levelUp');
      this.spawnSkyBeam(this.px, this.pz, 0x22d3ee, 1.8);
      const awakened = this.checkSuperEvolutions();
      if (!awakened) {
        const spec = TECH_CHIPS.find((c) => c.id === targetChipId);
        this.showBanner(`🩸 祭壇賜福！${spec?.icon || '⚡'} ${spec?.name || targetChipId} 連升 2 級！`, 2.4);
      }
    } else if (choiceId === 'market_chrono' && this.gold >= 80) {
      this.gold -= 80;
      this.addTime(8.0);
      this.timeStopGauge = 100;
      soundEngine.play('revive');
      this.spawnRingFx(this.px, this.pz, 0x22d3ee, 6.5, 0.42);
      this.spawnFloatingText(this.px, 2.8, this.pz, '🕶️ 黑市充能 +8.0s & 時停滿載!', '#22d3ee', 'time');
    } else if (choiceId === 'market_loot' && this.gold >= 110) {
      this.gold -= 110;
      soundEngine.play('loot');
      const slot = (['weapon', 'armor', 'pet'] as GearSlot[])[Math.floor(Math.random() * 3)];
      const minRar = Math.random() < 0.4 ? 'legendary' : 'epic';
      const rolled = rollGearLoot(slot, null, shrine.zoneLevel + 1, this.zeroDepth, this.getTotalLuck() + 0.2, minRar);
      this.openGearPrompt(rolled, null);
    } else if (choiceId === 'market_guard' && this.gold >= 60) {
      this.gold -= 60;
      this.bonusGuardFromMarket += 1;
      this.recomputeMaxGuard(true);
      soundEngine.play('levelUp');
      this.spawnRingFx(this.px, this.pz, 0x38bdf8, 5.5, 0.4);
      this.spawnFloatingText(this.px, 2.8, this.pz, '🛡️ 護盾上限 +1 並補滿!', '#38bdf8', 'crit');
    } else if (choiceId === 'trial_start') {
      const trialKinds: EnemyKind[] = ['vanguard', 'assassin', 'crusher', 'prism'];
      trialKinds.forEach((kind, idx) => {
        const a = (idx / 4) * Math.PI * 2 + 0.4;
        this.spawnEnemyInRoom(kind, shrine.roomId, shrine.zoneLevel + 1, shrine.x + Math.cos(a) * 4.2, shrine.z + Math.sin(a) * 4.2);
      });
      this.activeTrial = { remainingSec: 14.0, killsNeeded: 4, killsDone: 0, zoneLevel: shrine.zoneLevel };
      soundEngine.play('boss');
      this.spawnRingFx(shrine.x, shrine.z, 0x38bdf8, 8.2, 0.5);
      this.showBanner('⚡ 零秒試煉啟動！14 秒內擊敗 4 敵人贏取巨額賞金與神裝！', 2.8);
    }
    this.emitHud();
  }

  public triggerMiracleRevive(): void {
    if (!this.isPlaying || this.miracleReviveUsed) return;
    this.miracleReviveUsed = true;
    this.modalLock = false;
    this.timeRemaining = Math.min(this.getTimeHardCap(), 15.0);
    this.timeStopGauge = 100;
    this.recomputeMaxGuard(true);
    this.invulnTimer = 2.2;
    this.clearEnemyBulletsInRadius(this.px, this.pz, 14.0);
    soundEngine.play('revive');
    this.spawnSkyBeam(this.px, this.pz, 0xfacc15, 2.6);
    this.spawnRingFx(this.px, this.pz, 0xfacc15, 11.5, 0.55);
    this.spawnFloatingText(this.px, 3.0, this.pz, '⚡ 零秒奇蹟續命 +15.0s!', '#facc15', 'time');
    this.showBanner('⚡ 時空倒流奇蹟續命成功！全力反殺吧！', 2.4);
    this.emitHud();
  }

  public declineMiracleRevive(): void {
    this.modalLock = false;
    this.finishRun('time_up');
  }

  private applyChronoLighting(frozen: boolean): void {
    const biome = this.dungeonPlan.biome;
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
      this.scene.background = new THREE.Color(biome.bgHex);
      this.scene.fog = new THREE.Fog(biome.fogHex, 38, 86);
      this.hemiLight.color.setHex(biome.hemiSky);
      this.hemiLight.groundColor.setHex(biome.hemiGround);
      this.hemiLight.intensity = 1.44;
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
    if (this.perfectDodgeCooldown > 0) this.perfectDodgeCooldown = Math.max(0, this.perfectDodgeCooldown - dt);
    if (this.sakuraParryTimer > 0) this.sakuraParryTimer = Math.max(0, this.sakuraParryTimer - dt);
    if (this.gildedOverclockTimer > 0) this.gildedOverclockTimer = Math.max(0, this.gildedOverclockTimer - dt);
    if (this.gildedReloadTimer > 0) {
      this.gildedReloadTimer -= dt;
      if (this.gildedReloadTimer <= 0) {
        this.gildedAmmo = 6;
        soundEngine.play('pickup', 1.15);
      }
    }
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
      const dailyStopMult = this.dailySpec ? this.dailySpec.stopDrainMult : 1.0;
      const eff =
        Math.pow(0.75, this.chipCounts.stop_duration || 0) *
        (1 - this.metaLevels.stopGaugeLevel * 0.045) *
        (1 - armorStopEff) *
        dailyStopMult;
      this.timeStopGauge -= this.avatar.stopDrainPerSec * Math.max(0.22, eff) * dt;
      this.unfreezeCharge = Math.min(100, this.unfreezeCharge + dt * 16);
      if (this.timeStopGauge <= 0) {
        this.timeStopGauge = 0;
        this.endTimeStop();
      }
    } else {
      const petRecharge = this.equippedPet ? PETS[this.equippedPet.itemId as PetId]?.stopRechargeBonus || 0 : 0;
      const comboBonus = Math.min(5, this.comboCount * 0.14);
      const recharge = 9.0 + this.metaLevels.stopGaugeLevel * 1.1 + petRecharge + comboBonus;
      this.timeStopGauge = Math.min(100, this.timeStopGauge + recharge * dt);

      this.timeRemaining -= dt;
      if (this.timeRemaining <= 0) {
        this.timeRemaining = 0;
        this.handleTimeDepleted();
        return;
      }

      // Tick active Zero Trial countdown
      if (this.activeTrial) {
        this.activeTrial.remainingSec -= dt;
        if (this.activeTrial.remainingSec <= 0) {
          this.activeTrial = null;
          this.showBanner('⏱️ 試煉倒數結束！下次再挑戰極限斬殺！', 2.0);
        }
      }

      // Tick awakened Super Weapon Evolutions
      this.updateEvolutionPowers(dt);
    }

    // Movement & Dash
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
    this.updateCurrentRoom();

    // Time-Stop Delayed Slash Marks!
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
          if (this.avatar.id === 'sakura') this.sakuraFocus = Math.min(5, this.sakuraFocus + 1);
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
      const nodeTarget = this.findNearestSecurityNode(this.px, this.pz, weaponSpec.range + 1.5);
      if (this.manualAim) {
        this.facing = Math.atan2(this.manualAimWorldZ - this.pz, this.manualAimWorldX - this.px);
        const nearThreat = this.findNearestEnemy(this.px, this.pz, weaponSpec.range + 6);
        if (this.attackTimer <= 0 && (nearThreat || nodeTarget)) {
          this.attackTimer = this.getEffectiveAttackCooldownMs();
          this.performWeaponAttack(nearThreat, nodeTarget);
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
            this.performWeaponAttack(target, nodeTarget);
          }
        } else if (nodeTarget && this.attackTimer <= 0) {
          this.facing = Math.atan2(nodeTarget.z - this.pz, nodeTarget.x - this.px);
          this.attackTimer = this.getEffectiveAttackCooldownMs();
          this.performWeaponAttack(null, nodeTarget);
        }
      }
      this.updateCompanionPet(dt);
    }

    this.updateHeroAnimation(dt, movedDist);
    this.updateActiveSkillModules(dt);
    this.updateSpecialEntities(dt);

    this.heroLight.position.set(this.px, 3.2, this.pz);
    this.dirLight.position.set(this.px + 16, 28, this.pz + 18);
    this.dirLight.target.position.set(this.px, 0, this.pz);

    if (!this.timeStopActive) {
      this.zoneRespawnTimer += dt;
      if (this.zoneRespawnTimer >= 5.2) {
        this.zoneRespawnTimer = 0;
        this.maintainRoomPatrols();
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

  private updateCurrentRoom(): void {
    for (const r of this.dungeonPlan.rooms) {
      if (Math.abs(this.px - r.cx) <= r.halfW && Math.abs(this.pz - r.cz) <= r.halfD) {
        if (this.currentRoom.id !== r.id) {
          this.currentRoom = r;
          this.highestZoneLevelReached = Math.max(this.highestZoneLevelReached, r.zoneLevel);
          if (r.role === 'boss') {
            this.showBanner(`⚠️ ${this.dungeonPlan.bossSpec.name}：${this.dungeonPlan.bossSpec.mechanicHint}`, 3.2);
          } else {
            this.showBanner(`進入 ${r.name}`, 1.6);
          }
        }
        return;
      }
    }
  }

  private maintainRoomPatrols(): void {
    if (this.enemies.length >= 22) return;
    const r = this.currentRoom;
    if (r.role === 'boss') return;
    const inRoom = this.enemies.filter((e) => e.roomId === r.id).length;
    if (inRoom < 3) {
      const pool: EnemyKind[] =
        r.role === 'vault'
          ? ['goldbot', 'vanguard', 'prism']
          : r.role === 'node'
            ? ['vanguard', 'assassin', 'leech', 'splitter']
            : ['striker', 'sniper', 'vanguard', 'assassin', 'splitter'];
      const kind = pool[Math.floor(Math.random() * pool.length)];
      let sx = r.cx + (Math.random() - 0.5) * 12;
      let sz = r.cz + (Math.random() - 0.5) * 12;
      if (Math.hypot(sx - this.px, sz - this.pz) < 6.0) {
        sx = r.cx + (this.px > r.cx ? -6.0 : 6.0);
        sz = r.cz + (this.pz > r.cz ? -6.0 : 6.0);
      }
      this.spawnEnemyInRoom(kind, r.id, r.zoneLevel, sx, sz);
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
        this.petAttackTimer = 0.78;
        const a = Math.atan2(t.z - this.pz, t.x - this.px);
        const dmg = Math.round(this.equippedPet.baseValue * (1 + this.metaLevels.damageLevel * 0.12));
        this.spawnPlayerBulletAt(this.px, this.pz, a, dmg, 24, petSpec.color, false, false, true, 0);
      }
    }

    if (petSpec.id === 'bounty_bot') {
      this.petGoldTimer -= dt;
      if (this.petGoldTimer <= 0) {
        this.petGoldTimer = 4.8;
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
          this.spawnRingFx(cr.x, cr.z, 0x22d3ee, 2.4, 0.26);
          this.spawnPickup(cr.x + 0.3, cr.z, 'gold', Math.round(16 * this.getGoldMultiplier()));
          this.spawnPickup(cr.x - 0.3, cr.z, 'xp', 20);
          this.spawnPickup(cr.x, cr.z + 0.3, 'time', 1.8 * this.getTimeBonusMultiplier());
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
        this.spawnRingFx(this.px, this.pz, 0x34d399, 8.0, 0.52);
        this.addTime(8.0);
        this.spawnFloatingText(this.px, 2.8, this.pz, '🎉 救出冷凍師・諾娃 (+8.0s)!', '#34d399', 'time');
        this.showBanner('❄️ 基地冷凍裝備庫已永久解鎖！點左上裝備欄隨時檢視／冷凍神裝！', 3.2);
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
        this.spawnRingFx(c.x, c.z, c.tier === 'legendary' ? 0xfacc15 : 0x38bdf8, 4.2, 0.36);

        const timeGain = (c.tier === 'legendary' ? 5.5 : c.tier === 'gold' ? 4.0 : 2.8) * this.getTimeBonusMultiplier();
        this.addTime(timeGain);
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

    for (const ev of this.eventShrines) {
      if (ev.used) continue;
      if (Math.hypot(this.px - ev.x, this.pz - ev.z) <= 2.4) {
        this.openEventShrinePrompt(ev);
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
    this.callbacks.onGearLootPrompt(item, current, this.getSalvageValue(item), this.npcRescued, this.frozenCount, this.cryoCap);
  }

  // ==================== WEAPONS, CLASS ATTACK LOOPS & 3-HIT COMBO ====================
  private spawnAnimeSlashFx(x: number, z: number, angle: number, colorNum: number, size: number): void {
    const finalColor = this.activeVfxColor ?? colorNum;
    const tex = getAnimeSlashTexture(finalColor);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0.78,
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
      life: 0.2,
      maxLife: 0.2,
      expandRate: 1.35,
      spinZ: this.comboStep % 2 === 0 ? 5.0 : -5.0,
      maxOpacity: 0.78,
    });
  }

  private spawnLightningArc(x1: number, z1: number, x2: number, z2: number, colorNum: number): void {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.max(0.5, Math.hypot(dx, dz));
    const ang = Math.atan2(dz, dx);
    const beam = new THREE.Mesh(
      unitCubeGeo,
      new THREE.MeshBasicMaterial({ color: colorNum, transparent: true, opacity: 0.9 })
    );
    beam.scale.set(len, 0.2, 0.24);
    beam.position.set((x1 + x2) / 2, 1.05, (z1 + z2) / 2);
    beam.rotation.y = -ang;
    this.scene.add(beam);
    this.fxList.push({ mesh: beam, life: 0.2, maxLife: 0.2, maxOpacity: 0.9 });
  }

  private performWeaponAttack(target: EnemyEntity | null, nodeTarget: SecurityNode3D | null): void {
    const spec = WEAPONS[this.equippedWeapon.itemId as WeaponId] || WEAPONS.chrono_twinblade;
    const baseDmg = this.getEffectiveWeaponDamage();
    const critChance = 0.16 + this.getTotalAffix('critPct');
    const critMult = 1.85;
    const waveLv = this.chipCounts.sakura_waves || 0;

    // Gilded Gunslinger 6-Chamber Revolver Mechanics!
    let gildedSixthShot = false;
    if (this.avatar.id === 'gilded') {
      if (this.gildedReloadTimer > 0) return; // Waiting for slow auto-reload (player should Dash to Tactical Reload!)
      this.gildedAmmo -= 1;
      if (this.gildedAmmo <= 0) {
        gildedSixthShot = true;
        this.gildedReloadTimer = 0.72;
        this.spawnFloatingText(this.px, 2.5, this.pz, '🔫 第6發黃金貫穿！（衝刺秒裝填）', '#facc15', 'gold');
      }
    }

    this.comboStep = (this.comboStep + 1) % 3;

    if (waveLv > 0) {
      for (let i = 0; i < Math.min(3, waveLv); i += 1) {
        const spread = (i - (Math.min(3, waveLv) - 1) / 2) * 0.24;
        this.spawnPlayerBulletAt(this.px, this.pz, this.facing + spread, Math.round(baseDmg * 0.65), 22, 0xf472b6, false, true, false, 0);
      }
    }

    if (spec.category === 'melee') {
      const isHeavy = spec.id === 'breaker_greatsword';
      soundEngine.play(isHeavy ? 'heavySlam' : 'slash');

      // Sakura Samurai crisp forward step-lunge on melee attacks!
      if (this.avatar.id === 'sakura' && target && Math.hypot(target.x - this.px, target.z - this.pz) > 1.8) {
        const step = this.stepWithCollisions(this.px, this.pz, Math.cos(this.facing) * 0.65, Math.sin(this.facing) * 0.65);
        this.px = step.x;
        this.pz = step.z;
      }

      if (this.heroAnim === 'none' || this.heroAnim.startsWith('slash')) {
        this.playHeroAnim(this.comboStep === 0 ? 'slash1' : this.comboStep === 1 ? 'slash2' : 'slash3', this.comboStep === 2 ? 0.34 : 0.24);
      }

      this.spawnAnimeSlashFx(this.px, this.pz, this.facing, spec.color, spec.range * (this.comboStep === 2 ? 2.0 : 1.7));
      this.damageCratesInRadius(this.px, this.pz, spec.range);
      if (nodeTarget) this.damageSecurityNodesInRadius(this.px, this.pz, spec.range + 0.6, Math.round(baseDmg * (this.comboStep === 2 ? 1.45 : 1.0)));

      let hitAny = false;
      for (const e of [...this.enemies]) {
        const dist = Math.hypot(e.x - this.px, e.z - this.pz);
        if (dist <= spec.range + e.radius) {
          const ang = Math.atan2(e.z - this.pz, e.x - this.px);
          const diff = Math.abs(Math.atan2(Math.sin(ang - this.facing), Math.cos(ang - this.facing)));
          if (this.comboStep === 2 || diff <= spec.arcRad * 0.65 || dist < 2.2) {
            const behind = this.isBehindEnemy(e);
            const isCrit = Math.random() < critChance || this.comboStep === 2 || behind || gildedSixthShot;
            const dmg = Math.round(
              baseDmg * (this.comboStep === 2 ? 1.38 : 1.0) * (behind ? 1.45 : 1.0) * (gildedSixthShot ? 2.1 : 1.0) * (isCrit ? critMult : 1.0)
            );
            if (spec.id === 'sakura_katana') e.bleedStacks = Math.min(25, e.bleedStacks + 1);
            if (this.avatar.id === 'sakura' && (behind || this.comboStep === 2)) {
              this.sakuraFocus = Math.min(5, this.sakuraFocus + 1);
            }
            if (this.avatar.id === 'hacker') this.applyTrojanStack(e, 1);
            this.applyHitToEnemy(e, dmg, {
              isCrit,
              knockback: isHeavy ? 3.5 : 1.6,
              label: behind ? '背擊暴傷!' : gildedSixthShot ? '黃金第6擊!' : undefined,
              ignoreShield: gildedSixthShot || (this.comboStep === 2 && isHeavy),
              breakPower: behind ? 14 : this.comboStep === 2 ? 9 : 4,
            });
            hitAny = true;
          }
        }
      }
      if (hitAny && (isHeavy || this.comboStep === 2)) {
        this.triggerHitstop(isHeavy ? 0.04 : 0.025);
        this.triggerShake(0.1, isHeavy ? 0.2 : 0.1);
        if (this.comboStep === 2) this.cameraZoomPunch = Math.max(this.cameraZoomPunch, 0.09);
      }
      if (spec.id === 'chrono_twinblade' && this.comboStep === 2) {
        this.spawnPlayerBulletAt(this.px, this.pz, this.facing, Math.round(baseDmg * 0.9), 21, spec.color, true, true, false, 0);
      }
      return;
    }

    if (spec.category === 'chain') {
      soundEngine.play('skill');
      if (this.heroAnim === 'none' || this.heroAnim.startsWith('slash')) {
        this.playHeroAnim(this.comboStep % 2 === 0 ? 'slash1' : 'slash2', 0.24);
      }
      if (nodeTarget) this.damageSecurityNodesInRadius(this.px, this.pz, spec.range + 1.0, baseDmg);
      const hitList = [...this.enemies]
        .filter((e) => Math.hypot(e.x - this.px, e.z - this.pz) <= spec.range + e.radius)
        .sort((a, b) => Math.hypot(a.x - this.px, a.z - this.pz) - Math.hypot(b.x - this.px, b.z - this.pz))
        .slice(0, 3 + Math.min(2, waveLv));
      let prevX = this.px;
      let prevZ = this.pz;
      for (const e of hitList) {
        this.spawnLightningArc(prevX, prevZ, e.x, e.z, spec.color);
        if (this.avatar.id === 'hacker') this.applyTrojanStack(e, 1);
        const isCrit = Math.random() < critChance || gildedSixthShot;
        this.applyHitToEnemy(e, Math.round(baseDmg * (gildedSixthShot ? 2.1 : 1) * (isCrit ? critMult : 1)), {
          isCrit,
          knockback: 1.0,
          ignoreShield: gildedSixthShot,
          breakPower: 6,
        });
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
      this.spawnLightningArc(this.px, this.pz, endX, endZ, gildedSixthShot ? 0xfacc15 : 0x38bdf8);
      if (nodeTarget) this.damageSecurityNodesInRadius(nodeTarget.x, nodeTarget.z, 2.0, Math.round(baseDmg * 1.25));
      for (const e of [...this.enemies]) {
        if (this.pointToSegmentDist(e.x, e.z, this.px, this.pz, endX, endZ) <= e.radius + 0.85) {
          if (this.avatar.id === 'hacker') this.applyTrojanStack(e, 1);
          const isCrit = Math.random() < critChance || gildedSixthShot;
          this.applyHitToEnemy(e, Math.round(baseDmg * (gildedSixthShot ? 2.3 : 1) * (isCrit ? critMult : 1)), {
            isCrit,
            knockback: 2.0,
            label: gildedSixthShot ? '🔫 黃金磁軌貫穿!' : undefined,
            ignoreShield: gildedSixthShot,
            breakPower: gildedSixthShot ? 18 : 7,
          });
        }
      }
      this.triggerShake(0.08, 0.12);
      return;
    }

    soundEngine.play('shoot');
    this.shootHandToggle = !this.shootHandToggle;
    if (this.heroAnim === 'none' || this.heroAnim === 'shoot') this.playHeroAnim('shoot', 0.18);
    const totalShots = (spec.id === 'frost_drones' ? 3 : spec.id === 'gilded_pistols' ? 2 : 1) + (this.comboStep === 2 ? 1 : 0);
    const aimBase = this.manualAim
      ? this.facing
      : target
        ? Math.atan2(target.z - this.pz, target.x - this.px)
        : nodeTarget
          ? Math.atan2(nodeTarget.z - this.pz, nodeTarget.x - this.px)
          : this.facing;
    for (let i = 0; i < totalShots; i += 1) {
      const spread = totalShots === 1 ? 0 : (i - (totalShots - 1) / 2) * 0.13;
      const isCrit = Math.random() < critChance || gildedSixthShot;
      this.spawnPlayerBulletAt(
        this.px,
        this.pz,
        aimBase + spread,
        Math.round(baseDmg * (gildedSixthShot ? 2.3 : 1) * (isCrit ? critMult : 1)),
        gildedSixthShot ? 30 : 25,
        gildedSixthShot ? 0xfacc15 : spec.color,
        isCrit,
        this.comboStep === 2 || gildedSixthShot,
        spec.id === 'frost_drones',
        0,
        gildedSixthShot,
        gildedSixthShot ? 16 : 4,
        gildedSixthShot ? '🔫 黃金第6發!' : undefined
      );
    }
  }

  private spawnPlayerBulletAt(
    ox: number,
    oz: number,
    angle: number,
    damage: number,
    speed: number,
    color: number,
    isCrit: boolean,
    pierce: boolean,
    homing: boolean,
    aoeRadius: number,
    ignoreShield = false,
    breakPower = 4,
    label?: string
  ): void {
    const mesh = new THREE.Mesh(unitCubeGeo, new THREE.MeshBasicMaterial({ color: isCrit ? 0xfef08a : color }));
    mesh.scale.set(ignoreShield ? 1.15 : 0.8, 0.24, 0.26);
    const sx = ox + Math.cos(angle) * 0.85;
    const sz = oz + Math.sin(angle) * 0.85;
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
      life: 1.25,
      isCrit,
      hitIds: new Set<number>(),
      pierce,
      homing,
      aoeRadius,
      color,
      ignoreShield,
      breakPower,
      label,
    });
  }

  // ==================== 10 ENEMY TYPES + 4 ROTATING FLOOR BOSSES ====================
  private spawnEnemyInRoom(kind: EnemyKind, roomId: string, zoneLevel: number, x: number, z: number): void {
    const bossId = this.dungeonPlan.bossSpec.id;
    const rig = createEnemyVoxelRig(kind, bossId);
    rig.root.position.set(x, 0, z);
    this.scene.add(rig.root);

    // Properly scaled exponential HP curve so high ZERO layers demand real tactics & skill usage!
    const depthMult = Math.pow(1.34, this.zeroDepth);
    const lvScale = (1 + (zoneLevel - 1) * 0.28) * depthMult;
    const stats: Record<
      EnemyKind,
      { hp: number; speed: number; radius: number; score: number; gold: number; time: number; xp: number }
    > = {
      striker: { hp: 82, speed: 4.7, radius: 0.78, score: 90, gold: 10, time: 1.5, xp: 18 },
      sniper: { hp: 96, speed: 3.0, radius: 0.85, score: 125, gold: 12, time: 1.9, xp: 24 },
      vanguard: { hp: 210, speed: 2.8, radius: 1.12, score: 240, gold: 24, time: 3.2, xp: 40 },
      assassin: { hp: 115, speed: 5.5, radius: 0.82, score: 200, gold: 20, time: 2.6, xp: 34 },
      prism: { hp: 145, speed: 1.2, radius: 0.95, score: 210, gold: 22, time: 2.8, xp: 36 },
      leech: { hp: 130, speed: 3.6, radius: 0.88, score: 230, gold: 24, time: 3.6, xp: 38 },
      splitter: { hp: 165, speed: 3.2, radius: 1.0, score: 205, gold: 20, time: 2.6, xp: 34 },
      crusher: { hp: 235, speed: 2.7, radius: 1.18, score: 245, gold: 24, time: 3.2, xp: 40 },
      carrier: { hp: 180, speed: 2.5, radius: 1.05, score: 215, gold: 22, time: 2.9, xp: 36 },
      goldbot: { hp: 200, speed: 3.2, radius: 1.05, score: 280, gold: 52, time: 3.0, xp: 42 },
      boss: {
        hp: Math.round(1350 * this.dungeonPlan.bossSpec.hpMult),
        speed: this.dungeonPlan.bossSpec.speed,
        radius: 2.05,
        score: 3200,
        gold: 200,
        time: 16.0,
        xp: 220,
      },
    };

    const st = stats[kind];
    const maxHp = Math.round(st.hp * lvScale);
    const hasFrontShield = kind === 'vanguard' || (kind === 'boss' && bossId === 'titan');

    const hpEl = document.createElement('div');
    hpEl.className = 'enemy-hp-mini';
    hpEl.innerHTML = '<div class="enemy-hp-fill"></div>';
    hpEl.style.display = 'none';
    this.overlayLayer.appendChild(hpEl);

    const tagEl = document.createElement('div');
    tagEl.className = 'enemy-lv-tag';
    tagEl.textContent =
      kind === 'vanguard'
        ? '🛡️ 舉盾・繞背'
        : kind === 'leech'
          ? '⏳ 噬時機'
          : kind === 'assassin'
            ? '⚡ 刺客'
            : kind === 'prism'
              ? '🔺 雷射塔'
              : `LV.${zoneLevel}`;
    tagEl.style.display = 'none';
    this.overlayLayer.appendChild(tagEl);

    this.enemies.push({
      id: this.nextEntityId++,
      kind,
      bossId,
      roomId,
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
      attackCooldown: 0.9 + Math.random() * 1.1,
      bossPhaseIdx: 0,
      bossPhase2: false,
      hasFrontShield,
      frontShieldBroken: false,
      breakValue: 0,
      brokenTimer: 0,
      stunTimer: 0,
      trojanStacks: 0,
      slashMarks: 0,
      slashMarkMesh: null,
      markCooldown: 0,
      bleedStacks: 0,
      bleedTimer: 0.55,
      chillTimer: 0,
      leechTetherTimer: 0,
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

      // Sakura Skill 2 Mikiri Parry intercepts bullets cleanly and grants Sakura Focus!
      if (this.sakuraParryTimer > 0 && Math.hypot(this.px - b.x, this.pz - b.z) <= 3.0) {
        this.sakuraFocus = Math.min(5, this.sakuraFocus + 1);
        soundEngine.play('slash', 1.45);
        this.spawnRingFx(b.x, b.z, 0xf472b6, 1.8, 0.22);
        this.spawnFloatingText(b.x, 2.2, b.z, '🌸 見切消彈 +1刀意', '#f472b6', 'crit');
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
      if (e.trojanStacks > 0) e.rig.trojanAura.rotation.z += dt * 2.5;

      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        if (e.hitFlash <= 0 && !this.timeStopActive) {
          e.rig.materials.forEach((m, idx) => {
            m.color.setHex(e.chillTimer > 0 ? 0x7dd3fc : e.rig.baseColors[idx]);
            m.emissive.setHex(e.brokenTimer > 0 ? 0xfacc15 : e.bossPhase2 ? 0xe11d48 : e.chillTimer > 0 ? 0x0284c7 : 0x000000);
            m.emissiveIntensity = e.brokenTimer > 0 ? 0.65 : e.bossPhase2 ? 0.5 : e.chillTimer > 0 ? 0.35 : 0;
          });
        }
      }

      if (this.timeStopActive) continue;

      // Boss Stagger / BREAK recovery window!
      if (e.brokenTimer > 0) {
        e.brokenTimer -= dt;
        e.rig.body.position.y = Math.sin(performance.now() * 0.02) * 0.08;
        if (e.brokenTimer <= 0) {
          e.breakValue = 0;
          e.rig.body.position.y = 0;
          this.showBanner(`⚠️ ${this.dungeonPlan.bossSpec.name} 從破防狀態恢復！`, 1.8);
        }
        continue;
      }

      if (e.stunTimer > 0) {
        e.stunTimer -= dt;
        continue;
      }

      const dist = Math.hypot(this.px - e.x, this.pz - e.z);
      if (dist > 24) continue;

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
          this.damageEnemy(e, Math.max(6, Math.round(e.bleedStacks * 9)), { ignoreShield: true });
          if (e.hp <= 0) continue;
        }
      }

      // Time-Leech Drone actively siphons your countdown timer if left alive nearby!
      if (e.kind === 'leech' && dist <= 9.5) {
        this.timeRemaining = Math.max(0.2, this.timeRemaining - 0.72 * dt);
        e.leechTetherTimer -= dt;
        if (e.leechTetherTimer <= 0) {
          e.leechTetherTimer = 0.28;
          this.spawnLightningArc(e.x, e.z, this.px, this.pz, 0xe879f9);
        }
      }

      const ang = Math.atan2(this.pz - e.z, this.px - e.x);
      const trojanSlow = 1 - e.trojanStacks * 0.08;
      const chillMult = (e.chillTimer > 0 ? 0.55 : 1.0) * trojanSlow;

      if (e.state === 'telegraph') {
        e.stateTimer -= dt;
        e.rig.body.position.y = Math.abs(Math.sin(e.stateTimer * 18)) * 0.22;
        if (e.stateTimer <= 0) {
          e.state = 'recover';
          e.stateTimer = e.kind === 'boss' ? 0.45 : 0.36;
          e.rig.body.position.y = 0;
        }
      } else if (e.state === 'recover') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) e.state = 'chase';
      } else {
        // Shielded enemies rotate slightly slower so skilled players can circle behind their back!
        if (e.hasFrontShield && !e.frontShieldBroken) {
          const diff = Math.atan2(Math.sin(ang - e.facing), Math.cos(ang - e.facing));
          e.facing += diff * Math.min(1, dt * 2.2);
        } else {
          e.facing = ang;
        }
        e.attackCooldown -= dt * chillMult;
        const desiredDist =
          e.kind === 'sniper' || e.kind === 'prism'
            ? 8.0
            : e.kind === 'carrier' || e.kind === 'leech'
              ? 6.6
              : e.radius + 1.5;

        if (dist > desiredDist && e.kind !== 'prism') {
          const mv = this.stepWithCollisions(
            e.x,
            e.z,
            Math.cos(ang) * e.speed * chillMult * dt,
            Math.sin(ang) * e.speed * chillMult * dt
          );
          e.x = mv.x;
          e.z = mv.z;
          e.walkCycle += dt * 11 * chillMult;
          e.rig.leftLimb.rotation.x = Math.sin(e.walkCycle) * 0.55;
          e.rig.rightLimb.rotation.x = -Math.sin(e.walkCycle) * 0.55;
        } else if (e.kind === 'prism') {
          e.rig.body.rotation.y += dt * 2.2;
        }

        const triggerRange = e.kind === 'striker' || e.kind === 'vanguard' ? 5.0 : e.kind === 'crusher' ? 4.4 : 16;
        if (e.attackCooldown <= 0 && dist <= triggerRange) {
          this.startEnemyAttack(e, ang);
        }
      }

      e.rig.root.position.set(e.x, 0, e.z);
      if (e.kind !== 'prism') e.rig.body.rotation.y = Math.PI / 2 - e.facing;
    }
  }

  private startEnemyAttack(e: EnemyEntity, ang: number): void {
    const timeDmg = 3.2 + Math.min(3.0, this.zeroDepth * 0.35 + (e.zoneLevel - 1) * 0.18);

    if (e.kind === 'striker' || e.kind === 'vanguard') {
      e.state = 'telegraph';
      e.stateTimer = 0.62;
      e.attackCooldown = 2.0;
      const lungeAng = e.hasFrontShield && !e.frontShieldBroken ? e.facing : ang;
      this.createLineTelegraph(e.x, e.z, lungeAng, 5.0, e.kind === 'vanguard' ? 2.0 : 1.45, 0.62, timeDmg, e.id, () => {
        if (e.hp <= 0) return;
        const landed = this.stepWithCollisions(e.x, e.z, Math.cos(lungeAng) * 3.8, Math.sin(lungeAng) * 3.8);
        e.x = landed.x;
        e.z = landed.z;
      });
    } else if (e.kind === 'assassin') {
      // Phase Assassin blinks near player flank and slashes!
      soundEngine.play('dash', 1.4);
      const blinkAng = ang + Math.PI + (Math.random() - 0.5) * 1.1;
      const bx = this.px + Math.cos(blinkAng) * 3.2;
      const bz = this.pz + Math.sin(blinkAng) * 3.2;
      if (this.isPointWalkable(bx, bz) && !this.hitsObstacle(bx, bz, 0.6)) {
        this.spawnRingFx(e.x, e.z, 0xc084fc, 2.2, 0.25);
        e.x = bx;
        e.z = bz;
      }
      const strikeAng = Math.atan2(this.pz - e.z, this.px - e.x);
      e.facing = strikeAng;
      e.state = 'telegraph';
      e.stateTimer = 0.55;
      e.attackCooldown = 2.3;
      this.createLineTelegraph(e.x, e.z, strikeAng, 5.2, 1.35, 0.55, timeDmg + 0.6, e.id, () => {
        if (e.hp <= 0) return;
        this.spawnAnimeSlashFx(e.x, e.z, strikeAng, 0xe879f9, 4.8);
      });
    } else if (e.kind === 'prism') {
      // Long piercing laser beam telegraph!
      soundEngine.play('warn');
      e.state = 'telegraph';
      e.stateTimer = 0.85;
      e.attackCooldown = 2.4;
      this.createLineTelegraph(e.x, e.z, ang, 14.0, 1.2, 0.85, timeDmg + 0.8, e.id, () => {
        if (e.hp <= 0) return;
        soundEngine.play('skill');
        this.spawnLightningArc(e.x, e.z, e.x + Math.cos(ang) * 14, e.z + Math.sin(ang) * 14, 0x22d3ee);
      });
    } else if (e.kind === 'leech') {
      e.state = 'recover';
      e.stateTimer = 0.35;
      e.attackCooldown = 2.2;
      for (let k = -1; k <= 1; k += 1) this.spawnEnemyBullet(e.x, e.z, ang + k * 0.28, 7.2, timeDmg, 0xe879f9);
    } else if (e.kind === 'splitter') {
      e.state = 'recover';
      e.stateTimer = 0.35;
      e.attackCooldown = 2.1;
      for (let k = 0; k < 6; k += 1) this.spawnEnemyBullet(e.x, e.z, ang + (k / 6) * Math.PI * 2, 7.4, timeDmg, 0xf97316);
    } else if (e.kind === 'crusher') {
      soundEngine.play('warn');
      e.state = 'telegraph';
      e.stateTimer = 0.85;
      e.attackCooldown = 2.4;
      const cx = e.x + Math.cos(ang) * 1.4;
      const cz = e.z + Math.sin(ang) * 1.4;
      this.createCircleTelegraph(cx, cz, 3.3, 0.85, timeDmg + 1.2, e.id, () => {
        soundEngine.play('heavySlam');
        this.spawnRingFx(cx, cz, 0xf97316, 3.5, 0.3);
        this.spawnGroundScar(cx, cz, 0xf97316, 2.8);
        for (let k = 0; k < 6; k += 1) this.spawnEnemyBullet(cx, cz, (k / 6) * Math.PI * 2, 7.2, timeDmg, 0xf97316);
      });
    } else if (e.kind === 'sniper') {
      e.state = 'recover';
      e.stateTimer = 0.35;
      e.attackCooldown = 2.0;
      soundEngine.play('shoot');
      for (let k = -1; k <= 1; k += 1) this.spawnEnemyBullet(e.x, e.z, ang + k * 0.22, 9.0, timeDmg, 0xf43f5e);
    } else if (e.kind === 'carrier' || e.kind === 'goldbot') {
      e.state = 'recover';
      e.stateTimer = 0.4;
      e.attackCooldown = 2.3;
      soundEngine.play('shoot');
      const count = e.kind === 'goldbot' ? 10 : 8;
      const col = e.kind === 'goldbot' ? 0xfacc15 : 0xe879f9;
      for (let k = 0; k < count; k += 1) this.spawnEnemyBullet(e.x, e.z, ang + (k / count) * Math.PI * 2, 6.8, timeDmg, col);
    } else {
      // 4 DISTINCT FLOOR BOSS ATTACK KITS!
      this.executeBossAttackPattern(e, ang, timeDmg);
    }
  }

  private executeBossAttackPattern(e: EnemyEntity, ang: number, timeDmg: number): void {
    const phase = e.bossPhaseIdx % (e.bossPhase2 ? 4 : 3);
    e.bossPhaseIdx += 1;
    e.attackCooldown = e.bossPhase2 ? 1.38 : 1.82;

    if (e.bossId === 'onikiri') {
      // Onikiri Blade Sovereign: Rapid Iaido Dash-Slashes & Crimson Blade Fans!
      if (phase === 0 || phase === 3) {
        soundEngine.play('warn');
        e.state = 'telegraph';
        e.stateTimer = 0.72;
        const lines = e.bossPhase2 ? [-0.32, 0, 0.32] : [0];
        lines.forEach((off, idx) => {
          const la = ang + off;
          this.createLineTelegraph(e.x, e.z, la, 13.5, 1.65, 0.72, timeDmg + 1.5, e.id, () => {
            if (e.hp <= 0) return;
            if (idx === 0) {
              soundEngine.play('slash', 0.75);
              const dash = this.stepWithCollisions(e.x, e.z, Math.cos(ang) * 7.5, Math.sin(ang) * 7.5);
              e.x = dash.x;
              e.z = dash.z;
            }
            this.spawnAnimeSlashFx(e.x, e.z, la, 0xf472b6, 9.5);
          });
        });
      } else if (phase === 1) {
        soundEngine.play('shoot');
        e.state = 'recover';
        e.stateTimer = 0.4;
        for (let k = -4; k <= 4; k += 1) this.spawnEnemyBullet(e.x, e.z, ang + k * 0.14, 10.6, timeDmg + 0.8, 0xf472b6);
      } else {
        soundEngine.play('warn');
        e.state = 'telegraph';
        e.stateTimer = 0.8;
        this.createCircleTelegraph(this.px, this.pz, 3.8, 0.8, timeDmg + 1.5, e.id, () => {
          soundEngine.play('heavySlam');
          this.spawnRingFx(this.px, this.pz, 0xf472b6, 4.2, 0.34);
        });
      }
      return;
    }

    if (e.bossId === 'titan') {
      // Storm Titan: Frontal Shield + Tracking Lightning Cages + Shockwave Pillars!
      if (phase === 0) {
        soundEngine.play('warn');
        e.state = 'telegraph';
        e.stateTimer = 0.88;
        const pts = [
          { x: this.px, z: this.pz },
          { x: this.px + 3.4, z: this.pz - 3.0 },
          { x: this.px - 3.4, z: this.pz + 3.0 },
        ];
        pts.forEach((pt, idx) => {
          this.createCircleTelegraph(pt.x, pt.z, 3.1, 0.88, timeDmg + 1.4, e.id, () => {
            if (idx === 0) soundEngine.play('heavySlam');
            this.spawnSkyBeam(pt.x, pt.z, 0x38bdf8, 1.3);
            this.spawnGroundScar(pt.x, pt.z, 0x38bdf8, 2.8);
          });
        });
      } else if (phase === 1) {
        soundEngine.play('boss');
        e.state = 'recover';
        e.stateTimer = 0.45;
        const count = e.bossPhase2 ? 16 : 12;
        for (let k = 0; k < count; k += 1) this.spawnEnemyBullet(e.x, e.z, ang + (k / count) * Math.PI * 2, 7.6, timeDmg + 1.0, 0x38bdf8);
      } else {
        soundEngine.play('warn');
        e.state = 'telegraph';
        e.stateTimer = 0.9;
        for (let k = 0; k < 4; k += 1) {
          const la = ang + (k * Math.PI) / 2;
          this.createLineTelegraph(e.x, e.z, la, 14.5, 1.55, 0.9, timeDmg + 1.6, e.id, () => {
            if (k === 0) soundEngine.play('heavySlam');
            this.spawnLightningArc(e.x, e.z, e.x + Math.cos(la) * 14.5, e.z + Math.sin(la) * 14.5, 0x38bdf8);
          });
        }
      }
      return;
    }

    if (e.bossId === 'omega') {
      // Omega Void Mothership: Spawns Time-Leech drones + Twin Void Beams + Spiral Orbs!
      if (phase === 0) {
        soundEngine.play('boss');
        e.state = 'recover';
        e.stateTimer = 0.5;
        const leeches = this.enemies.filter((o) => o.kind === 'leech' && o.hp > 0).length;
        if (leeches < 2) {
          this.spawnEnemyInRoom('leech', e.roomId, e.zoneLevel, e.x + 3.8, e.z + 2.2);
          this.showBanner('⚠️ 歐米茄釋放了「噬時無人機」—優先擊破以免被吸乾秒數！', 2.2);
        }
        for (let k = 0; k < 14; k += 1) this.spawnEnemyBullet(e.x, e.z, ang + (k / 14) * Math.PI * 2, 7.4, timeDmg + 0.8, 0xc084fc);
      } else if (phase === 1) {
        soundEngine.play('warn');
        e.state = 'telegraph';
        e.stateTimer = 0.88;
        for (const off of [-0.35, 0.35]) {
          const la = ang + off;
          this.createLineTelegraph(e.x, e.z, la, 15.5, 1.5, 0.88, timeDmg + 1.6, e.id, () => {
            soundEngine.play('skill');
            this.spawnLightningArc(e.x, e.z, e.x + Math.cos(la) * 15.5, e.z + Math.sin(la) * 15.5, 0xe879f9);
          });
        }
      } else {
        soundEngine.play('warn');
        e.state = 'telegraph';
        e.stateTimer = 0.9;
        this.createCircleTelegraph(this.px, this.pz, 3.6, 0.9, timeDmg + 1.6, e.id, () => {
          soundEngine.play('heavySlam');
          this.spawnRingFx(this.px, this.pz, 0xc084fc, 4.0, 0.35);
        });
      }
      return;
    }

    // Default Boss: Arbiter (Spiral Curtains + 3-Circle Slams + Phase 2 Rotating 4-Way Cross Laser!)
    if (phase === 0) {
      soundEngine.play('boss');
      e.state = 'recover';
      e.stateTimer = 0.45;
      const bulletCount = e.bossPhase2 ? 18 : 14;
      const bulletSpd = e.bossPhase2 ? 8.6 : 7.6;
      const spinOffset = e.bossPhase2 ? e.bossPhaseIdx * 0.22 : 0;
      for (let k = 0; k < bulletCount; k += 1) {
        this.spawnEnemyBullet(e.x, e.z, ang + spinOffset + (k / bulletCount) * Math.PI * 2, bulletSpd, timeDmg + 1.0, 0xf43f5e);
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
        this.createCircleTelegraph(pt.x, pt.z, 3.0, e.bossPhase2 ? 0.85 : 1.0, timeDmg + 1.4, e.id, () => {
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
        this.spawnEnemyBullet(e.x, e.z, ang + k * 0.16, e.bossPhase2 ? 10.4 : 9.6, timeDmg + 0.8, 0xfacc15);
      }
    } else {
      soundEngine.play('warn');
      e.state = 'telegraph';
      e.stateTimer = 0.92;
      const baseAngle = ang + (e.bossPhaseIdx % 2 === 0 ? 0 : Math.PI / 4);
      for (let k = 0; k < 4; k += 1) {
        const la = baseAngle + (k * Math.PI) / 2;
        this.createLineTelegraph(e.x, e.z, la, 15.5, 1.55, 0.92, timeDmg + 1.8, e.id, () => {
          if (k === 0) {
            soundEngine.play('heavySlam');
            this.triggerShake(0.24, 0.34);
          }
          this.spawnLightningArc(e.x, e.z, e.x + Math.cos(la) * 15.5, e.z + Math.sin(la) * 15.5, 0xf43f5e);
        });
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
      if (!this.enemies.some((e) => e.id === t.ownerEnemyId && e.hp > 0 && e.brokenTimer <= 0)) {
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

      // Allow ranged shots to damage Security Disruptor Nodes!
      let hitNode = false;
      for (const node of this.securityNodes) {
        if (!node.destroyed && Math.hypot(node.x - p.x, node.z - p.z) <= 1.35 + p.radius) {
          this.damageSecurityNodesInRadius(node.x, node.z, 0.5, p.damage);
          hitNode = true;
          break;
        }
      }
      if (hitNode && !p.pierce) {
        this.scene.remove(p.mesh);
        this.disposeObject3D(p.mesh);
        this.playerProjectiles.splice(i, 1);
        continue;
      }

      let consumed = false;
      for (const e of [...this.enemies]) {
        if (e.hp <= 0 || p.hitIds.has(e.id)) continue;
        if (Math.hypot(e.x - p.x, e.z - p.z) <= e.radius + p.radius) {
          p.hitIds.add(e.id);
          if (this.avatar.id === 'hacker') this.applyTrojanStack(e, 1);
          if (p.aoeRadius > 0) {
            this.spawnRingFx(p.x, p.z, p.color, p.aoeRadius, 0.28);
            for (const o of [...this.enemies]) {
              if (Math.hypot(o.x - p.x, o.z - p.z) <= p.aoeRadius + o.radius) {
                this.applyHitToEnemy(o, p.damage, {
                  isCrit: p.isCrit,
                  knockback: 1.6,
                  label: p.label || '爆裂彈',
                  ignoreShield: p.ignoreShield,
                  breakPower: p.breakPower ?? 4,
                  isPassiveChip: !p.ignoreShield,
                });
              }
            }
          } else {
            this.applyHitToEnemy(e, p.damage, {
              isCrit: p.isCrit,
              knockback: 1.2,
              label: p.label,
              ignoreShield: p.ignoreShield,
              breakPower: p.breakPower ?? 4,
            });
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

  private applyHitToEnemy(e: EnemyEntity, damage: number, opts: DamageOptions): void {
    const affixBleed = this.getTotalAffix('bleedBonus');
    if (affixBleed > 0) e.bleedStacks = Math.min(25, e.bleedStacks + affixBleed);
    this.damageEnemy(e, damage, opts);
  }

  private damageEnemy(e: EnemyEntity, damage: number, opts: DamageOptions = {}): void {
    if (e.hp <= 0) return;

    let finalDamage = damage;
    let finalLabel = opts.label;
    const isCrit = Boolean(opts.isCrit);

    // Passive chip damage reduced vs Bosses so active skills/mechanics are the real win condition!
    if (opts.isPassiveChip && e.kind === 'boss') {
      finalDamage = Math.max(1, Math.round(finalDamage * 0.52));
    }

    // Trojan vulnerability (+7% damage per stack!)
    if (e.trojanStacks > 0) {
      finalDamage = Math.round(finalDamage * (1 + e.trojanStacks * 0.07));
    }

    // FRONTAL ENERGY SHIELD CHECK (Vanguard & Titan Boss!)
    const behind = this.isBehindEnemy(e);
    if (e.hasFrontShield && !e.frontShieldBroken) {
      if (!behind && !opts.ignoreShield) {
        finalDamage = Math.max(1, Math.round(finalDamage * 0.18));
        soundEngine.play('hit', 0.68);
        this.spawnFloatingText(e.x, 2.5, e.z, '🛡️ 舉盾減傷！繞背破盾', '#38bdf8', 'normal');
      } else if (behind) {
        this.shatterEnemyFrontShield(e);
        finalDamage = Math.round(finalDamage * 1.9);
        finalLabel = '💥 繞背破盾！';
      }
    }

    // Boss BREAK state = 2.0× CRITICAL VULNERABILITY!
    if (e.brokenTimer > 0) {
      finalDamage = Math.round(finalDamage * 2.0);
    }

    // Elemental Synergy 1: ❄️ 碎冰爆擊
    if (
      e.chillTimer > 0 &&
      (isCrit || Boolean(finalLabel)) &&
      !finalLabel?.includes('絕對零度') &&
      !finalLabel?.includes('碎冰')
    ) {
      finalDamage = Math.round(finalDamage * 1.65);
      e.chillTimer *= 0.4;
      finalLabel = `❄️ 碎冰爆擊 ${(finalDamage * 12).toLocaleString()}!`;
      this.spawnRingFx(e.x, e.z, 0x7dd3fc, 2.9, 0.26);
      this.spawnGroundScar(e.x, e.z, 0x7dd3fc, 2.0);
      soundEngine.play('shatter', 1.25);
    }

    e.hp -= finalDamage;
    e.hitFlash = 0.09;
    e.staggerTilt = 1.0;
    e.rig.materials.forEach((m) => {
      m.emissive.setHex(0xffffff);
      m.emissiveIntensity = 0.9;
    });

    this.comboCount += 1;
    this.maxCombo = Math.max(this.maxCombo, this.comboCount);
    this.comboResetTimer = 3.5;

    // Boss Break / Stagger Gauge Accumulation!
    if (e.kind === 'boss' && e.hp > 0 && e.brokenTimer <= 0) {
      const bp = (opts.breakPower ?? (opts.isPassiveChip ? 1 : 5)) * (behind ? 1.5 : 1.0);
      e.breakValue = Math.min(100, e.breakValue + bp);
      if (e.breakValue >= 100) {
        e.brokenTimer = 4.0;
        this.shatterEnemyFrontShield(e);
        soundEngine.play('revive', 0.9);
        this.cameraZoomPunch = Math.max(this.cameraZoomPunch, 0.22);
        this.triggerShake(0.3, 0.4);
        this.spawnRingFx(e.x, e.z, 0xfacc15, 9.0, 0.48);
        this.showBanner('💥 BOSS 破防硬直（4秒 2× 易傷）！立刻傾瀉所有大招！', 2.6);
      }
    }

    // Boss Phase 2 Enrage at <= 50% HP!
    if (e.kind === 'boss' && !e.bossPhase2 && e.hp > 0 && e.hp <= e.maxHp * 0.5) {
      e.bossPhase2 = true;
      e.speed *= 1.22;
      soundEngine.play('boss');
      this.cameraZoomPunch = Math.max(this.cameraZoomPunch, 0.22);
      this.triggerShake(0.32, 0.44);
      this.spawnSkyBeam(e.x, e.z, 0xf43f5e, 1.6);
      this.spawnRingFx(e.x, e.z, 0xf43f5e, 8.8, 0.48);
      this.spawnGroundScar(e.x, e.z, 0xf43f5e, 4.8);
      this.showBanner(`⚠️ ${this.dungeonPlan.bossSpec.name} 進入二階段狂暴！`, 2.6);
    }

    const kb = opts.knockback ?? 0;
    if (kb !== 0 && !this.timeStopActive) {
      const ka = Math.atan2(e.z - this.pz, e.x - this.px);
      const resist = e.kind === 'boss' ? 0.14 : e.kind === 'crusher' || e.kind === 'vanguard' ? 0.35 : 1.0;
      e.vx += Math.cos(ka) * kb * 3.2 * resist;
      e.vz += Math.sin(ka) * kb * 3.2 * resist;
    }

    soundEngine.play('hit', 1 + Math.min(0.45, this.comboCount * 0.015));
    const displayNum = (finalDamage * 12).toLocaleString();
    const txt = finalLabel || (isCrit || e.brokenTimer > 0 ? `${displayNum}!` : displayNum);
    this.spawnFloatingText(
      e.x + (Math.random() - 0.5) * 0.7,
      2.3,
      e.z,
      txt,
      finalLabel || isCrit || e.brokenTimer > 0 ? '#facc15' : '#ffffff',
      finalLabel || isCrit || e.brokenTimer > 0 ? 'crit' : 'normal'
    );

    if (e.hp <= 0) this.shatterEnemy(e, isCrit || Boolean(opts.ignoreShield));
  }

  private shatterEnemy(e: EnemyEntity, wasExecuted: boolean): void {
    const wasBoss = e.kind === 'boss';
    soundEngine.play('shatter');

    const cubeCount = wasBoss ? 26 : e.kind === 'crusher' || e.kind === 'vanguard' ? 12 : 8;
    const cubeColor = e.rig.baseColors[2] || 0xf43f5e;
    for (let k = 0; k < cubeCount; k += 1) {
      const size = wasBoss ? 0.34 + Math.random() * 0.34 : 0.2 + Math.random() * 0.22;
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
      const spd = 2.8 + Math.random() * (wasBoss ? 8.5 : 5.4);
      this.debris.push({
        mesh: m,
        vx: Math.cos(a) * spd,
        vy: 4.8 + Math.random() * 5.0,
        vz: Math.sin(a) * spd,
        rx: (Math.random() - 0.5) * 12,
        ry: (Math.random() - 0.5) * 12,
        life: 0.85 + Math.random() * 0.35,
      });
    }

    // Splitter Core splits into 2 fast Strikers unless killed by a Crit / Execution!
    if (e.kind === 'splitter' && !wasExecuted && this.enemies.length < 22) {
      this.spawnEnemyInRoom('striker', e.roomId, e.zoneLevel, e.x + 1.2, e.z);
      this.spawnEnemyInRoom('striker', e.roomId, e.zoneLevel, e.x - 1.2, e.z);
      this.spawnFloatingText(e.x, 2.7, e.z, '💥 分裂！暴擊可阻止', '#fb923c', 'normal');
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
    const recharge = 7 + (this.chipCounts.stop_duration || 0) * 10;
    this.timeStopGauge = Math.min(100, this.timeStopGauge + recharge);

    if (wasBoss || e.kind === 'crusher' || e.kind === 'vanguard') {
      this.guard = Math.min(this.maxGuard, this.guard + 1);
    }

    const goldDrop = Math.round(e.goldValue * this.getGoldMultiplier());
    this.spawnPickup(e.x + 0.45, e.z, 'gold', goldDrop);
    this.spawnPickup(e.x - 0.45, e.z, 'xp', e.xpValue);
    if (wasBoss || e.kind === 'vanguard' || e.kind === 'leech' || e.kind === 'crusher' || Math.random() < 0.62) {
      this.spawnPickup(e.x, e.z - 0.4, 'time', e.timeValue * this.getTimeBonusMultiplier());
    }

    const dropChance = wasBoss
      ? 1.0
      : e.kind === 'vanguard' || e.kind === 'crusher' || e.kind === 'goldbot'
        ? 0.34 + this.getTotalLuck() * 0.28
        : 0.08 + this.getTotalLuck() * 0.14;
    if (Math.random() < dropChance && this.groundLoots.length < 5) {
      const slot = (['weapon', 'armor', 'pet'] as GearSlot[])[Math.floor(Math.random() * 3)];
      this.spawnGroundGearLoot(
        e.x,
        e.z,
        rollGearLoot(slot, null, e.zoneLevel, this.zeroDepth, this.getTotalLuck(), wasBoss ? 'epic' : undefined)
      );
    }

    if (this.activeTrial) {
      this.activeTrial.killsDone += 1;
      if (this.activeTrial.killsDone >= this.activeTrial.killsNeeded) {
        const tz = this.activeTrial.zoneLevel;
        this.activeTrial = null;
        this.addTime(10.0);
        const rewardGold = Math.round(160 * this.getGoldMultiplier());
        this.gold += rewardGold;
        this.score += 550;
        soundEngine.play('revive');
        this.spawnSkyBeam(this.px, this.pz, 0xfacc15, 2.0);
        this.spawnFloatingText(this.px, 3.0, this.pz, `⚡ 試煉大成功！+10s +◆${rewardGold}`, '#facc15', 'crit');
        this.showBanner('🏆 零秒極限試煉完成！獲得 +10 秒、巨額賞金與高階裝備！', 3.0);
        const slot = (['weapon', 'armor', 'pet'] as GearSlot[])[Math.floor(Math.random() * 3)];
        const rewardItem = rollGearLoot(slot, null, tz + 2, this.zeroDepth, this.getTotalLuck() + 0.25, 'epic');
        this.spawnGroundGearLoot(this.px + 1.4, this.pz, rewardItem);
      }
    }

    if (wasBoss) {
      const bossId = this.dungeonPlan.bossSpec.id;
      this.defeatedBosses.add(bossId);
      this.callbacks.onBossDefeated(bossId);
      const bonus = 16.0 * this.getTimeBonusMultiplier();
      this.addTime(bonus);
      this.spawnFloatingText(this.px, 2.9, this.pz, `BOSS 擊破 +${bonus.toFixed(1)}s`, '#34d399', 'time');
      this.showBanner(`💀【${this.dungeonPlan.bossSpec.name}】已擊破！進入躍遷門前往下一個隨機迷宮！`, 3.4);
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
    const s = kind === 'time' ? 0.44 : kind === 'gold' ? 0.36 : 0.28;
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
          this.addTime(pk.value);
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
    const mult = this.dailySpec ? this.dailySpec.xpMult : 1.0;
    this.xp += Math.round(amount * mult);
    if (this.xp >= this.xpNeeded) {
      this.xp -= this.xpNeeded;
      this.level += 1;
      this.xpNeeded = Math.round(this.xpNeeded * 1.32 + 24);
      this.rerollCountThisLevel = 0;
      soundEngine.play('levelUp');
      this.openChipSelection();
    }
  }

  private handleTimeDepleted(): void {
    if (!this.miracleReviveUsed && this.kills >= 3) {
      this.modalLock = true;
      const boss = this.enemies.find((e) => e.kind === 'boss');
      const bossPct = boss ? Math.max(1, Math.round((boss.hp / Math.max(1, boss.maxHp)) * 100)) : null;
      this.callbacks.onMiracleRevivePrompt(bossPct, this.vipPrivilege);
      this.emitHud();
      return;
    }
    this.finishRun('time_up');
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
    const actualLoss = Math.max(1.8, Number((timeLossSec - armorReduce).toFixed(1)));
    this.timeRemaining = Math.max(0, this.timeRemaining - actualLoss);
    this.timeDamageHits += 1;
    soundEngine.play('hurt');
    this.clearEnemyBulletsInRadius(this.px, this.pz, 3.6);
    this.spawnRingFx(this.px, this.pz, 0xf43f5e, 5.2, 0.34);
    this.spawnFloatingText(this.px, 2.6, this.pz, `-${actualLoss.toFixed(1)}s 扣時!`, '#fb7185', 'crit');

    if (this.timeRemaining <= 0) {
      this.handleTimeDepleted();
      return;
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
        const cap = fx.maxOpacity ?? 0.9;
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
    for (const node of this.securityNodes) {
      if (node.destroyed) continue;
      const cry = node.mesh.getObjectByName('nodeCrystal');
      const ring = node.mesh.getObjectByName('nodeRing');
      if (cry) {
        cry.rotation.y += dt * 2.2;
        cry.position.y = 1.75 + Math.sin(t * 2.2) * 0.14;
      }
      if (ring) ring.rotation.z -= dt * 3.0;
    }
    for (const c of this.chests) {
      if (c.opened) continue;
      const lid = c.mesh.getObjectByName('chestLid');
      if (lid) lid.position.y = 0.96 + Math.sin(t * 2.2) * 0.05;
    }
    for (const ev of this.eventShrines) {
      if (ev.used) continue;
      const core = ev.mesh.getObjectByName('eventCore');
      const halo = ev.mesh.getObjectByName('eventHalo');
      if (core) core.rotation.y += dt * 2.4;
      if (halo) halo.rotation.z += dt * 2.1;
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
    this.fxList.push({ mesh, life: 1.75, maxLife: 1.75, maxOpacity: 0.4 });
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
      new THREE.RingGeometry(0.42, 0.88, 28),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.86 })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.12, z);
    this.scene.add(mesh);
    this.fxList.push({ mesh, life: duration, maxLife: duration, expandRate: targetRadius * 1.9, maxOpacity: 0.86 });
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
      const near = Math.hypot(e.x - this.px, e.z - this.pz) < 20;
      if (near && e.kind !== 'boss' && e.hp < e.maxHp) {
        const pos = this.projectToScreen(e.x, e.kind === 'crusher' ? 3.0 : 2.3, e.z);
        e.hpEl.style.display = pos.visible ? 'block' : 'none';
        e.hpEl.style.transform = `translate3d(${pos.sx}px, ${pos.sy}px, 0) translate(-50%, -50%)`;
        const fill = e.hpEl.firstElementChild as HTMLElement | null;
        if (fill) fill.style.width = `${Math.max(0, Math.round((e.hp / e.maxHp) * 100))}%`;
      } else {
        e.hpEl.style.display = 'none';
      }

      const showTacticalTag =
        near &&
        e.kind !== 'boss' &&
        (e.kind === 'vanguard' || e.kind === 'leech' || e.kind === 'assassin' || e.kind === 'prism' || e.zoneLevel > this.level + 1);
      if (showTacticalTag) {
        const tPos = this.projectToScreen(e.x, 2.75, e.z);
        e.tagEl.style.display = tPos.visible ? 'block' : 'none';
        e.tagEl.style.transform = `translate3d(${tPos.sx}px, ${tPos.sy}px, 0) translate(-50%, -50%)`;
      } else {
        e.tagEl.style.display = 'none';
      }
    }

    for (const node of this.securityNodes) {
      if (node.destroyed) continue;
      if (Math.hypot(node.x - this.px, node.z - this.pz) < 20) {
        const pos = this.projectToScreen(node.x, 3.2, node.z);
        node.labelEl.style.display = pos.visible ? 'block' : 'none';
        node.labelEl.style.transform = `translate3d(${pos.sx}px, ${pos.sy}px, 0) translate(-50%, -50%)`;
        const hpPos = this.projectToScreen(node.x, 2.65, node.z);
        node.hpEl.style.display = hpPos.visible ? 'block' : 'none';
        node.hpEl.style.transform = `translate3d(${hpPos.sx}px, ${hpPos.sy}px, 0) translate(-50%, -50%)`;
        const fill = node.hpEl.firstElementChild as HTMLElement | null;
        if (fill) fill.style.width = `${Math.max(0, Math.round((node.hp / node.maxHp) * 100))}%`;
      } else {
        node.labelEl.style.display = 'none';
        node.hpEl.style.display = 'none';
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

    for (const ev of this.eventShrines) {
      if (ev.used) continue;
      if (Math.hypot(ev.x - this.px, ev.z - this.pz) < 20) {
        const pos = this.projectToScreen(ev.x, 3.2, ev.z);
        ev.labelEl.style.display = pos.visible ? 'block' : 'none';
        ev.labelEl.style.transform = `translate3d(${pos.sx}px, ${pos.sy}px, 0) translate(-50%, -50%)`;
      } else {
        ev.labelEl.style.display = 'none';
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
    this.cameraZoomPunch = Math.max(0, this.cameraZoomPunch - dt * 1.15);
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

  private findNearestSecurityNode(x: number, z: number, maxRange: number): SecurityNode3D | null {
    let best: SecurityNode3D | null = null;
    let bestD = maxRange;
    for (const n of this.securityNodes) {
      if (n.destroyed) continue;
      const d = Math.hypot(n.x - x, n.z - z);
      if (d < bestD) {
        bestD = d;
        best = n;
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
      this.codexLuckBonusPct / 100
    );
  }

  private getEffectiveWeaponDamage(): number {
    const metaMult = 1 + this.metaLevels.damageLevel * 0.12 + this.codexDmgBonusPct / 100;
    const affixDmg = 1 + this.getTotalAffix('damagePct');
    const levelMult = 1 + (this.level - 1) * 0.1;
    const dailyMult = this.dailySpec ? this.dailySpec.damageMult : 1.0;
    return Math.round(this.equippedWeapon.baseValue * metaMult * affixDmg * levelMult * dailyMult);
  }

  private getEffectiveAttackCooldownMs(): number {
    const baseCd = this.equippedWeapon.attackCooldownMs || 300;
    const rapid = Math.pow(0.84, Math.min(5, this.chipCounts.rapid_trigger || 0));
    const gildedSurge = this.avatar.id === 'gilded' && this.gildedOverclockTimer > 0 ? 0.68 : 1.0;
    return Math.max(105, Math.round(baseCd * rapid * gildedSurge));
  }

  private getGoldMultiplier(): number {
    const petGold = this.equippedPet ? (PETS[this.equippedPet.itemId as PetId]?.goldBonusPct || 0) / 100 : 0;
    const vipBonus = this.vipPrivilege ? 0.2 : 0;
    const base = this.avatar.goldMult + petGold + this.metaLevels.goldBoostLevel * 0.15 + this.getTotalAffix('goldBonusPct') + vipBonus;
    return base * (this.dailySpec ? this.dailySpec.goldMult : 1.0);
  }

  private getTimeBonusMultiplier(): number {
    return 1 + Math.min(4, this.chipCounts.rapid_trigger || 0) * 0.16 + this.getTotalAffix('timeDropPct');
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
    for (const n of this.securityNodes) {
      if (!n.destroyed) {
        this.scene.remove(n.mesh);
        this.disposeObject3D(n.mesh);
      }
      n.labelEl.remove();
      n.hpEl.remove();
    }
    for (const ev of this.eventShrines) {
      if (!ev.used) {
        this.scene.remove(ev.mesh);
        this.disposeObject3D(ev.mesh);
      }
      ev.labelEl.remove();
    }
    for (const a of this.stasisAnchors) {
      this.scene.remove(a.mesh);
      this.disposeObject3D(a.mesh);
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
    this.securityNodes = [];
    this.eventShrines = [];
    this.pendingEventShrine = null;
    this.stasisAnchors = [];
    this.bossBarriers = [];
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

  private getClassGaugeSnapshot(): { value: number; max: number; ready: boolean; bonusText: string | null } {
    if (this.avatar.id === 'chrono') {
      return {
        value: this.stasisAnchors.length,
        max: 3,
        ready: this.stasisAnchors.length > 0,
        bonusText: this.stasisAnchors.length > 0 ? `奇點 ${this.stasisAnchors.length}/3 待引爆` : null,
      };
    }
    if (this.avatar.id === 'sakura') {
      return {
        value: this.sakuraFocus,
        max: 5,
        ready: this.sakuraFocus >= 5,
        bonusText: this.sakuraFocus >= 5 ? '極・一閃就緒!' : null,
      };
    }
    if (this.avatar.id === 'gilded') {
      return {
        value: this.gildedAmmo,
        max: 6,
        ready: this.gildedAmmo === 1 || this.gildedOverclockTimer > 0,
        bonusText:
          this.gildedReloadTimer > 0
            ? '換彈中(衝刺秒補)'
            : this.gildedOverclockTimer > 0
              ? '狂射加速!'
              : this.gildedAmmo === 1
                ? '下發黃金必暴!'
                : null,
      };
    }
    const totalTrojans = this.enemies.reduce((s, e) => s + (e.hp > 0 ? e.trojanStacks : 0), 0);
    return {
      value: Math.min(10, totalTrojans),
      max: 10,
      ready: totalTrojans >= 5,
      bonusText: totalTrojans >= 5 ? `全場 ${totalTrojans} 毒可核爆!` : null,
    };
  }

  private emitHud(): void {
    const boss = this.enemies.find((e) => e.kind === 'boss' && e.hp > 0);
    const bossNearby = boss && Math.hypot(boss.x - this.px, boss.z - this.pz) < 22 ? boss : null;
    soundEngine.setBossMusic(Boolean(bossNearby));
    const nearZeroGate = Boolean(
      this.zeroGate && Math.hypot(this.px - this.zeroGate.x, this.pz - this.zeroGate.z) <= 4.2
    );
    const nodesRemaining = this.securityNodes.filter((n) => !n.destroyed).length;
    const cg = this.getClassGaugeSnapshot();

    const evoBadges: ActiveSkillBadge[] = [];
    this.awakenedEvolutions.forEach((id) => {
      const evo = getEvolutionById(id);
      if (evo) evoBadges.push({ id: evo.id, icon: evo.icon, name: evo.name, level: 99, isEvolution: true });
    });
    const chipBadges: ActiveSkillBadge[] = Object.entries(this.chipCounts).map(([id, lv]) => {
      const spec = TECH_CHIPS.find((c) => c.id === id);
      return { id, icon: spec?.icon || '✦', name: spec?.name || id, level: lv };
    });
    const activeSkills = [...evoBadges, ...chipBadges].slice(0, 6);

    const bossTitleBase =
      this.zeroDepth > 0
        ? `Z${this.zeroDepth} BOSS・${this.dungeonPlan.bossSpec.name}`
        : `BOSS・${this.dungeonPlan.bossSpec.name}`;

    const activeTrialText = this.activeTrial
      ? `⚡ 試煉 ${this.activeTrial.killsDone}/${this.activeTrial.killsNeeded} (${this.activeTrial.remainingSec.toFixed(1)}s)`
      : null;

    this.callbacks.onHudUpdate({
      timeRemaining: Math.max(0, this.timeRemaining),
      maxTime: this.maxTime,
      guard: this.guard,
      maxGuard: this.maxGuard,
      biomeName: this.dungeonPlan.biome.shortName,
      zoneName: this.currentRoom.name,
      zoneShort: this.currentRoom.shortName,
      zoneLevel: this.currentRoom.zoneLevel,
      zeroDepth: this.zeroDepth,
      nodesRemaining,
      nodesTotal: this.nodesTotal,
      bossLocked: !this.bossUnlocked,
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
      classGaugeLabel: this.avatar.classGaugeLabel,
      classGaugeValue: cg.value,
      classGaugeMax: cg.max,
      classGaugeReady: cg.ready,
      classBonusText: cg.bonusText,
      equippedWeapon: this.equippedWeapon,
      equippedArmor: this.equippedArmor,
      equippedPet: this.equippedPet,
      activeSkills,
      npcRescued: this.npcRescued,
      frozenCount: this.frozenCount,
      cryoCap: this.cryoCap,
      freeRerollsLeft: this.freeRerollsLeft,
      isDailyMode: Boolean(this.dailySpec),
      dailyLabel: this.dailySpec ? `${this.dailySpec.mutatorIcon} ${this.dailySpec.mutatorName}` : null,
      activeTrialText,
      bossName: bossNearby
        ? bossNearby.brokenTimer > 0
          ? `💥 破防易傷中・${bossTitleBase}`
          : bossNearby.bossPhase2
            ? `🔥 二階段狂暴・${bossTitleBase}`
            : bossTitleBase
        : null,
      bossHpRatio: bossNearby ? Math.max(0, bossNearby.hp / bossNearby.maxHp) : 0,
      bossBreakRatio: bossNearby ? (bossNearby.brokenTimer > 0 ? bossNearby.brokenTimer / 4.0 : bossNearby.breakValue / 100) : 0,
      bossBroken: Boolean(bossNearby && bossNearby.brokenTimer > 0),
      bannerText: this.bannerText,
      nearZeroGate,
      minimap: {
        px: this.px,
        pz: this.pz,
        currentRoomId: this.currentRoom.id,
        bounds: this.dungeonPlan.bounds,
        rooms: this.dungeonPlan.rooms.map((r) => ({
          id: r.id,
          cx: r.cx,
          cz: r.cz,
          halfW: r.halfW,
          halfD: r.halfD,
          role: r.role,
          accentHex: r.accentHex,
        })),
        bridges: this.dungeonPlan.bridges.map((b) => ({
          cx: b.cx,
          cz: b.cz,
          w: b.w,
          d: b.d,
          locked: b.leadsToBoss && !this.bossUnlocked,
        })),
        nodes: this.securityNodes.filter((n) => !n.destroyed).map((n) => ({ x: n.x, z: n.z })),
        events: this.eventShrines.filter((ev) => !ev.used).map((ev) => ({ x: ev.x, z: ev.z, kind: ev.kind })),
        chests: this.chests.filter((c) => !c.opened).map((c) => ({ x: c.x, z: c.z, tier: c.tier })),
        npcPos: this.npcPod && !this.npcPod.rescued ? { x: this.npcPod.x, z: this.npcPod.z } : null,
        bossPos: boss ? { x: boss.x, z: boss.z } : null,
        zeroGatePos: this.zeroGate ? { x: this.zeroGate.x, z: this.zeroGate.z } : null,
      },
    });
  }

  private finishRun(reason: RunSummary['reason']): void {
    const boss = this.enemies.find((e) => e.kind === 'boss' && e.hp > 0);
    const bossHpRemainingPct = boss ? Math.max(1, Math.round((boss.hp / Math.max(1, boss.maxHp)) * 100)) : undefined;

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
      isDaily: Boolean(this.dailySpec),
      dailyDateKey: this.dailySpec?.dateKey,
      evolutions: Array.from(this.awakenedEvolutions),
      defeatedBosses: Array.from(this.defeatedBosses),
      miracleReviveUsed: this.miracleReviveUsed,
      bossHpRemainingPct,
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
