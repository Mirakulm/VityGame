import './styles.css';
import type { User } from 'firebase/auth';
import type { Unsubscribe } from 'firebase/firestore';
import {
  AVATARS,
  META_UPGRADES,
  WEAPONS,
  type AvatarId,
  type PlayerProfile,
  type RunRecord,
  type RunSummary,
  type TacticalLog,
  type TechChipSpec,
  type WeaponInstance,
  getAvatarById,
  getChipById,
  getUpgradeCost,
} from './data/gameData';
import {
  buyMetaUpgrade,
  getStandaloneUrl,
  isEmbeddedIframe,
  normalizeLocalhostIfNeeded,
  requestTacticalAdvice,
  saveRunToCloud,
  saveSelectedAvatar,
  signInWithGoogle,
  signOutUser,
  subscribeLeaderboard,
  subscribePlayerProfile,
  subscribeTacticalLogs,
  watchAuthState,
} from './firebase';
import { soundEngine } from './audio/soundEngine';
import {
  ZeroSecond3DEngine,
  type CutInEvent,
  type HudSnapshot,
  type ShopItem,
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
const lootModal = document.getElementById('loot-modal') as HTMLElement;
const shopModal = document.getElementById('shop-modal') as HTMLElement;
const chipModal = document.getElementById('chip-modal') as HTMLElement;
const pauseModal = document.getElementById('pause-modal') as HTMLElement;
const gameOverModal = document.getElementById('gameover-modal') as HTMLElement;

const hudRoom = document.getElementById('hud-room') as HTMLElement;
const hudEnemies = document.getElementById('hud-enemies') as HTMLElement;
const hudGold = document.getElementById('hud-gold') as HTMLElement;
const hudHpRow = document.getElementById('hud-hp-row') as HTMLElement;
const hudTimerCard = document.getElementById('hud-timer-card') as HTMLElement;
const hudTimerLabel = document.getElementById('hud-timer-label') as HTMLElement;
const hudTimer = document.getElementById('hud-timer') as HTMLElement;
const hudWeaponPill = document.getElementById('hud-weapon-pill') as HTMLElement;
const hudXpFill = document.getElementById('hud-xp-fill') as HTMLElement;
const hudXpText = document.getElementById('hud-xp-text') as HTMLElement;
const bossHpWrap = document.getElementById('boss-hp-wrap') as HTMLElement;
const bossHpName = document.getElementById('boss-hp-name') as HTMLElement;
const bossHpFill = document.getElementById('boss-hp-fill') as HTMLElement;
const hudBanner = document.getElementById('hud-banner') as HTMLElement;
const portalPromptWrap = document.getElementById('portal-prompt-wrap') as HTMLElement;
const btnEnterPortal = document.getElementById('btn-enter-portal') as HTMLButtonElement;

// Portrait Two-Thumb Controls
const joystickZone = document.getElementById('joystick-zone') as HTMLElement;
const joyRing = document.getElementById('joy-ring') as HTMLElement;
const joyKnob = document.getElementById('joy-knob') as HTMLElement;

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
const btnDash = document.getElementById('btn-dash') as HTMLButtonElement;
const dashCdText = document.getElementById('dash-cd-text') as HTMLElement;
const btnTimeStop = document.getElementById('btn-timestop') as HTMLButtonElement;
const timeStopRing = document.getElementById('timestop-ring') as unknown as SVGCircleElement;
const timeStopLabel = document.getElementById('timestop-label') as HTMLElement;
const timeStopPct = document.getElementById('timestop-pct') as HTMLElement;

// Hangar & Auth
const btnSignIn = document.getElementById('btn-signin') as HTMLButtonElement;
const btnSignOut = document.getElementById('btn-signout') as HTMLButtonElement;
const authUserPill = document.getElementById('auth-user-pill') as HTMLElement;
const authUserName = document.getElementById('auth-user-name') as HTMLElement;
const authAlert = document.getElementById('auth-alert') as HTMLElement;

const profileGoldEl = document.getElementById('profile-gold') as HTMLElement;
const profileBestScoreEl = document.getElementById('profile-best-score') as HTMLElement;
const profileBestWaveEl = document.getElementById('profile-best-wave') as HTMLElement;
const profileBestZeroEl = document.getElementById('profile-best-zero') as HTMLElement;

const avatarGrid = document.getElementById('avatar-grid') as HTMLElement;
const upgradeGrid = document.getElementById('upgrade-grid') as HTMLElement;
const leaderboardContent = document.getElementById('leaderboard-content') as HTMLElement;
const tacticsContent = document.getElementById('tactics-content') as HTMLElement;
const btnStartGame = document.getElementById('btn-start-game') as HTMLButtonElement;

// Modals
const lootTitle = document.getElementById('loot-title') as HTMLElement;
const lootCompareBody = document.getElementById('loot-compare-body') as HTMLElement;
const btnEquipLoot = document.getElementById('btn-equip-loot') as HTMLButtonElement;
const btnSalvageLoot = document.getElementById('btn-salvage-loot') as HTMLButtonElement;

const shopGoldPill = document.getElementById('shop-gold-pill') as HTMLElement;
const btnRerollShop = document.getElementById('btn-reroll-shop') as HTMLButtonElement;
const shopItemsGrid = document.getElementById('shop-items-grid') as HTMLElement;
const btnLeaveShop = document.getElementById('btn-leave-shop') as HTMLButtonElement;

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
let selectedAvatar: AvatarId = 'chrono';
let leaderboardRecords: RunRecord[] = [];
let tacticalLogs: TacticalLog[] = [];
let lastRunSummary: RunSummary | null = null;
let lastRunSaved = false;
let cutInTimerId: number | null = null;

let unsubProfile: Unsubscribe | null = null;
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

function triggerCutInBanner(ev: CutInEvent): void {
  if (cutInTimerId !== null) window.clearTimeout(cutInTimerId);
  cutInImg.src = ev.portraitUrl;
  cutInLabel.textContent = ev.skillLabel;
  cutInLabel.style.color = ev.accentHex;
  cutInQuote.textContent = ev.quote;

  // Restart CSS sweep animation cleanly
  cutInOverlay.classList.add('hidden');
  void cutInOverlay.offsetWidth;
  cutInOverlay.classList.remove('hidden');

  cutInTimerId = window.setTimeout(() => {
    cutInOverlay.classList.add('hidden');
    cutInTimerId = null;
  }, 1150);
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

function renderProfileStrip(): void {
  profileGoldEl.textContent = String(currentProfile?.totalGold ?? 0);
  profileBestScoreEl.textContent = String(currentProfile?.bestScore ?? 0);
  profileBestWaveEl.textContent = `R${currentProfile?.bestWave ?? 1}`;
  profileBestZeroEl.textContent = `${currentProfile?.bestZeroDepth ?? 0} 層`;
}

function renderAvatars(): void {
  avatarGrid.innerHTML = '';
  for (const av of AVATARS) {
    const starter = WEAPONS[av.starterWeapon];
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
      <div class="avatar-skills-preview">
        <span class="mini-skill-chip">${starter.icon} ${starter.name}</span>
        <span class="mini-skill-chip">${av.skill1.icon} ${av.skill1.name}</span>
        <span class="mini-skill-chip">${av.skill2.icon} ${av.skill2.name}</span>
      </div>
      <div class="avatar-passive">⏳ 時停特性：${av.timeStopPassive}</div>
    `;
    card.addEventListener('click', () => {
      selectedAvatar = av.id;
      renderAvatars();
      syncHeroVisuals();
      if (currentUser) {
        saveSelectedAvatar(av.id).catch((err) => console.error(err));
      }
    });
    avatarGrid.appendChild(card);
  }
}

function syncHeroVisuals(): void {
  const av = getAvatarById(selectedAvatar);
  hudHeroThumb.src = av.portraitUrl;
  skill1Icon.textContent = av.skill1.icon;
  skill1Name.textContent = av.skill1.shortName;
  skill2Icon.textContent = av.skill2.icon;
  skill2Name.textContent = av.skill2.shortName;
}

function renderUpgrades(): void {
  upgradeGrid.innerHTML = '';
  const gold = currentProfile?.totalGold ?? 0;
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
        if (!res.ok) {
          showAuthBanner(res.message, Boolean(res.needsStandaloneBrowser));
        } else {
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
    box.innerHTML = '<p>登入 Google 帳號即可查看全球 ZERO 次元排行與同步雲端進度。</p>';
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
        <span class="lb-sub">${av.name} ・ Room ${rec.wave} ・ ZERO ${rec.zeroDepth} 層 ・ 擊碎 ${rec.kills}</span>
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
        <span class="ai-badge">${av.name}・R${log.wave}・${log.score}分</span>
      </div>
      <p class="ai-report-body">${escapeHtml(log.advice)}</p>
      <div class="ai-report-goal">下局目標：${escapeHtml(log.nextChipGoal)}</div>
    `;
    tacticsContent.appendChild(box);
  }
}

function renderHud(hud: HudSnapshot): void {
  hudTimer.textContent = hud.timeRemaining.toFixed(1);
  hudTimerCard.classList.toggle('frozen', hud.timeStopActive);
  hudTimerCard.classList.toggle('safe', !hud.timeStopActive && hud.timeSafePaused);
  hudTimerCard.classList.toggle(
    'danger',
    !hud.timeStopActive && !hud.timeSafePaused && hud.timeRemaining <= 8.0
  );
  hudTimerLabel.textContent = hud.timeStopActive
    ? 'TIME FROZEN'
    : hud.timeSafePaused
      ? 'SAFE ZONE'
      : 'REMAINING TIME';

  timeStopVignette.classList.toggle('hidden', !hud.timeStopActive);

  hudRoom.textContent =
    hud.zeroDepth > 0
      ? `ZERO ${hud.zeroDepth} 層・R${hud.roomNumber}`
      : `R${hud.roomNumber}・${hud.roomTitle}`;
  hudRoom.classList.toggle('zero-dim', hud.zeroDepth > 0 || hud.roomType === 'boss');

  hudEnemies.textContent =
    hud.enemiesRemaining > 0 ? `剩餘敵人 ${hud.enemiesRemaining}` : '傳送門已開啟';
  hudGold.textContent = `◆ ${hud.gold}`;

  const wSpec = WEAPONS[hud.equippedWeapon.weaponId];
  hudWeaponPill.textContent = `${wSpec.icon} ${hud.equippedWeapon.name}`;
  hudWeaponPill.style.borderColor = hud.equippedWeapon.rarityColorHex;
  hudWeaponPill.style.color = hud.equippedWeapon.rarityColorHex;

  hudHpRow.innerHTML = '';
  for (let i = 0; i < hud.maxHp; i += 1) {
    const pip = document.createElement('span');
    pip.className = `hp-pip${i >= hud.hp ? ' empty' : ''}`;
    hudHpRow.appendChild(pip);
  }
  for (let s = 0; s < hud.shield; s += 1) {
    const spip = document.createElement('span');
    spip.className = 'hp-pip shield';
    hudHpRow.appendChild(spip);
  }

  const xpPct = Math.min(100, Math.round((hud.xp / Math.max(1, hud.xpNeeded)) * 100));
  hudXpFill.style.width = `${xpPct}%`;
  hudXpText.textContent = `LV.${hud.level} ・ ${hud.score.toLocaleString()} PTS`;

  if (hud.bossName) {
    bossHpName.textContent = hud.bossName;
    bossHpFill.style.width = `${Math.round(hud.bossHpRatio * 100)}%`;
    bossHpWrap.classList.remove('hidden');
  } else {
    bossHpWrap.classList.add('hidden');
  }

  const s1Cooling = hud.skill1CdSec > 0.05;
  btnSkill1.classList.toggle('cooling', s1Cooling);
  skill1CdEl.classList.toggle('hidden', !s1Cooling);
  if (s1Cooling) skill1CdEl.textContent = hud.skill1CdSec.toFixed(1);

  const s2Cooling = hud.skill2CdSec > 0.05;
  btnSkill2.classList.toggle('cooling', s2Cooling);
  skill2CdEl.classList.toggle('hidden', !s2Cooling);
  if (s2Cooling) skill2CdEl.textContent = hud.skill2CdSec.toFixed(1);

  btnDash.classList.toggle('cooling', hud.dashCdRatio > 0);
  dashCdText.textContent = hud.dashCdRatio > 0 ? `${Math.ceil(hud.dashCdRatio * 10) / 10}s` : 'READY';

  const pct = Math.max(0, Math.min(100, Math.round(hud.timeStopGauge)));
  timeStopRing.style.strokeDasharray = String(RING_CIRCUMFERENCE);
  timeStopRing.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - pct / 100));
  timeStopPct.textContent = `${pct}%`;
  timeStopLabel.textContent = hud.timeStopActive ? '解除' : '時停';
  btnTimeStop.classList.toggle('active', hud.timeStopActive);

  if (hud.bannerText) {
    hudBanner.textContent = hud.bannerText;
    hudBanner.classList.remove('hidden');
  } else {
    hudBanner.classList.add('hidden');
  }

  if (hud.nearbyPortal) {
    btnEnterPortal.textContent = `進入傳送門：${hud.nearbyPortal.icon} ${hud.nearbyPortal.title}`;
    portalPromptWrap.classList.remove('hidden');
  } else {
    portalPromptWrap.classList.add('hidden');
  }
}

