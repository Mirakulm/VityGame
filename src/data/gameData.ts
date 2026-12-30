export type AvatarId = 'chrono' | 'sakura' | 'gilded';

export type WeaponId =
  | 'chrono_twinblade'
  | 'sakura_katana'
  | 'gilded_pistols'
  | 'breaker_greatsword'
  | 'quantum_railgun'
  | 'frost_drones';

export type LootRarity = 'common' | 'rare' | 'epic' | 'legendary';
export type RoomType = 'combat' | 'weapon' | 'chip' | 'elite' | 'shop' | 'boss';

export interface SkillSpec {
  id: string;
  name: string;
  shortName: string;
  icon: string;
  cooldownSec: number;
  description: string;
}

export interface AvatarSpec {
  id: AvatarId;
  name: string;
  englishName: string;
  role: string;
  accentHex: string;
  accentColor: number;
  portraitUrl: string;
  cardUrl: string;
  cutInTimeStopQuote: string;
  cutInSkill2Quote: string;
  starterWeapon: WeaponId;
  description: string;
  timeStopPassive: string;
  baseHp: number;
  moveSpeed: number;
  stopDrainPerSec: number;
  skill1: SkillSpec;
  skill2: SkillSpec;
}

export interface WeaponBaseSpec {
  id: WeaponId;
  name: string;
  category: 'melee' | 'ranged' | 'drone';
  icon: string;
  baseDamage: number;
  attackCooldownMs: number;
  range: number;
  arcRad: number;
  color: number;
  description: string;
}

export interface WeaponAffix {
  label: string;
  damagePct?: number;
  critPct?: number;
  attackSpeedPct?: number;
  bleedBonus?: number;
  timeStopBonusPct?: number;
  goldBonusPct?: number;
  timeDropPct?: number;
}

export interface WeaponInstance {
  uid: string;
  weaponId: WeaponId;
  name: string;
  rarity: LootRarity;
  rarityLabel: string;
  rarityColorHex: string;
  rarityColorNum: number;
  powerRating: number;
  damage: number;
  attackCooldownMs: number;
  affixes: WeaponAffix[];
}

export const RARITY_META: Record<
  LootRarity,
  { label: string; hex: string; num: number; dmgMult: number; affixCount: number }
> = {
  common: { label: '一般', hex: '#cbd5e1', num: 0xcbd5e1, dmgMult: 1.0, affixCount: 0 },
  rare: { label: '稀有', hex: '#38bdf8', num: 0x38bdf8, dmgMult: 1.24, affixCount: 1 },
  epic: { label: '史詩', hex: '#e879f9', num: 0xe879f9, dmgMult: 1.54, affixCount: 2 },
  legendary: { label: '傳說', hex: '#facc15', num: 0xfacc15, dmgMult: 1.95, affixCount: 3 },
};

export const WEAPONS: Record<WeaponId, WeaponBaseSpec> = {
  chrono_twinblade: {
    id: 'chrono_twinblade',
    name: '時空雙刃',
    category: 'melee',
    icon: '⚔️',
    baseDamage: 32,
    attackCooldownMs: 300,
    range: 4.1,
    arcRad: 2.3,
    color: 0x22d3ee,
    description: '高速雙刃連斬並釋放寬幅時空斬光，攻守最均衡。',
  },
  sakura_katana: {
    id: 'sakura_katana',
    name: '緋櫻太刀',
    category: 'melee',
    icon: '🌸',
    baseDamage: 40,
    attackCooldownMs: 340,
    range: 4.8,
    arcRad: 2.95,
    color: 0xf472b6,
    description: '超大粉紅炎光居合橫掃，每一擊疊加流血，時停爆發驚人。',
  },
  gilded_pistols: {
    id: 'gilded_pistols',
    name: '鎏金雙槍',
    category: 'ranged',
    icon: '🔫',
    baseDamage: 24,
    attackCooldownMs: 205,
    range: 9.6,
    arcRad: 0.4,
    color: 0xfacc15,
    description: '高速雙槍連發，時停中金彈懸停蓄力並於解除瞬間齊射爆裂。',
  },
  breaker_greatsword: {
    id: 'breaker_greatsword',
    name: '破界重劍',
    category: 'melee',
    icon: '🗡️',
    baseDamage: 62,
    attackCooldownMs: 500,
    range: 5.2,
    arcRad: 2.65,
    color: 0xf97316,
    description: '重型橘炎大劈斬，強力擊退與超長打擊頓幀，專破重甲。',
  },
  quantum_railgun: {
    id: 'quantum_railgun',
    name: '量子磁軌砲',
    category: 'ranged',
    icon: '⚡',
    baseDamage: 48,
    attackCooldownMs: 440,
    range: 13.0,
    arcRad: 0.2,
    color: 0x38bdf8,
    description: '貫穿整排機甲的瞬發高能雷射光束，直線破房神兵。',
  },
  frost_drones: {
    id: 'frost_drones',
    name: '霜月浮游機',
    category: 'drone',
    icon: '🛸',
    baseDamage: 26,
    attackCooldownMs: 250,
    range: 9.0,
    arcRad: 6.28,
    color: 0xa78bfa,
    description: '3 台環繞機體的體素浮游機同步鎖敵齊射，走位極度靈活。',
  },
};

