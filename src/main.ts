import './styles.css';
import type { User } from 'firebase/auth';
import type { Unsubscribe } from 'firebase/firestore';
import {
  AVATARS,
  BOSS_ORDER,
  BOSS_SPECS,
  HERO_SKINS,
  META_UPGRADES,
  RARITY_META,
  SEASON_PASS_TIERS,
  SLASH_VFX_THEMES,
  SUPER_EVOLUTIONS,
  WEAPONS,
  type AvatarId,
  type BossArchetypeId,
  type DailyChallengeSpec,
  type DailyLeaderboardEntry,
  type DungeonEventPrompt,
  type GearItem,
  type GearSlot,
  type PlayerMetaV8,
  type PlayerProfile,
  type PlayerVault,
  type RunRecord,
  type RunSummary,
  type SeasonReward,
  type SkinId,
  type SlashVfxId,
  type SuperEvolutionSpec,
  type TacticalLog,
  type TechChipSpec,
  type WeaponId,
  createDefaultVault,
  getAvatarById,
  getChipById,
  getCodexMasteryBonus,
  getDailyChallengeInfo,
  getEvolutionById,
  getGearAscendCost,
  getSeasonLevelFromXp,
  getSkinById,
  getSlashVfxById,
  getUpgradeCost,
  rollGearLoot,
} from './data/gameData';
import {
  adjustPlayerGold,
  ascendPermanentGear,
  buyMetaUpgrade,
  fetchDailyLeaderboard,
  getStandaloneUrl,
  isEmbeddedIframe,
  loadGuestGold,
  loadGuestVault,
  loadLocalMetaV8,
  normalizeLocalhostIfNeeded,
  permanentizeFrozenGear,
  reforgePermanentGear,
  requestTacticalAdvice,
  salvagePermanentGear,
  saveCloudMetaV8,
  saveGuestGold,
  saveRunToCloud,
  saveSelectedAvatar,
  saveVaultState,
  signInWithGoogle,
  signOutUser,
  submitDailyScore,
  subscribeLeaderboard,
  subscribePlayerProfile,
  subscribePlayerVault,
  subscribeTacticalLogs,
  syncCloudMetaV8,
  toggleEquipPermanentGear,
  watchAuthState,
} from './firebase';
import { soundEngine } from './audio/soundEngine';
import {
  ZeroSecond3DEngine,
  type CutInEvent,
  type EquipmentSnapshot,
  type HudSnapshot,
  type MinimapData,
} from './game/ZeroSecond3DEngine';

normalizeLocalhostIfNeeded();

// DOM references
const gameRoot = document.getElementById('game-root') as HTMLElement;
const timeStopVignette = document.getElementById('timestop-vignette') as HTMLElement;
const cutInOverlay = document.getElementById('cutin-overlay') as HTMLElement;
const cutInImg = document.getElementById('cutin-img') as HTMLImageElement;
const cutInLabel = document.getElementById('cutin-label') as HTMLElement;
const cutInQuote = document.getElementById('cutin-quote') as HTMLElement;

const hudEl = document.getElementById('hud') as HTMLElement;
const hudHeroThumb = document.getElementById('hud-hero-thumb') as HTMLImageElement;
const hangarOverlay = document.getElementById('hangar-overlay') as HTMLElement;
const gearDrawerModal = document.getElementById('gear-drawer-modal') as HTMLElement;
const gearDrawerTitle = document.getElementById('gear-drawer-title') as HTMLElement;
const gearDrawerFeedback = document.getElementById('gear-drawer-feedback') as HTMLElement;
const gearDrawerBody = document.getElementById('gear-drawer-body') as HTMLElement;
const btnCloseGear = document.getElementById('btn-close-gear') as HTMLButtonElement;
const btnCloseGearBottom = document.getElementById('btn-close-gear-bottom') as HTMLButtonElement;
const eventModal = document.getElementById('event-modal') as HTMLElement;
const eventKicker = document.getElementById('event-kicker') as HTMLElement;
const eventTitle = document.getElementById('event-title') as HTMLElement;
const eventDesc = document.getElementById('event-desc') as HTMLElement;
const eventChoices = document.getElementById('event-choices') as HTMLElement;
const reviveModal = document.getElementById('revive-modal') as HTMLElement;
const reviveDesc = document.getElementById('revive-desc') as HTMLElement;
const btnAcceptRevive = document.getElementById('btn-accept-revive') as HTMLButtonElement;
const reviveCtaTitle = document.getElementById('revive-cta-title') as HTMLElement;
const reviveCtaSub = document.getElementById('revive-cta-sub') as HTMLElement;
const btnDeclineRevive = document.getElementById('btn-decline-revive') as HTMLButtonElement;
const reforgeModal = document.getElementById('reforge-modal') as HTMLElement;
const reforgeTitle = document.getElementById('reforge-title') as HTMLElement;
const btnCloseReforge = document.getElementById('btn-close-reforge') as HTMLButtonElement;
const reforgeFeedback = document.getElementById('reforge-feedback') as HTMLElement;
const reforgeBody = document.getElementById('reforge-body') as HTMLElement;
const btnDoReforge = document.getElementById('btn-do-reforge') as HTMLButtonElement;
const lootModal = document.getElementById('loot-modal') as HTMLElement;
const chipModal = document.getElementById('chip-modal') as HTMLElement;
const pauseModal = document.getElementById('pause-modal') as HTMLElement;
const gameOverModal = document.getElementById('gameover-modal') as HTMLElement;

const hudZone = document.getElementById('hud-zone') as HTMLElement;
const hudGold = document.getElementById('hud-gold') as HTMLElement;
const hudKills = document.getElementById('hud-kills') as HTMLElement;
const hudObjectivePill = document.getElementById('hud-objective-pill') as HTMLElement;
const hudGuardRow = document.getElementById('hud-guard-row') as HTMLElement;
const hudTimerCard = document.getElementById('hud-timer-card') as HTMLElement;
const hudTimerLabel = document.getElementById('hud-timer-label') as HTMLElement;
const hudTimer = document.getElementById('hud-timer') as HTMLElement;
const btnGearDrawer = document.getElementById('btn-gear-drawer') as HTMLButtonElement;
const hudWeaponPill = document.getElementById('hud-weapon-pill') as HTMLElement;
const hudArmorPill = document.getElementById('hud-armor-pill') as HTMLElement;
const hudPetPill = document.getElementById('hud-pet-pill') as HTMLElement;
const hudXpFill = document.getElementById('hud-xp-fill') as HTMLElement;
const hudXpText = document.getElementById('hud-xp-text') as HTMLElement;
const hudSkillsStrip = document.getElementById('hud-skills-strip') as HTMLElement;
const hudDailyStrip = document.getElementById('hud-daily-strip') as HTMLElement;
const hudComboBox = document.getElementById('hud-combo-box') as HTMLElement;
const hudComboRank = document.getElementById('hud-combo-rank') as HTMLElement;
const hudComboHits = document.getElementById('hud-combo-hits') as HTMLElement;
const bossHpWrap = document.getElementById('boss-hp-wrap') as HTMLElement;
const bossHpName = document.getElementById('boss-hp-name') as HTMLElement;
const bossHpFill = document.getElementById('boss-hp-fill') as HTMLElement;
const bossBreakTag = document.getElementById('boss-break-tag') as HTMLElement;
const bossBreakFill = document.getElementById('boss-break-fill') as HTMLElement;
const hudBanner = document.getElementById('hud-banner') as HTMLElement;
const portalPromptWrap = document.getElementById('portal-prompt-wrap') as HTMLElement;
const btnEnterPortal = document.getElementById('btn-enter-portal') as HTMLButtonElement;
const minimapCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
const minimapCtx = minimapCanvas.getContext('2d')!;

// Portrait Two-Thumb Controls + Class Gauge
const joystickZone = document.getElementById('joystick-zone') as HTMLElement;
const joyRing = document.getElementById('joy-ring') as HTMLElement;
const joyKnob = document.getElementById('joy-knob') as HTMLElement;
const hudClassGauge = document.getElementById('hud-class-gauge') as HTMLElement;
const classGaugeLabel = document.getElementById('class-gauge-label') as HTMLElement;
const classGaugePips = document.getElementById('class-gauge-pips') as HTMLElement;
const classGaugeBonus = document.getElementById('class-gauge-bonus') as HTMLElement;

const btnAimToggle = document.getElementById('btn-aim-toggle') as HTMLButtonElement;
const btnMute = document.getElementById('btn-mute') as HTMLButtonElement;
const btnPause = document.getElementById('btn-pause') as HTMLButtonElement;

const btnSkill1 = document.getElementById('btn-skill1') as HTMLButtonElement;
const skill1Icon = document.getElementById('skill1-icon') as HTMLElement;
const skill1Name = document.getElementById('skill1-name') as HTMLElement;
const skill1CdEl = document.getElementById('skill1-cd') as HTMLElement;

const btnSkill2 = document.getElementById('btn-skill2') as HTMLButtonElement;
const skill2Icon = document.getElementById('skill2-icon') as HTMLElement;
const skill2Name = document.getElementById('skill2-name') as HTMLElement;
const skill2CdEl = document.getElementById('skill2-cd') as HTMLElement;

const btnSkill3 = document.getElementById('btn-skill3') as HTMLButtonElement;
const skill3Icon = document.getElementById('skill3-icon') as HTMLElement;
const skill3Name = document.getElementById('skill3-name') as HTMLElement;
const skill3CdEl = document.getElementById('skill3-cd') as HTMLElement;

const btnDash = document.getElementById('btn-dash') as HTMLButtonElement;
const dashMainText = document.getElementById('dash-main-text') as HTMLElement;
const dashCdText = document.getElementById('dash-cd-text') as HTMLElement;
const btnTimeStop = document.getElementById('btn-timestop') as HTMLButtonElement;
const timeStopRing = document.getElementById('timestop-ring') as unknown as SVGCircleElement;
const timeStopLabel = document.getElementById('timestop-label') as HTMLElement;
const timeStopPct = document.getElementById('timestop-pct') as HTMLElement;

// Hangar, Auth, Shop/Pass, Forge & Cryo Vault
const btnSignIn = document.getElementById('btn-signin') as HTMLButtonElement;
const btnSignOut = document.getElementById('btn-signout') as HTMLButtonElement;
const authUserPill = document.getElementById('auth-user-pill') as HTMLElement;
const authUserName = document.getElementById('auth-user-name') as HTMLElement;
const authAlert = document.getElementById('auth-alert') as HTMLElement;

const profileGoldEl = document.getElementById('profile-gold') as HTMLElement;
const profileCrystalsEl = document.getElementById('profile-crystals') as HTMLElement;
const profilePassLvEl = document.getElementById('profile-pass-lv') as HTMLElement;
const profileBestZeroEl = document.getElementById('profile-best-zero') as HTMLElement;

const permanentLoadoutStrip = document.getElementById('permanent-loadout-strip') as HTMLElement;
const dailyChallengeCard = document.getElementById('daily-challenge-card') as HTMLElement;
const avatarGrid = document.getElementById('avatar-grid') as HTMLElement;
const shopFeedback = document.getElementById('shop-feedback') as HTMLElement;
const shopCurrencyBar = document.getElementById('shop-currency-bar') as HTMLElement;
const shopPrivilegeGrid = document.getElementById('shop-privilege-grid') as HTMLElement;
const seasonPassHeader = document.getElementById('season-pass-header') as HTMLElement;
const seasonPassList = document.getElementById('season-pass-list') as HTMLElement;
const skinWardrobeGrid = document.getElementById('skin-wardrobe-grid') as HTMLElement;
const vfxWardrobeGrid = document.getElementById('vfx-wardrobe-grid') as HTMLElement;
const vaultNpcBanner = document.getElementById('vault-npc-banner') as HTMLElement;
const vaultFeedback = document.getElementById('vault-feedback') as HTMLElement;
const permanentGearGrid = document.getElementById('permanent-gear-grid') as HTMLElement;
const frozenVaultSubhead = document.getElementById('frozen-vault-subhead') as HTMLElement;
const frozenGearGrid = document.getElementById('frozen-gear-grid') as HTMLElement;
const upgradeGrid = document.getElementById('upgrade-grid') as HTMLElement;
const codexMasteryBanner = document.getElementById('codex-mastery-banner') as HTMLElement;
const codexGrid = document.getElementById('codex-grid') as HTMLElement;
const btnLbDaily = document.getElementById('btn-lb-daily') as HTMLButtonElement;
const btnLbAll = document.getElementById('btn-lb-all') as HTMLButtonElement;
const leaderboardCaption = document.getElementById('leaderboard-caption') as HTMLElement;
const leaderboardContent = document.getElementById('leaderboard-content') as HTMLElement;
const tacticsContent = document.getElementById('tactics-content') as HTMLElement;
const btnStartGame = document.getElementById('btn-start-game') as HTMLButtonElement;
const btnStartDaily = document.getElementById('btn-start-daily') as HTMLButtonElement;

// Modals
const lootKicker = document.getElementById('loot-kicker') as HTMLElement;
const lootTitle = document.getElementById('loot-title') as HTMLElement;
const lootCompareBody = document.getElementById('loot-compare-body') as HTMLElement;
const btnEquipLoot = document.getElementById('btn-equip-loot') as HTMLButtonElement;
const btnFreezeLoot = document.getElementById('btn-freeze-loot') as HTMLButtonElement;
const btnSalvageLoot = document.getElementById('btn-salvage-loot') as HTMLButtonElement;

const chipOptionsEl = document.getElementById('chip-options') as HTMLElement;
const btnRerollChips = document.getElementById('btn-reroll-chips') as HTMLButtonElement;
const btnResume = document.getElementById('btn-resume') as HTMLButtonElement;
const btnAbortRun = document.getElementById('btn-abort-run') as HTMLButtonElement;

const goKicker = document.getElementById('go-kicker') as HTMLElement;
const goTitle = document.getElementById('go-title') as HTMLElement;
const goRetentionBanner = document.getElementById('go-retention-banner') as HTMLElement;
const goStatsGrid = document.getElementById('go-stats-grid') as HTMLElement;
const goChipsRow = document.getElementById('go-chips-row') as HTMLElement;
const goAiPanel = document.getElementById('go-ai-panel') as HTMLElement;
const goAiTitle = document.getElementById('go-ai-title') as HTMLElement;
const goAiBadge = document.getElementById('go-ai-badge') as HTMLElement;
const goAiAdvice = document.getElementById('go-ai-advice') as HTMLElement;
const goAiGoal = document.getElementById('go-ai-goal') as HTMLElement;
const goStatus = document.getElementById('go-status') as HTMLElement;
const btnSaveRun = document.getElementById('btn-save-run') as HTMLButtonElement;
const btnAiAdvice = document.getElementById('btn-ai-advice') as HTMLButtonElement;
const btnPlayAgain = document.getElementById('btn-play-again') as HTMLButtonElement;
const btnBackHangar = document.getElementById('btn-back-hangar') as HTMLButtonElement;