function showWeaponLootPrompt(
  dropped: WeaponInstance,
  current: WeaponInstance,
  salvageGold: number
): void {
  const dropSpec = WEAPONS[dropped.weaponId];
  const curSpec = WEAPONS[current.weaponId];
  const delta = dropped.powerRating - current.powerRating;
  const deltaHtml =
    delta >= 0
      ? `<span class="loot-power-delta up">戰力 +${delta} ▲</span>`
      : `<span class="loot-power-delta down">戰力 ${delta} ▼</span>`;

  lootTitle.textContent = `${dropSpec.icon} ${dropped.name}`;
  lootTitle.style.color = dropped.rarityColorHex;

  const renderAffixes = (w: WeaponInstance) =>
    w.affixes.length
      ? w.affixes.map((a) => `<span class="chip-pill">${a.label}</span>`).join('')
      : '<span class="chip-pill">無額外詞綴</span>';

  lootCompareBody.innerHTML = `
    <div class="loot-card-box" style="border-color:${dropped.rarityColorHex}">
      <div class="loot-card-head">
        <span style="color:${dropped.rarityColorHex}">新掉落：${dropped.name}</span>
        ${deltaHtml}
      </div>
      <div class="modal-desc">${dropSpec.description}</div>
      <div class="modal-desc">傷害 <strong>${dropped.damage}</strong> ・ 攻速 ${(1000 / dropped.attackCooldownMs).toFixed(1)}/秒</div>
      <div class="loot-affix-list">${renderAffixes(dropped)}</div>
    </div>
    <div class="loot-card-box current">
      <div class="loot-card-head">
        <span>目前裝備：${curSpec.icon} ${current.name}</span>
        <span>戰力 ${current.powerRating}</span>
      </div>
      <div class="modal-desc">傷害 ${current.damage} ・ 攻速 ${(1000 / current.attackCooldownMs).toFixed(1)}/秒</div>
      <div class="loot-affix-list">${renderAffixes(current)}</div>
    </div>
  `;

  btnSalvageLoot.textContent = `分解換金幣 (+◆ ${salvageGold})`;
  lootModal.classList.remove('hidden');
}

