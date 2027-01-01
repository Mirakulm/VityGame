import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  addDoc,
  collection,
  query,
  where,
  limit,
  onSnapshot,
  serverTimestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  type AvatarId,
  type DailyLeaderboardEntry,
  type GearItem,
  type GearSlot,
  type MetaUpgradeKey,
  type PlayerMetaV8,
  type PlayerProfile,
  type PlayerVault,
  type RunRecord,
  type RunSummary,
  type TacticalLog,
  META_UPGRADES,
  createDefaultMetaV8,
  createDefaultProfile,
  createDefaultVault,
  getGearAscendCost,
  getUpgradeCost,
  reforgeGearAffixes,
  upgradeGearRarity,
} from './data/gameData';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const VALID_AVATARS: AvatarId[] = ['chrono', 'sakura', 'gilded', 'hacker'];
const GUEST_VAULT_KEY = 'vitygame_v4_guest_vault';
const GUEST_GOLD_KEY = 'vitygame_v4_guest_gold';
const META_V8_KEY = 'vitygame_v8_meta_state';

function sanitizeAvatarId(val: unknown): AvatarId {
  return VALID_AVATARS.includes(val as AvatarId) ? (val as AvatarId) : 'chrono';
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: { providerId?: string | null; email?: string | null }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const u = auth.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: u?.uid,
      email: u?.email,
      emailVerified: u?.emailVerified,
      isAnonymous: u?.isAnonymous,
      tenantId: u?.tenantId,
      providerInfo:
        u?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function normalizeLocalhostIfNeeded(): boolean {
  const standaloneUrl = new URL(window.location.href);
  if (standaloneUrl.hostname === '127.0.0.1') {
    standaloneUrl.hostname = 'localhost';
    window.location.replace(standaloneUrl.toString());
    return true;
  }
  return false;
}

export function getStandaloneUrl(): string {
  const url = new URL(window.location.href);
  if (url.hostname === '127.0.0.1') {
    url.hostname = 'localhost';
  }
  return url.toString();
}

export function isEmbeddedIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export interface AuthActionResult {
  user: User | null;
  needsStandaloneBrowser?: boolean;
  message?: string;
}

export async function signInWithGoogle(): Promise<AuthActionResult> {
  if (normalizeLocalhostIfNeeded()) {
    return { user: null };
  }

  try {
    const provider = new GoogleAuthProvider();
    const result = await signInWithPopup(auth, provider);
    return { user: result.user };
  } catch (err) {
    const code = err && typeof err === 'object' && 'code' in err ? String((err as { code: string }).code) : '';
    const popupFallbackCodes = new Set([
      'auth/popup-blocked',
      'auth/popup-closed-by-user',
      'auth/cancelled-popup-request',
      'auth/unauthorized-domain',
    ]);
    if (isEmbeddedIframe() || popupFallbackCodes.has(code)) {
      return {
        user: null,
        needsStandaloneBrowser: true,
        message:
          code === 'auth/unauthorized-domain'
            ? '目前網域尚未完成授權生效（首次上線約需 60 秒），請稍候重新整理或在瀏覽器開啟。'
            : '瀏覽器攔截了登入視窗，請點擊右側連結在新分頁開啟遊戲完成 Google 登入。',
      };
    }
    return {
      user: null,
      message: err instanceof Error ? err.message : '登入失敗，請稍後再試。',
    };
  }
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export function watchAuthState(callback: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, callback);
}

// ==================== LOCAL GUEST STORAGE FOR ZERO-FRICTION CRYO VAULT ====================
export function loadGuestVault(): PlayerVault {
  try {
    const raw = localStorage.getItem(GUEST_VAULT_KEY);
    if (!raw) return createDefaultVault('guest');
    const parsed = JSON.parse(raw) as Partial<PlayerVault>;
    return {
      ownerId: 'guest',
      npcRescued: Boolean(parsed.npcRescued),
      frozenGear: Array.isArray(parsed.frozenGear) ? parsed.frozenGear.slice(0, 36) : [],
      permanentGear: Array.isArray(parsed.permanentGear) ? parsed.permanentGear.slice(0, 24) : [],
      equippedWeaponId: typeof parsed.equippedWeaponId === 'string' ? parsed.equippedWeaponId : null,
      equippedArmorId: typeof parsed.equippedArmorId === 'string' ? parsed.equippedArmorId : null,
      equippedPetId: typeof parsed.equippedPetId === 'string' ? parsed.equippedPetId : null,
    };
  } catch {
    return createDefaultVault('guest');
  }
}

export function saveGuestVault(vault: PlayerVault): void {
  try {
    localStorage.setItem(GUEST_VAULT_KEY, JSON.stringify(vault));
  } catch {
    // ignore storage quota
  }
}

export function loadGuestGold(): number {
  try {
    const n = Number(localStorage.getItem(GUEST_GOLD_KEY));
    return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
  } catch {
    return 0;
  }
}

export function saveGuestGold(gold: number): void {
  try {
    localStorage.setItem(GUEST_GOLD_KEY, String(Math.max(0, Math.round(gold))));
  } catch {
    // ignore storage quota
  }
}

function safeParseGearList(jsonStr: unknown): GearItem[] {
  if (typeof jsonStr !== 'string') return [];
  try {
    const arr = JSON.parse(jsonStr);
    return Array.isArray(arr) ? (arr as GearItem[]).slice(0, 36) : [];
  } catch {
    return [];
  }
}

function serializeGearSafe(items: GearItem[], maxCount: number): string {
  const list = items.slice(0, maxCount);
  while (list.length > 0) {
    const json = JSON.stringify(list);
    if (json.length <= 23800) return json;
    list.pop();
  }
  return '[]';
}

// ==================== FIRESTORE SUBSCRIPTIONS ====================
export function subscribePlayerProfile(
  uid: string,
  fallbackName: string,
  onData: (profile: PlayerProfile) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const ref = doc(db, 'playerProfiles', uid);
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        const d = snap.data();
        onData({
          ownerId: String(d.ownerId || uid),
          displayName: String(d.displayName || fallbackName).slice(0, 40),
          selectedAvatar: sanitizeAvatarId(d.selectedAvatar),
          totalGold: Number(d.totalGold) || 0,
          bestScore: Number(d.bestScore) || 0,
          bestWave: Number(d.bestWave) || 1,
          bestZeroDepth: Number(d.bestZeroDepth) || 0,
          totalRuns: Number(d.totalRuns) || 0,
          maxTimeLevel: Number(d.maxTimeLevel) || 0,
          damageLevel: Number(d.damageLevel) || 0,
          stopGaugeLevel: Number(d.stopGaugeLevel) || 0,
          goldBoostLevel: Number(d.goldBoostLevel) || 0,
          updatedAt: d.updatedAt,
        });
      } else {
        onData(createDefaultProfile(uid, fallbackName));
      }
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, `playerProfiles/${uid}`);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribePlayerVault(
  uid: string,
  onData: (vault: PlayerVault) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const ref = doc(db, 'playerVaults', uid);
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        const d = snap.data();
        onData({
          ownerId: String(d.ownerId || uid),
          npcRescued: Boolean(d.npcRescued),
          frozenGear: safeParseGearList(d.frozenGearJson),
          permanentGear: safeParseGearList(d.permanentGearJson),
          equippedWeaponId: d.equippedWeaponId ? String(d.equippedWeaponId) : null,
          equippedArmorId: d.equippedArmorId ? String(d.equippedArmorId) : null,
          equippedPetId: d.equippedPetId ? String(d.equippedPetId) : null,
          updatedAt: d.updatedAt,
        });
      } else {
        onData(createDefaultVault(uid));
      }
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, `playerVaults/${uid}`);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function saveVaultState(vault: PlayerVault): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    saveGuestVault({ ...vault, ownerId: 'guest' });
    return;
  }

  const frozenGearJson = serializeGearSafe(vault.frozenGear, 36);
  const permanentGearJson = serializeGearSafe(vault.permanentGear, 24);

  const path = `playerVaults/${user.uid}`;
  const ref = doc(db, 'playerVaults', user.uid);
  try {
    await setDoc(ref, {
      ownerId: user.uid,
      npcRescued: Boolean(vault.npcRescued),
      frozenGearJson,
      permanentGearJson,
      equippedWeaponId: (vault.equippedWeaponId || '').slice(0, 64),
      equippedArmorId: (vault.equippedArmorId || '').slice(0, 64),
      equippedPetId: (vault.equippedPetId || '').slice(0, 64),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function permanentizeFrozenGear(
  vault: PlayerVault,
  itemUid: string,
  availableGold: number
): Promise<{ ok: boolean; message: string; updatedVault?: PlayerVault; newGuestGold?: number }> {
  const idx = vault.frozenGear.findIndex((g) => g.uid === itemUid);
  if (idx === -1) return { ok: false, message: '冷凍倉內找不到此裝備。' };

  const item = vault.frozenGear[idx];
  if (vault.permanentGear.length >= 24) {
    return { ok: false, message: '永久裝備庫已滿（上限 24 件），請先分解舊裝備。' };
  }
  if (availableGold < item.permanentizeCost) {
    return {
      ok: false,
      message: `堡壘金幣不足（需要 ◆ ${item.permanentizeCost}，目前 ◆ ${availableGold}）。`,
    };
  }

  const permItem: GearItem = { ...item, isPermanent: true };
  const nextVault: PlayerVault = {
    ...vault,
    frozenGear: vault.frozenGear.filter((g) => g.uid !== itemUid),
    permanentGear: [permItem, ...vault.permanentGear].slice(0, 24),
    equippedWeaponId: item.slot === 'weapon' ? permItem.uid : vault.equippedWeaponId,
    equippedArmorId: item.slot === 'armor' ? permItem.uid : vault.equippedArmorId,
    equippedPetId: item.slot === 'pet' ? permItem.uid : vault.equippedPetId,
  };

  const user = auth.currentUser;
  if (!user) {
    const newGuestGold = Math.max(0, availableGold - item.permanentizeCost);
    saveGuestGold(newGuestGold);
    saveGuestVault(nextVault);
    return {
      ok: true,
      message: `⚡ 已將【${item.name}】永久化並自動裝備！`,
      updatedVault: nextVault,
      newGuestGold,
    };
  }

  // Deduct gold from Firestore playerProfiles/{uid}
  const profileRef = doc(db, 'playerProfiles', user.uid);
  try {
    const snap = await getDoc(profileRef);
    const prev = snap.exists()
      ? (snap.data() as PlayerProfile)
      : createDefaultProfile(user.uid, user.displayName || '零秒特工');
    const curGold = Number(prev.totalGold) || 0;
    if (curGold < item.permanentizeCost) {
      return { ok: false, message: `雲端堡壘金幣不足（需要 ◆ ${item.permanentizeCost}）。` };
    }
    await setDoc(profileRef, {
      ownerId: user.uid,
      displayName: (prev.displayName || user.displayName || '零秒特工').slice(0, 40),
      selectedAvatar: sanitizeAvatarId(prev.selectedAvatar),
      totalGold: curGold - item.permanentizeCost,
      bestScore: Math.max(0, Number(prev.bestScore) || 0),
      bestWave: Math.max(1, Number(prev.bestWave) || 1),
      bestZeroDepth: Math.max(0, Number(prev.bestZeroDepth) || 0),
      totalRuns: Math.max(0, Number(prev.totalRuns) || 0),
      maxTimeLevel: Math.min(10, Math.max(0, Number(prev.maxTimeLevel) || 0)),
      damageLevel: Math.min(10, Math.max(0, Number(prev.damageLevel) || 0)),
      stopGaugeLevel: Math.min(10, Math.max(0, Number(prev.stopGaugeLevel) || 0)),
      goldBoostLevel: Math.min(10, Math.max(0, Number(prev.goldBoostLevel) || 0)),
      updatedAt: serverTimestamp(),
    });
    await saveVaultState(nextVault);
    return {
      ok: true,
      message: `⚡ 已將【${item.name}】永久化並同步雲端！往後每局自帶出擊！`,
      updatedVault: nextVault,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `playerProfiles/${user.uid}`);
  }
}

export async function toggleEquipPermanentGear(
  vault: PlayerVault,
  slot: GearSlot,
  itemUid: string | null
): Promise<PlayerVault> {
  const nextVault: PlayerVault = { ...vault };
  if (slot === 'weapon') nextVault.equippedWeaponId = nextVault.equippedWeaponId === itemUid ? null : itemUid;
  else if (slot === 'armor') nextVault.equippedArmorId = nextVault.equippedArmorId === itemUid ? null : itemUid;
  else nextVault.equippedPetId = nextVault.equippedPetId === itemUid ? null : itemUid;
  await saveVaultState(nextVault);
  return nextVault;
}

export function subscribeLeaderboard(
  onData: (records: RunRecord[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'runRecords'), where('isPublic', '==', true), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const items: RunRecord[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId || ''),
            playerName: String(data.playerName || '匿名特工'),
            avatarId: sanitizeAvatarId(data.avatarId),
            score: Number(data.score) || 0,
            wave: Number(data.wave) || 1,
            zeroDepth: Number(data.zeroDepth) || 0,
            kills: Number(data.kills) || 0,
            goldEarned: Number(data.goldEarned) || 0,
            timeRevivesUsed: Number(data.timeRevivesUsed) || 0,
            chips: Array.isArray(data.chips) ? data.chips.map(String) : [],
            isPublic: Boolean(data.isPublic),
            createdAt: data.createdAt,
          };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, 15);
      onData(items);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, 'runRecords');
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeTacticalLogs(
  uid: string,
  onData: (logs: TacticalLog[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'tacticalLogs'), where('ownerId', '==', uid), limit(20));
  return onSnapshot(
    q,
    (snap) => {
      const items: TacticalLog[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId || uid),
            avatarId: sanitizeAvatarId(data.avatarId),
            wave: Number(data.wave) || 1,
            score: Number(data.score) || 0,
            buildTitle: String(data.buildTitle || ''),
            advice: String(data.advice || ''),
            nextChipGoal: String(data.nextChipGoal || ''),
            source: (data.source === 'gemini' ? 'gemini' : 'tactical-engine') as
              | 'gemini'
              | 'tactical-engine',
            createdAt: data.createdAt,
          };
        })
        .sort((a, b) => {
          const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          return tb - ta;
        })
        .slice(0, 10);
      onData(items);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, 'tacticalLogs');
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function saveSelectedAvatar(avatarId: AvatarId): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const path = `playerProfiles/${user.uid}`;
  const ref = doc(db, 'playerProfiles', user.uid);
  try {
    const snap = await getDoc(ref);
    const current = snap.exists()
      ? (snap.data() as PlayerProfile)
      : createDefaultProfile(user.uid, user.displayName || '零秒特工');
    await setDoc(ref, {
      ownerId: user.uid,
      displayName: (current.displayName || user.displayName || '零秒特工').slice(0, 40),
      selectedAvatar: avatarId,
      totalGold: Math.max(0, Math.round(Number(current.totalGold) || 0)),
      bestScore: Math.max(0, Math.round(Number(current.bestScore) || 0)),
      bestWave: Math.max(1, Math.round(Number(current.bestWave) || 1)),
      bestZeroDepth: Math.max(0, Math.round(Number(current.bestZeroDepth) || 0)),
      totalRuns: Math.max(0, Math.round(Number(current.totalRuns) || 0)),
      maxTimeLevel: Math.min(10, Math.max(0, Math.round(Number(current.maxTimeLevel) || 0))),
      damageLevel: Math.min(10, Math.max(0, Math.round(Number(current.damageLevel) || 0))),
      stopGaugeLevel: Math.min(10, Math.max(0, Math.round(Number(current.stopGaugeLevel) || 0))),
      goldBoostLevel: Math.min(10, Math.max(0, Math.round(Number(current.goldBoostLevel) || 0))),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveRunToCloud(summary: RunSummary): Promise<AuthActionResult> {
  let user = auth.currentUser;
  if (!user) {
    const signInRes = await signInWithGoogle();
    if (!signInRes.user) {
      return signInRes;
    }
    user = signInRes.user;
  }

  const displayName = (user.displayName || '零秒特工').trim().slice(0, 40);
  const profilePath = `playerProfiles/${user.uid}`;
  const profileRef = doc(db, 'playerProfiles', user.uid);

  try {
    await addDoc(collection(db, 'runRecords'), {
      ownerId: user.uid,
      playerName: displayName,
      avatarId: summary.avatarId,
      score: Math.max(0, Math.min(100000000, Math.round(summary.score))),
      wave: Math.max(1, Math.min(999, Math.round(summary.wave))),
      zeroDepth: Math.max(0, Math.min(999, Math.round(summary.zeroDepth))),
      kills: Math.max(0, Math.min(1000000, Math.round(summary.kills))),
      goldEarned: Math.max(0, Math.min(1000000, Math.round(summary.goldEarned))),
      timeRevivesUsed: Math.max(0, Math.min(50, Math.round(summary.timeRevivesUsed))),
      chips: summary.chips.slice(0, 16),
      isPublic: true,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'runRecords');
  }

  try {
    const snap = await getDoc(profileRef);
    const prev = snap.exists()
      ? (snap.data() as PlayerProfile)
      : createDefaultProfile(user.uid, displayName);

    await setDoc(profileRef, {
      ownerId: user.uid,
      displayName,
      selectedAvatar: summary.avatarId,
      totalGold: Math.min(100000000, Math.max(0, (Number(prev.totalGold) || 0) + Math.round(summary.goldEarned))),
      bestScore: Math.max(Number(prev.bestScore) || 0, Math.round(summary.score)),
      bestWave: Math.max(Number(prev.bestWave) || 1, Math.round(summary.wave)),
      bestZeroDepth: Math.max(Number(prev.bestZeroDepth) || 0, Math.round(summary.zeroDepth)),
      totalRuns: (Number(prev.totalRuns) || 0) + 1,
      maxTimeLevel: Math.min(10, Math.max(0, Number(prev.maxTimeLevel) || 0)),
      damageLevel: Math.min(10, Math.max(0, Number(prev.damageLevel) || 0)),
      stopGaugeLevel: Math.min(10, Math.max(0, Number(prev.stopGaugeLevel) || 0)),
      goldBoostLevel: Math.min(10, Math.max(0, Number(prev.goldBoostLevel) || 0)),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, profilePath);
  }

  return { user };
}

export async function buyMetaUpgrade(
  upgradeKey: MetaUpgradeKey
): Promise<{ ok: boolean; needsStandaloneBrowser?: boolean; message: string }> {
  let user = auth.currentUser;
  if (!user) {
    const signInRes = await signInWithGoogle();
    if (!signInRes.user) {
      return {
        ok: false,
        needsStandaloneBrowser: signInRes.needsStandaloneBrowser,
        message: signInRes.message || '請先完成登入再進行雲端強化。',
      };
    }
    user = signInRes.user;
  }

  const spec = META_UPGRADES.find((u) => u.key === upgradeKey);
  if (!spec) return { ok: false, message: '無效的強化項目' };

  const path = `playerProfiles/${user.uid}`;
  const ref = doc(db, 'playerProfiles', user.uid);
  try {
    const snap = await getDoc(ref);
    const prev = snap.exists()
      ? (snap.data() as PlayerProfile)
      : createDefaultProfile(user.uid, user.displayName || '零秒特工');

    const currentLevel = Number(prev[upgradeKey]) || 0;
    if (currentLevel >= spec.maxLevel) {
      return { ok: false, message: '此項強化已達最高等級！' };
    }

    const cost = getUpgradeCost(spec, currentLevel);
    const currentGold = Number(prev.totalGold) || 0;
    if (currentGold < cost) {
      return { ok: false, message: `金幣不足（需要 ◆ ${cost}，目前僅有 ◆ ${currentGold}）` };
    }

    const updated: PlayerProfile = {
      ownerId: user.uid,
      displayName: (prev.displayName || user.displayName || '零秒特工').slice(0, 40),
      selectedAvatar: sanitizeAvatarId(prev.selectedAvatar),
      totalGold: currentGold - cost,
      bestScore: Math.max(0, Number(prev.bestScore) || 0),
      bestWave: Math.max(1, Number(prev.bestWave) || 1),
      bestZeroDepth: Math.max(0, Number(prev.bestZeroDepth) || 0),
      totalRuns: Math.max(0, Number(prev.totalRuns) || 0),
      maxTimeLevel: Number(prev.maxTimeLevel) || 0,
      damageLevel: Number(prev.damageLevel) || 0,
      stopGaugeLevel: Number(prev.stopGaugeLevel) || 0,
      goldBoostLevel: Number(prev.goldBoostLevel) || 0,
      updatedAt: serverTimestamp(),
    };
    updated[upgradeKey] = currentLevel + 1;

    await setDoc(ref, updated);
    return { ok: true, message: `${spec.title} 已強化至 LV.${currentLevel + 1}！` };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function requestTacticalAdvice(summary: RunSummary): Promise<{
  ok: boolean;
  needsStandaloneBrowser?: boolean;
  message?: string;
  report?: {
    buildTitle: string;
    advice: string;
    nextChipGoal: string;
    source: 'gemini' | 'tactical-engine';
  };
}> {
  let user = auth.currentUser;
  if (!user) {
    const signInRes = await signInWithGoogle();
    if (!signInRes.user) {
      return {
        ok: false,
        needsStandaloneBrowser: signInRes.needsStandaloneBrowser,
        message: signInRes.message || '請先登入 Google 帳號以使用 AI 戰術診斷。',
      };
    }
    user = signInRes.user;
  }

  const idToken = await user.getIdToken();
  const res = await fetch('/api/ai/tactical-advice', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      avatarId: summary.avatarId,
      wave: summary.wave,
      zeroDepth: summary.zeroDepth,
      score: summary.score,
      kills: summary.kills,
      goldEarned: summary.goldEarned,
      timeRevivesUsed: summary.timeRevivesUsed,
      chips: summary.chips,
    }),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    return {
      ok: false,
      message: errBody.error || 'AI 戰術分析暫時無法使用，請稍後再試。',
    };
  }

  const data = await res.json();
  return {
    ok: true,
    report: {
      buildTitle: data.buildTitle,
      advice: data.advice,
      nextChipGoal: data.nextChipGoal,
      source: data.source,
    },
  };
}

// ==================== v8.0 GOLD LEDGER, GEAR FORGE, META SYNC & DAILY LEADERBOARD ====================
export async function adjustPlayerGold(
  delta: number,
  currentGuestGold: number
): Promise<{ ok: boolean; newGold: number; message?: string }> {
  const user = auth.currentUser;
  const rounded = Math.round(delta);
  if (!user) {
    if (rounded < 0 && currentGuestGold < -rounded) {
      return { ok: false, newGold: currentGuestGold, message: `金幣不足（需要 ◆ ${-rounded}）。` };
    }
    const next = Math.max(0, currentGuestGold + rounded);
    saveGuestGold(next);
    return { ok: true, newGold: next };
  }

  const profileRef = doc(db, 'playerProfiles', user.uid);
  try {
    const snap = await getDoc(profileRef);
    const prev = snap.exists()
      ? (snap.data() as PlayerProfile)
      : createDefaultProfile(user.uid, user.displayName || '零秒特工');
    const curGold = Math.max(0, Number(prev.totalGold) || 0);
    if (rounded < 0 && curGold < -rounded) {
      return { ok: false, newGold: curGold, message: `雲端堡壘金幣不足（需要 ◆ ${-rounded}）。` };
    }
    const nextGold = Math.min(100000000, Math.max(0, curGold + rounded));
    await setDoc(profileRef, {
      ownerId: user.uid,
      displayName: (prev.displayName || user.displayName || '零秒特工').slice(0, 40),
      selectedAvatar: sanitizeAvatarId(prev.selectedAvatar),
      totalGold: nextGold,
      bestScore: Math.max(0, Number(prev.bestScore) || 0),
      bestWave: Math.max(1, Number(prev.bestWave) || 1),
      bestZeroDepth: Math.max(0, Number(prev.bestZeroDepth) || 0),
      totalRuns: Math.max(0, Number(prev.totalRuns) || 0),
      maxTimeLevel: Math.min(10, Math.max(0, Number(prev.maxTimeLevel) || 0)),
      damageLevel: Math.min(10, Math.max(0, Number(prev.damageLevel) || 0)),
      stopGaugeLevel: Math.min(10, Math.max(0, Number(prev.stopGaugeLevel) || 0)),
      goldBoostLevel: Math.min(10, Math.max(0, Number(prev.goldBoostLevel) || 0)),
      updatedAt: serverTimestamp(),
    });
    return { ok: true, newGold: nextGold };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `playerProfiles/${user.uid}`);
  }
}

export async function ascendPermanentGear(
  vault: PlayerVault,
  itemUid: string,
  availableGold: number,
  useThreeFusion: boolean
): Promise<{ ok: boolean; message: string; updatedVault?: PlayerVault; newGuestGold?: number }> {
  const target = vault.permanentGear.find((g) => g.uid === itemUid);
  if (!target) return { ok: false, message: '找不到此永久裝備。' };
  const upgraded = upgradeGearRarity(target);
  if (!upgraded) return { ok: false, message: '此裝備已達最高【神話】階級！' };

  let nextPerm = [...vault.permanentGear];
  let newGuestGold: number | undefined;

  if (useThreeFusion) {
    const fodder = nextPerm.filter(
      (g) => g.uid !== target.uid && g.slot === target.slot && g.rarity === target.rarity
    );
    if (fodder.length < 2) {
      return { ok: false, message: '需要額外 2 件同部位且同稀有度的永久裝備才能三合一免費昇階！' };
    }
    const removeIds = new Set([fodder[0].uid, fodder[1].uid]);
    nextPerm = nextPerm
      .filter((g) => !removeIds.has(g.uid))
      .map((g) => (g.uid === target.uid ? { ...upgraded, isPermanent: true } : g));
  } else {
    const cost = getGearAscendCost(target.rarity);
    if (availableGold < cost) {
      return { ok: false, message: `金幣不足（淬煉昇階需要 ◆ ${cost}，目前 ◆ ${availableGold}）。` };
    }
    const goldRes = await adjustPlayerGold(-cost, availableGold);
    if (!goldRes.ok) return { ok: false, message: goldRes.message || '金幣扣除失敗。' };
    if (!auth.currentUser) newGuestGold = goldRes.newGold;
    nextPerm = nextPerm.map((g) => (g.uid === target.uid ? { ...upgraded, isPermanent: true } : g));
  }

  const nextVault: PlayerVault = {
    ...vault,
    permanentGear: nextPerm,
    equippedWeaponId: nextPerm.some((g) => g.uid === vault.equippedWeaponId) ? vault.equippedWeaponId : null,
    equippedArmorId: nextPerm.some((g) => g.uid === vault.equippedArmorId) ? vault.equippedArmorId : null,
    equippedPetId: nextPerm.some((g) => g.uid === vault.equippedPetId) ? vault.equippedPetId : null,
  };
  await saveVaultState(nextVault);
  return {
    ok: true,
    message: `🔥 昇階成功！【${upgraded.name}】戰力飆升至 ${upgraded.powerRating}！`,
    updatedVault: nextVault,
    newGuestGold,
  };
}

export async function reforgePermanentGear(
  vault: PlayerVault,
  itemUid: string,
  lockedAffixIdx: number | null,
  availableGold: number
): Promise<{ ok: boolean; message: string; updatedVault?: PlayerVault; updatedItem?: GearItem; newGuestGold?: number }> {
  const target = vault.permanentGear.find((g) => g.uid === itemUid);
  if (!target) return { ok: false, message: '找不到此永久裝備。' };
  const cost = lockedAffixIdx !== null ? 95 : 55;
  if (availableGold < cost) {
    return { ok: false, message: `洗鍊金幣不足（需要 ◆ ${cost}，目前 ◆ ${availableGold}）。` };
  }
  const goldRes = await adjustPlayerGold(-cost, availableGold);
  if (!goldRes.ok) return { ok: false, message: goldRes.message || '金幣扣除失敗。' };

  const forged: GearItem = { ...reforgeGearAffixes(target, lockedAffixIdx), isPermanent: true };
  const nextVault: PlayerVault = {
    ...vault,
    permanentGear: vault.permanentGear.map((g) => (g.uid === itemUid ? forged : g)),
  };
  await saveVaultState(nextVault);
  return {
    ok: true,
    message: `✨ 詞綴洗鍊完成！${lockedAffixIdx !== null ? '（已保留鎖定詞綴）' : ''}目前戰力 ${forged.powerRating}！`,
    updatedVault: nextVault,
    updatedItem: forged,
    newGuestGold: auth.currentUser ? undefined : goldRes.newGold,
  };
}

export async function salvagePermanentGear(
  vault: PlayerVault,
  itemUid: string,
  availableGold: number
): Promise<{ ok: boolean; message: string; updatedVault?: PlayerVault; newGuestGold?: number }> {
  const target = vault.permanentGear.find((g) => g.uid === itemUid);
  if (!target) return { ok: false, message: '找不到此裝備。' };
  const refund = Math.max(40, Math.round(target.permanentizeCost * 0.45));
  const goldRes = await adjustPlayerGold(refund, availableGold);
  const nextVault: PlayerVault = {
    ...vault,
    permanentGear: vault.permanentGear.filter((g) => g.uid !== itemUid),
    equippedWeaponId: vault.equippedWeaponId === itemUid ? null : vault.equippedWeaponId,
    equippedArmorId: vault.equippedArmorId === itemUid ? null : vault.equippedArmorId,
    equippedPetId: vault.equippedPetId === itemUid ? null : vault.equippedPetId,
  };
  await saveVaultState(nextVault);
  return {
    ok: true,
    message: `♻️ 已分解【${target.name}】，回收堡壘金幣 +◆ ${refund}！`,
    updatedVault: nextVault,
    newGuestGold: auth.currentUser ? undefined : goldRes.newGold,
  };
}

export function loadLocalMetaV8(): PlayerMetaV8 {
  try {
    const raw = localStorage.getItem(META_V8_KEY);
    if (!raw) return createDefaultMetaV8();
    const parsed = JSON.parse(raw) as Partial<PlayerMetaV8>;
    const def = createDefaultMetaV8();
    return {
      ...def,
      ...parsed,
      unlockedSkins: Array.isArray(parsed.unlockedSkins)
        ? Array.from(new Set(['default', ...parsed.unlockedSkins])) as PlayerMetaV8['unlockedSkins']
        : def.unlockedSkins,
      unlockedVfx: Array.isArray(parsed.unlockedVfx)
        ? Array.from(new Set(['default', ...parsed.unlockedVfx])) as PlayerMetaV8['unlockedVfx']
        : def.unlockedVfx,
      claimedFreeTiers: Array.isArray(parsed.claimedFreeTiers) ? parsed.claimedFreeTiers : [],
      claimedPremiumTiers: Array.isArray(parsed.claimedPremiumTiers) ? parsed.claimedPremiumTiers : [],
      codexEvolutions: Array.isArray(parsed.codexEvolutions) ? parsed.codexEvolutions : [],
      codexBosses: Array.isArray(parsed.codexBosses) ? parsed.codexBosses : [],
    };
  } catch {
    return createDefaultMetaV8();
  }
}

export function saveLocalMetaV8(meta: PlayerMetaV8): void {
  try {
    localStorage.setItem(META_V8_KEY, JSON.stringify({ ...meta, updatedAtMs: Date.now() }));
  } catch {
    // ignore storage quota
  }
}

export async function syncCloudMetaV8(localMeta: PlayerMetaV8): Promise<PlayerMetaV8> {
  const user = auth.currentUser;
  if (!user) return localMeta;
  try {
    const idToken = await user.getIdToken();
    const res = await fetch('/api/meta/state', {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (!res.ok) return localMeta;
    const data = await res.json();
    if (!data.exists || !data.meta) {
      await saveCloudMetaV8(localMeta);
      return localMeta;
    }
    const c = data.meta as Partial<PlayerMetaV8>;
    const merged: PlayerMetaV8 = {
      ...localMeta,
      ...c,
      crystals: Math.max(localMeta.crystals, Number(c.crystals) || 0),
      trialTickets: Math.max(localMeta.trialTickets, Number(c.trialTickets) || 0),
      vipPrivilege: Boolean(localMeta.vipPrivilege || c.vipPrivilege),
      seasonPremium: Boolean(localMeta.seasonPremium || c.seasonPremium),
      seasonXp: Math.max(localMeta.seasonXp, Number(c.seasonXp) || 0),
      claimedFreeTiers: Array.from(new Set([...(localMeta.claimedFreeTiers || []), ...(c.claimedFreeTiers || [])])),
      claimedPremiumTiers: Array.from(new Set([...(localMeta.claimedPremiumTiers || []), ...(c.claimedPremiumTiers || [])])),
      unlockedSkins: Array.from(new Set(['default', ...(localMeta.unlockedSkins || []), ...(c.unlockedSkins || [])])) as PlayerMetaV8['unlockedSkins'],
      unlockedVfx: Array.from(new Set(['default', ...(localMeta.unlockedVfx || []), ...(c.unlockedVfx || [])])) as PlayerMetaV8['unlockedVfx'],
      codexEvolutions: Array.from(new Set([...(localMeta.codexEvolutions || []), ...(c.codexEvolutions || [])])),
      codexBosses: Array.from(new Set([...(localMeta.codexBosses || []), ...(c.codexBosses || [])])),
      dailyBestScore:
        localMeta.dailyBestDateKey === c.dailyBestDateKey
          ? Math.max(localMeta.dailyBestScore, Number(c.dailyBestScore) || 0)
          : (c.dailyBestDateKey || '') >= (localMeta.dailyBestDateKey || '')
            ? Number(c.dailyBestScore) || 0
            : localMeta.dailyBestScore,
      updatedAtMs: Date.now(),
    };
    saveLocalMetaV8(merged);
    await saveCloudMetaV8(merged);
    return merged;
  } catch {
    return localMeta;
  }
}

export async function saveCloudMetaV8(meta: PlayerMetaV8): Promise<void> {
  saveLocalMetaV8(meta);
  const user = auth.currentUser;
  if (!user) return;
  try {
    const idToken = await user.getIdToken();
    await fetch('/api/meta/state', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(meta),
    });
  } catch {
    // non-fatal background sync
  }
}

export async function fetchDailyLeaderboard(dateKey: string): Promise<DailyLeaderboardEntry[]> {
  try {
    const res = await fetch(`/api/daily/leaderboard?date=${encodeURIComponent(dateKey)}`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data.entries) ? (data.entries as DailyLeaderboardEntry[]) : [];
  } catch {
    return [];
  }
}

export async function submitDailyScore(
  dateKey: string,
  avatarId: AvatarId,
  score: number,
  zeroDepth: number,
  kills: number
): Promise<{ ok: boolean }> {
  const user = auth.currentUser;
  if (!user) return { ok: false };
  try {
    const idToken = await user.getIdToken();
    const res = await fetch('/api/daily/leaderboard', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        dateKey,
        avatarId,
        score,
        zeroDepth,
        kills,
        playerName: user.displayName || '零秒特工',
      }),
    });
    return { ok: res.ok };
  } catch {
    return { ok: false };
  }
}