let currentUser: User | null = null;
let currentProfile: PlayerProfile | null = null;
let currentVault: PlayerVault = loadGuestVault();
let currentMetaV8: PlayerMetaV8 = loadLocalMetaV8();
let dailyChallenge: DailyChallengeSpec = getDailyChallengeInfo();
let dailyLeaderboard: DailyLeaderboardEntry[] = [];
let leaderboardMode: 'daily' | 'all' = 'daily';
let lastRunWasDaily = false;
let reforgeItemUid: string | null = null;
let reforgeLockedIdx: number | null = null;
let guestGold = loadGuestGold();
let selectedAvatar: AvatarId = 'chrono';
let leaderboardRecords: RunRecord[] = [];
let tacticalLogs: TacticalLog[] = [];
let lastRunSummary: RunSummary | null = null;
let lastRunSaved = false;
let cutInTimerId: number | null = null;

let unsubProfile: Unsubscribe | null = null;
let unsubVault: Unsubscribe | null = null;
let unsubLeaderboard: Unsubscribe | null = null;
let unsubTactics: Unsubscribe | null = null;

const RING_CIRCUMFERENCE = 2 * Math.PI * 44;

function escapeHtml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function getAvailableGold(): number {
  return currentUser ? currentProfile?.totalGold ?? 0 : guestGold;
}

function switchTab(tabId: string): void {
  document.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabId);
  });
  document.querySelectorAll<HTMLElement>('.tab-panel').forEach((panel) => {
    panel.classList.toggle('active', panel.id === `tab-${tabId}`);
  });
}

function triggerCutInBanner(ev: CutInEvent): void {
  if (cutInTimerId !== null) window.clearTimeout(cutInTimerId);
  cutInImg.src = ev.portraitUrl;
  cutInLabel.textContent = ev.skillLabel;
  cutInLabel.style.color = ev.accentHex;
  cutInQuote.textContent = ev.quote;

  cutInOverlay.classList.add('hidden');
  void cutInOverlay.offsetWidth;
  cutInOverlay.classList.remove('hidden');

  cutInTimerId = window.setTimeout(() => {
    cutInOverlay.classList.add('hidden');
    cutInTimerId = null;
  }, 880);
}

function showAuthBanner(message: string, withStandaloneLink = false): void {
  authAlert.innerHTML = '';
  authAlert.appendChild(document.createTextNode(message));
  if (withStandaloneLink || isEmbeddedIframe()) {
    const link = document.createElement('a');
    link.href = getStandaloneUrl();
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Open in Browser to Sign In / 在瀏覽器開啟登入';
    authAlert.appendChild(link);
  }
  authAlert.classList.remove('hidden');
}

function clearAuthBanner(): void {
  authAlert.classList.add('hidden');
  authAlert.textContent = '';
}

function setVaultFeedback(msg: string, isError = false): void {
  vaultFeedback.textContent = msg;
  vaultFeedback.classList.toggle('error', isError);
  vaultFeedback.classList.remove('hidden');
}