function showShopModal(items: ShopItem[], gold: number, rerollCost: number): void {
  shopGoldPill.textContent = `◆ ${gold}`;
  btnRerollShop.textContent = `重洗商店 (◆ ${rerollCost})`;
  btnRerollShop.disabled = gold < rerollCost;

  shopItemsGrid.innerHTML = '';
  for (const item of items) {
    const card = document.createElement('div');
    card.className = 'shop-item-card';
    card.innerHTML = `
      <div class="upgrade-head">
        <span class="upgrade-title">${escapeHtml(item.title)}</span>
      </div>
      <p class="upgrade-desc">${escapeHtml(item.description)}</p>
    `;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'upgrade-buy-btn';
    btn.disabled = item.sold || gold < item.cost;
    btn.textContent = item.sold ? '已售出' : `購買 (◆ ${item.cost})`;
    btn.addEventListener('click', () => engine.buyShopItem(item.id));
    card.appendChild(btn);
    shopItemsGrid.appendChild(card);
  }
  shopModal.classList.remove('hidden');
}

function showChipChoices(choices: TechChipSpec[], rerollCost: number, currentGold: number): void {
  chipOptionsEl.innerHTML = '';
  btnRerollChips.textContent = `重洗詞綴 (◆ ${rerollCost})`;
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

  hudEl.classList.add('hidden');
  timeStopVignette.classList.add('hidden');
  cutInOverlay.classList.add('hidden');
  lootModal.classList.add('hidden');
  shopModal.classList.add('hidden');
  chipModal.classList.add('hidden');
  pauseModal.classList.add('hidden');
  goAiPanel.classList.add('hidden');
  goStatus.classList.add('hidden');
  goStatus.classList.remove('error');

  goKicker.textContent =
    summary.reason === 'time_up'
      ? 'TIME DEPLETED・傳回地下堡壘'
      : summary.reason === 'defeated'
        ? 'UNIT DISABLED・機體損毀'
        : 'RUN CONCLUDED・提早返回堡壘';
  goTitle.textContent =
    summary.zeroDepth > 0
      ? `ZERO 次元第 ${summary.zeroDepth} 層・Room ${summary.wave} 結算`
      : `Room ${summary.wave} 行動結算`;

  const av = getAvatarById(summary.avatarId);
  goStatsGrid.innerHTML = `
    <div class="go-stat-box"><span>最終積分</span><strong style="color:var(--cyan)">${summary.score.toLocaleString()}</strong></div>
    <div class="go-stat-box"><span>獲得金幣</span><strong style="color:var(--gold)">◆ ${summary.goldEarned}</strong></div>
    <div class="go-stat-box"><span>化身 / 最終武器</span><strong>${av.name}・${escapeHtml(summary.finalWeaponName || '')}</strong></div>
    <div class="go-stat-box"><span>擊碎 / 時空復活</span><strong>${summary.kills} 敵 / ${summary.timeRevivesUsed} 次</strong></div>
  `;

  goChipsRow.innerHTML = '';
  if (summary.chips.length === 0) {
    goChipsRow.innerHTML = '<span class="chip-pill">尚未裝備技術晶片</span>';
  } else {
    const counts = new Map<string, number>();
    for (const id of summary.chips) counts.set(id, (counts.get(id) || 0) + 1);
    counts.forEach((cnt, id) => {
      const spec = getChipById(id);
      const pill = document.createElement('span');
      pill.className = 'chip-pill';
      pill.textContent = `${spec ? `${spec.icon} ${spec.name}` : id}${cnt > 1 ? ` ×${cnt}` : ''}`;
      goChipsRow.appendChild(pill);
    });
  }

  btnSaveRun.disabled = false;
  btnSaveRun.textContent = currentUser
    ? `儲存戰績並領取 ◆ ${summary.goldEarned}`
    : `登入 Google 存檔並領取 ◆ ${summary.goldEarned}`;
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
  if (!res.user && res.message) {
    showAuthBanner(res.message, Boolean(res.needsStandaloneBrowser));
  }
}

