import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load Firebase client config to obtain projectId and named Firestore database ID
const firebaseConfigPath = path.join(__dirname, 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8'));

const adminApp = getApps().length
  ? getApps()[0]
  : initializeApp({ projectId: firebaseConfig.projectId });

const adminAuth = getAuth(adminApp);
const adminDb = getFirestore(adminApp, firebaseConfig.firestoreDatabaseId);

const ALLOWED_AVATARS = new Set(['chrono', 'sakura', 'gilded', 'hacker']);

const AVATAR_LABELS = {
  chrono: '時空行者 (Chrono Walker)',
  sakura: '緋櫻武士 (Sakura Samurai)',
  gilded: '鎏金槍手 (Gilded Gunslinger)',
  hacker: '霓虹駭客 (Neon Hacker)',
};

function sanitizeString(value, maxLen) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function clampInt(value, min, max) {
  const num = Number(value);
  if (!Number.isFinite(num)) return min;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function buildDeterministicAdvice({ avatarId, wave, zeroDepth, score, kills, chips, timeRevivesUsed }) {
  const chipSet = new Set(chips);
  let buildTitle = '均衡時空拓荒流';
  let nextChipGoal = '優先湊齊「時停延長 + 擊殺回能」達成高覆蓋率時停循環';

  if (avatarId === 'sakura' || chipSet.has('crimson_bleed') || chipSet.has('wide_slash')) {
    buildTitle = '緋櫻流血爆發流';
    nextChipGoal = '尋找「緋櫻流血 + 暴擊超載 + 時停延伸」，在時停內疊層並於解除瞬間一次結算。';
  } else if (avatarId === 'gilded' || chipSet.has('ricochet_shot') || chipSet.has('multi_shot')) {
    buildTitle = '鎏金懸停彈幕流';
    nextChipGoal = '搭配「多重彈道 + 彈射飛彈 + 賞金火力」，利用時停蓄力齊射清場並滾雪球刷金。';
  } else if (chipSet.has('chrono_nova') || chipSet.has('stop_duration')) {
    buildTitle = '無限時停震波流';
    nextChipGoal = '疊加「時停回能 + 時空震波 + 時間掠奪」，讓每次解除時停都直接收割時間碎片。';
  }

  const tips = [];
  if (wave < 5) {
    tips.push(`本局推進至第 ${wave} 波（擊殺 ${kills} 敵人）。前期建議在彈幕密集時才開啟時停，保留能量對付菁英怪以穩定回收時間碎片。`);
  } else if (zeroDepth > 0) {
    tips.push(`已成功突破 Boss 並踏入 ZERO 次元第 ${zeroDepth} 層（積分 ${score}）！高層彈幕極密集，務必交替使用閃避無敵幀與短時停切入輸出。`);
  } else {
    tips.push(`本局成功挑戰第 ${wave} 波 Boss 門檻！面對次元守門者的螺旋彈幕時，開啟時停直接貼近疊滿時空印記能大幅縮短擊殺時間。`);
  }

  if (timeRevivesUsed > 0) {
    tips.push(`本局觸發了 ${timeRevivesUsed} 次時空逆轉復活，建議回機庫優先升級「起始時間」或局內挑選「護盾核心」降低時間損耗。`);
  } else {
    tips.push('本局走位穩定、未消耗額外復活時間，可更積極利用局內金幣重洗技術晶片，加速核心流派成型。');
  }

  return {
    buildTitle: buildTitle.slice(0, 80),
    advice: tips.join('\n').slice(0, 1200),
    nextChipGoal: nextChipGoal.slice(0, 200),
    source: 'tactical-engine',
  };
}

async function generateTacticalAdvice(payload) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return buildDeterministicAdvice(payload);
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const prompt = [
      '你是手機版時間停止動作 Roguelike 遊戲《零秒行動 ZERO SECOND》的專業戰術顧問。',
      '請根據玩家剛結束的戰局數據，用繁體中文回覆簡潔、具體、高可讀性的流派診斷 JSON。',
      `化身：${AVATAR_LABELS[payload.avatarId]}`,
      `抵達波次：第 ${payload.wave} 波（ZERO 次元層數：${payload.zeroDepth}）`,
      `最終積分：${payload.score}｜擊殺數：${payload.kills}｜收集金幣：${payload.goldEarned}｜時空復活次數：${payload.timeRevivesUsed}`,
      `已取得技術晶片：${payload.chips.length > 0 ? payload.chips.join(', ') : '無'}`,
      '請只輸出合法 JSON 物件，欄位包含：',
      '- buildTitle: 10字以內的流派稱號',
      '- advice: 2~3 句實戰改進建議（總長不超過 180 字）',
      '- nextChipGoal: 下一局優先湊齊的晶片組合目標（不超過 60 字）',
    ].join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        temperature: 0.7,
      },
    });

    const rawText = response.text || '';
    const parsed = JSON.parse(rawText);
    const buildTitle = sanitizeString(parsed.buildTitle, 80);
    const advice = sanitizeString(parsed.advice, 1200);
    const nextChipGoal = sanitizeString(parsed.nextChipGoal, 200);

    if (buildTitle && advice && nextChipGoal) {
      return {
        buildTitle,
        advice,
        nextChipGoal,
        source: 'gemini',
      };
    }
  } catch (err) {
    console.warn('Gemini tactical advice fallback triggered:', err instanceof Error ? err.message : String(err));
  }

  return buildDeterministicAdvice(payload);
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));

