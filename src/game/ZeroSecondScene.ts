import Phaser from 'phaser';
import {
  type AvatarId,
  type AvatarSpec,
  type PlayerProfile,
  type RunSummary,
  type TechChipSpec,
  TECH_CHIPS,
  getAvatarById,
} from '../data/gameData';
import { soundEngine } from '../audio/soundEngine';

export interface HudSnapshot {
  timeRemaining: number;
  maxTime: number;
  hp: number;
  maxHp: number;
  shield: number;
  wave: number;
  zeroDepth: number;
  kills: number;
  gold: number;
  score: number;
  xp: number;
  xpNeeded: number;
  level: number;
  timeStopActive: boolean;
  timeStopGauge: number; // 0..100
  dashCooldownRatio: number; // 0 ready .. 1 full cd
  bannerText: string | null;
}

export interface GameCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onLevelUpChoices: (choices: TechChipSpec[], rerollCost: number, currentGold: number) => void;
  onRunOver: (summary: RunSummary) => void;
}

interface EnemyEntity {
  sprite: Phaser.GameObjects.Sprite;
  hpBar: Phaser.GameObjects.Graphics;
  markText: Phaser.GameObjects.Text;
  kind: 'swarmer' | 'sniper' | 'spiral' | 'golem' | 'boss';
  hp: number;
  maxHp: number;
  speed: number;
  radius: number;
  fireCooldown: number;
  spiralAngle: number;
  bleedStacks: number;
  bleedTickTimer: number;
  chronoMarks: number;
  chronoPendingDamage: number;
  scoreValue: number;
  goldValue: number;
  timeDropValue: number;
  xpValue: number;
  hitFlashTimer: number;
}

interface ProjectileEntity {
  sprite: Phaser.GameObjects.Sprite;
  vx: number;
  vy: number;
  damage: number;
  radius: number;
  life: number;
  fromPlayer: boolean;
  bouncesLeft: number;
  suspendedInStop: boolean;
  hitEnemyIds: Set<EnemyEntity>;
  isCrit: boolean;
}

interface PickupEntity {
  sprite: Phaser.GameObjects.Sprite;
  kind: 'time' | 'gold' | 'xp';
  value: number;
  life: number;
}

const WORLD_SIZE = 1560;
const BASE_REROLL_COST = 25;

export class ZeroSecondScene extends Phaser.Scene {
  private callbacks!: GameCallbacks;

  private avatar: AvatarSpec = getAvatarById('chrono');
  private metaLevels = {
    maxTimeLevel: 0,
    damageLevel: 0,
    stopGaugeLevel: 0,
    goldBoostLevel: 0,
  };

  private isPlaying = false;
  private isPaused = false;
  private isChoosingChip = false;

  // Player state
  private player!: Phaser.GameObjects.Sprite;
  private playerAura!: Phaser.GameObjects.Graphics;
  private playerX = WORLD_SIZE / 2;
  private playerY = WORLD_SIZE / 2;
  private aimAngle = 0;
  private hp = 5;
  private maxHp = 5;
  private shield = 0;
  private invulnTimer = 0;
  private dashTimer = 0;
  private dashCooldown = 0;
  private dashMaxCooldown = 1.6;
  private dashDirX = 1;
  private dashDirY = 0;

  // Core Time-Stop & Resource state
  private timeRemaining = 30;
  private maxTime = 30;
  private timeStopActive = false;
  private timeStopGauge = 100;
  private timeRevivesUsed = 0;

  // Progression & Build state
  private wave = 1;
  private zeroDepth = 0;
  private waveKillsRequired = 12;
  private waveKillsProgress = 0;
  private bossAlive = false;
  private kills = 0;
  private gold = 0;
  private score = 0;
  private level = 1;
  private xp = 0;
  private xpNeeded = 60;
  private collectedChips: string[] = [];
  private chipCounts: Record<string, number> = {};
  private rerollCountThisLevel = 0;

  // Combat timers
  private fireTimer = 0;
  private spawnTimer = 0;
  private hudEmitTimer = 0;
  private bannerText: string | null = null;
  private bannerTimer = 0;

  // Entities
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private pickups: PickupEntity[] = [];

  // Visual overlays
  private chronoOverlay!: Phaser.GameObjects.Rectangle;
  private joyBase!: Phaser.GameObjects.Arc;
  private joyThumb!: Phaser.GameObjects.Arc;
  private joyPointerId: number | null = null;
  private joyOriginX = 0;
  private joyOriginY = 0;
  private joyVecX = 0;
  private joyVecY = 0;

  // Keyboard controls
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyW?: Phaser.Input.Keyboard.Key;
  private keyA?: Phaser.Input.Keyboard.Key;
  private keyS?: Phaser.Input.Keyboard.Key;
  private keyD?: Phaser.Input.Keyboard.Key;

  constructor() {
    super({ key: 'ZeroSecondScene' });
  }

  setCallbacks(callbacks: GameCallbacks): void {
    this.callbacks = callbacks;
  }

  create(): void {
    this.generateProceduralTextures();
    this.drawArenaBackground();

    this.physics.world.setBounds(0, 0, WORLD_SIZE, WORLD_SIZE);
    this.cameras.main.setBounds(0, 0, WORLD_SIZE, WORLD_SIZE);
    this.cameras.main.setBackgroundColor('#070a14');

    this.playerAura = this.add.graphics().setDepth(4);
    this.player = this.add
      .sprite(WORLD_SIZE / 2, WORLD_SIZE / 2, 'avatar-chrono')
      .setDepth(10);

    this.chronoOverlay = this.add
      .rectangle(0, 0, 4000, 4000, 0x3b0764, 0)
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(25);

    // Floating virtual joystick indicators (screen-space via scrollFactor 0)
    this.joyBase = this.add
      .circle(0, 0, 52, 0x0f172a, 0.35)
      .setStrokeStyle(2.5, 0x22d3ee, 0.75)
      .setScrollFactor(0)
      .setDepth(40)
      .setVisible(false);

    this.joyThumb = this.add
      .circle(0, 0, 22, 0x22d3ee, 0.75)
      .setScrollFactor(0)
      .setDepth(41)
      .setVisible(false);

    this.cameras.main.startFollow(this.player, true, 0.14, 0.14);

    // Enable multi-touch pointers for simultaneous thumbstick + right buttons
    this.input.addPointer(3);
    this.setupTouchAndKeyboardInput();
  }