// Initialize 45° Isometric Voxel Lab Engine
const engine = new ZeroSecond3DEngine(gameRoot, {
  onHudUpdate: renderHud,
  onCutIn: triggerCutInBanner,
  onLevelUpChoices: showChipChoices,
  onWeaponLootPrompt: showWeaponLootPrompt,
  onShopOpen: showShopModal,
  onRunOver: showRunOverModal,
});

// Dedicated Left-Thumb Virtual Joystick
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
  const rect = joyRing.getBoundingClientRect();
  joyCenterX = rect.left + rect.width / 2;
  joyCenterY = rect.top + rect.height / 2;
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
  joyKnob.style.transform = 'translate(0px, 0px)';
  engine.setJoystickVector(0, 0);
};
joystickZone.addEventListener('pointerup', resetJoy);
joystickZone.addEventListener('pointercancel', resetJoy);

// Right-Thumb Action Buttons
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
  engine.triggerSkill1();
});
btnSkill2.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  engine.triggerSkill2();
});
btnEnterPortal.addEventListener('click', () => engine.enterNearbyPortal());

// Auth & Scoped Firestore Subscriptions
watchAuthState((user) => {
  unsubProfile?.();
  unsubLeaderboard?.();
  unsubTactics?.();
  unsubProfile = null;
  unsubLeaderboard = null;
  unsubTactics = null;

  currentUser = user;
  if (!user) {
    currentProfile = null;
    leaderboardRecords = [];
    tacticalLogs = [];
    btnSignIn.classList.remove('hidden');
    authUserPill.classList.add('hidden');
    renderProfileStrip();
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
      renderUpgrades();
    },
    (err) => {
      console.error(err);
      showAuthBanner('無法同步玩家雲端存檔，請重新整理後再試。');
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

document.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.tab-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `tab-${target}`);
    });
  });
});

