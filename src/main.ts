import './styles.css';
import type { User } from 'firebase/auth';
import type { Unsubscribe } from 'firebase/firestore';
import {
  AVATARS,
  META_UPGRADES,
  type AvatarId,
  type PlayerProfile,
  type RunRecord,
  type RunSummary,
  type TacticalLog,
  type TechChipSpec,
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
import { createZeroSecondGame, type GameController } from './game/createGame';
import type { HudSnapshot } from './game/ZeroSecondScene';

// Normalize 127.0.0.1 to localhost upfront for Firebase Auth compatibility
normalizeLocalhostIfNeeded();

// DOM references
const gameRoot = document.getElementById('game-root') as HTMLElement;
const hudEl = document.getElementById('hud') as HTMLElement;
const hangarOverlay = document.getElementById('hangar-overlay') as HTMLElement;
const chipModal = document.getElementById('chip-modal') as HTMLElement;
const pauseModal = document.getElementById('pause-modal') as HTMLElement;
const gameOverModal = document.getElementById('gameover-modal') as HTMLElement;

const hudWave = document.getElementById('hud-wave') as HTMLElement;
const hudHpRow = document.getElementById('hud-hp-row') as HTMLElement;
const hudTimerCard = document.getElementById('hud-timer-card') as HTMLElement;
const hudTimerLabel = document.getElementById('hud-timer-label') as HTMLElement;
const hudTimer = document.getElementById('hud-timer') as HTMLElement;
const hudGold = document.getElementById('hud-gold') as HTMLElement;
const hudKills = document.getElementById('hud-kills') as HTMLElement;
const hudXpFill = document.getElementById('hud-xp-fill') as HTMLElement;
const hudXpText = document.getElementById('hud-xp-text') as HTMLElement;
const hudBanner = document.getElementById('hud-banner') as HTMLElement;

const btnMute = document.getElementById('btn-mute') as HTMLButtonElement;
const btnPause = document.getElementById('btn-pause') as HTMLButtonElement;
const btnDash = document.getElementById('btn-dash') as HTMLButtonElement;
const dashCdText = document.getElementById('dash-cd-text') as HTMLElement;
const btnTimeStop = document.getElementById('btn-timestop') as HTMLButtonElement;
const timeStopRing = document.getElementById('timestop-ring') as unknown as SVGCircleElement;
const timeStopLabel = document.getElementById('timestop-label') as HTMLElement;
const timeStopPct = document.getElementById('timestop-pct') as HTMLElement;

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

// App State
let currentUser: User | null = null;
let currentProfile: PlayerProfile | null = null;
let selectedAvatar: AvatarId = 'chrono';
let leaderboardRecords: RunRecord[] = [];
let tacticalLogs: TacticalLog[] = [];
let lastRunSummary: RunSummary | null = null;
let lastRunSaved = false;

let unsubProfile: Unsubscribe | null = null;
let unsubLeaderboard: Unsubscribe | null = null;
let unsubTactics: Unsubscribe | null = null;

const RING_CIRCUMFERENCE = 2 * Math.PI * 44;

function showAuthBanner(message: string, withStandaloneLink = false): void {
  authAlert.innerHTML = '';
  const textNode = document.createTextNode(message);
  authAlert.appendChild(textNode);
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
  profileBestWaveEl.textContent = `W${currentProfile?.bestWave ?? 1}`;
  profileBestZeroEl.textContent = `${currentProfile?.bestZeroDepth ?? 0} 層`;
}

function renderAvatars(): void {
  avatarGrid.innerHTML = '';
  for (const av of AVATARS) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `avatar-card${selectedAvatar === av.id ? ' selected' : ''}`;
    card.innerHTML = `
      <div class="avatar-top">
        <span class="avatar-name" style="color:${av.accentHex}">${av.name}</span>
        <span class="avatar-role">${av.role}</span>
      </div>
      <p class="avatar-desc">${av.description}</p>
      <div class="avatar-passive">⏳ 時停特性：${av.timeStopPassive}</div>
    `;
    card.addEventListener('click', () => {
      selectedAvatar = av.id;
      renderAvatars();
      if (currentUser) {
        saveSelectedAvatar(av.id).catch((err) => {
          console.error(err);
        });
      }
    });
    avatarGrid.appendChild(card);
  }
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
        ? `強化升級（消耗 ◆ ${cost}）`
        : `登入 Google 並強化（◆ ${cost}）`;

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
    box.innerHTML = '<p>登入 Google 帳號即可查看全球 ZERO 次元排行榜，並同步你的個人最高戰績。</p>';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'auth-btn';
    btn.textContent = '使用 Google 登入查看排行';
    btn.addEventListener('click', handleManualSignIn);
    box.appendChild(btn);
    leaderboardContent.appendChild(box);
    return;
  }

  if (leaderboardRecords.length === 0) {
    leaderboardContent.innerHTML =
      '<div class="empty-state"><p>目前還沒有公開戰績，立刻完成一局並儲存成為 ZERO 次元榜首！</p></div>';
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
        <span class="lb-sub">${av.name} ・ Wave ${rec.wave} ・ ZERO ${rec.zeroDepth} 層 ・ 擊殺 ${rec.kills}</span>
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
    box.innerHTML = '<p>登入 Google 帳號即可瀏覽你的 AI 戰術流派診斷歷史紀錄。</p>';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'auth-btn';
    btn.textContent = '使用 Google 登入查看紀錄';
    btn.addEventListener('click', handleManualSignIn);
    box.appendChild(btn);
    tacticsContent.appendChild(box);
    return;
  }

  if (tacticalLogs.length === 0) {
    tacticsContent.innerHTML =
      '<div class="empty-state"><p>尚未產生戰術報告。完局結算時點擊「AI 戰術流派診斷」即可獲得專屬構築建議！</p></div>';
    return;
  }

  for (const log of tacticalLogs) {
    const av = getAvatarById(log.avatarId);
    const box = document.createElement('div');
    box.className = 'ai-report-box';
    box.innerHTML = `
      <div class="ai-report-head">
        <strong>${escapeHtml(log.buildTitle)}</strong>
        <span class="ai-badge">${av.name}・W${log.wave}・${log.score}分</span>
      </div>
      <p class="ai-report-body">${escapeHtml(log.advice)}</p>
      <div class="ai-report-goal">下局目標：${escapeHtml(log.nextChipGoal)}</div>
    `;
    tacticsContent.appendChild(box);
  }
}