// ==================== DYNAMIC 45° PROCEDURAL DUNGEON MINI-MAP ====================
function drawMinimap(data: MinimapData): void {
  const ctx = minimapCtx;
  const w = minimapCanvas.width;
  const h = minimapCanvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(6, 12, 24, 0.92)';
  ctx.fillRect(0, 0, w, h);

  const midX = (data.bounds.minX + data.bounds.maxX) / 2;
  const midZ = (data.bounds.minZ + data.bounds.maxZ) / 2;
  const span = Math.max(48, data.bounds.maxX - data.bounds.minX, data.bounds.maxZ - data.bounds.minZ);
  const scale = (w * 0.62) / span;

  const toRadar = (wx: number, wz: number): [number, number] => {
    const dx = wx - midX;
    const dz = wz - midZ;
    const rx = (dx - dz) * 0.7071;
    const ry = (dx + dz) * 0.7071;
    return [w / 2 + rx * scale, h / 2 + ry * scale];
  };

  // Draw connecting bridges (locked Boss Sanctum bridges highlight crimson-gold!)
  for (const b of data.bridges) {
    const [bx, by] = toRadar(b.cx, b.cz);
    ctx.fillStyle = b.locked ? '#f43f5e' : 'rgba(148, 163, 184, 0.5)';
    ctx.beginPath();
    ctx.arc(bx, by, b.locked ? 2.4 : 1.7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw every procedurally generated room!
  for (const r of data.rooms) {
    const [cx, cy] = toRadar(r.cx, r.cz);
    const active = data.currentRoomId === r.id;
    const s = Math.max(7, r.halfW * 1.45 * scale);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = active ? `${r.accentHex}66` : 'rgba(51, 65, 85, 0.55)';
    ctx.strokeStyle = active ? r.accentHex : r.role === 'boss' ? '#fb7185' : r.role === 'node' ? '#fb923c' : 'rgba(148, 163, 184, 0.55)';
    ctx.lineWidth = active ? 1.6 : 1;
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.strokeRect(-s / 2, -s / 2, s, s);
    ctx.restore();
  }

  // Active Security Nodes (bright amber diamonds)
  for (const n of data.nodes) {
    const [nx, ny] = toRadar(n.x, n.z);
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(nx - 2.2, ny - 2.2, 4.4, 4.4);
  }

  // Random Event Shrines (glowing magenta/gold/cyan circles)
  for (const ev of data.events) {
    const [ex, ey] = toRadar(ev.x, ev.z);
    ctx.fillStyle = ev.kind === 'time_altar' ? '#f472b6' : ev.kind === 'black_market' ? '#facc15' : '#22d3ee';
    ctx.beginPath();
    ctx.arc(ex, ey, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const c of data.chests) {
    const [cx, cy] = toRadar(c.x, c.z);
    ctx.fillStyle = c.tier === 'legendary' ? '#facc15' : c.tier === 'gold' ? '#e879f9' : '#38bdf8';
    ctx.fillRect(cx - 1.3, cy - 1.3, 2.6, 2.6);
  }

  if (data.npcPos) {
    const [nx, ny] = toRadar(data.npcPos.x, data.npcPos.z);
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.arc(nx, ny, 2.9, 0, Math.PI * 2);
    ctx.fill();
  }

  if (data.bossPos) {
    const [bx, by] = toRadar(data.bossPos.x, data.bossPos.z);
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  if (data.zeroGatePos) {
    const [gx, gy] = toRadar(data.zeroGatePos.x, data.zeroGatePos.z);
    ctx.fillStyle = '#e879f9';
    ctx.beginPath();
    ctx.arc(gx, gy, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const [px, py] = toRadar(data.px, data.pz);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px, py, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

// ==================== HANGAR, DAILY, SHOP/PASS, FORGE & CODEX ====================
function persistMetaV8(): void {
  saveCloudMetaV8(currentMetaV8).catch((err) => console.error(err));
}

function setShopFeedback(msg: string, isError = false): void {
  shopFeedback.textContent = msg;
  shopFeedback.classList.toggle('error', isError);
  shopFeedback.classList.remove('hidden');
}

function renderProfileStrip(): void {
  profileGoldEl.textContent = String(getAvailableGold());
  profileCrystalsEl.textContent = `💎 ${currentMetaV8.crystals}`;
  const passLv = getSeasonLevelFromXp(currentMetaV8.seasonXp);
  profilePassLvEl.textContent = `LV.${passLv}/10`;
  const bestZero = currentProfile?.bestZeroDepth ?? 0;
  const bestScore = currentProfile?.bestScore ?? 0;
  profileBestZeroEl.textContent = `${bestZero}層・${bestScore.toLocaleString()}`;
}

function renderPermanentLoadoutStrip(): void {
  const permW = currentVault.permanentGear.find((g) => g.uid === currentVault.equippedWeaponId);
  const permA = currentVault.permanentGear.find((g) => g.uid === currentVault.equippedArmorId);
  const permP = currentVault.permanentGear.find((g) => g.uid === currentVault.equippedPetId);
  const activeSkinId = currentMetaV8.trialSkin || currentMetaV8.equippedSkin;
  const skin = getSkinById(activeSkinId);
  const vfx = getSlashVfxById(currentMetaV8.equippedVfx);

  permanentLoadoutStrip.innerHTML = `
    <div class="perm-slot-pill" data-open-tab="vault" style="border-color:${permW ? permW.rarityColorHex : 'rgba(148,163,184,0.3)'}">
      <span>永久武器</span>
      <strong style="color:${permW ? permW.rarityColorHex : '#94a3b8'}">${permW ? `${permW.icon} ${escapeHtml(permW.name)}` : '化身預設武器'}</strong>
    </div>
    <div class="perm-slot-pill" data-open-tab="vault" style="border-color:${permA ? permA.rarityColorHex : 'rgba(148,163,184,0.3)'}">
      <span>永久護甲 (3D)</span>
      <strong style="color:${permA ? permA.rarityColorHex : '#94a3b8'}">${permA ? `${permA.icon} ${escapeHtml(permA.name)}` : '尚未裝備'}</strong>
    </div>
    <div class="perm-slot-pill" data-open-tab="vault" style="border-color:${permP ? permP.rarityColorHex : 'rgba(148,163,184,0.3)'}">
      <span>永久寵物</span>
      <strong style="color:${permP ? permP.rarityColorHex : '#94a3b8'}">${permP ? `${permP.icon} ${escapeHtml(permP.name)}` : '尚未裝備'}</strong>
    </div>
    <div class="perm-slot-pill" data-open-tab="shop" style="border-color:${skin.accentHex}">
      <span>3D 造型 / 刀光${currentMetaV8.trialSkin ? ' (體驗中)' : ''}</span>
      <strong style="color:${skin.accentHex}">${skin.icon} ${escapeHtml(skin.name.split('・')[0])}・${vfx.icon}</strong>
    </div>
  `;
  permanentLoadoutStrip.querySelectorAll<HTMLElement>('[data-open-tab]').forEach((el) => {
    el.addEventListener('click', () => switchTab(el.dataset.openTab || 'vault'));
  });
}

function renderDailyChallengeCard(): void {
  dailyChallenge = getDailyChallengeInfo();
  const clearedToday = currentMetaV8.dailyLastClearedKey === dailyChallenge.dateKey;
  const bestToday = currentMetaV8.dailyBestDateKey === dailyChallenge.dateKey ? currentMetaV8.dailyBestScore : 0;
  const mastery = getCodexMasteryBonus(currentMetaV8);
  dailyChallengeCard.innerHTML = `
    <div class="daily-card-top">
      <span>📅 ${dailyChallenge.dateKey} 每日全服同種子挑戰：${dailyChallenge.mutatorIcon} ${escapeHtml(dailyChallenge.mutatorName)}</span>
      <span class="chip-pill" style="border-color:${clearedToday ? '#34d399' : '#facc15'};color:${clearedToday ? '#a7f3d0' : '#fef08a'}">${clearedToday ? '✓ 今日首通已領' : '🎁 首通 +350戰令 / +◆150'}</span>
    </div>
    <div class="daily-card-desc">${escapeHtml(dailyChallenge.mutatorDesc)}</div>
    <div class="daily-card-meta">
      <span>🎲 今日種子 #${dailyChallenge.seed.toString(16).toUpperCase().slice(0, 6)}</span>
      <span>🏆 今日最佳：${bestToday.toLocaleString()} 分</span>
      <span>📖 圖鑑加成：傷害 +${mastery.dmgBonusPct}%・掉寶 +${mastery.luckBonusPct}%</span>
    </div>
  `;
}

async function grantSeasonReward(reward: SeasonReward): Promise<string> {
  const notes: string[] = [];
  if (reward.gold) {
    const res = await adjustPlayerGold(reward.gold, guestGold);
    if (!currentUser) guestGold = res.newGold;
    notes.push(`+◆ ${reward.gold} 金幣`);
  }
  if (reward.crystals) {
    currentMetaV8.crystals += reward.crystals;
    notes.push(`+💎 ${reward.crystals} 結晶`);
  }
  if (reward.trialTickets) {
    currentMetaV8.trialTickets += reward.trialTickets;
    notes.push(`+🎟️ ${reward.trialTickets} 張體驗券`);
  }
  if (reward.skinId && !currentMetaV8.unlockedSkins.includes(reward.skinId)) {
    currentMetaV8.unlockedSkins.push(reward.skinId);
    currentMetaV8.equippedSkin = reward.skinId;
    notes.push(`解鎖並穿戴【${getSkinById(reward.skinId).name}】`);
  }
  if (reward.vfxId && !currentMetaV8.unlockedVfx.includes(reward.vfxId)) {
    currentMetaV8.unlockedVfx.push(reward.vfxId);
    currentMetaV8.equippedVfx = reward.vfxId;
    notes.push(`解鎖並裝備【${getSlashVfxById(reward.vfxId).name}】`);
  }
  if (reward.gearDropRarity) {
    const slot = (['weapon', 'armor', 'pet'] as GearSlot[])[Math.floor(Math.random() * 3)];
    const rolled: GearItem = {
      ...rollGearLoot(slot, null, 6, 1, 0.35, reward.gearDropRarity),
      isPermanent: true,
    };
    currentVault = {
      ...currentVault,
      permanentGear: [rolled, ...currentVault.permanentGear].slice(0, 24),
    };
    await saveVaultState(currentVault);
    engine.syncVaultSnapshot(currentVault);
    notes.push(`獲得永久裝備【${rolled.icon} ${rolled.name}】已存入鍛造倉`);
  }
  return notes.join('、') || reward.label;
}

function renderShopAndPassTab(): void {
  const todayKey = dailyChallenge.dateKey;
  const supplyClaimed = currentMetaV8.dailySupplyDateKey === todayKey;

  shopCurrencyBar.innerHTML = `
    <div class="currency-pills">
      <span style="color:var(--gold)">◆ ${getAvailableGold()} 金幣</span>
      <span style="color:var(--cyan)">💎 ${currentMetaV8.crystals} 零秒結晶</span>
      <span style="color:#f9a8d4">🎟️ ${currentMetaV8.trialTickets} 張造型體驗券</span>
    </div>
    <button id="btn-claim-supply" class="supply-btn" type="button" ${supplyClaimed ? 'disabled' : ''}>
      ${supplyClaimed ? '✓ 今日免費補給已領' : '🎁 領取今日免費補給 (+◆150 & 🎟️×1)'}
    </button>
  `;
  const btnSupply = shopCurrencyBar.querySelector<HTMLButtonElement>('#btn-claim-supply');
  btnSupply?.addEventListener('click', async () => {
    if (currentMetaV8.dailySupplyDateKey === todayKey) return;
    currentMetaV8.dailySupplyDateKey = todayKey;
    currentMetaV8.trialTickets += 1;
    currentMetaV8.crystals += 40;
    const res = await adjustPlayerGold(150, guestGold);
    if (!currentUser) guestGold = res.newGold;
    persistMetaV8();
    soundEngine.play('levelUp');
    setShopFeedback('🎁 已領取今日免費補給：+◆ 150 金幣、+💎 40 結晶、+🎟️ 1 張造型體驗券！', false);
    renderProfileStrip();
    renderShopAndPassTab();
    renderVaultTab();
  });

  // VIP Privilege Card & Premium Season Pass Prototype Cards
  shopPrivilegeGrid.innerHTML = `
    <div class="priv-card${currentMetaV8.vipPrivilege ? ' owned' : ''}">
      <div class="priv-head">
        <span>👑 永久時空特權卡（商業化買斷雛形）</span>
        <span class="chip-pill" style="border-color:var(--gold);color:var(--gold)">NT$120 等效</span>
      </div>
      <div class="priv-desc">
        冷凍倉擴容 <strong>12 → 36 格</strong>、每局升級<strong>免費技能重洗 ×2</strong>、全金幣獲取 <strong>+20%</strong>、單局零秒奇蹟續命<strong>免看廣告</strong>！（雛形期可直接用免費結晶解鎖體驗）
      </div>
      <button id="btn-buy-vip" class="priv-action-btn${currentMetaV8.vipPrivilege ? ' owned' : ''}" type="button" ${currentMetaV8.vipPrivilege ? 'disabled' : ''}>
        ${currentMetaV8.vipPrivilege ? '✓ 永久時空特權已啟用' : '💎 150 結晶啟用特權體驗'}
      </button>
    </div>
    <div class="priv-card${currentMetaV8.seasonPremium ? ' owned' : ''}">
      <div class="priv-head">
        <span>🎟️ S1 尊榮黃金戰令（月度通行證雛形）</span>
        <span class="chip-pill" style="border-color:#c084fc;color:#f5d0fe">NT$170 等效</span>
      </div>
      <div class="priv-desc">
        立即解鎖下方全部 <strong>10 階黃金尊榮軌</strong>獎勵：必出<strong>神話紅裝箱</strong>、<strong>金龍／星河刀光</strong>、與終極大獎<strong>👑 黃金帝王機甲 3D 造型</strong>！
      </div>
      <button id="btn-buy-pass" class="priv-action-btn${currentMetaV8.seasonPremium ? ' owned' : ''}" type="button" ${currentMetaV8.seasonPremium ? 'disabled' : ''}>
        ${currentMetaV8.seasonPremium ? '✓ S1 黃金戰令已開通' : '💎 180 結晶開通黃金戰令'}
      </button>
    </div>
  `;

  shopPrivilegeGrid.querySelector<HTMLButtonElement>('#btn-buy-vip')?.addEventListener('click', () => {
    if (currentMetaV8.vipPrivilege) return;
    if (currentMetaV8.crystals < 150) {
      setShopFeedback('零秒結晶不足（需要 💎 150）。打局升級戰令或領每日補給即可免費獲得結晶！', true);
      return;
    }
    currentMetaV8.crystals -= 150;
    currentMetaV8.vipPrivilege = true;
    persistMetaV8();
    soundEngine.play('revive');
    setShopFeedback('👑 永久時空特權已啟動！冷凍倉擴至 36 格、每局免費技能重洗 ×2、金幣 +20%！', false);
    renderProfileStrip();
    renderShopAndPassTab();
    renderVaultTab();
  });

  shopPrivilegeGrid.querySelector<HTMLButtonElement>('#btn-buy-pass')?.addEventListener('click', () => {
    if (currentMetaV8.seasonPremium) return;
    if (currentMetaV8.crystals < 180) {
      setShopFeedback('零秒結晶不足（需要 💎 180）。完成每日挑戰與免費戰令軌可累積結晶！', true);
      return;
    }
    currentMetaV8.crystals -= 180;
    currentMetaV8.seasonPremium = true;
    persistMetaV8();
    soundEngine.play('revive');
    setShopFeedback('🎟️ S1 尊榮黃金戰令已開通！立即領取所有已達成的黃金獎勵吧！', false);
    renderProfileStrip();
    renderShopAndPassTab();
  });

  // Season Battle Pass Header & 10-Tier Dual Track
  const passLv = getSeasonLevelFromXp(currentMetaV8.seasonXp);
  const nextTier = SEASON_PASS_TIERS.find((t) => t.level === passLv + 1);
  const prevXp = passLv > 0 ? SEASON_PASS_TIERS[passLv - 1].xpRequired : 0;
  const pct = nextTier
    ? Math.min(100, Math.round(((currentMetaV8.seasonXp - prevXp) / Math.max(1, nextTier.xpRequired - prevXp)) * 100))
    : 100;
  seasonPassHeader.innerHTML = `
    <div style="display:flex;justify-content:space-between;font-weight:900">
      <span style="color:var(--gold)">S1 零秒覺醒・目前 LV.${passLv} / 10</span>
      <span style="color:var(--cyan)">經驗 ${currentMetaV8.seasonXp} / ${nextTier ? nextTier.xpRequired : 3300} XP</span>
    </div>
    <div class="pass-xp-track"><div class="pass-xp-fill" style="width:${pct}%"></div></div>
    <span style="color:var(--text-muted);font-size:0.7rem">每局自動累積戰令經驗，完成「📅 每日挑戰」首通再直接狂送 +350 XP！</span>
  `;

  seasonPassList.innerHTML = '';
  for (const tier of SEASON_PASS_TIERS) {
    const reached = currentMetaV8.seasonXp >= tier.xpRequired;
    const freeClaimed = currentMetaV8.claimedFreeTiers.includes(tier.level);
    const premClaimed = currentMetaV8.claimedPremiumTiers.includes(tier.level);

    const row = document.createElement('div');
    row.className = `pass-tier-row${reached ? ' reached' : ''}`;
    row.innerHTML = `
      <div class="pass-lv-badge"><span>LV.${tier.level}</span><small style="font-size:0.58rem;color:var(--text-muted)">${tier.xpRequired}</small></div>
      <div class="pass-cell">
        <div><strong>免費</strong> ${tier.freeReward.icon} ${escapeHtml(tier.freeReward.label)}</div>
        <button class="pass-claim-btn" type="button" data-claim-free="${tier.level}" ${!reached || freeClaimed ? 'disabled' : ''}>
          ${freeClaimed ? '✓ 已領取' : reached ? '領取免費獎' : '未達等級'}
        </button>
      </div>
      <div class="pass-cell premium">
        <div><strong style="color:var(--gold)">黃金</strong> ${tier.premiumReward.icon} ${escapeHtml(tier.premiumReward.label)}</div>
        <button class="pass-claim-btn premium" type="button" data-claim-prem="${tier.level}" ${!reached || !currentMetaV8.seasonPremium || premClaimed ? 'disabled' : ''}>
          ${premClaimed ? '✓ 已領取' : !currentMetaV8.seasonPremium ? '🔒 需黃金戰令' : reached ? '領取尊榮獎' : '未達等級'}
        </button>
      </div>
    `;
    row.querySelector<HTMLButtonElement>('[data-claim-free]')?.addEventListener('click', async () => {
      if (!reached || currentMetaV8.claimedFreeTiers.includes(tier.level)) return;
      currentMetaV8.claimedFreeTiers.push(tier.level);
      const summaryMsg = await grantSeasonReward(tier.freeReward);
      persistMetaV8();
      soundEngine.play('levelUp');
      setShopFeedback(`🎉 已領取戰令 LV.${tier.level} 免費獎勵：${summaryMsg}！`, false);
      renderProfileStrip();
      renderShopAndPassTab();
      renderVaultTab();
    });
    row.querySelector<HTMLButtonElement>('[data-claim-prem]')?.addEventListener('click', async () => {
      if (!reached || !currentMetaV8.seasonPremium || currentMetaV8.claimedPremiumTiers.includes(tier.level)) return;
      currentMetaV8.claimedPremiumTiers.push(tier.level);
      const summaryMsg = await grantSeasonReward(tier.premiumReward);
      persistMetaV8();
      soundEngine.play('revive');
      setShopFeedback(`👑 已領取戰令 LV.${tier.level} 尊榮黃金獎勵：${summaryMsg}！`, false);
      renderProfileStrip();
      renderShopAndPassTab();
      renderVaultTab();
    });
    seasonPassList.appendChild(row);
  }

  // 3D Hero Skins Wardrobe (with 1-Run Free Trial Ticket!)
  skinWardrobeGrid.innerHTML = '';
  for (const skin of HERO_SKINS) {
    const owned = currentMetaV8.unlockedSkins.includes(skin.id);
    const equipped = currentMetaV8.equippedSkin === skin.id && !currentMetaV8.trialSkin;
    const isTrial = currentMetaV8.trialSkin === skin.id;

    const card = document.createElement('div');
    card.className = `wardrobe-card${equipped || isTrial ? ' equipped' : ''}`;
    card.style.borderColor = equipped || isTrial ? skin.accentHex : 'rgba(148,163,184,0.28)';
    card.innerHTML = `
      <div class="wardrobe-head">
        <span style="color:${skin.accentHex}">${skin.icon} ${escapeHtml(skin.name)}</span>
      </div>
      <span class="chip-pill" style="align-self:flex-start;border-color:${skin.accentHex};color:${skin.accentHex}">${escapeHtml(skin.badge)}</span>
      <div class="wardrobe-desc">${escapeHtml(skin.description)}</div>
      <div class="wardrobe-actions"></div>
    `;
    const actBox = card.querySelector('.wardrobe-actions') as HTMLElement;

    if (owned) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `mini-act-btn${equipped ? ' active' : ''}`;
      btn.textContent = equipped ? '✓ 穿戴中（3D 即時套用）' : '立即穿戴';
      btn.addEventListener('click', () => {
        currentMetaV8.equippedSkin = skin.id;
        currentMetaV8.trialSkin = null;
        persistMetaV8();
        soundEngine.play('pickup');
        setShopFeedback(`🎭 已切換 3D 造型：【${skin.name}】，進場立刻生效！`, false);
        renderPermanentLoadoutStrip();
        renderShopAndPassTab();
      });
      actBox.appendChild(btn);
    } else {
      const trialBtn = document.createElement('button');
      trialBtn.type = 'button';
      trialBtn.className = `mini-act-btn${isTrial ? ' active' : ''}`;
      trialBtn.disabled = !isTrial && currentMetaV8.trialTickets <= 0;
      trialBtn.textContent = isTrial ? '✓ 下局免費體驗中' : `🎟️ 免費體驗 1 局`;
      trialBtn.addEventListener('click', () => {
        if (isTrial || currentMetaV8.trialTickets <= 0) return;
        currentMetaV8.trialTickets -= 1;
        currentMetaV8.trialSkin = skin.id;
        persistMetaV8();
        soundEngine.play('pickup');
        setShopFeedback(`🎟️ 已使用 1 張體驗券！下一局將免費穿戴【${skin.name}】3D 造型出擊！`, false);
        renderPermanentLoadoutStrip();
        renderShopAndPassTab();
      });

      const cryBtn = document.createElement('button');
      cryBtn.type = 'button';
      cryBtn.className = 'mini-act-btn gold';
      cryBtn.textContent = `💎 ${skin.priceCrystals} 解鎖`;
      cryBtn.addEventListener('click', () => {
        if (currentMetaV8.crystals < skin.priceCrystals) {
          setShopFeedback(`結晶不足（需要 💎 ${skin.priceCrystals}）。`, true);
          return;
        }
        currentMetaV8.crystals -= skin.priceCrystals;
        currentMetaV8.unlockedSkins.push(skin.id);
        currentMetaV8.equippedSkin = skin.id;
        currentMetaV8.trialSkin = null;
        persistMetaV8();
        soundEngine.play('revive');
        setShopFeedback(`🎉 永久解鎖並穿戴 3D 造型【${skin.name}】！`, false);
        renderProfileStrip();
        renderPermanentLoadoutStrip();
        renderShopAndPassTab();
      });

      const goldBtn = document.createElement('button');
      goldBtn.type = 'button';
      goldBtn.className = 'mini-act-btn';
      goldBtn.textContent = `◆ ${skin.priceGold}`;
      goldBtn.addEventListener('click', async () => {
        const res = await adjustPlayerGold(-skin.priceGold, guestGold);
        if (!res.ok) {
          setShopFeedback(res.message || `金幣不足（需要 ◆ ${skin.priceGold}）。`, true);
          return;
        }
        if (!currentUser) guestGold = res.newGold;
        currentMetaV8.unlockedSkins.push(skin.id);
        currentMetaV8.equippedSkin = skin.id;
        currentMetaV8.trialSkin = null;
        persistMetaV8();
        soundEngine.play('revive');
        setShopFeedback(`🎉 已用金幣永久解鎖並穿戴【${skin.name}】！`, false);
        renderProfileStrip();
        renderPermanentLoadoutStrip();
        renderShopAndPassTab();
      });
      actBox.append(trialBtn, cryBtn, goldBtn);
    }
    skinWardrobeGrid.appendChild(card);
  }

  // 3D Slash VFX Themes
  vfxWardrobeGrid.innerHTML = '';
  for (const vfx of SLASH_VFX_THEMES) {
    const owned = currentMetaV8.unlockedVfx.includes(vfx.id);
    const equipped = currentMetaV8.equippedVfx === vfx.id;
    const card = document.createElement('div');
    card.className = `wardrobe-card${equipped ? ' equipped' : ''}`;
    card.style.borderColor = equipped ? vfx.accentHex : 'rgba(148,163,184,0.28)';
    card.innerHTML = `
      <div class="wardrobe-head"><span style="color:${vfx.accentHex}">${vfx.icon} ${escapeHtml(vfx.name)}</span></div>
      <div class="wardrobe-desc">${escapeHtml(vfx.description)}</div>
      <div class="wardrobe-actions"></div>
    `;
    const actBox = card.querySelector('.wardrobe-actions') as HTMLElement;
    if (owned) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `mini-act-btn${equipped ? ' active' : ''}`;
      btn.textContent = equipped ? '✓ 刀光已套用' : '套用刀光';
      btn.addEventListener('click', () => {
        currentMetaV8.equippedVfx = vfx.id;
        persistMetaV8();
        soundEngine.play('pickup');
        setShopFeedback(`⚔️ 已套用戰鬥特效：【${vfx.name}】！`, false);
        renderPermanentLoadoutStrip();
        renderShopAndPassTab();
      });
      actBox.appendChild(btn);
    } else {
      const cryBtn = document.createElement('button');
      cryBtn.type = 'button';
      cryBtn.className = 'mini-act-btn gold';
      cryBtn.textContent = `💎 ${vfx.priceCrystals} 解鎖`;
      cryBtn.addEventListener('click', () => {
        if (currentMetaV8.crystals < vfx.priceCrystals) {
          setShopFeedback(`結晶不足（需要 💎 ${vfx.priceCrystals}）。`, true);
          return;
        }
        currentMetaV8.crystals -= vfx.priceCrystals;
        currentMetaV8.unlockedVfx.push(vfx.id);
        currentMetaV8.equippedVfx = vfx.id;
        persistMetaV8();
        soundEngine.play('levelUp');
        setShopFeedback(`⚔️ 已解鎖並套用刀光特效【${vfx.name}】！`, false);
        renderProfileStrip();
        renderPermanentLoadoutStrip();
        renderShopAndPassTab();
      });

      const goldBtn = document.createElement('button');
      goldBtn.type = 'button';
      goldBtn.className = 'mini-act-btn';
      goldBtn.textContent = `◆ ${vfx.priceGold}`;
      goldBtn.addEventListener('click', async () => {
        const res = await adjustPlayerGold(-vfx.priceGold, guestGold);
        if (!res.ok) {
          setShopFeedback(res.message || `金幣不足（需要 ◆ ${vfx.priceGold}）。`, true);
          return;
        }
        if (!currentUser) guestGold = res.newGold;
        currentMetaV8.unlockedVfx.push(vfx.id);
        currentMetaV8.equippedVfx = vfx.id;
        persistMetaV8();
        soundEngine.play('levelUp');
        setShopFeedback(`⚔️ 已用金幣解鎖【${vfx.name}】！`, false);
        renderProfileStrip();
        renderPermanentLoadoutStrip();
        renderShopAndPassTab();
      });
      actBox.append(cryBtn, goldBtn);
    }
    vfxWardrobeGrid.appendChild(card);
  }
}

function renderAvatars(): void {
  avatarGrid.innerHTML = '';
  for (const av of AVATARS) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `avatar-card${selectedAvatar === av.id ? ' selected' : ''}`;
    card.innerHTML = `
      <div class="avatar-visual-row">
        <img class="avatar-portrait-img" src="${av.portraitUrl}" alt="${av.name}" />
        <div class="avatar-meta-col">
          <span class="avatar-name" style="color:${av.accentHex}">${av.name}</span>
          <span class="avatar-role">${av.role}</span>
          <p class="avatar-desc">${av.description}</p>
        </div>
      </div>
      <div class="avatar-mechanic-pill">
        <strong>★ 專屬機制「${av.classMechanicName}」</strong>：${av.classMechanicDesc}
      </div>
      <div class="avatar-skills-preview">
        <span class="mini-skill-chip">${av.skill1.icon} ${av.skill1.name}</span>
        <span class="mini-skill-chip">${av.skill2.icon} ${av.skill2.name}</span>
        <span class="mini-skill-chip">${av.skill3.icon} ${av.skill3.name}</span>
      </div>
      <div class="avatar-passive">💥 解凍必殺「${av.unfreezeSkillName}」：${av.unfreezeSkillDesc}</div>
    `;
    card.addEventListener('click', () => {
      selectedAvatar = av.id;
      renderAvatars();
      syncHeroVisuals();
      if (currentUser) saveSelectedAvatar(av.id).catch((err) => console.error(err));
    });
    avatarGrid.appendChild(card);
  }
}

// ==================== REFORGE MODAL & FORGE VAULT ====================
function openReforgeModal(itemUid: string): void {
  reforgeItemUid = itemUid;
  reforgeLockedIdx = null;
  reforgeFeedback.classList.add('hidden');
  renderReforgeModal();
  reforgeModal.classList.remove('hidden');
}

function renderReforgeModal(): void {
  const item = currentVault.permanentGear.find((g) => g.uid === reforgeItemUid);
  if (!item) {
    reforgeModal.classList.add('hidden');
    return;
  }
  reforgeTitle.textContent = `${item.icon} ${item.name}・詞綴洗鍊`;
  reforgeTitle.style.color = item.rarityColorHex;
  const cost = reforgeLockedIdx !== null ? 95 : 55;
  btnDoReforge.textContent = `🎲 洗鍊未鎖定詞綴 (◆ ${cost}｜目前持有 ◆ ${getAvailableGold()})`;
  btnDoReforge.disabled = getAvailableGold() < cost;

  const affixBtns = item.affixes.length
    ? item.affixes
        .map(
          (a, idx) => `
          <button type="button" class="reforge-affix-btn${reforgeLockedIdx === idx ? ' locked' : ''}" data-lock-idx="${idx}">
            <span>${escapeHtml(a.label)}</span>
            <span>${reforgeLockedIdx === idx ? '🔒 已鎖定保留' : '點擊鎖定'}</span>
          </button>`
        )
        .join('')
    : '<div class="empty-state">此裝備為一般階級，洗鍊會為它注入 1 條隨機戰術詞綴！</div>';

  reforgeBody.innerHTML = `
    <div class="modal-desc">${escapeHtml(item.baseStatLabel)}・戰力 <strong>${item.powerRating}</strong></div>
    <div class="reforge-affix-list">${affixBtns}</div>
  `;

  reforgeBody.querySelectorAll<HTMLButtonElement>('[data-lock-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.lockIdx);
      reforgeLockedIdx = reforgeLockedIdx === idx ? null : idx;
      renderReforgeModal();
    });
  });
}

function renderVaultTab(): void {
  renderPermanentLoadoutStrip();
  const cryoCap = currentMetaV8.vipPrivilege ? 36 : 12;
  frozenVaultSubhead.textContent = `❄️ 冷凍存倉區（${currentVault.frozenGear.length}/${cryoCap}${currentMetaV8.vipPrivilege ? ' VIP 擴容' : ''}・消耗金幣轉化永久裝備）`;

  if (currentVault.npcRescued) {
    vaultNpcBanner.className = 'vault-npc-banner';
    vaultNpcBanner.innerHTML = `
      <strong>❄️ 冷凍師・諾娃鍛造工坊已就緒！</strong><br/>
      永久裝備可進行<strong>🔥 昇階突破（最高 🔴 神話紅裝）</strong>，也能進<strong>✨ 鎖詞綴洗鍊工坊</strong>刷出完美畢業神裝！
    `;
  } else {
    vaultNpcBanner.className = 'vault-npc-banner locked';
    vaultNpcBanner.innerHTML = `
      <strong>🆘 冷凍裝備庫尚未解鎖</strong><br/>
      開局進入迷宮尋找小地圖<strong>綠色光點</strong>救出冷凍師・諾娃（或從「👑 戰令造型」領取戰令永久裝備箱直接開鍛！）。
    `;
  }

  permanentGearGrid.innerHTML = '';
  const availGold = getAvailableGold();
  if (currentVault.permanentGear.length === 0) {
    permanentGearGrid.innerHTML =
      '<div class="empty-state">尚未持有永久裝備。冷凍神裝轉化永久化或領取戰令裝備箱後，即可在此裝備、昇階至神話紅裝與洗鍊詞綴！</div>';
  } else {
    for (const item of currentVault.permanentGear) {
      const isEquipped =
        (item.slot === 'weapon' && currentVault.equippedWeaponId === item.uid) ||
        (item.slot === 'armor' && currentVault.equippedArmorId === item.uid) ||
        (item.slot === 'pet' && currentVault.equippedPetId === item.uid);
      const slotName = item.slot === 'weapon' ? '武器' : item.slot === 'armor' ? '護甲' : '寵物';
      const sameDuplicates = currentVault.permanentGear.filter(
        (g) => g.uid !== item.uid && g.slot === item.slot && g.rarity === item.rarity
      ).length;
      const canThreeFuse = item.rarity !== 'mythic' && sameDuplicates >= 2;
      const ascendCost = getGearAscendCost(item.rarity);

      const card = document.createElement('div');
      card.className = `vault-gear-card${isEquipped ? ' equipped' : ''}`;
      card.style.borderColor = isEquipped ? '#34d399' : item.rarityColorHex;
      card.innerHTML = `
        <div class="upgrade-head">
          <span class="upgrade-title" style="color:${item.rarityColorHex}">${item.icon} ${escapeHtml(item.name)}</span>
          <span class="upgrade-lv">${slotName}・戰力 ${item.powerRating}</span>
        </div>
        <div class="modal-desc">${escapeHtml(item.baseStatLabel)}</div>
        <div class="loot-affix-list">
          ${item.affixes.length ? item.affixes.map((a) => `<span class="chip-pill">${escapeHtml(a.label)}</span>`).join('') : '<span class="chip-pill">基礎裝備</span>'}
        </div>
      `;

      const actions = document.createElement('div');
      actions.className = 'vault-card-actions';
      const eqBtn = document.createElement('button');
      eqBtn.type = 'button';
      eqBtn.className = 'upgrade-buy-btn';
      eqBtn.style.flex = '1';
      eqBtn.textContent = isEquipped ? '✅ 已攜帶出擊（點擊卸下）' : '裝備帶進每局';
      eqBtn.addEventListener('click', async () => {
        currentVault = await toggleEquipPermanentGear(currentVault, item.slot, item.uid);
        engine.syncVaultSnapshot(currentVault);
        soundEngine.play('pickup');
        renderVaultTab();
      });
      actions.appendChild(eqBtn);

      const forgeRow = document.createElement('div');
      forgeRow.className = 'vault-forge-row';

      if (item.rarity !== 'mythic') {
        const ascBtn = document.createElement('button');
        ascBtn.type = 'button';
        ascBtn.className = 'mini-act-btn gold';
        ascBtn.textContent = canThreeFuse ? '🔥 3合1免費昇階!' : `🔥 昇階 (◆ ${ascendCost})`;
        ascBtn.disabled = !canThreeFuse && availGold < ascendCost;
        ascBtn.addEventListener('click', async () => {
          ascBtn.disabled = true;
          const res = await ascendPermanentGear(currentVault, item.uid, getAvailableGold(), canThreeFuse);
          if (!res.ok) {
            setVaultFeedback(res.message, true);
          } else {
            if (res.updatedVault) currentVault = res.updatedVault;
            if (typeof res.newGuestGold === 'number') guestGold = res.newGuestGold;
            engine.syncVaultSnapshot(currentVault);
            soundEngine.play('revive');
            setVaultFeedback(res.message, false);
          }
          renderProfileStrip();
          renderVaultTab();
        });
        forgeRow.appendChild(ascBtn);
      } else {
        const mythicBadge = document.createElement('span');
        mythicBadge.className = 'chip-pill';
        mythicBadge.style.borderColor = RARITY_META.mythic.hex;
        mythicBadge.style.color = RARITY_META.mythic.hex;
        mythicBadge.textContent = '🔴 頂級神話滿階';
        forgeRow.appendChild(mythicBadge);
      }

      const rfBtn = document.createElement('button');
      rfBtn.type = 'button';
      rfBtn.className = 'mini-act-btn';
      rfBtn.textContent = '✨ 鎖詞綴洗鍊';
      rfBtn.addEventListener('click', () => openReforgeModal(item.uid));

      const salvBtn = document.createElement('button');
      salvBtn.type = 'button';
      salvBtn.className = 'mini-act-btn rose';
      salvBtn.textContent = '♻️ 分解';
      salvBtn.addEventListener('click', async () => {
        const res = await salvagePermanentGear(currentVault, item.uid, getAvailableGold());
        if (res.updatedVault) currentVault = res.updatedVault;
        if (typeof res.newGuestGold === 'number') guestGold = res.newGuestGold;
        engine.syncVaultSnapshot(currentVault);
        soundEngine.play('pickup');
        setVaultFeedback(res.message, false);
        renderProfileStrip();
        renderVaultTab();
      });

      forgeRow.append(rfBtn, salvBtn);
      card.append(actions, forgeRow);
      permanentGearGrid.appendChild(card);
    }
  }

  frozenGearGrid.innerHTML = '';
  if (currentVault.frozenGear.length === 0) {
    frozenGearGrid.innerHTML = `<div class="empty-state">冷凍存倉目前空著（0/${cryoCap}）。地城撿到好裝點「❄️ 冷凍存倉」即可帶回這裡轉化永久裝備！</div>`;
  } else {
    for (const item of currentVault.frozenGear) {
      const slotName = item.slot === 'weapon' ? '武器' : item.slot === 'armor' ? '護甲' : '寵物';
      const card = document.createElement('div');
      card.className = 'vault-gear-card';
      card.style.borderColor = item.rarityColorHex;
      card.innerHTML = `
        <div class="upgrade-head">
          <span class="upgrade-title" style="color:${item.rarityColorHex}">${item.icon} ${escapeHtml(item.name)}</span>
          <span class="upgrade-lv">${slotName}・冷凍中</span>
        </div>
        <div class="modal-desc">${escapeHtml(item.baseStatLabel)}</div>
        <div class="loot-affix-list">
          ${item.affixes.length ? item.affixes.map((a) => `<span class="chip-pill">${escapeHtml(a.label)}</span>`).join('') : '<span class="chip-pill">無額外詞綴</span>'}
        </div>
      `;

      const actions = document.createElement('div');
      actions.className = 'vault-card-actions';

      const permBtn = document.createElement('button');
      permBtn.type = 'button';
      permBtn.className = 'upgrade-buy-btn';
      permBtn.style.flex = '1';
      permBtn.disabled = availGold < item.permanentizeCost;
      permBtn.textContent = `⚡ 轉化為永久裝備 (◆ ${item.permanentizeCost})`;
      permBtn.addEventListener('click', async () => {
        permBtn.disabled = true;
        try {
          const res = await permanentizeFrozenGear(currentVault, item.uid, getAvailableGold());
          if (!res.ok) {
            setVaultFeedback(res.message, true);
          } else {
            if (res.updatedVault) currentVault = res.updatedVault;
            if (typeof res.newGuestGold === 'number') guestGold = res.newGuestGold;
            engine.syncVaultSnapshot(currentVault);
            soundEngine.play('levelUp');
            setVaultFeedback(res.message, false);
          }
        } catch (err) {
          setVaultFeedback(err instanceof Error ? err.message : '轉化失敗', true);
        } finally {
          renderProfileStrip();
          renderVaultTab();
          renderUpgrades();
        }
      });

      const salvBtn = document.createElement('button');
      salvBtn.type = 'button';
      salvBtn.className = 'ghost-mini-btn';
      salvBtn.textContent = '銷毀';
      salvBtn.addEventListener('click', async () => {
        currentVault = {
          ...currentVault,
          frozenGear: currentVault.frozenGear.filter((g) => g.uid !== item.uid),
        };
        await saveVaultState(currentVault);
        engine.syncVaultSnapshot(currentVault);
        renderVaultTab();
      });

      actions.append(permBtn, salvBtn);
      card.appendChild(actions);
      frozenGearGrid.appendChild(card);
    }
  }
}

function syncHeroVisuals(): void {
  const av = getAvatarById(selectedAvatar);
  hudHeroThumb.src = av.portraitUrl;
  skill1Icon.textContent = av.skill1.icon;
  skill1Name.textContent = av.skill1.shortName;
  skill2Icon.textContent = av.skill2.icon;
  skill2Name.textContent = av.skill2.shortName;
  skill3Icon.textContent = av.skill3.icon;
  skill3Name.textContent = av.skill3.shortName;
}

function renderCodexSection(): void {
  const m = getCodexMasteryBonus(currentMetaV8);
  codexMasteryBanner.textContent = `🏆 圖鑑收集進度 ${m.unlockedCount} / ${m.totalCount}｜已永久生效：全傷害 +${m.dmgBonusPct}%、幸運掉寶 +${m.luckBonusPct}%`;
  codexGrid.innerHTML = '';

  for (const evo of SUPER_EVOLUTIONS) {
    const unlocked = currentMetaV8.codexEvolutions.includes(evo.id);
    const card = document.createElement('div');
    card.className = `codex-card${unlocked ? ' unlocked' : ''}`;
    card.innerHTML = `
      <strong style="color:${unlocked ? evo.accentHex : '#94a3b8'}">${evo.icon} ${escapeHtml(evo.name)} ${unlocked ? '✓' : '🔒'}</strong>
      <span style="color:var(--gold)">配方：${escapeHtml(evo.recipeHint)}</span>
      <span style="color:#cbd5e1">${escapeHtml(evo.description)}</span>
    `;
    codexGrid.appendChild(card);
  }

  for (const bId of BOSS_ORDER) {
    const spec = BOSS_SPECS[bId];
    const unlocked = currentMetaV8.codexBosses.includes(bId);
    const card = document.createElement('div');
    card.className = `codex-card${unlocked ? ' unlocked' : ''}`;
    card.innerHTML = `
      <strong style="color:${unlocked ? spec.accentHex : '#94a3b8'}">💀 ${escapeHtml(spec.name)} ${unlocked ? '✓ 已討伐' : '🔒 未討伐'}</strong>
      <span style="color:var(--cyan)">${escapeHtml(spec.title)}</span>
      <span style="color:#cbd5e1">${escapeHtml(spec.mechanicHint)}</span>
    `;
    codexGrid.appendChild(card);
  }
}

function renderUpgrades(): void {
  upgradeGrid.innerHTML = '';
  const gold = getAvailableGold();
  for (const spec of META_UPGRADES) {
    const lv = currentProfile ? Number(currentProfile[spec.key]) || 0 : 0;
    const isMax = lv >= spec.maxLevel;
    const cost = getUpgradeCost(spec, lv);
    const canAfford = !isMax && (!currentUser || gold >= cost);

    const card = document.createElement('div');
    card.className = 'upgrade-card';
    card.innerHTML = `
      <div class="upgrade-head">
        <span class="upgrade-title">${spec.title}</span>
        <span class="upgrade-lv">LV.${lv} / ${spec.maxLevel}</span>
      </div>
      <p class="upgrade-desc">${spec.description}</p>
      <div class="avatar-passive">目前效果：${spec.formatBonus(lv)}</div>
    `;

    const buyBtn = document.createElement('button');
    buyBtn.type = 'button';
    buyBtn.className = 'upgrade-buy-btn';
    buyBtn.disabled = isMax || (Boolean(currentUser) && !canAfford);
    buyBtn.textContent = isMax
      ? '已達最高等級'
      : currentUser
        ? `強化升級（◆ ${cost}）`
        : `登入 Google 強化（◆ ${cost}）`;

    buyBtn.addEventListener('click', async () => {
      buyBtn.disabled = true;
      try {
        const res = await buyMetaUpgrade(spec.key);
        if (!res.ok) showAuthBanner(res.message, Boolean(res.needsStandaloneBrowser));
        else {
          clearAuthBanner();
          soundEngine.play('levelUp');
        }
      } catch (err) {
        showAuthBanner(err instanceof Error ? err.message : '強化失敗，請稍後再試。');
      } finally {
        renderUpgrades();
      }
    });
    card.appendChild(buyBtn);
    upgradeGrid.appendChild(card);
  }
  renderCodexSection();
}

function renderLeaderboard(): void {
  btnLbDaily.classList.toggle('active', leaderboardMode === 'daily');
  btnLbAll.classList.toggle('active', leaderboardMode === 'all');
  leaderboardContent.innerHTML = '';

  if (leaderboardMode === 'daily') {
    leaderboardCaption.textContent = `📅 ${dailyChallenge.dateKey} 全球同種子排行（詞綴：${dailyChallenge.mutatorIcon} ${dailyChallenge.mutatorName}）`;
    if (dailyLeaderboard.length === 0) {
      leaderboardContent.innerHTML =
        '<div class="empty-state"><p>今日還沒有特工上傳紀錄！回堡壘點擊「📅 今日每日挑戰」成為今日全球榜首吧！</p></div>';
      return;
    }
    dailyLeaderboard.forEach((rec, idx) => {
      const av = getAvatarById(rec.avatarId);
      const row = document.createElement('div');
      row.className = 'lb-row';
      const isMe = currentUser && rec.ownerId === currentUser.uid;
      row.innerHTML = `
        <div class="lb-rank">#${idx + 1}</div>
        <div class="lb-meta">
          <span class="lb-name">${escapeHtml(rec.playerName)}${isMe ? ' (你)' : ''}</span>
          <span class="lb-sub">${av.name} ・ ZERO ${rec.zeroDepth} 層 ・ 擊殺 ${rec.kills}</span>
        </div>
        <div class="lb-score">${rec.score.toLocaleString()}</div>
      `;
      leaderboardContent.appendChild(row);
    });
    return;
  }

  leaderboardCaption.textContent = '🌌 ZERO 次元歷史總積分排行榜';
  if (!currentUser) {
    const box = document.createElement('div');
    box.className = 'empty-state';
    box.innerHTML = '<p>登入 Google 帳號即可查看全球 ZERO 次元總積分排行與跨裝置同步冷凍裝備庫。</p>';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'auth-btn';
    btn.textContent = 'Google 登入查看排行';
    btn.addEventListener('click', handleManualSignIn);
    box.appendChild(btn);
    leaderboardContent.appendChild(box);
    return;
  }

  if (leaderboardRecords.length === 0) {
    leaderboardContent.innerHTML =
      '<div class="empty-state"><p>目前還沒有公開紀錄，立即完成一局並儲存成為 ZERO 次元榜首！</p></div>';
    return;
  }

  leaderboardRecords.forEach((rec, idx) => {
    const av = getAvatarById(rec.avatarId);
    const row = document.createElement('div');
    row.className = 'lb-row';
    const isMe = currentUser && rec.ownerId === currentUser.uid;
    row.innerHTML = `
      <div class="lb-rank">#${idx + 1}</div>
      <div class="lb-meta">
        <span class="lb-name">${escapeHtml(rec.playerName)}${isMe ? ' (你)' : ''}</span>
        <span class="lb-sub">${av.name} ・ LV.${rec.wave} 區 ・ ZERO ${rec.zeroDepth} 層 ・ 擊碎 ${rec.kills}</span>
      </div>
      <div class="lb-score">${rec.score.toLocaleString()}</div>
    `;
    leaderboardContent.appendChild(row);
  });
}

function renderTacticsLogs(): void {
  tacticsContent.innerHTML = '';
  if (!currentUser) {
    const box = document.createElement('div');
    box.className = 'empty-state';
    box.innerHTML = '<p>登入 Google 帳號即可查看你的 AI 流派戰術診斷歷史。</p>';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'auth-btn';
    btn.textContent = 'Google 登入查看紀錄';
    btn.addEventListener('click', handleManualSignIn);
    box.appendChild(btn);
    tacticsContent.appendChild(box);
    return;
  }

  if (tacticalLogs.length === 0) {
    tacticsContent.innerHTML =
      '<div class="empty-state"><p>完局結算時點擊「AI 戰術流派診斷」即可產生專屬構築報告！</p></div>';
    return;
  }

  for (const log of tacticalLogs) {
    const av = getAvatarById(log.avatarId);
    const box = document.createElement('div');
    box.className = 'ai-report-box';
    box.innerHTML = `
      <div class="ai-report-head">
        <strong>${escapeHtml(log.buildTitle)}</strong>
        <span class="ai-badge">${av.name}・LV.${log.wave}・${log.score}分</span>
      </div>
      <p class="ai-report-body">${escapeHtml(log.advice)}</p>
      <div class="ai-report-goal">下局目標：${escapeHtml(log.nextChipGoal)}</div>
    `;
    tacticsContent.appendChild(box);
  }
}

// ==================== IN-GAME HUD ====================
function updateSkillButtonUi(
  btn: HTMLButtonElement,
  cdEl: HTMLElement,
  cdSec: number,
  timeStopActive: boolean
): void {
  const cooling = cdSec > 0.05;
  btn.classList.toggle('frozen-locked', timeStopActive);
  btn.classList.toggle('cooling', !timeStopActive && cooling);
  if (timeStopActive) {
    cdEl.classList.remove('hidden');
    cdEl.textContent = '蓄勢';
  } else if (cooling) {
    cdEl.classList.remove('hidden');
    cdEl.textContent = cdSec.toFixed(1);
  } else {
    cdEl.classList.add('hidden');
  }
}

function renderHud(hud: HudSnapshot): void {
  hudTimer.textContent = hud.timeRemaining.toFixed(1);
  hudTimerCard.classList.toggle('frozen', hud.timeStopActive);
  hudTimerCard.classList.toggle('danger', !hud.timeStopActive && hud.timeRemaining <= 8.0);
  hudTimerLabel.textContent = hud.timeStopActive ? 'TIME FROZEN' : 'REMAINING TIME';
  timeStopVignette.classList.toggle('hidden', !hud.timeStopActive);

  const conciseZone = hud.zoneShort.startsWith('入口・') ? hud.biomeName : hud.zoneShort;
  hudZone.textContent = hud.zeroDepth > 0 ? `Z${hud.zeroDepth}・${conciseZone}` : conciseZone;
  hudZone.classList.toggle('zero-dim', hud.zeroDepth > 0 || hud.zoneLevel >= 10);
  hudGold.textContent = `◆ ${hud.gold}`;
  hudKills.textContent = `☠ ${hud.kills}`;

  // Floor objective indicator: destroy security nodes -> defeat boss -> enter warp gate
  if (hud.nearZeroGate || (!hud.bossLocked && !hud.bossName && hud.minimap.zeroGatePos)) {
    hudObjectivePill.textContent = '🌌 躍遷門開啟';
    hudObjectivePill.className = 'objective-pill gate-ready';
  } else if (hud.nodesRemaining > 0) {
    hudObjectivePill.textContent = `🔶 節點 ${hud.nodesRemaining}/${hud.nodesTotal}`;
    hudObjectivePill.className = 'objective-pill';
  } else {
    hudObjectivePill.textContent = '🔓 擊敗 BOSS';
    hudObjectivePill.className = 'objective-pill boss-ready';
  }

  hudGuardRow.innerHTML = '';
  for (let i = 0; i < hud.maxGuard; i += 1) {
    const pip = document.createElement('span');
    pip.className = `hp-pip${i >= hud.guard ? ' empty' : ''}`;
    hudGuardRow.appendChild(pip);
  }

  btnAimToggle.textContent = hud.manualAim ? '手動' : 'AUTO';
  btnAimToggle.classList.toggle('manual', hud.manualAim);

  const wSpec = WEAPONS[hud.equippedWeapon.itemId as WeaponId] || WEAPONS.chrono_twinblade;
  hudWeaponPill.textContent = `${wSpec.icon} ${hud.equippedWeapon.name}`;
  hudWeaponPill.style.borderColor = hud.equippedWeapon.rarityColorHex;
  hudWeaponPill.style.color = hud.equippedWeapon.rarityColorHex;

  if (hud.equippedArmor) {
    hudArmorPill.textContent = hud.equippedArmor.icon;
    hudArmorPill.style.borderColor = hud.equippedArmor.rarityColorHex;
    hudArmorPill.classList.remove('hidden');
  } else {
    hudArmorPill.classList.add('hidden');
  }

  if (hud.equippedPet) {
    hudPetPill.textContent = hud.equippedPet.icon;
    hudPetPill.style.borderColor = hud.equippedPet.rarityColorHex;
    hudPetPill.classList.remove('hidden');
  } else {
    hudPetPill.classList.add('hidden');
  }

  const xpPct = Math.min(100, Math.round((hud.xp / Math.max(1, hud.xpNeeded)) * 100));
  hudXpFill.style.width = `${xpPct}%`;
  hudXpText.textContent = `LV.${hud.level}・${hud.score.toLocaleString()}`;

  // Active 3D Roguelike Skill & Super Evolution Badges Strip
  if (hud.activeSkills.length > 0) {
    hudSkillsStrip.classList.remove('hidden');
    hudSkillsStrip.innerHTML = hud.activeSkills
      .map((s) =>
        s.isEvolution
          ? `<span class="active-skill-badge evo-badge">★ ${s.icon} ${escapeHtml(s.name.split('・')[1] || s.name)}</span>`
          : `<span class="active-skill-badge">${s.icon} LV.${s.level}</span>`
      )
      .join('');
  } else {
    hudSkillsStrip.classList.add('hidden');
  }

  // Daily Mutator / Active Zero Trial Countdown Strip
  if (hud.activeTrialText) {
    hudDailyStrip.textContent = hud.activeTrialText;
    hudDailyStrip.classList.remove('hidden');
  } else if (hud.isDailyMode && hud.dailyLabel) {
    hudDailyStrip.textContent = `📅 每日挑戰：${hud.dailyLabel}`;
    hudDailyStrip.classList.remove('hidden');
  } else {
    hudDailyStrip.classList.add('hidden');
  }

  // Dynamic Combo Rank Counter
  if (hud.comboCount >= 3) {
    hudComboBox.classList.remove('hidden');
    hudComboRank.textContent = hud.comboRank;
    hudComboRank.style.color =
      hud.comboRank === 'ZERO'
        ? '#f472b6'
        : hud.comboRank === 'SS' || hud.comboRank === 'S'
          ? '#facc15'
          : '#22d3ee';
    hudComboHits.textContent = `${hud.comboCount} HIT!`;
  } else {
    hudComboBox.classList.add('hidden');
  }

  if (hud.bossName) {
    bossHpName.textContent = hud.bossName;
    bossHpFill.style.width = `${Math.round(hud.bossHpRatio * 100)}%`;
    bossBreakFill.style.width = `${Math.round(Math.max(0, Math.min(1, hud.bossBreakRatio)) * 100)}%`;
    bossBreakFill.classList.toggle('broken', hud.bossBroken);
    bossBreakTag.textContent = hud.bossBroken ? '💥 破防 2×易傷' : '破防 BREAK';
    bossHpWrap.classList.remove('hidden');
  } else {
    bossHpWrap.classList.add('hidden');
  }

  // Avatar-Specific Class Gauge (Stasis Anchors / Iaido Focus / Revolver Ammo / Trojan Stacks)
  hudClassGauge.classList.toggle('ready', hud.classGaugeReady);
  classGaugeLabel.textContent = hud.classGaugeLabel;
  const pipCount = Math.max(1, Math.min(6, hud.classGaugeMax));
  const filledPips =
    hud.classGaugeMax <= 6
      ? Math.min(pipCount, Math.round(hud.classGaugeValue))
      : Math.min(pipCount, Math.ceil((hud.classGaugeValue / Math.max(1, hud.classGaugeMax)) * pipCount));
  let pipsHtml = '';
  for (let i = 0; i < pipCount; i += 1) {
    pipsHtml += `<span class="cg-pip${i < filledPips ? ' filled' : ''}"></span>`;
  }
  classGaugePips.innerHTML = pipsHtml;
  if (hud.classBonusText) {
    classGaugeBonus.textContent = hud.classBonusText;
    classGaugeBonus.classList.remove('hidden');
  } else {
    classGaugeBonus.classList.add('hidden');
  }

  updateSkillButtonUi(btnSkill1, skill1CdEl, hud.skill1CdSec, hud.timeStopActive);
  updateSkillButtonUi(btnSkill2, skill2CdEl, hud.skill2CdSec, hud.timeStopActive);
  updateSkillButtonUi(btnSkill3, skill3CdEl, hud.skill3CdSec, hud.timeStopActive);

  btnDash.classList.toggle('free-dash', hud.timeStopActive);
  btnDash.classList.toggle('cooling', !hud.timeStopActive && hud.dashCdRatio > 0);
  dashMainText.textContent = hud.timeStopActive ? '連衝' : '衝刺';
  dashCdText.textContent = hud.timeStopActive
    ? 'FREE'
    : hud.dashCdRatio > 0
      ? `${Math.ceil(hud.dashCdRatio * 10) / 10}s`
      : 'READY';

  const pct = Math.max(0, Math.min(100, Math.round(hud.timeStopGauge)));
  timeStopRing.style.strokeDasharray = String(RING_CIRCUMFERENCE);
  timeStopRing.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - pct / 100));
  timeStopLabel.textContent = hud.timeStopActive ? '解凍爆發' : '時停';
  timeStopPct.textContent = hud.timeStopActive ? `蓄力 ${hud.unfreezeChargePct}%` : `${pct}%`;
  btnTimeStop.classList.toggle('active', hud.timeStopActive);

  if (hud.bannerText) {
    hudBanner.textContent = hud.bannerText;
    hudBanner.classList.remove('hidden');
  } else {
    hudBanner.classList.add('hidden');
  }

  portalPromptWrap.classList.toggle('hidden', !hud.nearZeroGate);
  drawMinimap(hud.minimap);
}

