export type AvatarId = 'chrono' | 'sakura' | 'gilded';

export interface AvatarSpec {
  id: AvatarId;
  name: string;
  englishName: string;
  role: string;
  accentHex: string;
  accentColor: number;
  description: string;
  timeStopPassive: string;
  baseHp: number;
  moveSpeed: number;
  fireRateMs: number;
  baseDamage: number;
  stopDrainPerSec: number;
  attackStyle: 'bolts' | 'slash' | 'dual';
}

export const AVATARS: AvatarSpec[] = [
  {
    id: 'chrono',
    name: '時空行者',
    englishName: 'Chrono Walker',
    role: '控場 / 時停震波',
    accentHex: '#22d3ee',
    accentColor: 0x22d3ee,
    description: '發射高速時空飛刃，攻防均衡且最適合新手掌握時停節奏。',
    timeStopPassive: '時停耗能 -28%，解除時停瞬間引爆大範圍時空震波。',
    baseHp: 5,
    moveSpeed: 265,
    fireRateMs: 280,
    baseDamage: 24,
    stopDrainPerSec: 18,
    attackStyle: 'bolts',
  },
  {
    id: 'sakura',
    name: '緋櫻劍豪',
    englishName: 'Sakura Blademaster',
    role: '近戰 / 出血連斬',
    accentHex: '#fb7185',
    accentColor: 0xfb7185,
    description: '施展廣角緋櫻居合斬，命中附帶可疊層的流血傷害，閃避冷卻極短。',
    timeStopPassive: '時停中斬速加倍並快速疊加流血，解除時停瞬間引爆全層流血！',
    baseHp: 6,
    moveSpeed: 285,
    fireRateMs: 310,
    baseDamage: 32,
    stopDrainPerSec: 24,
    attackStyle: 'slash',
  },
  {
    id: 'gilded',
    name: '鎏金槍手',
    englishName: 'Gilded Gunslinger',
    role: '彈幕 / 刷金暴富',
    accentHex: '#f59e0b',
    accentColor: 0xf59e0b,
    description: '雙持鎏金左輪極速連射，擊殺額外獲得 +40% 金幣，重洗晶片更輕鬆。',
    timeStopPassive: '時停中所有子彈懸停蓄力，解除時停瞬間全數雙倍彈速齊射！',
    baseHp: 4,
    moveSpeed: 270,
    fireRateMs: 185,
    baseDamage: 17,
    stopDrainPerSec: 24,
    attackStyle: 'dual',
  },
];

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
    name: '多重彈道模組',
    icon: '✦',
    rarity: 'epic',
    rarityLabel: '史詩',
    description: '每次攻擊額外增加 +1 道投射物或劍氣。',
  },
  {
    id: 'ricochet_shot',
    name: '彈射稜鏡',
    icon: '⤿',
    rarity: 'rare',
    rarityLabel: '稀有',
    description: '攻擊命中敵人後可自動彈射至附近目標（可疊加彈射次數）。',
  },
  {
    id: 'crimson_bleed',
    name: '緋櫻出血刃',
    icon: '🩸',
    rarity: 'rare',
    rarityLabel: '稀有',
    description: '所有攻擊附帶流血層數，解除時停時造成額外流血爆發。',
  },
  {
    id: 'stop_duration',
    name: '時停電容超頻',
    icon: '⏳',
    rarity: 'epic',
    rarityLabel: '史詩',
    description: '時停能量消耗降低 22%，讓你更從容穿越彈幕。',
  },
  {
    id: 'chrono_recharge',
    name: '獵殺充能核心',
    icon: '⚡',
    rarity: 'common',
    rarityLabel: '一般',
    description: '每次擊殺敵人額外回復 +6% 時停能量。',
  },
  {
    id: 'chrono_nova',
    name: '時空震波引信',
    icon: '💥',
    rarity: 'epic',
    rarityLabel: '史詩',
    description: '解除時停時以自身為中心釋放震波，清除近身彈幕並造成高額傷害。',
  },
  {
    id: 'time_vampire',
    name: '時間掠奪晶片',
    icon: '⌛',
    rarity: 'rare',
    rarityLabel: '稀有',
    description: '所有時間碎片提供的延時效果提升 +30%。',
  },
  {
    id: 'rapid_trigger',
    name: '光速裝填迴路',
    icon: '⏩',
    rarity: 'common',
    rarityLabel: '一般',
    description: '攻擊速度提升 +20%。',
  },
  {
    id: 'crit_overdrive',
    name: '暴擊超載',
    icon: '🎯',
    rarity: 'rare',
    rarityLabel: '稀有',
    description: '暴擊率 +15%、暴擊傷害 +35%。',
  },
  {
    id: 'gold_power',
    name: '黃金火力增幅',
    icon: '◆',
    rarity: 'rare',
    rarityLabel: '稀有',
    description: '金幣收益 +35%，且每持有 50 金幣提升 +6% 攻擊力。',
  },
  {
    id: 'magnet_field',
    name: '重力磁場',
    icon: '🧲',
    rarity: 'common',
    rarityLabel: '一般',
    description: '大幅擴大時間碎片、經驗與金幣的自動吸取範圍。',
  },
  {
    id: 'aegis_shield',
    name: '量子護盾核心',
    icon: '🛡',
    rarity: 'common',
    rarityLabel: '一般',
    description: '立即獲得 2 層量子護盾並回復 1 點生命，抵擋致命彈幕。',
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
    title: '起始時鐘擴容',
    description: '每級讓開局倒數增加 +2.0 秒，容錯與復活餘裕大幅提升。',
    baseCost: 80,
    costStep: 70,
    maxLevel: 10,
    formatBonus: (lv) => `開局 ${(30 + lv * 2).toFixed(1)} 秒`,
  },
  {
    key: 'damageLevel',
    title: '核心武裝增幅',
    description: '每級永久提升全化身基礎攻擊傷害 +12%。',
    baseCost: 90,
    costStep: 80,
    maxLevel: 10,
    formatBonus: (lv) => `傷害 +${lv * 12}%`,
  },
  {
    key: 'stopGaugeLevel',
    title: '時停電容強化',
    description: '每級降低時停耗能 5% 並加快充能速度。',
    baseCost: 100,
    costStep: 85,
    maxLevel: 10,
    formatBonus: (lv) => `時停效率 +${lv * 5}%`,
  },
  {
    key: 'goldBoostLevel',
    title: '次元賞金倍率',
    description: '每級提升局內外金幣獲取 +15%，更快重洗晶片與強化機體。',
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
  reason: 'time_up' | 'defeated' | 'aborted';
}

export interface RunRecord extends Omit<RunSummary, 'reason'> {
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