const AFFIX_POOL: WeaponAffix[] = [
  { label: '攻擊力 +16%', damagePct: 0.16 },
  { label: '暴擊率 +14%', critPct: 0.14 },
  { label: '攻擊速度 +18%', attackSpeedPct: 0.18 },
  { label: '流血疊層 +2', bleedBonus: 2 },
  { label: '時停爆發 +28%', timeStopBonusPct: 0.28 },
  { label: '賞金掉落 +30%', goldBonusPct: 0.3 },
  { label: '時間碎片 +25%', timeDropPct: 0.25 },
];

export function rollWeaponLoot(
  preferredId: WeaponId | null,
  roomNumber: number,
  zeroDepth: number,
  guaranteedMinRarity?: LootRarity
): WeaponInstance {
  const allIds = Object.keys(WEAPONS) as WeaponId[];
  const weaponId = preferredId || allIds[Math.floor(Math.random() * allIds.length)];
  const base = WEAPONS[weaponId];

  const order: LootRarity[] = ['common', 'rare', 'epic', 'legendary'];
  const minIdx = guaranteedMinRarity ? order.indexOf(guaranteedMinRarity) : 0;
  const luck = roomNumber * 0.045 + zeroDepth * 0.15;
  const r = Math.random();
  let rarityIdx = 0;
  if (r < 0.08 + luck * 0.45) rarityIdx = 3;
  else if (r < 0.28 + luck * 0.7) rarityIdx = 2;
  else if (r < 0.65 + luck * 0.5) rarityIdx = 1;
  rarityIdx = Math.max(minIdx, Math.min(3, rarityIdx));

  const rarity = order[rarityIdx];
  const rMeta = RARITY_META[rarity];
  const floorScale = 1 + (roomNumber - 1) * 0.09 + zeroDepth * 0.25;

  const shuffledAffixes = [...AFFIX_POOL].sort(() => Math.random() - 0.5);
  const affixes = shuffledAffixes.slice(0, rMeta.affixCount);
  const dmgAffixBonus = affixes.reduce((s, a) => s + (a.damagePct || 0), 0);
  const spdAffixBonus = affixes.reduce((s, a) => s + (a.attackSpeedPct || 0), 0);

  const damage = Math.round(base.baseDamage * rMeta.dmgMult * floorScale * (1 + dmgAffixBonus));
  const attackCooldownMs = Math.max(115, Math.round(base.attackCooldownMs / (1 + spdAffixBonus)));
  const powerRating = Math.round(damage * (1000 / attackCooldownMs) * (1 + rarityIdx * 0.22));

  return {
    uid: `wpn_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    weaponId,
    name: `${rMeta.label}・${base.name}`,
    rarity,
    rarityLabel: rMeta.label,
    rarityColorHex: rMeta.hex,
    rarityColorNum: rMeta.num,
    powerRating,
    damage,
    attackCooldownMs,
    affixes,
  };
}

export const AVATARS: AvatarSpec[] = [
  {
    id: 'chrono',
    name: '時空行者',
    englishName: 'Chrono Walker',
    role: '控場 / 裂空閃斬',
    accentHex: '#22d3ee',
    accentColor: 0x22d3ee,
    portraitUrl: '/art/hero_chrono.png',
    cardUrl: '/art/card_chrono.jpg',
    cutInTimeStopQuote: '「零秒領域展開——時間，就此定格！」',
    cutInSkill2Quote: '「重力塌縮！全都歸於零吧！」',
    starterWeapon: 'chrono_twinblade',
    description: '駕馭黃金時輪與光刃的時空操縱者，擅長以時停定格敵群並引爆廣域重力塌縮。',
    timeStopPassive: '時停耗能 -26%，解除瞬間引爆廣域「時空崩解」震波。',
    baseHp: 5,
    moveSpeed: 7.5,
    stopDrainPerSec: 17,
    skill1: {
      id: 'chrono_blink',
      name: '裂空閃斬',
      shortName: '閃斬',
      icon: '⚡',
      cooldownSec: 3.6,
      description: '高速穿刺突進撕裂路徑機甲，疊加 2 層時空印記。',
    },
    skill2: {
      id: 'chrono_domain',
      name: '重力塌縮',
      shortName: '塌縮',
      icon: '🌀',
      cooldownSec: 7.2,
      description: '引爆大範圍時空重力場，牽引敵群並清除周圍紅區威脅。',
    },
  },
  {
    id: 'sakura',
    name: '緋櫻劍豪',
    englishName: 'Sakura Blademaster',
    role: '居合 / 櫻花瞬斬',
    accentHex: '#f472b6',
    accentColor: 0xf472b6,
    portraitUrl: '/art/hero_sakura.png',
    cardUrl: '/art/card_sakura.jpg',
    cutInTimeStopQuote: '「在花瓣落下之前，勝負已定！」',
    cutInSkill2Quote: '「奧義・千櫻亂舞！一刀兩斷！」',
    starterWeapon: 'sakura_katana',
    description: '揮舞霓虹緋櫻太刀的極速劍豪，超高斬擊範圍與流血疊層，一閃清場最爽快。',
    timeStopPassive: '時停中斬速飆升，解除瞬間一次引爆全場流血層數！',
    baseHp: 6,
    moveSpeed: 8.1,
    stopDrainPerSec: 22,
    skill1: {
      id: 'sakura_iaido',
      name: '緋櫻居合',
      shortName: '居合',
      icon: '🌸',
      cooldownSec: 3.0,
      description: '拔刀極速穿刺斬擊，對沿途敵人暴擊並附加 4 層流血。',
    },
    skill2: {
      id: 'sakura_tempest',
      name: '千櫻亂舞',
      shortName: '亂舞',
      icon: '⚔️',
      cooldownSec: 6.8,
      description: '360° 連續多段櫻花劍風暴，瞬間橫掃整間實驗室敵群！',
    },
  },
  {
    id: 'gilded',
    name: '鎏金槍手',
    englishName: 'Gilded Gunslinger',
    role: '懸停彈幕 / 軌道砲擊',
    accentHex: '#facc15',
    accentColor: 0xfacc15,
    portraitUrl: '/art/hero_gilded.png',
    cardUrl: '/art/card_gilded.jpg',
    cutInTimeStopQuote: '「子彈先停在半空——好戲現在才開始！」',
    cutInSkill2Quote: '「軌道賞金砲鎖定！全彈轟炸！」',
    starterWeapon: 'gilded_pistols',
    description: '雙持鎏金重槍與軌道砲支援的賞金獵人，刷金倍率高，商店掃貨與彈幕爆發兼具。',
    timeStopPassive: '時停中發射的金彈全數懸停半空，解除瞬間雙倍速齊射！',
    baseHp: 4,
    moveSpeed: 7.6,
    stopDrainPerSec: 22,
    skill1: {
      id: 'gilded_fanfire',
      name: '鎏金扇射',
      shortName: '扇射',
      icon: '🔥',
      cooldownSec: 3.2,
      description: '傾瀉 7 發貫穿金彈（時停期間化作懸停彈牆蓄力爆發）。',
    },
    skill2: {
      id: 'gilded_orbital',
      name: '軌道賞金砲',
      shortName: '軌道砲',
      icon: '☄️',
      cooldownSec: 7.4,
      description: '召喚 5 道天降黃金雷射柱精準轟炸敵群，擊殺噴發雙倍金幣！',
    },
  },
];

export interface RoomMeta {
  type: RoomType;
  title: string;
  subtitle: string;
  icon: string;
  colorHex: string;
  colorNum: number;
  ledText: string;
}

export const ROOM_META: Record<RoomType, RoomMeta> = {
  combat: {
    type: 'combat',
    title: '實驗室前哨',
    subtitle: '殲滅失控機甲奪取時間',
    icon: '⚔️',
    colorHex: '#22d3ee',
    colorNum: 0x22d3ee,
    ledText: 'SECTOR',
  },
  weapon: {
    type: 'weapon',
    title: '軍械武器庫',
    subtitle: '通關必掉高階實體武器',
    icon: '🗡️',
    colorHex: '#facc15',
    colorNum: 0xfacc15,
    ledText: 'ARMORY',
  },
  chip: {
    type: 'chip',
    title: '晶片實驗室',
    subtitle: '通關免費選擇技術晶片',
    icon: '⚡',
    colorHex: '#38bdf8',
    colorNum: 0x38bdf8,
    ledText: 'CHIPS',
  },
  elite: {
    type: 'elite',
    title: '菁英時空室',
    subtitle: '重甲菁英・大量時間獎勵',
    icon: '⏳',
    colorHex: '#e879f9',
    colorNum: 0xe879f9,
    ledText: 'ELITE',
  },
  shop: {
    type: 'shop',
    title: '艾昂補給站',
    subtitle: '安全暫停倒數・購買裝備',
    icon: '🛒',
    colorHex: '#34d399',
    colorNum: 0x34d399,
    ledText: 'SHOP',
  },
  boss: {
    type: 'boss',
    title: 'BOSS 審判間',
    subtitle: '擊破守門者進入 ZERO 次元',
    icon: '💀',
    colorHex: '#fb7185',
    colorNum: 0xfb7185,
    ledText: 'BOSS',
  },
};

export type ChipRarity = 'common' | 'rare' | 'epic';

export interface TechChipSpec {
  id: string;
  name: string;
  icon: string;
  rarity: ChipRarity;
  rarityLabel: string;
  description: string;
}

export const TECH_CHIPS: TechChipSpec[] = [
  {
    id: 'multi_shot',
    name: '多重斬擊模組',
    icon: '✦',
    rarity: 'epic',
    rarityLabel: '史詩',
    description: '普攻額外追加刀氣波或額外彈道，清房效率大幅躍升。',
  },
  {
    id: 'ricochet_shot',
    name: '連鎖躍遷稜鏡',
    icon: '⤿',
    rarity: 'rare',
    rarityLabel: '稀有',
    description: '攻擊與技能命中後引發連鎖電弧跳躍至鄰近機甲。',
  },
  {
    id: 'crimson_bleed',
    name: '緋櫻出血刃',
    icon: '🩸',
    rarity: 'rare',
    rarityLabel: '稀有',
    description: '所有攻擊附帶流血疊層，解除時停瞬間引爆高額流血傷害。',
  },
  {
    id: 'stop_duration',
    name: '時停電容超頻',
    icon: '⏳',
    rarity: 'epic',
    rarityLabel: '史詩',
    description: '時停能量消耗降低 24%，讓你有更充裕時間連放主動技。',
  },
  {
    id: 'chrono_recharge',
    name: '獵殺充能核心',
    icon: '⚡',
    rarity: 'common',
    rarityLabel: '一般',
    description: '每次擊碎敵人回復 +9% 時停能量，幾乎每間房都能開時停。',
  },
  {
    id: 'chrono_nova',
    name: '時空震波引信',
    icon: '💥',
    rarity: 'epic',
    rarityLabel: '史詩',
    description: '解除時停時引爆大範圍 3D 衝擊波，擊飛敵群並清空威脅。',
  },
  {
    id: 'time_vampire',
    name: '時間掠奪晶片',
    icon: '⌛',
    rarity: 'rare',
    rarityLabel: '稀有',
    description: '清房獎勵與敵人掉落的時間延長效果提升 +30%。',
  },
  {
    id: 'rapid_trigger',
    name: '光速冷卻迴路',
    icon: '⏩',
    rarity: 'common',
    rarityLabel: '一般',
    description: '普攻速度 +18%，且雙主動技能冷卻時間縮短 18%。',
  },
  {
    id: 'crit_overdrive',
    name: '暴擊超載',
    icon: '🎯',
    rarity: 'rare',
    rarityLabel: '稀有',
    description: '暴擊率 +16%、暴擊傷害 +40%，刀刀爆發金黃大字。',
  },
  {
    id: 'gold_power',
    name: '黃金火力增幅',
    icon: '◆',
    rarity: 'rare',
    rarityLabel: '稀有',
    description: '金幣獲取 +35%，且每持有 50 金幣額外提升 +7% 全傷害。',
  },
  {
    id: 'magnet_field',
    name: '重力吸收磁場',
    icon: '🧲',
    rarity: 'common',
    rarityLabel: '一般',
    description: '全房自動高速吸附時間碎片、經驗核心與金幣。',
  },
  {
    id: 'aegis_shield',
    name: '量子護盾核心',
    icon: '🛡',
    rarity: 'common',
    rarityLabel: '一般',
    description: '立即獲得 2 層量子護盾並回復 2 點生命值。',
  },
];

export type MetaUpgradeKey =
  | 'maxTimeLevel'
  | 'damageLevel'
  | 'stopGaugeLevel'
  | 'goldBoostLevel';

export interface MetaUpgradeSpec {
  key: MetaUpgradeKey;
  title: string;
  description: string;
  baseCost: number;
  costStep: number;
  maxLevel: number;
  formatBonus: (level: number) => string;
}

export const META_UPGRADES: MetaUpgradeSpec[] = [
  {
    key: 'maxTimeLevel',
    title: '時光機起始擴容',
    description: '每級讓穿越回過去的初始倒數增加 +2.0 秒。',
    baseCost: 80,
    costStep: 70,
    maxLevel: 10,
    formatBonus: (lv) => `開局 ${(30 + lv * 2).toFixed(1)} 秒`,
  },
  {
    key: 'damageLevel',
    title: '堡壘武裝強化',
    description: '每級永久提升所有武器與主動技能基礎傷害 +12%。',
    baseCost: 90,
    costStep: 80,
    maxLevel: 10,
    formatBonus: (lv) => `全傷害 +${lv * 12}%`,
  },
  {
    key: 'stopGaugeLevel',
    title: '時停核心擴容',
    description: '每級降低時停耗能 5% 並提升充能回復速率。',
    baseCost: 100,
    costStep: 85,
    maxLevel: 10,
    formatBonus: (lv) => `時停效率 +${lv * 5}%`,
  },
  {
    key: 'goldBoostLevel',
    title: '次元賞金倍率',
    description: '每級提升房間與商店金幣獲取 +15%，加速刷裝成型。',
    baseCost: 75,
    costStep: 65,
    maxLevel: 10,
    formatBonus: (lv) => `金幣 +${lv * 15}%`,
  },
];

export interface PlayerProfile {
  ownerId: string;
  displayName: string;
  selectedAvatar: AvatarId;
  totalGold: number;
  bestScore: number;
  bestWave: number;
  bestZeroDepth: number;
  totalRuns: number;
  maxTimeLevel: number;
  damageLevel: number;
  stopGaugeLevel: number;
  goldBoostLevel: number;
  updatedAt?: unknown;
}

export interface RunSummary {
  avatarId: AvatarId;
  score: number;
  wave: number;
  zeroDepth: number;
  kills: number;
  goldEarned: number;
  timeRevivesUsed: number;
  chips: string[];
  finalWeaponName?: string;
  reason: 'time_up' | 'defeated' | 'aborted';
}

export interface RunRecord extends Omit<RunSummary, 'reason' | 'finalWeaponName'> {
  id: string;
  ownerId: string;
  playerName: string;
  isPublic: boolean;
  createdAt?: unknown;
}

export interface TacticalLog {
  id: string;
  ownerId: string;
  avatarId: AvatarId;
  wave: number;
  score: number;
  buildTitle: string;
  advice: string;
  nextChipGoal: string;
  source: 'gemini' | 'tactical-engine';
  createdAt?: unknown;
}

export function getAvatarById(id: AvatarId): AvatarSpec {
  return AVATARS.find((a) => a.id === id) || AVATARS[0];
}

export function getChipById(id: string): TechChipSpec | undefined {
  return TECH_CHIPS.find((c) => c.id === id);
}

export function getUpgradeCost(spec: MetaUpgradeSpec, currentLevel: number): number {
  return spec.baseCost + currentLevel * spec.costStep;
}

export function createDefaultProfile(uid: string, displayName: string): PlayerProfile {
  return {
    ownerId: uid,
    displayName: displayName.slice(0, 40) || '零秒特工',
    selectedAvatar: 'chrono',
    totalGold: 0,
    bestScore: 0,
    bestWave: 1,
    bestZeroDepth: 0,
    totalRuns: 0,
    maxTimeLevel: 0,
    damageLevel: 0,
    stopGaugeLevel: 0,
    goldBoostLevel: 0,
  };
}
