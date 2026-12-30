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
  type MetaUpgradeKey,
  type PlayerProfile,
  type RunRecord,
  type RunSummary,
  type TacticalLog,
  META_UPGRADES,
  createDefaultProfile,
  getUpgradeCost,
} from './data/gameData';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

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
          selectedAvatar: (['chrono', 'sakura', 'gilded'].includes(d.selectedAvatar)
            ? d.selectedAvatar
            : 'chrono') as AvatarId,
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
            avatarId: (['chrono', 'sakura', 'gilded'].includes(data.avatarId)
              ? data.avatarId
              : 'chrono') as AvatarId,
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
            avatarId: (['chrono', 'sakura', 'gilded'].includes(data.avatarId)
              ? data.avatarId
              : 'chrono') as AvatarId,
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
      selectedAvatar: (['chrono', 'sakura', 'gilded'].includes(prev.selectedAvatar)
        ? prev.selectedAvatar
        : 'chrono') as AvatarId,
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