// ==================== IN-RUN EQUIPMENT & STATS DRAWER ====================
function showGearDrawerFeedback(msg: string, isError = false): void {
  gearDrawerFeedback.textContent = msg;
  gearDrawerFeedback.classList.toggle('error', isError);
  gearDrawerFeedback.classList.remove('hidden');
}

function renderGearDrawer(): void {
  const snap: EquipmentSnapshot = engine.getEquipmentSnapshot();
  gearDrawerTitle.textContent = `${snap.avatarName}・目前穿戴與戰術屬性`;

  const slotEntries: { slot: GearSlot; label: string; item: GearItem | null }[] = [
    { slot: 'weapon', label: '主武器', item: snap.weapon },
    { slot: 'armor', label: '3D 可見護甲', item: snap.armor },
    { slot: 'pet', label: '隨行戰鬥寵物', item: snap.pet },
  ];

  const renderSlotCard = (entry: { slot: GearSlot; label: string; item: GearItem | null }): string => {
    const { slot, label, item } = entry;
    if (!item) {
      return `
        <div class="drawer-gear-item">
          <div class="drawer-gear-head">
            <span style="color:var(--text-muted)">${label}：尚未穿戴</span>
            <span class="chip-pill">空欄</span>
          </div>
          <div class="modal-desc">擊破安全節點、開啟地城寶箱或擊敗菁英即可掉落${label}，穿戴後立即反映在 3D 角色外觀上。</div>
        </div>
      `;
    }
    const affixesHtml = item.affixes.length
      ? item.affixes.map((a) => `<span class="chip-pill">${escapeHtml(a.label)}</span>`).join('')
      : '<span class="chip-pill">無額外詞綴</span>';
    const permBadge = item.isPermanent
      ? '<span class="chip-pill" style="border-color:var(--gold);color:var(--gold)">★ 永久神裝</span>'
      : `<span class="chip-pill">戰力 ${item.powerRating}</span>`;
    const freezeBtnHtml = item.isPermanent
      ? ''
      : `<button class="drawer-freeze-btn" type="button" data-freeze-slot="${slot}" ${
          !snap.npcRescued || snap.frozenCount >= snap.cryoCap ? 'disabled' : ''
        }>${
          !snap.npcRescued
            ? '🔒 需先救出冷凍師・諾娃解鎖存倉'
            : snap.frozenCount >= snap.cryoCap
              ? `❄️ 冷凍倉已滿 (${snap.cryoCap}/${snap.cryoCap})`
              : `❄️ 冷凍送回基地 (${snap.frozenCount}/${snap.cryoCap})`
        }</button>`;

    return `
      <div class="drawer-gear-item" style="border-color:${item.rarityColorHex}">
        <div class="drawer-gear-head">
          <span style="color:${item.rarityColorHex}">${item.icon} ${escapeHtml(item.name)}</span>
          ${permBadge}
        </div>
        <div class="modal-desc">${label}・${escapeHtml(item.baseStatLabel)}</div>
        <div class="loot-affix-list">${affixesHtml}</div>
        ${freezeBtnHtml}
      </div>
    `;
  };

  const synergiesHtml = snap.activeSynergies.length
    ? `<div class="drawer-synergy-box">
         <strong>✦ 已啟動元素／構築聯動：</strong><br/>
         ${snap.activeSynergies.map((s) => escapeHtml(s)).join('<br/>')}
       </div>`
    : '';

  gearDrawerBody.innerHTML = `
    <div class="drawer-class-box">
      <strong>★ 化身專屬機制：${escapeHtml(snap.classMechanicName)}</strong><br/>
      ${escapeHtml(snap.classMechanicDesc)}
    </div>
    <div class="drawer-stats-grid">
      <div class="drawer-stat-cell"><span>單擊傷害</span><strong style="color:var(--cyan)">${snap.stats.effectiveDamage}</strong></div>
      <div class="drawer-stat-cell"><span>攻擊頻率</span><strong>${escapeHtml(snap.stats.attacksPerSec)}/s</strong></div>
      <div class="drawer-stat-cell"><span>暴擊率</span><strong style="color:var(--gold)">${snap.stats.critPct}%</strong></div>
      <div class="drawer-stat-cell"><span>移動速度</span><strong>${escapeHtml(snap.stats.moveSpeed)}</strong></div>
      <div class="drawer-stat-cell"><span>護盾上限</span><strong style="color:#38bdf8">${snap.stats.maxGuard} 格</strong></div>
      <div class="drawer-stat-cell"><span>幸運掉寶</span><strong style="color:#4ade80">+${snap.stats.luckPct}%</strong></div>
      <div class="drawer-stat-cell"><span>金幣倍率</span><strong style="color:var(--gold)">${escapeHtml(snap.stats.goldMult)}</strong></div>
      <div class="drawer-stat-cell"><span>解凍爆發</span><strong style="color:#f472b6">+${snap.stats.unfreezeBonusPct}%</strong></div>
    </div>
    <div class="drawer-slot-list">
      ${slotEntries.map(renderSlotCard).join('')}
    </div>
    ${synergiesHtml}
  `;

  gearDrawerBody.querySelectorAll<HTMLButtonElement>('[data-freeze-slot]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const slot = btn.dataset.freezeSlot as GearSlot;
      const res = engine.freezeEquippedSlot(slot);
      showGearDrawerFeedback(res.message, !res.ok);
      renderGearDrawer();
    });
  });
}