function escapeHtml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function renderHud(hud: HudSnapshot): void {
  hudTimer.textContent = hud.timeRemaining.toFixed(1);
  hudTimerCard.classList.toggle('frozen', hud.timeStopActive);
  hudTimerCard.classList.toggle('danger', !hud.timeStopActive && hud.timeRemaining <= 8.0);
  hudTimerLabel.textContent = hud.timeStopActive ? 'TIME FROZEN' : '剩餘時間';

  hudWave.textContent =
    hud.zeroDepth > 0 ? `ZERO ${hud.zeroDepth} 層・W${hud.wave}` : `WAVE ${hud.wave}`;
  hudWave.classList.toggle('zero-dim', hud.zeroDepth > 0);

  hudGold.textContent = `◆ ${hud.gold}`;
  hudKills.textContent = `✕ ${hud.kills}`;

  // HP + Shield pips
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

  // XP bar
  const xpPct = Math.min(100, Math.round((hud.xp / Math.max(1, hud.xpNeeded)) * 100));
  hudXpFill.style.width = `${xpPct}%`;
  hudXpText.textContent = `LV.${hud.level} ・ ${hud.score.toLocaleString()} PTS`;

  // Time Stop ring
  const pct = Math.max(0, Math.min(100, Math.round(hud.timeStopGauge)));
  const offset = RING_CIRCUMFERENCE * (1 - pct / 100);
  timeStopRing.style.strokeDasharray = String(RING_CIRCUMFERENCE);
  timeStopRing.style.strokeDashoffset = String(offset);
  timeStopPct.textContent = `${pct}%`;
  timeStopLabel.textContent = hud.timeStopActive ? '解除' : '時停';
  btnTimeStop.classList.toggle('active', hud.timeStopActive);

  // Dash cooldown
  btnDash.classList.toggle('cooling', hud.dashCooldownRatio > 0);
  dashCdText.textContent = hud.dashCooldownRatio > 0 ? `${Math.ceil(hud.dashCooldownRatio * 10) / 10}s` : 'READY';

  // Center banner
  if (hud.bannerText) {
    hudBanner.textContent = hud.bannerText;
    hudBanner.classList.remove('hidden');
  } else {
    hudBanner.classList.add('hidden');
  }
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
      game.applyChip(chip.id);
    });
    chipOptionsEl.appendChild(card);
  }
  chipModal.classList.remove('hidden');
}