btnSignIn.addEventListener('click', handleManualSignIn);
btnSignOut.addEventListener('click', async () => {
  await signOutUser();
});

btnStartGame.addEventListener('click', () => {
  soundEngine.init();
  syncHeroVisuals();
  hangarOverlay.classList.add('hidden');
  gameOverModal.classList.add('hidden');
  hudEl.classList.remove('hidden');
  engine.startNewRun(selectedAvatar, currentProfile);
});

btnMute.addEventListener('click', () => {
  const muted = soundEngine.toggleMute();
  btnMute.textContent = muted ? '🔇' : '🔊';
});

btnPause.addEventListener('click', () => {
  engine.setPaused(true);
  pauseModal.classList.remove('hidden');
});

btnResume.addEventListener('click', () => {
  pauseModal.classList.add('hidden');
  engine.setPaused(false);
});

btnAbortRun.addEventListener('click', () => {
  pauseModal.classList.add('hidden');
  engine.abortRun();
});

btnEquipLoot.addEventListener('click', () => {
  lootModal.classList.add('hidden');
  engine.equipPendingWeapon();
});

btnSalvageLoot.addEventListener('click', () => {
  lootModal.classList.add('hidden');
  engine.salvagePendingWeapon();
});

btnRerollShop.addEventListener('click', () => engine.rerollShop());
btnLeaveShop.addEventListener('click', () => {
  shopModal.classList.add('hidden');
  engine.closeShopAndContinue();
});