function openGearDrawer(): void {
  if (!lootModal.classList.contains('hidden') || !chipModal.classList.contains('hidden')) return;
  engine.setPaused(true);
  gearDrawerFeedback.classList.add('hidden');
  renderGearDrawer();
  gearDrawerModal.classList.remove('hidden');
}

function closeGearDrawer(): void {
  gearDrawerModal.classList.add('hidden');
  if (pauseModal.classList.contains('hidden')) {
    engine.setPaused(false);
  }
}

// ==================== LOOT / SKILL MODULE / RUN OVER MODALS ====================
function showGearLootPrompt(
  dropped: GearItem,
  current: GearItem | null,
  salvageGold: number,
  npcRescued: boolean,
  frozenCount: number,
  cryoCap: number
): void {
  const slotTitle = dropped.slot === 'weapon' ? '武器' : dropped.slot === 'armor' ? '護甲' : '戰鬥寵物';
  lootKicker.textContent = `${slotTitle}掉落・倒數已自動暫停`;
  lootTitle.textContent = `${dropped.icon} ${dropped.name}`;
  lootTitle.style.color = dropped.rarityColorHex;

  const delta = current ? dropped.powerRating - current.powerRating : dropped.powerRating;
  const deltaHtml =
    delta >= 0
      ? `<span class="loot-power-delta up">戰力 +${delta} ▲</span>`
      : `<span class="loot-power-delta down">戰力 ${delta} ▼</span>`;

  const renderAffixes = (g: GearItem) =>
    g.affixes.length
      ? g.affixes.map((a) => `<span class="chip-pill">${escapeHtml(a.label)}</span>`).join('')
      : '<span class="chip-pill">無額外詞綴</span>';

  lootCompareBody.innerHTML = `
    <div class="loot-card-box" style="border-color:${dropped.rarityColorHex}">
      <div class="loot-card-head">
        <span style="color:${dropped.rarityColorHex}">新拾取：${escapeHtml(dropped.name)}</span>
        ${deltaHtml}
      </div>
      <div class="modal-desc">${escapeHtml(dropped.baseStatLabel)}</div>
      <div class="loot-affix-list">${renderAffixes(dropped)}</div>
    </div>
    ${
      current
        ? `<div class="loot-card-box current">
            <div class="loot-card-head">
              <span>目前裝備：${current.icon} ${escapeHtml(current.name)}</span>
              <span>戰力 ${current.powerRating}</span>
            </div>
            <div class="modal-desc">${escapeHtml(current.baseStatLabel)}</div>
            <div class="loot-affix-list">${renderAffixes(current)}</div>
          </div>`
        : `<div class="loot-card-box current"><div class="modal-desc">目前此部位尚未裝備任何${slotTitle}。</div></div>`
    }
  `;

  if (npcRescued) {
    btnFreezeLoot.disabled = frozenCount >= cryoCap;
    btnFreezeLoot.textContent =
      frozenCount >= cryoCap
        ? `❄️ 基地冷凍倉已滿 (${cryoCap}/${cryoCap})`
        : `❄️ 冷凍送回基地（${frozenCount}/${cryoCap}・回堡壘可轉化永久裝備）`;
  } else {
    btnFreezeLoot.disabled = true;
    btnFreezeLoot.textContent = '🔒 救出地城綠色光點「冷凍師・諾娃」即可冷凍存倉';
  }

  btnSalvageLoot.textContent = `分解換金幣 (+◆ ${salvageGold})`;
  lootModal.classList.remove('hidden');
}