function showRunOverModal(summary: RunSummary): void {
  lastRunSummary = summary;
  lastRunSaved = false;

  hudEl.classList.add('hidden');
  chipModal.classList.add('hidden');
  pauseModal.classList.add('hidden');
  goAiPanel.classList.add('hidden');
  goStatus.classList.add('hidden');
  goStatus.classList.remove('error');

  goKicker.textContent =
    summary.reason === 'time_up'
      ? 'TIME DEPLETED・零秒歸零'
      : summary.reason === 'defeated'
        ? 'UNIT DISABLED・機體損毀'
        : 'RUN CONCLUDED・提前結算';
  goTitle.textContent =
    summary.zeroDepth > 0
      ? `ZERO 次元第 ${summary.zeroDepth} 層結算`
      : `第 ${summary.wave} 波行動結算`;

  const av = getAvatarById(summary.avatarId);
  goStatsGrid.innerHTML = `
    <div class="go-stat-box"><span>最終積分</span><strong style="color:var(--cyan)">${summary.score.toLocaleString()}</strong></div>
    <div class="go-stat-box"><span>獲得金幣</span><strong style="color:var(--gold)">◆ ${summary.goldEarned}</strong></div>
    <div class="go-stat-box"><span>使用化身 / 波次</span><strong>${av.name}・W${summary.wave}</strong></div>
    <div class="go-stat-box"><span>擊殺 / 時空復活</span><strong>${summary.kills} 殺 / ${summary.timeRevivesUsed} 次</strong></div>
  `;

  goChipsRow.innerHTML = '';
  if (summary.chips.length === 0) {
    goChipsRow.innerHTML = '<span class="chip-pill">尚未裝備技術晶片</span>';
  } else {
    const counts = new Map<string, number>();
    for (const id of summary.chips) {
      counts.set(id, (counts.get(id) || 0) + 1);
    }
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
    link.style.color = '#fde047';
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

// Initialize Phaser Game
const game: GameController = createZeroSecondGame(gameRoot, {
  onHudUpdate: renderHud,
  onLevelUpChoices: showChipChoices,
  onRunOver: showRunOverModal,
});

// Wire Auth State & Scoped Firestore Listeners (NEVER fires unauthenticated Firestore queries)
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
    (err) => {
      console.error(err);
    }
  );

  unsubTactics = subscribeTacticalLogs(
    user.uid,
    (logs) => {
      tacticalLogs = logs;
      renderTacticsLogs();
    },
    (err) => {
      console.error(err);
    }
  );
});

// Tab switching
document.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.tab-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `tab-${target}`);
    });
  });
});

// Event Listeners
btnSignIn.addEventListener('click', handleManualSignIn);
btnSignOut.addEventListener('click', async () => {
  await signOutUser();
});

btnStartGame.addEventListener('click', () => {
  soundEngine.init();
  hangarOverlay.classList.add('hidden');
  gameOverModal.classList.add('hidden');
  hudEl.classList.remove('hidden');
  game.startRun(selectedAvatar, currentProfile);
});

btnTimeStop.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  game.toggleTimeStop();
});

btnDash.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  game.triggerDash();
});

btnMute.addEventListener('click', () => {
  const muted = soundEngine.toggleMute();
  btnMute.textContent = muted ? '🔇' : '🔊';
});

btnPause.addEventListener('click', () => {
  game.setPaused(true);
  pauseModal.classList.remove('hidden');
});

btnResume.addEventListener('click', () => {
  pauseModal.classList.add('hidden');
  game.setPaused(false);
});

btnAbortRun.addEventListener('click', () => {
  pauseModal.classList.add('hidden');
  game.abortRun();
});

btnRerollChips.addEventListener('click', () => {
  game.rerollChips();
});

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
  game.startRun(selectedAvatar, currentProfile);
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

// Initial UI Render
renderProfileStrip();
renderAvatars();
renderUpgrades();
renderLeaderboard();
renderTacticsLogs();