btnRerollChips.addEventListener('click', () => engine.rerollChipChoices());

btnSaveRun.addEventListener('click', async () => {
  if (!lastRunSummary || lastRunSaved) return;
  btnSaveRun.disabled = true;
  btnSaveRun.textContent = '正在同步雲端存檔...';
  try {
    const res = await saveRunToCloud(lastRunSummary);
    if (!res.user) {
      btnSaveRun.disabled = false;
      btnSaveRun.textContent = `登入 Google 存檔並領取 ◆ ${lastRunSummary.goldEarned}`;
      setGoStatus(res.message || '尚未完成登入，無法寫入雲端存檔。', true, Boolean(res.needsStandaloneBrowser));
      return;
    }
    lastRunSaved = true;
    btnSaveRun.textContent = '✓ 已儲存戰績並入帳金幣';
    setGoStatus(`雲端同步成功！已獲得 ◆ ${lastRunSummary.goldEarned} 金幣並登錄至 ZERO 排行榜。`);
  } catch (err) {
    btnSaveRun.disabled = false;
    btnSaveRun.textContent = '重試雲端存檔';
    setGoStatus(err instanceof Error ? err.message : '雲端存檔失敗，請稍後再試。', true);
  }
});

btnAiAdvice.addEventListener('click', async () => {
  if (!lastRunSummary) return;
  btnAiAdvice.disabled = true;
  btnAiAdvice.textContent = 'AI 分析構築中...';
  try {
    const res = await requestTacticalAdvice(lastRunSummary);
    if (!res.ok || !res.report) {
      btnAiAdvice.disabled = false;
      btnAiAdvice.textContent = 'AI 戰術流派診斷';
      setGoStatus(res.message || '無法取得戰術分析。', true, Boolean(res.needsStandaloneBrowser));
      return;
    }
    goAiTitle.textContent = res.report.buildTitle;
    goAiBadge.textContent = res.report.source === 'gemini' ? 'Gemini AI 診斷' : '戰術核心診斷';
    goAiAdvice.textContent = res.report.advice;
    goAiGoal.textContent = `下局推薦目標：${res.report.nextChipGoal}`;
    goAiPanel.classList.remove('hidden');
    btnAiAdvice.textContent = '✓ 已完成戰術診斷';
  } catch (err) {
    btnAiAdvice.disabled = false;
    btnAiAdvice.textContent = '重試 AI 戰術診斷';
    setGoStatus(err instanceof Error ? err.message : '戰術分析發生錯誤。', true);
  }
});

btnPlayAgain.addEventListener('click', () => {
  gameOverModal.classList.add('hidden');
  hudEl.classList.remove('hidden');
  syncHeroVisuals();
  engine.startNewRun(selectedAvatar, currentProfile);
});

btnBackHangar.addEventListener('click', () => {
  gameOverModal.classList.add('hidden');
  hangarOverlay.classList.remove('hidden');
  renderProfileStrip();
  renderAvatars();
  renderUpgrades();
  renderLeaderboard();
  renderTacticsLogs();
});

renderProfileStrip();
renderAvatars();
syncHeroVisuals();
renderUpgrades();
renderLeaderboard();
renderTacticsLogs();