// Security headers (COOP allows Google Sign-In popup window to communicate cleanly)
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'vitygame-zero-second' });
});

app.post('/api/ai/tactical-advice', async (req, res) => {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const idToken = authHeader.slice(7).trim();
    if (!idToken || idToken.length > 8192) {
      return res.status(401).json({ error: 'Invalid token' });
    }

    const decoded = await adminAuth.verifyIdToken(idToken);
    const body = req.body || {};

    const avatarId = ALLOWED_AVATARS.has(body.avatarId) ? body.avatarId : 'chrono';
    const wave = clampInt(body.wave, 1, 999);
    const zeroDepth = clampInt(body.zeroDepth, 0, 999);
    const score = clampInt(body.score, 0, 100000000);
    const kills = clampInt(body.kills, 0, 1000000);
    const goldEarned = clampInt(body.goldEarned, 0, 1000000);
    const timeRevivesUsed = clampInt(body.timeRevivesUsed, 0, 50);
    const chips = Array.isArray(body.chips)
      ? body.chips
          .filter((c) => typeof c === 'string')
          .map((c) => c.trim().slice(0, 40))
          .filter(Boolean)
          .slice(0, 16)
      : [];

    const report = await generateTacticalAdvice({
      avatarId,
      wave,
      zeroDepth,
      score,
      kills,
      goldEarned,
      timeRevivesUsed,
      chips,
    });

    const docRef = await adminDb.collection('tacticalLogs').add({
      ownerId: decoded.uid,
      avatarId,
      wave,
      score,
      buildTitle: report.buildTitle,
      advice: report.advice,
      nextChipGoal: report.nextChipGoal,
      source: report.source,
      createdAt: FieldValue.serverTimestamp(),
    });

    return res.json({
      id: docRef.id,
      ...report,
    });
  } catch (err) {
    const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
    if (code.startsWith('auth/')) {
      return res.status(401).json({ error: 'Unauthorized session' });
    }
    console.error('Error generating tactical advice:', err);
    return res.status(500).json({ error: 'Unable to generate tactical advice right now' });
  }
});