  private generateProceduralTextures(): void {
    if (this.textures.exists('avatar-chrono')) return;

    const makeBoxTex = (key: string, size: number, draw: (g: Phaser.GameObjects.Graphics) => void) => {
      const g = this.add.graphics();
      draw(g);
      g.generateTexture(key, size, size);
      g.destroy();
    };

    // Avatars (voxel-inspired cyber heroes)
    makeBoxTex('avatar-chrono', 44, (g) => {
      g.fillStyle(0x0e7490, 0.4);
      g.fillCircle(22, 22, 20);
      g.fillStyle(0x22d3ee, 1);
      g.fillRoundedRect(10, 10, 24, 24, 6);
      g.fillStyle(0xe0f2fe, 1);
      g.fillRect(15, 14, 14, 6);
      g.lineStyle(2, 0xf59e0b, 1);
      g.strokeRoundedRect(10, 10, 24, 24, 6);
    });

    makeBoxTex('avatar-sakura', 44, (g) => {
      g.fillStyle(0x9f1239, 0.42);
      g.fillCircle(22, 22, 20);
      g.fillStyle(0xfb7185, 1);
      g.fillRoundedRect(10, 10, 24, 24, 6);
      g.fillStyle(0xffe4e6, 1);
      g.fillRect(14, 14, 16, 5);
      g.lineStyle(2.5, 0xffffff, 1);
      g.strokeCircle(22, 22, 16);
    });

    makeBoxTex('avatar-gilded', 44, (g) => {
      g.fillStyle(0xb45309, 0.42);
      g.fillCircle(22, 22, 20);
      g.fillStyle(0xf59e0b, 1);
      g.fillRoundedRect(10, 10, 24, 24, 6);
      g.fillStyle(0xfef3c7, 1);
      g.fillRect(14, 15, 16, 5);
      g.lineStyle(2, 0x38bdf8, 1);
      g.strokeRoundedRect(10, 10, 24, 24, 6);
    });

    // Enemies
    makeBoxTex('enemy-swarmer', 32, (g) => {
      g.fillStyle(0xf43f5e, 1);
      g.fillTriangle(16, 3, 29, 27, 3, 27);
      g.fillStyle(0xffe4e6, 1);
      g.fillCircle(16, 19, 4);
    });

    makeBoxTex('enemy-sniper', 36, (g) => {
      g.fillStyle(0xa855f7, 1);
      g.fillRoundedRect(6, 6, 24, 24, 5);
      g.lineStyle(2, 0xe9d5ff, 1);
      g.strokeRoundedRect(6, 6, 24, 24, 5);
      g.fillStyle(0xfef08a, 1);
      g.fillCircle(18, 18, 5);
    });

    makeBoxTex('enemy-spiral', 42, (g) => {
      g.fillStyle(0xec4899, 1);
      g.fillCircle(21, 21, 16);
      g.lineStyle(3, 0xfde047, 1);
      g.strokeCircle(21, 21, 16);
      g.fillStyle(0x0f172a, 1);
      g.fillCircle(21, 21, 7);
    });

    makeBoxTex('enemy-golem', 52, (g) => {
      g.fillStyle(0xef4444, 1);
      g.fillRoundedRect(6, 6, 40, 40, 8);
      g.lineStyle(3, 0xfca5a5, 1);
      g.strokeRoundedRect(6, 6, 40, 40, 8);
      g.fillStyle(0x7f1d1d, 1);
      g.fillRect(14, 14, 24, 24);
      g.fillStyle(0xfef08a, 1);
      g.fillRect(19, 19, 14, 14);
    });

    makeBoxTex('enemy-boss', 86, (g) => {
      g.fillStyle(0xbe123c, 0.35);
      g.fillCircle(43, 43, 40);
      g.fillStyle(0xe11d48, 1);
      g.fillRoundedRect(13, 13, 60, 60, 14);
      g.lineStyle(4, 0xfbbf24, 1);
      g.strokeRoundedRect(13, 13, 60, 60, 14);
      g.fillStyle(0x1e1b4b, 1);
      g.fillCircle(43, 43, 18);
      g.fillStyle(0x38bdf8, 1);
      g.fillCircle(43, 43, 9);
    });

    // Projectiles
    makeBoxTex('bullet-chrono', 18, (g) => {
      g.fillStyle(0x22d3ee, 1);
      g.fillRoundedRect(2, 5, 14, 8, 4);
      g.fillStyle(0xffffff, 1);
      g.fillRect(6, 7, 7, 4);
    });

    makeBoxTex('bullet-gold', 18, (g) => {
      g.fillStyle(0xf59e0b, 1);
      g.fillRoundedRect(2, 5, 14, 8, 4);
      g.fillStyle(0xfef3c7, 1);
      g.fillRect(6, 7, 7, 4);
    });

    makeBoxTex('bullet-enemy', 18, (g) => {
      g.fillStyle(0xfb7185, 1);
      g.fillCircle(9, 9, 7);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(9, 9, 3);
    });

    makeBoxTex('bullet-enemy-frozen', 20, (g) => {
      g.fillStyle(0x38bdf8, 0.45);
      g.fillCircle(10, 10, 9);
      g.lineStyle(2, 0xfde047, 1);
      g.strokeCircle(10, 10, 8);
      g.fillStyle(0xe0f2fe, 1);
      g.fillCircle(10, 10, 3);
    });

    // Pickups
    makeBoxTex('pickup-time', 26, (g) => {
      g.fillStyle(0x06b6d4, 0.38);
      g.fillCircle(13, 13, 12);
      g.fillStyle(0x22d3ee, 1);
      g.fillTriangle(13, 2, 23, 13, 13, 24);
      g.fillTriangle(13, 2, 3, 13, 13, 24);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(13, 13, 3);
    });

    makeBoxTex('pickup-gold', 22, (g) => {
      g.fillStyle(0xf59e0b, 1);
      g.fillCircle(11, 11, 8);
      g.lineStyle(2, 0xfef3c7, 1);
      g.strokeCircle(11, 11, 7);
    });

    makeBoxTex('pickup-xp', 16, (g) => {
      g.fillStyle(0xa78bfa, 1);
      g.fillRoundedRect(3, 3, 10, 10, 3);
      g.fillStyle(0xf5f3ff, 1);
      g.fillRect(6, 6, 4, 4);
    });
  }

  private drawArenaBackground(): void {
    const g = this.add.graphics().setDepth(0);
    g.fillStyle(0x090f1f, 1);
    g.fillRect(0, 0, WORLD_SIZE, WORLD_SIZE);

    // Subtle cyber grid
    g.lineStyle(1, 0x1e293b, 0.65);
    const step = 80;
    for (let x = 0; x <= WORLD_SIZE; x += step) {
      g.lineBetween(x, 0, x, WORLD_SIZE);
    }
    for (let y = 0; y <= WORLD_SIZE; y += step) {
      g.lineBetween(0, y, WORLD_SIZE, y);
    }

    // Center chrono clock motif
    g.lineStyle(2, 0x22d3ee, 0.16);
    g.strokeCircle(WORLD_SIZE / 2, WORLD_SIZE / 2, 180);
    g.strokeCircle(WORLD_SIZE / 2, WORLD_SIZE / 2, 360);
    g.strokeCircle(WORLD_SIZE / 2, WORLD_SIZE / 2, 540);

    // Glowing arena boundary
    g.lineStyle(6, 0x22d3ee, 0.7);
    g.strokeRect(18, 18, WORLD_SIZE - 36, WORLD_SIZE - 36);
  }

