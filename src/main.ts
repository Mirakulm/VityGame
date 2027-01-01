import './styles.css';
import type { User } from 'firebase/auth';
import type { Unsubscribe } from 'firebase/firestore';
import {
  AVATARS,
  META_UPGRADES,
  WEAPONS,
  type AvatarId,
  type GearItem,
  type GearSlot,
  type PlayerProfile,
  type PlayerVault,
  type RunRecord,
  type RunSummary,
  type TacticalLog,
  type TechChipSpec,
  type WeaponId,
  createDefaultVault,
  getAvatarById,
  getChipById,
  getUpgradeCost,
} from './data/gameData';
import {
  buyMetaUpgrade,
  getStandaloneUrl,
  isEmbeddedIframe,
  loadGuestGold,
  loadGuestVault,
  normalizeLocalhostIfNeeded,
  permanentizeFrozenGear,
  requestTacticalAdvice,
  saveGuestGold,
  saveRunToCloud,
  saveSelectedAvatar,
  saveVaultState,
  signInWithGoogle,
  signOutUser,
  subscribeLeaderboard,
  subscribePlayerProfile,
  subscribePlayerVault,
  subscribeTacticalLogs,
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

// Hangar, Auth & Cryo Vault
const btnSignIn = document.getElementById('btn-signin') as HTMLButtonElement;
const btnSignOut = document.getElementById('btn-signout') as HTMLButtonElement;
const authUserPill = document.getElementById('auth-user-pill') as HTMLElement;
const authUserName = document.getElementById('auth-user-name') as HTMLElement;
const authAlert = document.getElementById('auth-alert') as HTMLElement;

const profileGoldEl = document.getElementById('profile-gold') as HTMLElement;
const profileBestScoreEl = document.getElementById('profile-best-score') as HTMLElement;
const profileBestWaveEl = document.getElementById('profile-best-wave') as HTMLElement;
const profileBestZeroEl = document.getElementById('profile-best-zero') as HTMLElement;

const permanentLoadoutStrip = document.getElementById('permanent-loadout-strip') as HTMLElement;
const avatarGrid = document.getElementById('avatar-grid') as HTMLElement;
const vaultNpcBanner = document.getElementById('vault-npc-banner') as HTMLElement;
const vaultFeedback = document.getElementById('vault-feedback') as HTMLElement;
const permanentGearGrid = document.getElementById('permanent-gear-grid') as HTMLElement;
const frozenGearGrid = document.getElementById('frozen-gear-grid') as HTMLElement;
const upgradeGrid = document.getElementById('upgrade-grid') as HTMLElement;
const leaderboardContent = document.getElementById('leaderboard-content') as HTMLElement;
const tacticsContent = document.getElementById('tactics-content') as HTMLElement;
const btnStartGame = document.getElementById('btn-start-game') as HTMLButtonElement;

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

// ==================== HANGAR & CRYO VAULT ====================
function renderProfileStrip(): void {
  profileGoldEl.textContent = String(getAvailableGold());
  profileBestScoreEl.textContent = String(currentProfile?.bestScore ?? 0);
  profileBestWaveEl.textContent = `LV.${currentProfile?.bestWave ?? 1}`;
  profileBestZeroEl.textContent = `${currentProfile?.bestZeroDepth ?? 0} 層`;
}

function renderPermanentLoadoutStrip(): void {
  const permW = currentVault.permanentGear.find((g) => g.uid === currentVault.equippedWeaponId);
  const permA = currentVault.permanentGear.find((g) => g.uid === currentVault.equippedArmorId);
  const permP = currentVault.permanentGear.find((g) => g.uid === currentVault.equippedPetId);

  permanentLoadoutStrip.innerHTML = `
    <div class="perm-slot-pill" data-open-vault="1" style="border-color:${permW ? permW.rarityColorHex : 'rgba(148,163,184,0.3)'}">
      <span>永久武器</span>
      <strong style="color:${permW ? permW.rarityColorHex : '#94a3b8'}">${permW ? `${permW.icon} ${escapeHtml(permW.name)}` : '化身預設武器'}</strong>
    </div>
    <div class="perm-slot-pill" data-open-vault="1" style="border-color:${permA ? permA.rarityColorHex : 'rgba(148,163,184,0.3)'}">
      <span>永久護甲 (3D 外觀)</span>
      <strong style="color:${permA ? permA.rarityColorHex : '#94a3b8'}">${permA ? `${permA.icon} ${escapeHtml(permA.name)}` : '尚未裝備'}</strong>
    </div>
    <div class="perm-slot-pill" data-open-vault="1" style="border-color:${permP ? permP.rarityColorHex : 'rgba(148,163,184,0.3)'}">
      <span>永久寵物</span>
      <strong style="color:${permP ? permP.rarityColorHex : '#94a3b8'}">${permP ? `${permP.icon} ${escapeHtml(permP.name)}` : '尚未裝備'}</strong>
    </div>
  `;
  permanentLoadoutStrip.querySelectorAll('[data-open-vault]').forEach((el) => {
    el.addEventListener('click', () => switchTab('vault'));
  });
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

function renderVaultTab(): void {
  renderPermanentLoadoutStrip();

  if (currentVault.npcRescued) {
    vaultNpcBanner.className = 'vault-npc-banner';
    vaultNpcBanner.innerHTML = `
      <strong>❄️ 基地冷凍師・諾娃已進駐！</strong><br/>
      在地城撿到的武器、護甲、寵物皆可「冷凍存倉」，在此消耗堡壘金幣轉化為<strong>永久裝備</strong>（往後每局自帶出擊、4 位化身自由共用！）。
    `;
  } else {
    vaultNpcBanner.className = 'vault-npc-banner locked';
    vaultNpcBanner.innerHTML = `
      <strong>🆘 冷凍裝備庫尚未解鎖</strong><br/>
      開局往左上方進入 <strong>LV.3 軍械研究區</strong>（小地圖綠色光點），靠近解救受困的冷凍師・諾娃（時停免費連衝也能直接救！），即可永久開啟冷凍存倉與永久化功能！
    `;
  }

  permanentGearGrid.innerHTML = '';
  if (currentVault.permanentGear.length === 0) {
    permanentGearGrid.innerHTML =
      '<div class="empty-state">尚未持有永久裝備。將下方「冷凍存倉」的神裝轉化永久化後，即可在此一鍵帶進每一局！</div>';
  } else {
    for (const item of currentVault.permanentGear) {
      const isEquipped =
        (item.slot === 'weapon' && currentVault.equippedWeaponId === item.uid) ||
        (item.slot === 'armor' && currentVault.equippedArmorId === item.uid) ||
        (item.slot === 'pet' && currentVault.equippedPetId === item.uid);
      const slotName = item.slot === 'weapon' ? '武器' : item.slot === 'armor' ? '護甲' : '寵物';
      const card = document.createElement('div');
      card.className = `vault-gear-card${isEquipped ? ' equipped' : ''}`;
      card.style.borderColor = isEquipped ? '#34d399' : item.rarityColorHex;
      card.innerHTML = `
        <div class="upgrade-head">
          <span class="upgrade-title" style="color:${item.rarityColorHex}">${item.icon} ${escapeHtml(item.name)}</span>
          <span class="upgrade-lv">${slotName}・永久</span>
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

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'ghost-mini-btn';
      delBtn.textContent = '移除';
      delBtn.addEventListener('click', async () => {
        currentVault = {
          ...currentVault,
          permanentGear: currentVault.permanentGear.filter((g) => g.uid !== item.uid),
          equippedWeaponId: currentVault.equippedWeaponId === item.uid ? null : currentVault.equippedWeaponId,
          equippedArmorId: currentVault.equippedArmorId === item.uid ? null : currentVault.equippedArmorId,
          equippedPetId: currentVault.equippedPetId === item.uid ? null : currentVault.equippedPetId,
        };
        await saveVaultState(currentVault);
        engine.syncVaultSnapshot(currentVault);
        renderVaultTab();
      });

      actions.append(eqBtn, delBtn);
      card.appendChild(actions);
      permanentGearGrid.appendChild(card);
    }
  }

  frozenGearGrid.innerHTML = '';
  const availGold = getAvailableGold();
  if (currentVault.frozenGear.length === 0) {
    frozenGearGrid.innerHTML =
      '<div class="empty-state">冷凍存倉目前空著（0/12）。救出冷凍師後，在地城開寶箱或打 Boss 掉好裝備時點擊「❄️ 冷凍存倉」即可帶回這裡！</div>';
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
}

function renderLeaderboard(): void {
  leaderboardContent.innerHTML = '';
  if (!currentUser) {
    const box = document.createElement('div');
    box.className = 'empty-state';
    box.innerHTML = '<p>登入 Google 帳號即可查看全球 ZERO 次元排行與跨裝置同步冷凍裝備庫。</p>';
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

  // Active 3D Roguelike Skill Badges Strip
  if (hud.activeSkills.length > 0) {
    hudSkillsStrip.classList.remove('hidden');
    hudSkillsStrip.innerHTML = hud.activeSkills
      .map((s) => `<span class="active-skill-badge">${s.icon} LV.${s.level}</span>`)
      .join('');
  } else {
    hudSkillsStrip.classList.add('hidden');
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
          !snap.npcRescued || snap.frozenCount >= 12 ? 'disabled' : ''
        }>${
          !snap.npcRescued
            ? '🔒 需先救出冷凍師・諾娃解鎖存倉'
            : snap.frozenCount >= 12
              ? '❄️ 冷凍倉已滿 (12/12)'
              : `❄️ 冷凍送回基地 (${snap.frozenCount}/12)`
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
  frozenCount: number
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
    btnFreezeLoot.disabled = frozenCount >= 12;
    btnFreezeLoot.textContent =
      frozenCount >= 12
        ? '❄️ 基地冷凍倉已滿 (12/12)'
        : `❄️ 冷凍送回基地（${frozenCount}/12・回堡壘可轉化永久裝備）`;
  } else {
    btnFreezeLoot.disabled = true;
    btnFreezeLoot.textContent = '🔒 救出 LV.3 軍械區冷凍師・諾娃即可冷凍存倉';
  }

  btnSalvageLoot.textContent = `分解換金幣 (+◆ ${salvageGold})`;
  lootModal.classList.remove('hidden');
}

function showChipChoices(choices: TechChipSpec[], rerollCost: number, currentGold: number): void {
  chipOptionsEl.innerHTML = '';
  btnRerollChips.textContent = `重洗技能 (◆ ${rerollCost})`;
  btnRerollChips.disabled = currentGold < rerollCost;

  for (const chip of choices) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `chip-card rarity-${chip.rarity}`;
    card.innerHTML = `
      <div class="chip-head">
        <span class="chip-icon">${chip.icon}</span>
        <span class="chip-rarity">${chip.rarityLabel}</span>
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

function showRunOverModal(summary: RunSummary): void {
  lastRunSummary = summary;
  lastRunSaved = false;

  if (!currentUser) {
    guestGold += summary.goldEarned;
    saveGuestGold(guestGold);
    renderProfileStrip();
    renderVaultTab();
  }

  hudEl.classList.add('hidden');
  timeStopVignette.classList.add('hidden');
  cutInOverlay.classList.add('hidden');
  gearDrawerModal.classList.add('hidden');
  lootModal.classList.add('hidden');
  chipModal.classList.add('hidden');
  pauseModal.classList.add('hidden');
  goAiPanel.classList.add('hidden');
  goStatus.classList.add('hidden');
  goStatus.classList.remove('error');

  goKicker.textContent =
    summary.reason === 'time_up'
      ? 'TIME DEPLETED・秒數歸零傳回地下堡壘'
      : 'RUN CONCLUDED・提早撤離返回堡壘';
  goTitle.textContent =
    summary.zeroDepth > 0
      ? `ZERO 次元第 ${summary.zeroDepth} 層・LV.${summary.wave} 區結算`
      : `探索最深 LV.${summary.wave} 區・行動結算`;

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

// ==================== INITIALIZE v6.0 ENGINE ====================
const engine = new ZeroSecond3DEngine(gameRoot, {
  onHudUpdate: renderHud,
  onCutIn: triggerCutInBanner,
  onLevelUpChoices: showChipChoices,
  onGearLootPrompt: showGearLootPrompt,
  onNpcRescued: () => {
    currentVault = { ...currentVault, npcRescued: true };
    saveVaultState(currentVault).catch((err) => console.error(err));
    renderVaultTab();
  },
  onGearFrozen: (item: GearItem) => {
    currentVault = {
      ...currentVault,
      frozenGear: [item, ...currentVault.frozenGear].slice(0, 12),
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
    guestGold = loadGuestGold();
    engine.syncVaultSnapshot(currentVault);
    leaderboardRecords = [];
    tacticalLogs = [];
    btnSignIn.classList.remove('hidden');
    authUserPill.classList.add('hidden');
    renderProfileStrip();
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

  unsubProfile = subscribePlayerProfile(
    user.uid,
    user.displayName || '零秒特工',
    (profile) => {
      currentProfile = profile;
      selectedAvatar = profile.selectedAvatar;
      renderProfileStrip();
      renderAvatars();
      syncHeroVisuals();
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
          frozenGear: [...vault.frozenGear, ...guestV.frozenGear].slice(0, 12),
          permanentGear: [...vault.permanentGear, ...guestV.permanentGear].slice(0, 12),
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
    if (tab === 'vault') renderVaultTab();
  });
});

function launchGameRun(): void {
  resetViewportZoomIfNeeded();
  soundEngine.init();
  syncHeroVisuals();
  hangarOverlay.classList.add('hidden');
  gameOverModal.classList.add('hidden');
  pauseModal.classList.add('hidden');
  gearDrawerModal.classList.add('hidden');
  lootModal.classList.add('hidden');
  chipModal.classList.add('hidden');
  hudEl.classList.remove('hidden');
  engine.startNewRun(selectedAvatar, currentProfile, currentVault);
}

btnStartGame.addEventListener('click', launchGameRun);
btnPlayAgain.addEventListener('click', launchGameRun);

btnGearDrawer.addEventListener('click', openGearDrawer);
btnCloseGear.addEventListener('click', closeGearDrawer);
btnCloseGearBottom.addEventListener('click', closeGearDrawer);

btnBackHangar.addEventListener('click', () => {
  gameOverModal.classList.add('hidden');
  hangarOverlay.classList.remove('hidden');
  renderProfileStrip();
  renderVaultTab();
  renderUpgrades();
  if (currentVault.frozenGear.length > 0) switchTab('vault');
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
renderAvatars();
syncHeroVisuals();
renderVaultTab();
renderUpgrades();
renderLeaderboard();
renderTacticsLogs();