// ==================== v8.0 CLOUD META SYNC & DAILY SEED LEADERBOARD ====================
const ALLOWED_SKINS = new Set(['default', 'sweet_cyber', 'mecha_gold', 'crimson_oni', 'starlight_void', 'emerald_matrix']);
const ALLOWED_VFX = new Set(['default', 'golden_dragon', 'galaxy_prism', 'sakura_storm', 'plasma_cyan']);
const ALLOWED_EVOS = new Set([
  'crimson_senbonzakura',
  'golden_starfall',
  'chrono_singularity',
  'root_storm_overdrive',
  'solar_cataclysm',
  'absolute_zero_aegis',
]);
const ALLOWED_BOSSES = new Set(['arbiter', 'onikiri', 'titan', 'omega']);

async function verifyBearerUser(req) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 8192) return null;
  return adminAuth.verifyIdToken(idToken);
}

function sanitizeStringList(val, allowSet, maxLen) {
  if (!Array.isArray(val)) return [];
  const out = [];
  for (const item of val) {
    if (typeof item === 'string' && allowSet.has(item) && !out.includes(item)) {
      out.push(item);
      if (out.length >= maxLen) break;
    }
  }
  return out;
}

function sanitizeTierList(val) {
  if (!Array.isArray(val)) return [];
  const out = [];
  for (const item of val) {
    const n = clampInt(item, 1, 10);
    if (!out.includes(n)) out.push(n);
  }
  return out.slice(0, 10);
}

function sanitizeDateKey(val) {
  if (typeof val !== 'string') return null;
  const s = val.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
}

app.get('/api/meta/state', async (req, res) => {
  try {
    const decoded = await verifyBearerUser(req);
    if (!decoded) return res.status(401).json({ error: 'Authentication required' });
    const snap = await adminDb.collection('playerMetaV8').doc(decoded.uid).get();
    if (!snap.exists) return res.json({ exists: false, meta: null });
    return res.json({ exists: true, meta: snap.data() });
  } catch (err) {
    const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
    if (code.startsWith('auth/')) return res.status(401).json({ error: 'Unauthorized session' });
    console.error('Error loading v8 meta state:', err);
    return res.status(500).json({ error: 'Unable to load meta state' });
  }
});

app.post('/api/meta/state', async (req, res) => {
  try {
    const decoded = await verifyBearerUser(req);
    if (!decoded) return res.status(401).json({ error: 'Authentication required' });
    const b = req.body || {};
    const unlockedSkins = sanitizeStringList(b.unlockedSkins, ALLOWED_SKINS, 12);
    if (!unlockedSkins.includes('default')) unlockedSkins.unshift('default');
    const unlockedVfx = sanitizeStringList(b.unlockedVfx, ALLOWED_VFX, 12);
    if (!unlockedVfx.includes('default')) unlockedVfx.unshift('default');

    const equippedSkin = ALLOWED_SKINS.has(b.equippedSkin) ? b.equippedSkin : 'default';
    const trialSkin = b.trialSkin && ALLOWED_SKINS.has(b.trialSkin) ? b.trialSkin : null;
    const equippedVfx = ALLOWED_VFX.has(b.equippedVfx) ? b.equippedVfx : 'default';

    const payload = {
      ownerId: decoded.uid,
      crystals: clampInt(b.crystals, 0, 1000000),
      trialTickets: clampInt(b.trialTickets, 0, 999),
      vipPrivilege: Boolean(b.vipPrivilege),
      seasonPremium: Boolean(b.seasonPremium),
      seasonXp: clampInt(b.seasonXp, 0, 1000000),
      claimedFreeTiers: sanitizeTierList(b.claimedFreeTiers),
      claimedPremiumTiers: sanitizeTierList(b.claimedPremiumTiers),
      unlockedSkins,
      equippedSkin,
      trialSkin,
      unlockedVfx,
      equippedVfx,
      codexEvolutions: sanitizeStringList(b.codexEvolutions, ALLOWED_EVOS, 12),
      codexBosses: sanitizeStringList(b.codexBosses, ALLOWED_BOSSES, 12),
      dailyLastClearedKey: sanitizeDateKey(b.dailyLastClearedKey),
      dailyBestDateKey: sanitizeDateKey(b.dailyBestDateKey),
      dailyBestScore: clampInt(b.dailyBestScore, 0, 100000000),
      dailySupplyDateKey: sanitizeDateKey(b.dailySupplyDateKey),
      updatedAtMs: Date.now(),
    };

    await adminDb.collection('playerMetaV8').doc(decoded.uid).set(payload);
    return res.json({ ok: true, meta: payload });
  } catch (err) {
    const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
    if (code.startsWith('auth/')) return res.status(401).json({ error: 'Unauthorized session' });
    console.error('Error saving v8 meta state:', err);
    return res.status(500).json({ error: 'Unable to save meta state' });
  }
});