  private setupTouchAndKeyboardInput(): void {
    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.keyW = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W);
      this.keyA = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
      this.keyS = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S);
      this.keyD = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);

      this.input.keyboard.on('keydown-SPACE', () => {
        if (this.isPlaying && !this.isPaused && !this.isChoosingChip) {
          this.toggleTimeStop();
        }
      });

      this.input.keyboard.on('keydown-SHIFT', () => {
        if (this.isPlaying && !this.isPaused && !this.isChoosingChip) {
          this.triggerDash();
        }
      });
    }

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (!this.isPlaying || this.isPaused || this.isChoosingChip) return;
      // Ignore bottom-right button zone on touch so right-thumb buttons stay dedicated
      const w = this.scale.width;
      const h = this.scale.height;
      if (pointer.x > w - 210 && pointer.y > h - 180) return;

      if (this.joyPointerId === null) {
        this.joyPointerId = pointer.id;
        this.joyOriginX = pointer.x;
        this.joyOriginY = pointer.y;
        this.joyVecX = 0;
        this.joyVecY = 0;
        this.joyBase.setPosition(pointer.x, pointer.y).setVisible(true);
        this.joyThumb.setPosition(pointer.x, pointer.y).setVisible(true);
      }
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (this.joyPointerId !== pointer.id) return;
      const dx = pointer.x - this.joyOriginX;
      const dy = pointer.y - this.joyOriginY;
      const maxRadius = 52;
      const dist = Math.hypot(dx, dy);
      if (dist > 4) {
        const clamped = Math.min(dist, maxRadius);
        const nx = dx / dist;
        const ny = dy / dist;
        this.joyVecX = nx * (clamped / maxRadius);
        this.joyVecY = ny * (clamped / maxRadius);
        this.joyThumb.setPosition(this.joyOriginX + nx * clamped, this.joyOriginY + ny * clamped);
      } else {
        this.joyVecX = 0;
        this.joyVecY = 0;
        this.joyThumb.setPosition(this.joyOriginX, this.joyOriginY);
      }
    });

    const releaseJoy = (pointer: Phaser.Input.Pointer) => {
      if (this.joyPointerId === pointer.id) {
        this.joyPointerId = null;
        this.joyVecX = 0;
        this.joyVecY = 0;
        this.joyBase.setVisible(false);
        this.joyThumb.setVisible(false);
      }
    };

    this.input.on('pointerup', releaseJoy);
    this.input.on('pointercancel', releaseJoy);
  }

  public startNewRun(avatarId: AvatarId, profile: PlayerProfile | null): void {
    this.clearAllEntities();

    this.avatar = getAvatarById(avatarId);
    this.metaLevels = {
      maxTimeLevel: profile?.maxTimeLevel || 0,
      damageLevel: profile?.damageLevel || 0,
      stopGaugeLevel: profile?.stopGaugeLevel || 0,
      goldBoostLevel: profile?.goldBoostLevel || 0,
    };

    this.player.setTexture(`avatar-${this.avatar.id}`);
    this.playerX = WORLD_SIZE / 2;
    this.playerY = WORLD_SIZE / 2;
    this.player.setPosition(this.playerX, this.playerY).setAlpha(1);
    this.aimAngle = 0;

    this.maxHp = this.avatar.baseHp;
    this.hp = this.maxHp;
    this.shield = 0;
    this.invulnTimer = 0.8;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.dashMaxCooldown = this.avatar.id === 'sakura' ? 1.15 : 1.65;

    this.maxTime = 30 + this.metaLevels.maxTimeLevel * 2;
    this.timeRemaining = this.maxTime;
    this.timeStopActive = false;
    this.timeStopGauge = 100;
    this.timeRevivesUsed = 0;

    this.wave = 1;
    this.zeroDepth = 0;
    this.waveKillsRequired = 10;
    this.waveKillsProgress = 0;
    this.bossAlive = false;
    this.kills = 0;
    this.gold = 0;
    this.score = 0;
    this.level = 1;
    this.xp = 0;
    this.xpNeeded = 55;
    this.collectedChips = [];
    this.chipCounts = {};
    this.rerollCountThisLevel = 0;

    this.fireTimer = 0.15;
    this.spawnTimer = 0.4;
    this.hudEmitTimer = 0;
    this.chronoOverlay.setFillStyle(0x3b0764, 0);

    this.isPlaying = true;
    this.isPaused = false;
    this.isChoosingChip = false;

    this.joyPointerId = null;
    this.joyVecX = 0;
    this.joyVecY = 0;
    this.joyBase.setVisible(false);
    this.joyThumb.setVisible(false);

    this.showBanner(`WAVE 1・倒數 ${this.maxTime.toFixed(1)} 秒啟動！`, 2.0);
    // Spawn initial enemies immediately for instant action
    for (let i = 0; i < 5; i += 1) {
      this.spawnEnemy();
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
    if (!this.isPlaying || this.isPaused || this.isChoosingChip) return;
    if (this.timeStopActive) {
      this.endTimeStop();
    } else if (this.timeStopGauge >= 14) {
      this.beginTimeStop();
    }
  }

  public triggerDash(): void {
    if (!this.isPlaying || this.isPaused || this.isChoosingChip) return;
    if (this.dashCooldown > 0 || this.dashTimer > 0) return;

    const { mx, my } = this.getMoveVector();
    if (Math.hypot(mx, my) > 0.1) {
      const len = Math.hypot(mx, my);
      this.dashDirX = mx / len;
      this.dashDirY = my / len;
    } else {
      this.dashDirX = Math.cos(this.aimAngle);
      this.dashDirY = Math.sin(this.aimAngle);
    }

    this.dashTimer = 0.18;
    this.dashCooldown = this.dashMaxCooldown;
    this.invulnTimer = Math.max(this.invulnTimer, 0.28);
    soundEngine.play('dash');

    // Dash afterimage
    const ghost = this.add
      .sprite(this.playerX, this.playerY, `avatar-${this.avatar.id}`)
      .setAlpha(0.65)
      .setTint(0x38bdf8)
      .setDepth(8);
    this.tweens.add({
      targets: ghost,
      alpha: 0,
      scale: 1.35,
      duration: 240,
      onComplete: () => ghost.destroy(),
    });
  }

  public applyChipChoice(chipId: string): void {
    if (!this.isChoosingChip) return;
    this.collectedChips.push(chipId);
    this.chipCounts[chipId] = (this.chipCounts[chipId] || 0) + 1;

    if (chipId === 'aegis_shield') {
      this.shield = Math.min(6, this.shield + 2);
      this.hp = Math.min(this.maxHp, this.hp + 1);
    }

    this.isChoosingChip = false;
    soundEngine.play('pickup');
    this.showBanner(`裝備技術晶片成功！`, 1.2);
    this.emitHud();
  }

  public rerollChipChoices(): void {
    if (!this.isChoosingChip) return;
    const cost = this.getCurrentRerollCost();
    if (this.gold < cost) return;
    this.gold -= cost;
    this.rerollCountThisLevel += 1;
    soundEngine.play('pickup');
    this.emitChipChoices();
    this.emitHud();
  }

  private getCurrentRerollCost(): number {
    return BASE_REROLL_COST + this.rerollCountThisLevel * 15;
  }

  private emitChipChoices(): void {
    const shuffled = [...TECH_CHIPS].sort(() => Math.random() - 0.5);
    const choices = shuffled.slice(0, 3);
    this.callbacks?.onLevelUpChoices(choices, this.getCurrentRerollCost(), this.gold);
  }

  private beginTimeStop(): void {
    this.timeStopActive = true;
    soundEngine.play('timeStop');

    // Dramatic expanding clock ring
    const ring = this.add
      .circle(this.playerX, this.playerY, 20, 0xa78bfa, 0.14)
      .setStrokeStyle(5, 0xfbbf24, 0.95)
      .setDepth(24);
    this.tweens.add({
      targets: ring,
      scale: 28,
      alpha: 0,
      duration: 420,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });

    this.chronoOverlay.setFillStyle(0x2e1065, 0.28);

    // Visually freeze enemy projectiles
    for (const p of this.projectiles) {
      if (!p.fromPlayer) {
        p.sprite.setTexture('bullet-enemy-frozen');
      }
    }
    this.emitHud();
  }

  private endTimeStop(): void {
    if (!this.timeStopActive) return;
    this.timeStopActive = false;
    soundEngine.play('timeResume');
    this.chronoOverlay.setFillStyle(0x2e1065, 0);

    // Resume enemy projectiles texture
    for (const p of this.projectiles) {
      if (!p.fromPlayer) {
        p.sprite.setTexture('bullet-enemy');
      } else if (p.suspendedInStop) {
        // Gilded Gunslinger suspended bullets erupt at 1.9x speed!
        p.suspendedInStop = false;
        p.vx *= 1.9;
        p.vy *= 1.9;
        p.damage = Math.round(p.damage * 1.35);
      }
    }

    // Chrono Nova (Chrono Walker innate OR chrono_nova chip)
    const novaStacks = (this.avatar.id === 'chrono' ? 1 : 0) + (this.chipCounts.chrono_nova || 0);
    if (novaStacks > 0) {
      const novaRadius = 210 + novaStacks * 55;
      const novaDamage = Math.round(this.getEffectiveDamage() * (1.8 + novaStacks * 0.9));

      const novaRing = this.add
        .circle(this.playerX, this.playerY, 16, 0x22d3ee, 0.22)
        .setStrokeStyle(6, 0x22d3ee, 0.95)
        .setDepth(24);
      this.tweens.add({
        targets: novaRing,
        scale: novaRadius / 16,
        alpha: 0,
        duration: 320,
        onComplete: () => novaRing.destroy(),
      });

      // Clear enemy bullets inside nova
      for (let i = this.projectiles.length - 1; i >= 0; i -= 1) {
        const p = this.projectiles[i];
        if (!p.fromPlayer && Phaser.Math.Distance.Between(this.playerX, this.playerY, p.sprite.x, p.sprite.y) <= novaRadius) {
          p.sprite.destroy();
          this.projectiles.splice(i, 1);
        }
      }

      for (const e of [...this.enemies]) {
        if (Phaser.Math.Distance.Between(this.playerX, this.playerY, e.sprite.x, e.sprite.y) <= novaRadius) {
          this.damageEnemy(e, novaDamage, true, '時空震波!');
        }
      }
    }

    // Detonate all stacked Chrono Marks & Bleed stacks!
    let detonatedAny = false;
    for (const e of [...this.enemies]) {
      if (!e.sprite.active) continue;
      let burst = 0;
      if (e.chronoMarks > 0) {
        const bonusMult = 1 + Math.min(1.5, e.chronoMarks * 0.14);
        burst += Math.round(e.chronoPendingDamage * bonusMult);
        e.chronoMarks = 0;
        e.chronoPendingDamage = 0;
        e.markText.setVisible(false);
      }

      if (e.bleedStacks > 0 && (this.avatar.id === 'sakura' || (this.chipCounts.crimson_bleed || 0) > 0)) {
        const bleedBurst = Math.round(e.bleedStacks * this.getEffectiveDamage() * 0.65);
        burst += bleedBurst;
        e.bleedStacks = 0;
      }

      if (burst > 0) {
        detonatedAny = true;
        this.damageEnemy(e, burst, true, `爆發 ${burst}!`);
      }
    }

    if (detonatedAny || novaStacks > 0) {
      this.cameras.main.shake(150, 0.008);
    }

    this.emitHud();
  }

  private getMoveVector(): { mx: number; my: number } {
    let mx = this.joyVecX;
    let my = this.joyVecY;

    if (this.cursors || this.keyW) {
      if (this.cursors?.left.isDown || this.keyA?.isDown) mx -= 1;
      if (this.cursors?.right.isDown || this.keyD?.isDown) mx += 1;
      if (this.cursors?.up.isDown || this.keyW?.isDown) my -= 1;
      if (this.cursors?.down.isDown || this.keyS?.isDown) my += 1;
    }

    const mag = Math.hypot(mx, my);
    if (mag > 1) {
      mx /= mag;
      my /= mag;
    }
    return { mx, my };
  }

  private getEffectiveDamage(): number {
    const metaMult = 1 + this.metaLevels.damageLevel * 0.12;
    const goldChipStacks = this.chipCounts.gold_power || 0;
    const goldBonus = goldChipStacks > 0 ? Math.floor(this.gold / 50) * 0.06 * goldChipStacks : 0;
    return this.avatar.baseDamage * (metaMult + goldBonus);
  }

  private getFireRateMs(): number {
    const rapidStacks = this.chipCounts.rapid_trigger || 0;
    let rate = this.avatar.fireRateMs / (1 + rapidStacks * 0.2);
    if (this.timeStopActive && this.avatar.id === 'sakura') {
      rate *= 0.62;
    }
    return Math.max(70, rate);
  }

  private getGoldMultiplier(): number {
    const avatarMult = this.avatar.id === 'gilded' ? 1.4 : 1.0;
    const metaMult = 1 + this.metaLevels.goldBoostLevel * 0.15;
    const chipMult = 1 + (this.chipCounts.gold_power || 0) * 0.35;
    return avatarMult * metaMult * chipMult;
  }

  private getTimeDropMultiplier(): number {
    return 1 + (this.chipCounts.time_vampire || 0) * 0.3;
  }

  update(_time: number, deltaMs: number): void {
    if (!this.isPlaying || this.isPaused || this.isChoosingChip) return;

    const dt = Math.min(0.05, deltaMs / 1000);

    // Banner countdown
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerText = null;
      }
    }

    // Time-Stop Gauge & Main 30.0s Countdown
    if (this.timeStopActive) {
      const stopEff = Math.pow(0.78, this.chipCounts.stop_duration || 0) * (1 - this.metaLevels.stopGaugeLevel * 0.045);
      const drain = this.avatar.stopDrainPerSec * Math.max(0.32, stopEff);
      this.timeStopGauge -= drain * dt;
      if (this.timeStopGauge <= 0) {
        this.timeStopGauge = 0;
        this.endTimeStop();
      }
    } else {
      const recharge = 7.5 + this.metaLevels.stopGaugeLevel * 0.9;
      this.timeStopGauge = Math.min(100, this.timeStopGauge + recharge * dt);
      this.timeRemaining -= dt;
      if (this.timeRemaining <= 0) {
        this.timeRemaining = 0;
        this.finishRun('time_up');
        return;
      }
    }

    // Player movement & Dash
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);

    let speed = this.avatar.moveSpeed * (this.timeStopActive ? 1.24 : 1.0);
    let vx = 0;
    let vy = 0;

    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      speed = 760;
      vx = this.dashDirX * speed;
      vy = this.dashDirY * speed;
    } else {
      const { mx, my } = this.getMoveVector();
      vx = mx * speed;
      vy = my * speed;
    }

    this.playerX = Phaser.Math.Clamp(this.playerX + vx * dt, 44, WORLD_SIZE - 44);
    this.playerY = Phaser.Math.Clamp(this.playerY + vy * dt, 44, WORLD_SIZE - 44);
    this.player.setPosition(this.playerX, this.playerY);
    this.player.setAlpha(this.invulnTimer > 0 && Math.floor(this.invulnTimer * 18) % 2 === 0 ? 0.45 : 1);

    this.drawPlayerAura();

    // Auto-aim nearest enemy for crisp mobile thumb play
    const nearest = this.findNearestEnemy(this.playerX, this.playerY, 640);
    if (nearest) {
      this.aimAngle = Phaser.Math.Angle.Between(this.playerX, this.playerY, nearest.sprite.x, nearest.sprite.y);
      this.fireTimer -= dt * 1000;
      if (this.fireTimer <= 0) {
        this.fireTimer = this.getFireRateMs();
        this.performPlayerAttack(nearest);
      }
    } else {
      this.fireTimer = Math.max(0, this.fireTimer - dt * 1000);
    }

    // Spawner (paused while time is stopped!)
    if (!this.timeStopActive) {
      this.spawnTimer -= dt;
      const maxConcurrent = Math.min(34, 9 + this.wave * 2 + this.zeroDepth * 3);
      if (this.spawnTimer <= 0 && this.enemies.length < maxConcurrent) {
        this.spawnEnemy();
        this.spawnTimer = Math.max(0.35, 1.35 - this.wave * 0.08 - this.zeroDepth * 0.05);
      }
    }

    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updatePickups(dt);

    // Emit HUD at ~20Hz for smooth timer & zero DOM thrash
    this.hudEmitTimer -= dt;
    if (this.hudEmitTimer <= 0) {
      this.hudEmitTimer = 0.05;
      this.emitHud();
    }
  }

  private drawPlayerAura(): void {
    this.playerAura.clear();
    if (this.timeStopActive) {
      this.playerAura.lineStyle(3, 0xfbbf24, 0.85);
      this.playerAura.strokeCircle(this.playerX, this.playerY, 34);
      const t = this.time.now * 0.004;
      const hx = this.playerX + Math.cos(t) * 34;
      const hy = this.playerY + Math.sin(t) * 34;
      this.playerAura.fillStyle(0xfef08a, 1);
      this.playerAura.fillCircle(hx, hy, 5);
    } else {
      this.playerAura.lineStyle(2, this.avatar.accentColor, 0.35);
      this.playerAura.strokeCircle(this.playerX, this.playerY, 27);
    }

    if (this.shield > 0) {
      this.playerAura.lineStyle(2.5, 0x38bdf8, 0.8);
      this.playerAura.strokeCircle(this.playerX, this.playerY, 30);
    }
  }

  private performPlayerAttack(target: EnemyEntity): void {
    const baseDmg = this.getEffectiveDamage();
    const critChance = 0.1 + (this.chipCounts.crit_overdrive || 0) * 0.15 + (this.timeStopActive ? 0.15 : 0);
    const critMult = 1.65 + (this.chipCounts.crit_overdrive || 0) * 0.35;
    const extraShots = this.chipCounts.multi_shot || 0;
    const bounces = this.chipCounts.ricochet_shot || 0;

    if (this.avatar.attackStyle === 'slash') {
      soundEngine.play('slash');
      const arcRadius = 115 + extraShots * 18;
      const arcGraphic = this.add.graphics().setDepth(14);
      arcGraphic.lineStyle(12, 0xfb7185, 0.88);
      arcGraphic.beginPath();
      arcGraphic.arc(this.playerX, this.playerY, arcRadius * 0.72, this.aimAngle - 0.9, this.aimAngle + 0.9);
      arcGraphic.strokePath();
      this.tweens.add({
        targets: arcGraphic,
        alpha: 0,
        duration: 160,
        onComplete: () => arcGraphic.destroy(),
      });

      for (const e of [...this.enemies]) {
        const dist = Phaser.Math.Distance.Between(this.playerX, this.playerY, e.sprite.x, e.sprite.y);
        if (dist <= arcRadius + e.radius) {
          const angleToEnemy = Phaser.Math.Angle.Between(this.playerX, this.playerY, e.sprite.x, e.sprite.y);
          const diff = Math.abs(Phaser.Math.Angle.Wrap(angleToEnemy - this.aimAngle));
          if (diff <= 1.15 || dist < 56) {
            const isCrit = Math.random() < critChance;
            const dmg = Math.round(baseDmg * (isCrit ? critMult : 1));
            this.applyHitToEnemy(e, dmg, isCrit, true);
          }
        }
      }

      // If multi_shot is acquired on Sakura, also fire crimson wave projectiles
      if (extraShots > 0) {
        const count = extraShots;
        for (let i = 0; i < count; i += 1) {
          const spread = (i - (count - 1) / 2) * 0.22;
          const isCrit = Math.random() < critChance;
          this.spawnPlayerProjectile(
            this.aimAngle + spread,
            Math.round(baseDmg * 0.65 * (isCrit ? critMult : 1)),
            560,
            'bullet-chrono',
            bounces,
            isCrit,
            false
          );
        }
      }
      return;
    }

    // Ranged avatars: Chrono Walker & Gilded Gunslinger
    soundEngine.play('shoot');
    const baseCount = this.avatar.attackStyle === 'dual' ? 2 : 1;
    const totalShots = baseCount + extraShots;
    const texture = this.avatar.id === 'gilded' ? 'bullet-gold' : 'bullet-chrono';
    const projSpeed = this.avatar.id === 'gilded' ? 620 : 590;
    const suspend = this.timeStopActive && this.avatar.id === 'gilded';

    for (let i = 0; i < totalShots; i += 1) {
      const spread = totalShots === 1 ? 0 : (i - (totalShots - 1) / 2) * 0.14;
      const isCrit = Math.random() < critChance;
      const dmg = Math.round(baseDmg * (isCrit ? critMult : 1));
      const angle = Phaser.Math.Angle.Between(this.playerX, this.playerY, target.sprite.x, target.sprite.y) + spread;
      this.spawnPlayerProjectile(angle, dmg, projSpeed, texture, bounces, isCrit, suspend);
    }
  }

  private spawnPlayerProjectile(
    angle: number,
    damage: number,
    speed: number,
    texture: string,
    bouncesLeft: number,
    isCrit: boolean,
    suspendedInStop: boolean
  ): void {
    const startX = this.playerX + Math.cos(angle) * 22;
    const startY = this.playerY + Math.sin(angle) * 22;
    const sprite = this.add
      .sprite(startX, startY, texture)
      .setRotation(angle)
      .setScale(isCrit ? 1.25 : 1)
      .setDepth(12);

    this.projectiles.push({
      sprite,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      damage,
      radius: 10,
      life: suspendedInStop ? 6.0 : 1.5,
      fromPlayer: true,
      bouncesLeft,
      suspendedInStop,
      hitEnemyIds: new Set<EnemyEntity>(),
      isCrit,
    });
  }

  private spawnEnemy(forceBoss = false): void {
    const cam = this.cameras.main;
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.max(cam.width, cam.height) * 0.56 + 110;
    const x = Phaser.Math.Clamp(this.playerX + Math.cos(angle) * dist, 64, WORLD_SIZE - 64);
    const y = Phaser.Math.Clamp(this.playerY + Math.sin(angle) * dist, 64, WORLD_SIZE - 64);

    const depthScale = 1 + (this.wave - 1) * 0.24 + this.zeroDepth * 0.45;
    let kind: EnemyEntity['kind'] = 'swarmer';

    if (forceBoss) {
      kind = 'boss';
    } else {
      const r = Math.random();
      if (this.wave >= 3 && r < 0.16) kind = 'golem';
      else if (this.wave >= 2 && r < 0.36) kind = 'spiral';
      else if (r < 0.62) kind = 'sniper';
      else kind = 'swarmer';
    }

    const configs: Record<
      EnemyEntity['kind'],
      { tex: string; hp: number; speed: number; radius: number; score: number; gold: number; time: number; xp: number }
    > = {
      swarmer: { tex: 'enemy-swarmer', hp: 38, speed: 145, radius: 15, score: 60, gold: 5, time: 1.4, xp: 16 },
      sniper: { tex: 'enemy-sniper', hp: 56, speed: 95, radius: 17, score: 95, gold: 8, time: 1.8, xp: 22 },
      spiral: { tex: 'enemy-spiral', hp: 92, speed: 78, radius: 20, score: 150, gold: 12, time: 2.3, xp: 30 },
      golem: { tex: 'enemy-golem', hp: 175, speed: 68, radius: 24, score: 240, gold: 20, time: 3.2, xp: 45 },
      boss: { tex: 'enemy-boss', hp: 920, speed: 86, radius: 38, score: 1500, gold: 120, time: 9.0, xp: 180 },
    };

    const cfg = configs[kind];
    const maxHp = Math.round(cfg.hp * depthScale);
    const sprite = this.add.sprite(x, y, cfg.tex).setDepth(kind === 'boss' ? 11 : 9);
    const hpBar = this.add.graphics().setDepth(15);
    const markText = this.add
      .text(x, y - cfg.radius - 18, '', {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#fde047',
        stroke: '#000000',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(22)
      .setVisible(false);

    if (kind === 'boss') {
      this.bossAlive = true;
      soundEngine.play('boss');
      this.showBanner(
        this.zeroDepth > 0
          ? `ZERO 次元第 ${this.zeroDepth} 層守門者現身！`
          : `WAVE ${this.wave} BOSS・次元守門者現身！`,
        2.6
      );
      this.cameras.main.shake(260, 0.01);
    }

    this.enemies.push({
      sprite,
      hpBar,
      markText,
      kind,
      hp: maxHp,
      maxHp,
      speed: cfg.speed + Math.min(60, this.wave * 4),
      radius: cfg.radius,
      fireCooldown: kind === 'boss' ? 1.1 : 1.5 + Math.random() * 1.1,
      spiralAngle: Math.random() * Math.PI * 2,
      bleedStacks: 0,
      bleedTickTimer: 0.6,
      chronoMarks: 0,
      chronoPendingDamage: 0,
      scoreValue: Math.round(cfg.score * (1 + this.zeroDepth * 0.4)),
      goldValue: cfg.gold,
      timeDropValue: cfg.time,
      xpValue: cfg.xp,
      hitFlashTimer: 0,
    });
  }

  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i -= 1) {
      const e = this.enemies[i];
      if (!e.sprite.active) {
        this.enemies.splice(i, 1);
        continue;
      }

      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer -= dt;
        if (e.hitFlashTimer <= 0) {
          e.sprite.clearTint();
        }
      }

      // Always draw HP bar & Chrono Marks
      this.drawEnemyHpBar(e);
      if (e.chronoMarks > 0) {
        e.markText.setPosition(e.sprite.x, e.sprite.y - e.radius - 18);
      }

      // During Time Stop, enemies are COMPLETELY FROZEN!
      if (this.timeStopActive) {
        e.sprite.setTint(0x93c5fd);
        continue;
      } else if (e.hitFlashTimer <= 0) {
        e.sprite.clearTint();
      }

      // Bleed DoT ticks while time flows
      if (e.bleedStacks > 0) {
        e.bleedTickTimer -= dt;
        if (e.bleedTickTimer <= 0) {
          e.bleedTickTimer = 0.55;
          const bleedDmg = Math.max(4, Math.round(e.bleedStacks * 7));
          this.damageEnemy(e, bleedDmg, false);
          if (!e.sprite.active) continue;
        }
      }

      // Move toward player
      const angle = Phaser.Math.Angle.Between(e.sprite.x, e.sprite.y, this.playerX, this.playerY);
      const dist = Phaser.Math.Distance.Between(e.sprite.x, e.sprite.y, this.playerX, this.playerY);
      const desiredStopDist = e.kind === 'sniper' ? 230 : e.kind === 'spiral' ? 190 : 0;

      if (dist > desiredStopDist) {
        e.sprite.x = Phaser.Math.Clamp(e.sprite.x + Math.cos(angle) * e.speed * dt, 44, WORLD_SIZE - 44);
        e.sprite.y = Phaser.Math.Clamp(e.sprite.y + Math.sin(angle) * e.speed * dt, 44, WORLD_SIZE - 44);
      }

      if (e.kind === 'swarmer') {
        e.sprite.setRotation(angle + Math.PI / 2);
      }

      // Enemy Bullet Patterns (made for exciting Time-Stop weaving!)
      if (e.kind === 'sniper' || e.kind === 'spiral' || e.kind === 'boss') {
        e.fireCooldown -= dt;
        if (e.fireCooldown <= 0) {
          if (e.kind === 'sniper') {
            e.fireCooldown = 2.1;
            for (const offset of [-0.14, 0, 0.14]) {
              this.spawnEnemyBullet(e.sprite.x, e.sprite.y, angle + offset, 265);
            }
          } else if (e.kind === 'spiral') {
            e.fireCooldown = 0.55;
            e.spiralAngle += 0.55;
            for (let k = 0; k < 4; k += 1) {
              this.spawnEnemyBullet(e.sprite.x, e.sprite.y, e.spiralAngle + (k * Math.PI) / 2, 210);
            }
          } else if (e.kind === 'boss') {
            e.fireCooldown = 0.85;
            e.spiralAngle += 0.38;
            const petals = 10 + Math.min(8, this.zeroDepth * 2);
            for (let k = 0; k < petals; k += 1) {
              const a = e.spiralAngle + (k * Math.PI * 2) / petals;
              this.spawnEnemyBullet(e.sprite.x, e.sprite.y, a, 230 + this.zeroDepth * 15);
            }
          }
        }
      }

      // Contact damage with player (only when time flows)
      if (dist < e.radius + 17) {
        this.damagePlayer();
      }
    }
  }

  private spawnEnemyBullet(x: number, y: number, angle: number, speed: number): void {
    const sprite = this.add.sprite(x, y, 'bullet-enemy').setDepth(13);
    this.projectiles.push({
      sprite,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      damage: 1,
      radius: 7,
      life: 4.5,
      fromPlayer: false,
      bouncesLeft: 0,
      suspendedInStop: false,
      hitEnemyIds: new Set<EnemyEntity>(),
      isCrit: false,
    });
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i -= 1) {
      const p = this.projectiles[i];

      // Enemy bullets freeze completely in Time Stop!
      if (!p.fromPlayer && this.timeStopActive) {
        continue;
      }

      // Gilded Gunslinger suspended bullets hover menacingly during Time Stop!
      if (p.fromPlayer && p.suspendedInStop && this.timeStopActive) {
        continue;
      }

      p.life -= dt;
      p.sprite.x += p.vx * dt;
      p.sprite.y += p.vy * dt;

      if (
        p.life <= 0 ||
        p.sprite.x < 16 ||
        p.sprite.x > WORLD_SIZE - 16 ||
        p.sprite.y < 16 ||
        p.sprite.y > WORLD_SIZE - 16
      ) {
        p.sprite.destroy();
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.fromPlayer) {
        let destroyed = false;
        for (const e of [...this.enemies]) {
          if (!e.sprite.active || p.hitEnemyIds.has(e)) continue;
          const dist = Phaser.Math.Distance.Between(p.sprite.x, p.sprite.y, e.sprite.x, e.sprite.y);
          if (dist <= e.radius + p.radius) {
            p.hitEnemyIds.add(e);
            this.applyHitToEnemy(e, p.damage, p.isCrit, false);

            if (p.bouncesLeft > 0) {
              const nextTarget = this.findNearestEnemy(p.sprite.x, p.sprite.y, 300, p.hitEnemyIds);
              if (nextTarget) {
                p.bouncesLeft -= 1;
                const speed = Math.hypot(p.vx, p.vy);
                const na = Phaser.Math.Angle.Between(p.sprite.x, p.sprite.y, nextTarget.sprite.x, nextTarget.sprite.y);
                p.vx = Math.cos(na) * speed;
                p.vy = Math.sin(na) * speed;
                p.sprite.setRotation(na);
                continue;
              }
            }

            p.sprite.destroy();
            this.projectiles.splice(i, 1);
            destroyed = true;
            break;
          }
        }
        if (destroyed) continue;
      } else {
        // Enemy bullet vs Player
        const dist = Phaser.Math.Distance.Between(p.sprite.x, p.sprite.y, this.playerX, this.playerY);
        if (dist <= 16 + p.radius) {
          p.sprite.destroy();
          this.projectiles.splice(i, 1);
          this.damagePlayer();
        }
      }
    }
  }

  private applyHitToEnemy(e: EnemyEntity, damage: number, isCrit: boolean, isSlash: boolean): void {
    const hasBleed = isSlash || (this.chipCounts.crimson_bleed || 0) > 0;
    if (hasBleed) {
      e.bleedStacks = Math.min(20, e.bleedStacks + 1 + (this.chipCounts.crimson_bleed || 0));
    }

    if (this.timeStopActive) {
      // Stack Chrono Marks during Time Stop — detonates when time resumes!
      e.chronoMarks += 1;
      e.chronoPendingDamage += Math.round(damage * 0.9);
      e.markText.setText(`⏳ x${e.chronoMarks}`).setVisible(true);
      this.damageEnemy(e, Math.max(4, Math.round(damage * 0.35)), isCrit);
    } else {
      this.damageEnemy(e, damage, isCrit);
    }
  }

  private damageEnemy(e: EnemyEntity, damage: number, isCrit: boolean, customLabel?: string): void {
    if (!e.sprite.active) return;
    e.hp -= damage;
    e.hitFlashTimer = 0.08;
    e.sprite.setTint(0xffffff);
    soundEngine.play('hit');

    const label = customLabel || (isCrit ? `${damage}!` : `${damage}`);
    this.spawnFloatingText(
      e.sprite.x + (Math.random() - 0.5) * 18,
      e.sprite.y - e.radius,
      label,
      customLabel ? '#fde047' : isCrit ? '#fb7185' : '#f8fafc',
      isCrit || Boolean(customLabel) ? 18 : 14
    );

    if (e.hp <= 0) {
      this.killEnemy(e);
    }
  }

  private killEnemy(e: EnemyEntity): void {
    const ex = e.sprite.x;
    const ey = e.sprite.y;
    const wasBoss = e.kind === 'boss';

    e.sprite.destroy();
    e.hpBar.destroy();
    e.markText.destroy();

    const idx = this.enemies.indexOf(e);
    if (idx !== -1) this.enemies.splice(idx, 1);

    this.kills += 1;
    this.score += e.scoreValue;

    // Kill recharges Time-Stop gauge
    const rechargeBonus = 4.5 + (this.chipCounts.chrono_recharge || 0) * 6;
    this.timeStopGauge = Math.min(100, this.timeStopGauge + rechargeBonus);

    // Burst ring particle
    const burst = this.add.circle(ex, ey, e.radius * 0.6, 0xfb7185, 0.55).setDepth(14);
    this.tweens.add({
      targets: burst,
      scale: 2.3,
      alpha: 0,
      duration: 210,
      onComplete: () => burst.destroy(),
    });

    // Drop Time Shard, Gold & XP
    if (wasBoss || e.kind === 'golem' || Math.random() < 0.52) {
      this.spawnPickup(ex - 10, ey, 'time', e.timeDropValue * this.getTimeDropMultiplier());
    }
    this.spawnPickup(ex + 10, ey, 'gold', Math.round(e.goldValue * this.getGoldMultiplier()));
    this.spawnPickup(ex, ey + 10, 'xp', e.xpValue);

    if (wasBoss) {
      this.bossAlive = false;
      this.wave += 1;
      this.zeroDepth += 1;
      this.waveKillsProgress = 0;
      this.waveKillsRequired = 14 + this.wave * 3;
      this.showBanner(`突破次元守門者！進入 ZERO 次元第 ${this.zeroDepth} 層！`, 2.6);
    } else if (!this.bossAlive) {
      this.waveKillsProgress += 1;
      if (this.waveKillsProgress >= this.waveKillsRequired) {
        if (this.wave % 5 === 0) {
          this.spawnEnemy(true);
        } else {
          this.wave += 1;
          this.waveKillsProgress = 0;
          this.waveKillsRequired = 10 + this.wave * 3;
          if (this.wave % 5 === 0) {
            this.spawnEnemy(true);
          } else {
            this.showBanner(`WAVE ${this.wave} 開始！彈幕升級`, 1.8);
          }
        }
      }
    }
  }

  private spawnPickup(x: number, y: number, kind: PickupEntity['kind'], value: number): void {
    const tex = kind === 'time' ? 'pickup-time' : kind === 'gold' ? 'pickup-gold' : 'pickup-xp';
    const sprite = this.add.sprite(x, y, tex).setDepth(7);
    this.pickups.push({ sprite, kind, value, life: 16 });
  }

  private updatePickups(dt: number): void {
    const magnetRadius = 145 + (this.chipCounts.magnet_field || 0) * 110;
    for (let i = this.pickups.length - 1; i >= 0; i -= 1) {
      const pk = this.pickups[i];
      if (!this.timeStopActive) {
        pk.life -= dt;
      }
      if (pk.life <= 0) {
        pk.sprite.destroy();
        this.pickups.splice(i, 1);
        continue;
      }

      const dist = Phaser.Math.Distance.Between(this.playerX, this.playerY, pk.sprite.x, pk.sprite.y);
      if (dist < magnetRadius) {
        const angle = Phaser.Math.Angle.Between(pk.sprite.x, pk.sprite.y, this.playerX, this.playerY);
        const pull = 460;
        pk.sprite.x += Math.cos(angle) * pull * dt;
        pk.sprite.y += Math.sin(angle) * pull * dt;
      }

      if (dist < 26) {
        if (pk.kind === 'time') {
          const added = pk.value;
          this.timeRemaining = Math.min(99.9, this.timeRemaining + added);
          this.score += Math.round(added * 25);
          this.spawnFloatingText(this.playerX, this.playerY - 30, `+${added.toFixed(1)}s`, '#22d3ee', 17);
        } else if (pk.kind === 'gold') {
          this.gold += pk.value;
          this.score += pk.value * 5;
        } else {
          this.gainXp(pk.value);
        }
        soundEngine.play('pickup');
        pk.sprite.destroy();
        this.pickups.splice(i, 1);
      }
    }
  }

  private gainXp(amount: number): void {
    this.xp += amount;
    if (this.xp >= this.xpNeeded) {
      this.xp -= this.xpNeeded;
      this.level += 1;
      this.xpNeeded = Math.round(this.xpNeeded * 1.32 + 25);
      this.rerollCountThisLevel = 0;
      this.isChoosingChip = true;
      soundEngine.play('levelUp');
      this.emitChipChoices();
      this.emitHud();
    }
  }

  private damagePlayer(): void {
    if (this.invulnTimer > 0 || this.timeStopActive) return;

    this.invulnTimer = 0.85;
    this.cameras.main.shake(170, 0.011);

    if (this.shield > 0) {
      this.shield -= 1;
      soundEngine.play('hit');
      this.spawnFloatingText(this.playerX, this.playerY - 28, '護盾抵擋!', '#38bdf8', 17);
      this.emitHud();
      return;
    }

    this.hp -= 1;
    soundEngine.play('hurt');
    this.spawnFloatingText(this.playerX, this.playerY - 28, '-1 HP', '#fb7185', 18);

    if (this.hp <= 0) {
      // Signature Ascend to ZERO mechanic: Spend remaining Time to Revive!
      if (this.timeRemaining > 12.0) {
        this.timeRemaining -= 10.0;
        this.hp = this.maxHp;
        this.invulnTimer = 2.0;
        this.timeRevivesUsed += 1;
        soundEngine.play('revive');
        this.showBanner('時空逆轉復活！消耗 10.0 秒重返戰場', 2.4);

        // Clear all nearby enemy bullets on revive
        for (let i = this.projectiles.length - 1; i >= 0; i -= 1) {
          if (!this.projectiles[i].fromPlayer) {
            this.projectiles[i].sprite.destroy();
            this.projectiles.splice(i, 1);
          }
        }
        this.emitHud();
      } else {
        this.finishRun('defeated');
      }
    } else {
      this.emitHud();
    }
  }

  private finishRun(reason: RunSummary['reason']): void {
    this.isPlaying = false;
    this.isPaused = false;
    this.isChoosingChip = false;
    this.timeStopActive = false;
    this.chronoOverlay.setFillStyle(0x2e1065, 0);
    this.joyPointerId = null;
    this.joyBase.setVisible(false);
    this.joyThumb.setVisible(false);

    const summary: RunSummary = {
      avatarId: this.avatar.id,
      score: Math.round(this.score),
      wave: this.wave,
      zeroDepth: this.zeroDepth,
      kills: this.kills,
      goldEarned: Math.round(this.gold),
      timeRevivesUsed: this.timeRevivesUsed,
      chips: [...this.collectedChips],
      reason,
    };
    this.emitHud();
    this.callbacks?.onRunOver(summary);
  }

  private drawEnemyHpBar(e: EnemyEntity): void {
    e.hpBar.clear();
    const width = e.kind === 'boss' ? 84 : 34;
    const height = e.kind === 'boss' ? 8 : 5;
    const x = e.sprite.x - width / 2;
    const y = e.sprite.y + e.radius + 6;
    const ratio = Phaser.Math.Clamp(e.hp / e.maxHp, 0, 1);
    e.hpBar.fillStyle(0x0f172a, 0.85);
    e.hpBar.fillRect(x, y, width, height);
    e.hpBar.fillStyle(e.kind === 'boss' ? 0xfbbf24 : 0xf43f5e, 1);
    e.hpBar.fillRect(x, y, width * ratio, height);
  }

  private findNearestEnemy(
    x: number,
    y: number,
    maxRange: number,
    exclude?: Set<EnemyEntity>
  ): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestDist = maxRange;
    for (const e of this.enemies) {
      if (!e.sprite.active || exclude?.has(e)) continue;
      const d = Phaser.Math.Distance.Between(x, y, e.sprite.x, e.sprite.y);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, fontSize: number): void {
    const t = this.add
      .text(x, y, text, {
        fontFamily: 'Noto Sans TC, system-ui, sans-serif',
        fontSize: `${fontSize}px`,
        fontStyle: 'bold',
        color,
        stroke: '#020617',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(26);

    this.tweens.add({
      targets: t,
      y: y - 34,
      alpha: 0,
      duration: 560,
      ease: 'Cubic.easeOut',
      onComplete: () => t.destroy(),
    });
  }

  private showBanner(text: string, durationSec: number): void {
    this.bannerText = text;
    this.bannerTimer = durationSec;
  }

  private clearAllEntities(): void {
    for (const e of this.enemies) {
      e.sprite.destroy();
      e.hpBar.destroy();
      e.markText.destroy();
    }
    this.enemies = [];
    for (const p of this.projectiles) p.sprite.destroy();
    this.projectiles = [];
    for (const pk of this.pickups) pk.sprite.destroy();
    this.pickups = [];
  }

  private emitHud(): void {
    this.callbacks?.onHudUpdate({
      timeRemaining: this.timeRemaining,
      maxTime: this.maxTime,
      hp: this.hp,
      maxHp: this.maxHp,
      shield: this.shield,
      wave: this.wave,
      zeroDepth: this.zeroDepth,
      kills: this.kills,
      gold: this.gold,
      score: this.score,
      xp: this.xp,
      xpNeeded: this.xpNeeded,
      level: this.level,
      timeStopActive: this.timeStopActive,
      timeStopGauge: this.timeStopGauge,
      dashCooldownRatio: this.dashMaxCooldown > 0 ? this.dashCooldown / this.dashMaxCooldown : 0,
      bannerText: this.bannerText,
    });
  }
}