function showChipChoices(
  choices: TechChipSpec[],
  rerollCost: number,
  currentGold: number,
  freeRerollsLeft: number
): void {
  chipOptionsEl.innerHTML = '';
  if (freeRerollsLeft > 0) {
    btnRerollChips.textContent = `👑 免費重洗 (剩 ${freeRerollsLeft} 次)`;
    btnRerollChips.disabled = false;
  } else {
    btnRerollChips.textContent = `重洗技能 (◆ ${rerollCost})`;
    btnRerollChips.disabled = currentGold < rerollCost;
  }

  const eqSnap = engine.getEquipmentSnapshot();
  const eqWeaponId = eqSnap.weapon.itemId as WeaponId;

  for (const chip of choices) {
    const matchingEvo = SUPER_EVOLUTIONS.find(
      (evo) =>
        evo.requiredChipId === chip.id &&
        (evo.matchingWeapons.includes(eqWeaponId) || evo.matchingAvatars.includes(selectedAvatar))
    );
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `chip-card rarity-${chip.rarity}`;
    card.innerHTML = `
      <div class="chip-head">
        <span class="chip-icon">${chip.icon}</span>
        <span class="chip-rarity" style="${matchingEvo ? 'color:#facc15' : ''}">${matchingEvo ? `★ 超武：${matchingEvo.name.split('・')[1] || matchingEvo.name}` : chip.rarityLabel}</span>
      </div>
      <div class="chip-name">${chip.name}</div>
      <div class="chip-desc">${chip.description}</div>
    `;
    card.addEventListener('click', () => {
      chipModal.classList.add('hidden');
      engine.applyChipChoice(chip.id);
    });
    chipOptionsEl.appendChild(card);
  }
  chipModal.classList.remove('hidden');
}