app.get('/api/daily/leaderboard', async (req, res) => {
  try {
    const dateKey = sanitizeDateKey(req.query.date);
    if (!dateKey) return res.status(400).json({ error: 'Invalid date key' });
    const snap = await adminDb.collection('dailyRuns').where('dateKey', '==', dateKey).limit(50).get();
    const entries = snap.docs
      .map((d) => {
        const data = d.data();
        return {
          ownerId: String(data.ownerId || ''),
          playerName: sanitizeString(data.playerName || '零秒特工', 40) || '零秒特工',
          avatarId: ALLOWED_AVATARS.has(data.avatarId) ? data.avatarId : 'chrono',
          score: clampInt(data.score, 0, 100000000),
          zeroDepth: clampInt(data.zeroDepth, 0, 999),
          kills: clampInt(data.kills, 0, 1000000),
          dateKey,
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 20);
    return res.json({ dateKey, entries });
  } catch (err) {
    console.error('Error fetching daily leaderboard:', err);
    return res.status(500).json({ error: 'Unable to load daily leaderboard' });
  }
});

app.post('/api/daily/leaderboard', async (req, res) => {
  try {
    const decoded = await verifyBearerUser(req);
    if (!decoded) return res.status(401).json({ error: 'Authentication required' });
    const b = req.body || {};
    const dateKey = sanitizeDateKey(b.dateKey);
    if (!dateKey) return res.status(400).json({ error: 'Invalid date key' });

    const score = clampInt(b.score, 0, 100000000);
    const zeroDepth = clampInt(b.zeroDepth, 0, 999);
    const kills = clampInt(b.kills, 0, 1000000);
    const avatarId = ALLOWED_AVATARS.has(b.avatarId) ? b.avatarId : 'chrono';
    const playerName = sanitizeString(b.playerName || decoded.name || '零秒特工', 40) || '零秒特工';

    const docId = `${dateKey}_${decoded.uid}`;
    const ref = adminDb.collection('dailyRuns').doc(docId);
    const prevSnap = await ref.get();
    const prevScore = prevSnap.exists ? clampInt(prevSnap.data()?.score, 0, 100000000) : -1;

    if (score >= prevScore) {
      await ref.set({
        ownerId: decoded.uid,
        playerName,
        avatarId,
        score,
        zeroDepth,
        kills,
        dateKey,
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
    return res.json({ ok: true, improved: score >= prevScore, bestScore: Math.max(score, prevScore) });
  } catch (err) {
    const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
    if (code.startsWith('auth/')) return res.status(401).json({ error: 'Unauthorized session' });
    console.error('Error submitting daily run:', err);
    return res.status(500).json({ error: 'Unable to submit daily score' });
  }
});

// Serve hashed static assets with immutable caching, but NEVER cache index.html
const distDir = path.join(__dirname, 'dist');
app.use(
  '/assets',
  express.static(path.join(distDir, 'assets'), {
    maxAge: '365d',
    immutable: true,
  })
);
app.use(
  express.static(distDir, {
    index: false,
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.html')) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
      }
    },
  })
);

app.get('*', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.sendFile(path.join(distDir, 'index.html'));
});

const port = Number(process.env.PORT) || 8080;
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.listen(port, host, () => {
  console.log(`VityGame server running at http://localhost:${port}`);
});