function showEventModal(prompt: DungeonEventPrompt): void {
  eventKicker.textContent = prompt.kicker;
  eventTitle.textContent = prompt.title;
  eventDesc.textContent = prompt.description;
  eventChoices.innerHTML = '';

  for (const ch of prompt.choices) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `event-choice-btn tone-${ch.tone}`;
    btn.disabled = Boolean(ch.disabled);
    btn.innerHTML = `
      <div>
        <span class="ev-ch-title">${escapeHtml(ch.title)}</span>
        <span class="ev-ch-sub">${escapeHtml(ch.subtitle)}</span>
      </div>
      <span class="ev-ch-badge">${escapeHtml(ch.badge)}</span>
    `;
    btn.addEventListener('click', () => {
      eventModal.classList.add('hidden');
      engine.resolveEventChoice(ch.id);
    });
    eventChoices.appendChild(btn);
  }
  eventModal.classList.remove('hidden');
}

function showMiracleReviveModal(bossHpRemainingPct: number | null, vipFree: boolean): void {
  reviveDesc.textContent =
    bossHpRemainingPct !== null
      ? `距離擊破本層 BOSS 只差 ${bossHpRemainingPct}% 血量！立即倒流時間 +15.0 秒、護盾補滿、時停 100% 並清場反殺！`
      : '立即倒流時間回復 +15.0 秒、護盾補滿、時停 100% 並震飛周圍彈幕，再戰一波！';
  if (vipFree) {
    reviveCtaTitle.textContent = '👑 VIP 特權免廣告・立即奇蹟續命 (+15.0s)';
    reviveCtaSub.textContent = '已啟用永久時空特權，免看廣告直接秒速復活！';
  } else {
    reviveCtaTitle.textContent = '🎬 領取激勵補給續命（+15.0s・原型免費）';
    reviveCtaSub.textContent = '商業化原型展示：未來正式版對應 15 秒激勵廣告或 VIP 免廣告';
  }
  reviveModal.classList.remove('hidden');
}

function showRunOverModal(summary: RunSummary): void {
  lastRunSummary = summary;
  lastRunSaved = false;

  // Consume 1-run trial skin cleanly after run finishes
  if (currentMetaV8.trialSkin) {
    currentMetaV8.trialSkin = null;
  }

  // Award Season Pass XP + Daily First-Clear Bonus + Daily Best Tracking!
  let passXpGain = 65 + Math.min(240, summary.kills * 2) + summary.zeroDepth * 90 + (summary.evolutions?.length || 0) * 60;
  let dailyBonusNote = '';
  if (summary.isDaily && summary.dailyDateKey) {
    const firstClearToday = currentMetaV8.dailyLastClearedKey !== summary.dailyDateKey;
    if (firstClearToday) {
      currentMetaV8.dailyLastClearedKey = summary.dailyDateKey;
      passXpGain += 350;
      dailyBonusNote = '📅 每日挑戰首通達成！額外 +350 戰令經驗 & +◆ 150 金幣！';
      adjustPlayerGold(150, guestGold)
        .then((res) => {
          if (!currentUser) guestGold = res.newGold;
          renderProfileStrip();
        })
        .catch((err) => console.error(err));
    }
    if (currentMetaV8.dailyBestDateKey !== summary.dailyDateKey || summary.score > currentMetaV8.dailyBestScore) {
      currentMetaV8.dailyBestDateKey = summary.dailyDateKey;
      currentMetaV8.dailyBestScore = summary.score;
    }
    if (currentUser) {
      submitDailyScore(summary.dailyDateKey, summary.avatarId, summary.score, summary.zeroDepth, summary.kills)
        .then(() => fetchDailyLeaderboard(summary.dailyDateKey!))
        .then((entries) => {
          dailyLeaderboard = entries;
          renderLeaderboard();
        })
        .catch((err) => console.error(err));
    }
  }

  const prevPassLv = getSeasonLevelFromXp(currentMetaV8.seasonXp);
  currentMetaV8.seasonXp += passXpGain;
  const nextPassLv = getSeasonLevelFromXp(currentMetaV8.seasonXp);
  persistMetaV8();

  if (!currentUser) {
    guestGold += summary.goldEarned;
    saveGuestGold(guestGold);
  }
  renderProfileStrip();
  renderDailyChallengeCard();
  renderShopAndPassTab();
  renderVaultTab();
  renderUpgrades();

  hudEl.classList.add('hidden');
  timeStopVignette.classList.add('hidden');
  cutInOverlay.classList.add('hidden');
  gearDrawerModal.classList.add('hidden');
  eventModal.classList.add('hidden');
  reviveModal.classList.add('hidden');
  lootModal.classList.add('hidden');
  chipModal.classList.add('hidden');
  pauseModal.classList.add('hidden');
  goAiPanel.classList.add('hidden');
  goStatus.classList.add('hidden');
  goStatus.classList.remove('error');

  goKicker.textContent = summary.isDaily
    ? `DAILY SEED ${summary.dailyDateKey || ''}・每日全球同種子結算`
    : summary.reason === 'time_up'
      ? 'TIME DEPLETED・秒數歸零傳回地下堡壘'
      : 'RUN CONCLUDED・提早撤離返回堡壘';
  goTitle.textContent =
    summary.zeroDepth > 0
      ? `ZERO 次元第 ${summary.zeroDepth} 層・LV.${summary.wave} 區結算`
      : `探索最深 LV.${summary.wave} 區・行動結算`;

  // Retention motivator banner ("Almost beat the Boss!" / Season Pass Level Up / Frozen Loot Ready)
  const retentionLines: string[] = [];
  retentionLines.push(
    `🎟️ 賽季戰令經驗 +${passXpGain} XP${nextPassLv > prevPassLv ? `（🎉 升級至 LV.${nextPassLv}，有新獎勵可領！）` : `（目前 LV.${nextPassLv}/10）`}`
  );
  if (dailyBonusNote) retentionLines.push(dailyBonusNote);
  if (summary.bossHpRemainingPct && summary.bossHpRemainingPct <= 45) {
    retentionLines.push(`🔥 差一點就過關！距離擊破本層 BOSS 僅差 ${summary.bossHpRemainingPct}% 血量，回堡壘昇階裝備再戰必過！`);
  } else if (currentVault.frozenGear.length > 0) {
    retentionLines.push(`❄️ 冷凍倉已有 ${currentVault.frozenGear.length} 件神裝待轉化永久裝備，回「🔥 鍛造倉」立即變強！`);
  }
  if (summary.evolutions && summary.evolutions.length > 0) {
    const evoNames = summary.evolutions.map((id) => getEvolutionById(id)?.name || id).join('、');
    retentionLines.push(`★ 本局成功覺醒超武：${evoNames}（已永久登錄圖鑑！）`);
  }
  goRetentionBanner.innerHTML = retentionLines.map((l) => escapeHtml(l)).join('<br/>');
  goRetentionBanner.classList.remove('hidden');

  const av = getAvatarById(summary.avatarId);
  goStatsGrid.innerHTML = `
    <div class="go-stat-box"><span>最終積分 / 最高連擊</span><strong style="color:var(--cyan)">${summary.score.toLocaleString()} / ${summary.maxCombo || 0} HIT</strong></div>
    <div class="go-stat-box"><span>獲得金幣</span><strong style="color:var(--gold)">◆ ${summary.goldEarned}</strong></div>
    <div class="go-stat-box"><span>出擊化身 / 武器</span><strong>${av.name}・${escapeHtml(summary.finalWeaponName || '')}</strong></div>
    <div class="go-stat-box"><span>擊殺 / 冷凍存倉</span><strong>${summary.kills} 敵 / ❄️ ${summary.frozenCount ?? currentVault.frozenGear.length} 件</strong></div>
  `;

  goChipsRow.innerHTML = '';
  if (summary.chips.length === 0) {
    goChipsRow.innerHTML = '<span class="chip-pill">本局尚未安裝構築技能</span>';
  } else {
    const counts = new Map<string, number>();
    for (const id of summary.chips) counts.set(id, (counts.get(id) || 0) + 1);
    counts.forEach((cnt, id) => {
      const spec = getChipById(id);
      const pill = document.createElement('span');
      pill.className = 'chip-pill';
      pill.textContent = `${spec ? `${spec.icon} ${spec.name}` : id} LV.${cnt}`;
      goChipsRow.appendChild(pill);
    });
  }

  btnSaveRun.disabled = false;
  btnSaveRun.textContent = currentUser
    ? `儲存戰績至雲端並領取 ◆ ${summary.goldEarned}`
    : `登入 Google 同步雲端與排行`;
  btnAiAdvice.disabled = false;
  btnAiAdvice.textContent = 'AI 戰術流派診斷';
  gameOverModal.classList.remove('hidden');
}

function setGoStatus(text: string, isError = false, withStandaloneLink = false): void {
  goStatus.innerHTML = '';
  goStatus.appendChild(document.createTextNode(text));
  if (withStandaloneLink) {
    const link = document.createElement('a');
    link.href = getStandaloneUrl();
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.style.color = '#facc15';
    link.style.marginLeft = '6px';
    link.textContent = '在瀏覽器中開啟登入';
    goStatus.appendChild(link);
  }
  goStatus.classList.toggle('error', isError);
  goStatus.classList.remove('hidden');
}

async function handleManualSignIn(): Promise<void> {
  clearAuthBanner();
  const res = await signInWithGoogle();
  if (!res.user && res.message) showAuthBanner(res.message, Boolean(res.needsStandaloneBrowser));
}

// ==================== INITIALIZE v8.0 ENGINE ====================
const engine = new ZeroSecond3DEngine(gameRoot, {
  onHudUpdate: renderHud,
  onCutIn: triggerCutInBanner,
  onLevelUpChoices: showChipChoices,
  onGearLootPrompt: showGearLootPrompt,
  onEventPrompt: showEventModal,
  onEvolutionAwakened: (evo: SuperEvolutionSpec) => {
    if (!currentMetaV8.codexEvolutions.includes(evo.id)) {
      currentMetaV8.codexEvolutions.push(evo.id);
      persistMetaV8();
      renderCodexSection();
      renderDailyChallengeCard();
    }
  },
  onBossDefeated: (bossId: BossArchetypeId) => {
    if (!currentMetaV8.codexBosses.includes(bossId)) {
      currentMetaV8.codexBosses.push(bossId);
      persistMetaV8();
      renderCodexSection();
      renderDailyChallengeCard();
    }
  },
  onMiracleRevivePrompt: showMiracleReviveModal,
  onNpcRescued: () => {
    currentVault = { ...currentVault, npcRescued: true };
    saveVaultState(currentVault).catch((err) => console.error(err));
    renderVaultTab();
  },
  onGearFrozen: (item: GearItem) => {
    const cap = currentMetaV8.vipPrivilege ? 36 : 12;
    currentVault = {
      ...currentVault,
      frozenGear: [item, ...currentVault.frozenGear].slice(0, cap),
    };
    saveVaultState(currentVault).catch((err) => console.error(err));
    renderVaultTab();
  },
  onRunOver: showRunOverModal,
});

// Floating Left-Half Virtual Joystick (anchors wherever left thumb touches!)
let activeJoyPointerId: number | null = null;
let joyCenterX = 0;
let joyCenterY = 0;
const JOY_MAX_DIST = 44;

function updateJoystickFromPointer(clientX: number, clientY: number): void {
  const dx = clientX - joyCenterX;
  const dy = clientY - joyCenterY;
  const dist = Math.hypot(dx, dy);
  if (dist > 3) {
    const clamped = Math.min(dist, JOY_MAX_DIST);
    const nx = dx / dist;
    const ny = dy / dist;
    joyKnob.style.transform = `translate(${nx * clamped}px, ${ny * clamped}px)`;
    engine.setJoystickVector(nx * (clamped / JOY_MAX_DIST), ny * (clamped / JOY_MAX_DIST));
  } else {
    joyKnob.style.transform = 'translate(0px, 0px)';
    engine.setJoystickVector(0, 0);
  }
}

joystickZone.addEventListener('pointerdown', (e) => {
  if (activeJoyPointerId !== null) return;
  e.preventDefault();
  activeJoyPointerId = e.pointerId;
  joystickZone.setPointerCapture(e.pointerId);

  const zoneRect = joystickZone.getBoundingClientRect();
  const halfRing = 48;
  const localX = Math.max(halfRing, Math.min(zoneRect.width - halfRing, e.clientX - zoneRect.left));
  const localY = Math.max(halfRing, Math.min(zoneRect.height - halfRing, e.clientY - zoneRect.top));

  joyRing.style.left = `${localX - halfRing}px`;
  joyRing.style.top = `${localY - halfRing}px`;
  joyRing.style.bottom = 'auto';
  joystickZone.classList.add('active');

  joyCenterX = zoneRect.left + localX;
  joyCenterY = zoneRect.top + localY;
  updateJoystickFromPointer(e.clientX, e.clientY);
});

joystickZone.addEventListener('pointermove', (e) => {
  if (e.pointerId !== activeJoyPointerId) return;
  e.preventDefault();
  updateJoystickFromPointer(e.clientX, e.clientY);
});

const resetJoy = (e: PointerEvent) => {
  if (e.pointerId !== activeJoyPointerId) return;
  activeJoyPointerId = null;
  joystickZone.classList.remove('active');
  joyRing.style.left = '';
  joyRing.style.top = '';
  joyRing.style.bottom = '';
  joyKnob.style.transform = 'translate(0px, 0px)';
  engine.setJoystickVector(0, 0);
};
joystickZone.addEventListener('pointerup', resetJoy);
joystickZone.addEventListener('pointercancel', resetJoy);

// Right-Thumb Action-RPG Controls
btnTimeStop.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  engine.toggleTimeStop();
});
btnDash.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  engine.triggerDash();
});
btnSkill1.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  engine.triggerSkill(1);
});
btnSkill2.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  engine.triggerSkill(2);
});
btnSkill3.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  engine.triggerSkill(3);
});
btnAimToggle.addEventListener('click', () => engine.toggleManualAim());
btnEnterPortal.addEventListener('click', () => engine.enterZeroNextLayer());

// ==================== MOBILE ANTI-ZOOM & MULTI-TOUCH LOCK ====================
// Prevents accidental browser pinch-to-zoom and double-tap zoom during two-thumb gameplay
// across iOS Safari, Android Chrome, Samsung Internet, and in-app WebViews.
function isInsideScrollablePanel(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest('.overlay:not(.hidden), .modal-card'));
}

function isTopHudClickControl(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest('#btn-aim-toggle, #btn-mute, #btn-pause, #btn-gear-drawer, #btn-enter-portal')
  );
}

function resetViewportZoomIfNeeded(): void {
  window.scrollTo(0, 0);
  if (window.visualViewport && window.visualViewport.scale > 1.01) {
    const vp = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    if (vp) {
      vp.setAttribute(
        'content',
        'width=device-width, initial-scale=1.0, minimum-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover'
      );
    }
  }
}

(function setupMobileZoomLock(): void {
  const preventEvent = (e: Event) => {
    e.preventDefault();
  };

  // iOS Safari proprietary pinch-zoom gesture events
  document.addEventListener('gesturestart', preventEvent, { passive: false });
  document.addEventListener('gesturechange', preventEvent, { passive: false });
  document.addEventListener('gestureend', preventEvent, { passive: false });

  // Block native double-click zoom and long-press context menu during battle
  document.addEventListener('dblclick', preventEvent, { passive: false });
  document.addEventListener('contextmenu', (e) => {
    if (!isInsideScrollablePanel(e.target)) {
      e.preventDefault();
    }
  });

  // Block Ctrl+Wheel pinch zoom emulation
  window.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey) e.preventDefault();
    },
    { passive: false }
  );

  // Block two-finger pinch-zoom while allowing single-finger scroll inside Hangar/Modals
  document.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length >= 2 && !isTopHudClickControl(e.target)) {
        e.preventDefault();
      }
    },
    { passive: false }
  );

  document.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length >= 2 || !isInsideScrollablePanel(e.target)) {
        e.preventDefault();
      }
    },
    { passive: false }
  );

  // Block rapid double-tap zoom on battle buttons and canvas while preserving modal/top-bar clicks
  let lastBattleTouchEnd = 0;
  document.addEventListener(
    'touchend',
    (e) => {
      if (isInsideScrollablePanel(e.target) || isTopHudClickControl(e.target)) return;
      const now = performance.now();
      if (now - lastBattleTouchEnd <= 350) {
        e.preventDefault();
      }
      lastBattleTouchEnd = now;
    },
    { passive: false }
  );
})();

// Auth & Cloud Subscriptions
watchAuthState((user) => {
  unsubProfile?.();
  unsubVault?.();
  unsubLeaderboard?.();
  unsubTactics?.();
  unsubProfile = null;
  unsubVault = null;
  unsubLeaderboard = null;
  unsubTactics = null;

  currentUser = user;
  if (!user) {
    currentProfile = null;
    currentVault = loadGuestVault();
    currentMetaV8 = loadLocalMetaV8();
    guestGold = loadGuestGold();
    engine.syncVaultSnapshot(currentVault);
    leaderboardRecords = [];
    tacticalLogs = [];
    btnSignIn.classList.remove('hidden');
    authUserPill.classList.add('hidden');
    renderProfileStrip();
    renderDailyChallengeCard();
    renderShopAndPassTab();
    renderVaultTab();
    renderUpgrades();
    renderLeaderboard();
    renderTacticsLogs();
    return;
  }

  clearAuthBanner();
  btnSignIn.classList.add('hidden');
  authUserPill.classList.remove('hidden');
  authUserName.textContent = user.displayName || user.email || '零秒特工';

  syncCloudMetaV8(currentMetaV8)
    .then((merged) => {
      currentMetaV8 = merged;
      renderProfileStrip();
      renderDailyChallengeCard();
      renderShopAndPassTab();
      renderVaultTab();
      renderUpgrades();
    })
    .catch((err) => console.error(err));

  unsubProfile = subscribePlayerProfile(
    user.uid,
    user.displayName || '零秒特工',
    (profile) => {
      currentProfile = profile;
      selectedAvatar = profile.selectedAvatar;
      renderProfileStrip();
      renderDailyChallengeCard();
      renderAvatars();
      syncHeroVisuals();
      renderShopAndPassTab();
      renderVaultTab();
      renderUpgrades();
    },
    (err) => {
      console.error(err);
      showAuthBanner('無法同步玩家雲端存檔，請重新整理後再試。');
    }
  );

  unsubVault = subscribePlayerVault(
    user.uid,
    (vault) => {
      const guestV = loadGuestVault();
      if (!vault.npcRescued && (guestV.npcRescued || guestV.frozenGear.length > 0)) {
        const merged: PlayerVault = {
          ...vault,
          npcRescued: vault.npcRescued || guestV.npcRescued,
          frozenGear: [...vault.frozenGear, ...guestV.frozenGear].slice(0, 36),
          permanentGear: [...vault.permanentGear, ...guestV.permanentGear].slice(0, 24),
        };
        currentVault = merged;
        saveVaultState(merged).catch((err) => console.error(err));
      } else {
        currentVault = vault;
      }
      engine.syncVaultSnapshot(currentVault);
      renderVaultTab();
    },
    (err) => {
      console.error(err);
      currentVault = createDefaultVault(user.uid);
      renderVaultTab();
    }
  );

  unsubLeaderboard = subscribeLeaderboard(
    (records) => {
      leaderboardRecords = records;
      renderLeaderboard();
    },
    (err) => console.error(err)
  );

  unsubTactics = subscribeTacticalLogs(
    user.uid,
    (logs) => {
      tacticalLogs = logs;
      renderTacticsLogs();
    },
    (err) => console.error(err)
  );
});

// UI Listeners
btnSignIn.addEventListener('click', handleManualSignIn);
btnSignOut.addEventListener('click', () => signOutUser());

document.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const tab = btn.dataset.tab || 'play';
    switchTab(tab);
    if (tab === 'shop') renderShopAndPassTab();
    else if (tab === 'vault') renderVaultTab();
    else if (tab === 'upgrades') renderUpgrades();
    else if (tab === 'leaderboard') {
      renderLeaderboard();
      fetchDailyLeaderboard(dailyChallenge.dateKey)
        .then((entries) => {
          dailyLeaderboard = entries;
          renderLeaderboard();
        })
        .catch((err) => console.error(err));
    }
  });
});

function launchGameRun(isDaily = false): void {
  lastRunWasDaily = isDaily;
  dailyChallenge = getDailyChallengeInfo();
  resetViewportZoomIfNeeded();
  soundEngine.init();
  syncHeroVisuals();
  hangarOverlay.classList.add('hidden');
  gameOverModal.classList.add('hidden');
  pauseModal.classList.add('hidden');
  gearDrawerModal.classList.add('hidden');
  eventModal.classList.add('hidden');
  reviveModal.classList.add('hidden');
  reforgeModal.classList.add('hidden');
  lootModal.classList.add('hidden');
  chipModal.classList.add('hidden');
  hudEl.classList.remove('hidden');

  const mastery = getCodexMasteryBonus(currentMetaV8);
  const skinToUse = currentMetaV8.trialSkin || currentMetaV8.equippedSkin;
  engine.startNewRun(selectedAvatar, currentProfile, currentVault, {
    dailySpec: isDaily ? dailyChallenge : null,
    skinId: skinToUse,
    vfxId: currentMetaV8.equippedVfx,
    vipPrivilege: currentMetaV8.vipPrivilege,
    codexDmgBonusPct: mastery.dmgBonusPct,
    codexLuckBonusPct: mastery.luckBonusPct,
  });
}

btnStartGame.addEventListener('click', () => launchGameRun(false));
btnStartDaily.addEventListener('click', () => launchGameRun(true));
btnPlayAgain.addEventListener('click', () => launchGameRun(lastRunWasDaily));

btnAcceptRevive.addEventListener('click', () => {
  reviveModal.classList.add('hidden');
  engine.triggerMiracleRevive();
});
btnDeclineRevive.addEventListener('click', () => {
  reviveModal.classList.add('hidden');
  engine.declineMiracleRevive();
});

btnCloseReforge.addEventListener('click', () => {
  reforgeModal.classList.add('hidden');
});

btnDoReforge.addEventListener('click', async () => {
  if (!reforgeItemUid) return;
  btnDoReforge.disabled = true;
  try {
    const res = await reforgePermanentGear(currentVault, reforgeItemUid, reforgeLockedIdx, getAvailableGold());
    reforgeFeedback.textContent = res.message;
    reforgeFeedback.classList.toggle('error', !res.ok);
    reforgeFeedback.classList.remove('hidden');
    if (res.ok) {
      if (res.updatedVault) currentVault = res.updatedVault;
      if (typeof res.newGuestGold === 'number') guestGold = res.newGuestGold;
      engine.syncVaultSnapshot(currentVault);
      soundEngine.play('levelUp');
    }
  } catch (err) {
    reforgeFeedback.textContent = err instanceof Error ? err.message : '洗鍊失敗，請稍後再試。';
    reforgeFeedback.classList.add('error');
    reforgeFeedback.classList.remove('hidden');
  } finally {
    renderProfileStrip();
    renderVaultTab();
    renderReforgeModal();
  }
});

btnLbDaily.addEventListener('click', () => {
  leaderboardMode = 'daily';
  renderLeaderboard();
  fetchDailyLeaderboard(dailyChallenge.dateKey)
    .then((entries) => {
      dailyLeaderboard = entries;
      renderLeaderboard();
    })
    .catch((err) => console.error(err));
});

btnLbAll.addEventListener('click', () => {
  leaderboardMode = 'all';
  renderLeaderboard();
});

btnGearDrawer.addEventListener('click', openGearDrawer);
btnCloseGear.addEventListener('click', closeGearDrawer);
btnCloseGearBottom.addEventListener('click', closeGearDrawer);

btnBackHangar.addEventListener('click', () => {
  gameOverModal.classList.add('hidden');
  hangarOverlay.classList.remove('hidden');
  renderProfileStrip();
  renderDailyChallengeCard();
  renderShopAndPassTab();
  renderVaultTab();
  renderUpgrades();
  const passLv = getSeasonLevelFromXp(currentMetaV8.seasonXp);
  const hasUnclaimedPass = SEASON_PASS_TIERS.some(
    (t) =>
      t.level <= passLv &&
      (!currentMetaV8.claimedFreeTiers.includes(t.level) ||
        (currentMetaV8.seasonPremium && !currentMetaV8.claimedPremiumTiers.includes(t.level)))
  );
  if (currentVault.frozenGear.length > 0) switchTab('vault');
  else if (hasUnclaimedPass) switchTab('shop');
});

btnEquipLoot.addEventListener('click', () => {
  lootModal.classList.add('hidden');
  engine.equipPendingGear();
});
btnFreezeLoot.addEventListener('click', () => {
  lootModal.classList.add('hidden');
  engine.freezePendingGearToVault();
});
btnSalvageLoot.addEventListener('click', () => {
  lootModal.classList.add('hidden');
  engine.salvagePendingGear();
});

btnRerollChips.addEventListener('click', () => engine.rerollChipChoices());

btnMute.addEventListener('click', () => {
  const muted = soundEngine.toggleMute();
  btnMute.textContent = muted ? '🔇' : '🔊';
});

btnPause.addEventListener('click', () => {
  gearDrawerModal.classList.add('hidden');
  engine.setPaused(true);
  pauseModal.classList.remove('hidden');
});

btnResume.addEventListener('click', () => {
  pauseModal.classList.add('hidden');
  engine.setPaused(false);
});

btnAbortRun.addEventListener('click', () => {
  pauseModal.classList.add('hidden');
  gearDrawerModal.classList.add('hidden');
  eventModal.classList.add('hidden');
  reviveModal.classList.add('hidden');
  engine.abortRun();
});

btnSaveRun.addEventListener('click', async () => {
  if (!lastRunSummary || lastRunSaved) return;
  btnSaveRun.disabled = true;
  btnSaveRun.textContent = '同步中...';
  try {
    const res = await saveRunToCloud(lastRunSummary);
    if (!res.user) {
      btnSaveRun.disabled = false;
      btnSaveRun.textContent = '登入 Google 同步雲端與排行';
      setGoStatus(res.message || '尚未完成登入，請稍後再試。', true, Boolean(res.needsStandaloneBrowser));
      return;
    }
    lastRunSaved = true;
    btnSaveRun.textContent = '已同步至雲端與排行榜 ✓';
    setGoStatus(`戰績已寫入 ZERO 次元排行！獲得 ◆ ${lastRunSummary.goldEarned} 堡壘金幣。`, false);
  } catch (err) {
    btnSaveRun.disabled = false;
    btnSaveRun.textContent = '重試儲存戰績';
    setGoStatus(err instanceof Error ? err.message : '儲存失敗，請稍後再試。', true);
  }
});

btnAiAdvice.addEventListener('click', async () => {
  if (!lastRunSummary) return;
  btnAiAdvice.disabled = true;
  btnAiAdvice.textContent = 'AI 分析中...';
  try {
    const res = await requestTacticalAdvice(lastRunSummary);
    if (!res.ok || !res.report) {
      btnAiAdvice.disabled = false;
      btnAiAdvice.textContent = 'AI 戰術流派診斷';
      setGoStatus(res.message || '目前無法進行 AI 分析。', true, Boolean(res.needsStandaloneBrowser));
      return;
    }
    goAiTitle.textContent = res.report.buildTitle;
    goAiBadge.textContent = res.report.source === 'gemini' ? 'Gemini AI' : '戰術分析';
    goAiAdvice.textContent = res.report.advice;
    goAiGoal.textContent = `下局建議：${res.report.nextChipGoal}`;
    goAiPanel.classList.remove('hidden');
    btnAiAdvice.textContent = '已產生戰術診斷 ✓';
  } catch (err) {
    btnAiAdvice.disabled = false;
    btnAiAdvice.textContent = 'AI 戰術流派診斷';
    setGoStatus(err instanceof Error ? err.message : '診斷服務異常。', true);
  }
});

// Initial Render
renderProfileStrip();
renderDailyChallengeCard();
renderAvatars();
syncHeroVisuals();
renderShopAndPassTab();
renderVaultTab();
renderUpgrades();
renderLeaderboard();
renderTacticsLogs();

fetchDailyLeaderboard(dailyChallenge.dateKey)
  .then((entries) => {
    dailyLeaderboard = entries;
    renderLeaderboard();
  })
  .catch((err) => console.error(err));
