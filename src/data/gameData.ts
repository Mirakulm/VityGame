export type AvatarId = 'chrono' | 'sakura' | 'gilded' | 'hacker';

export type GearSlot = 'weapon' | 'armor' | 'pet';

export type WeaponId =
  | 'chrono_twinblade'
  | 'sakura_katana'
  | 'gilded_pistols'
  | 'cyber_whip'
  | 'breaker_greatsword'
  | 'quantum_railgun'
  | 'frost_drones';

export type ArmorId = 'aegis_plate' | 'chrono_cloak' | 'lucky_jacket' | 'berserk_vest';
export type PetId = 'turret_drone' | 'magnet_cat' | 'bounty_bot' | 'chrono_owl';

export type LootRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';
export type ZoneId = 'center' | 'west' | 'north' | 'east' | 'boss';

export type BiomeId = 'cryo_lab' | 'crimson_reactor' | 'neon_shrine' | 'golden_vault' | 'void_rift';

export type BossArchetypeId = 'arbiter' | 'onikiri' | 'titan' | 'omega';

export type EnemyKind =
  | 'striker'
  | 'crusher'
  | 'sniper'
  | 'carrier'
  | 'goldbot'
  | 'vanguard'
  | 'assassin'
  | 'prism'
  | 'leech'
  | 'splitter'
  | 'boss';

export interface BiomeSpec {
  id: BiomeId;
  name: string;
  shortName: string;
  bgHex: number;
  fogHex: number;
  hemiSky: number;
  hemiGround: number;
  accentHex: string;
  accentNum: number;
  floorBase: string;
  floorTile: string;
  floorSeam: string;
  floorBolt: string;
  wallMain: string;
  wallTrim: string;
  emberColor: number;
}

export interface BossSpec {
  id: BossArchetypeId;
  name: string;
  title: string;
  accentHex: string;
  accentNum: number;
  speed: number;
  hpMult: number;
  mechanicHint: string;
}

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
  classMechanicName: string;
  classMechanicDesc: string;
  classGaugeLabel: string;
  classGaugeMax: number;
  unfreezeSkillName: string;
  unfreezeSkillDesc: string;
  cutInQuote: string;
  starterWeapon: WeaponId;
  description: string;
  luckBonus: number;
  goldMult: number;
  baseGuard: number;
  moveSpeed: number;
  stopDrainPerSec: number;
  skill1: SkillSpec;
  skill2: SkillSpec;
  skill3: SkillSpec;
}

export interface WeaponBaseSpec {
  id: WeaponId;
  name: string;
  category: 'melee' | 'ranged' | 'drone' | 'chain';
  icon: string;
  baseDamage: number;
  attackCooldownMs: number;
  range: number;
  arcRad: number;
  color: number;
  description: string;
}

export interface ArmorBaseSpec {
  id: ArmorId;
  name: string;
  icon: string;
  bonusGuard: number;
  timeLossReductionSec: number;
  stopEffPct: number;
  luckBonus: number;
  description: string;
}

export interface PetBaseSpec {
  id: PetId;
  name: string;
  icon: string;
  color: number;
  attackDamage: number;
  magnetBonus: number;
  goldBonusPct: number;
  stopRechargeBonus: number;
  description: string;
}

export interface GearAffix {
  label: string;
  damagePct?: number;
  critPct?: number;
  attackSpeedPct?: number;
  bleedBonus?: number;
  unfreezeBurstPct?: number;
  goldBonusPct?: number;
  timeDropPct?: number;
  luckBonus?: number;
  guardBonus?: number;
  moveSpeedPct?: number;
}

export interface GearItem {
  uid: string;
  slot: GearSlot;
  itemId: string;
  name: string;
  icon: string;
  rarity: LootRarity;
  rarityLabel: string;
  rarityColorHex: string;
  rarityColorNum: number;
  powerRating: number;
  baseStatLabel: string;
  baseValue: number;
  attackCooldownMs?: number;
  affixes: GearAffix[];
  isPermanent: boolean;
  permanentizeCost: number;
}

export interface PlayerVault {
  ownerId: string;
  npcRescued: boolean;
  frozenGear: GearItem[];
  permanentGear: GearItem[];
  equippedWeaponId: string | null;
  equippedArmorId: string | null;
  equippedPetId: string | null;
  updatedAt?: unknown;
}

export interface MapZoneSpec {
  id: ZoneId;
  name: string;
  shortName: string;
  recommendedLevel: number;
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
  theme: 'lab' | 'armory' | 'reactor' | 'vault' | 'boss';
  accentHex: string;
  accentNum: number;
  lootFocus: string;
}

export const MAP_ZONES: MapZoneSpec[] = [
  {
    id: 'center',
    name: 'LV.1 實驗室外廳',
    shortName: 'LV.1 外廳',
    recommendedLevel: 1,
    cx: 0,
    cz: 0,
    halfW: 11,
    halfD: 11,
    theme: 'lab',
    accentHex: '#22d3ee',
    accentNum: 0x22d3ee,
    lootFocus: '新手練等・基礎寶箱',
  },
  {
    id: 'west',
    name: 'LV.3 軍械研究區',
    shortName: 'LV.3 軍械',
    recommendedLevel: 3,
    cx: -24,
    cz: 0,
    halfW: 10,
    halfD: 10,
    theme: 'armory',
    accentHex: '#38bdf8',
    accentNum: 0x38bdf8,
    lootFocus: '武器寶箱・冷凍師 NPC',
  },
  {
    id: 'north',
    name: 'LV.5 能源核心區',
    shortName: 'LV.5 核心',
    recommendedLevel: 5,
    cx: 0,
    cz: -24,
    halfW: 10,
    halfD: 10,
    theme: 'reactor',
    accentHex: '#c084fc',
    accentNum: 0xc084fc,
    lootFocus: '護甲神裝・密集彈幕',
  },
  {
    id: 'east',
    name: 'LV.7 黃金金庫區',
    shortName: 'LV.7 金庫',
    recommendedLevel: 7,
    cx: 24,
    cz: 0,
    halfW: 10,
    halfD: 10,
    theme: 'vault',
    accentHex: '#facc15',
    accentNum: 0xfacc15,
    lootFocus: '寵物＆傳說金箱（越級天堂）',
  },
  {
    id: 'boss',
    name: 'LV.10 次元審判廳',
    shortName: 'BOSS 廳',
    recommendedLevel: 10,
    cx: -24,
    cz: -24,
    halfW: 10,
    halfD: 10,
    theme: 'boss',
    accentHex: '#fb7185',
    accentNum: 0xfb7185,
    lootFocus: '零秒審判機・ZERO 次元門',
  },
];

export const RARITY_ORDER: LootRarity[] = ['common', 'rare', 'epic', 'legendary', 'mythic'];

export const RARITY_META: Record<
  LootRarity,
  { label: string; hex: string; num: number; dmgMult: number; affixCount: number; permCost: number }
> = {
  common: { label: '一般', hex: '#cbd5e1', num: 0xcbd5e1, dmgMult: 1.0, affixCount: 0, permCost: 90 },
  rare: { label: '稀有', hex: '#38bdf8', num: 0x38bdf8, dmgMult: 1.26, affixCount: 1, permCost: 160 },
  epic: { label: '史詩', hex: '#e879f9', num: 0xe879f9, dmgMult: 1.58, affixCount: 2, permCost: 260 },
  legendary: { label: '傳說', hex: '#facc15', num: 0xfacc15, dmgMult: 2.05, affixCount: 3, permCost: 420 },
  mythic: { label: '神話', hex: '#fb7185', num: 0xfb7185, dmgMult: 2.68, affixCount: 4, permCost: 680 },
};

export const WEAPONS: Record<WeaponId, WeaponBaseSpec> = {
  chrono_twinblade: {
    id: 'chrono_twinblade',
    name: '時空雙刃',
    category: 'melee',
    icon: '⚔️',
    baseDamage: 34,
    attackCooldownMs: 285,
    range: 4.6,
    arcRad: 2.45,
    color: 0x22d3ee,
    description: '雙持光刃三段連斬，第三段揮出 360° 迴旋雙刃刀氣！',
  },
  sakura_katana: {
    id: 'sakura_katana',
    name: '緋櫻太刀',
    category: 'melee',
    icon: '🌸',
    baseDamage: 44,
    attackCooldownMs: 325,
    range: 5.2,
    arcRad: 2.95,
    color: 0xf472b6,
    description: '長柄霓虹太刀大弧度連斬，每擊疊加流血並強化居合拔刀！',
  },
  gilded_pistols: {
    id: 'gilded_pistols',
    name: '鎏金雙槍',
    category: 'ranged',
    icon: '🔫',
    baseDamage: 27,
    attackCooldownMs: 195,
    range: 10.6,
    arcRad: 0.4,
    color: 0xfacc15,
    description: '左右交替高速雙槍連射，第三段射出貫穿爆裂金彈！',
  },
  cyber_whip: {
    id: 'cyber_whip',
    name: '駭客電弧鞭',
    category: 'chain',
    icon: '💚',
    baseDamage: 31,
    attackCooldownMs: 255,
    range: 8.8,
    arcRad: 1.5,
    color: 0x34d399,
    description: '揮舞電磁代碼光鞭，在敵群之間連續跳躍電擊並爆出賞金！',
  },
  breaker_greatsword: {
    id: 'breaker_greatsword',
    name: '破界重劍',
    category: 'melee',
    icon: '🗡️',
    baseDamage: 68,
    attackCooldownMs: 470,
    range: 5.5,
    arcRad: 2.75,
    color: 0xf97316,
    description: '巨型橘炎重劍劈砍，超強擊退與重擊頓幀，一刀碎甲！',
  },
  quantum_railgun: {
    id: 'quantum_railgun',
    name: '量子磁軌砲',
    category: 'ranged',
    icon: '⚡',
    baseDamage: 54,
    attackCooldownMs: 410,
    range: 13.8,
    arcRad: 0.2,
    color: 0x38bdf8,
    description: '貫穿整排機甲的高能磁軌砲光束，直線清道神兵！',
  },
  frost_drones: {
    id: 'frost_drones',
    name: '霜月浮游砲',
    category: 'drone',
    icon: '🛸',
    baseDamage: 28,
    attackCooldownMs: 240,
    range: 9.8,
    arcRad: 6.28,
    color: 0xa78bfa,
    description: '3 台體素浮游砲環繞跟隨齊射追蹤彈，走位零死角！',
  },
};

export const ARMORS: Record<ArmorId, ArmorBaseSpec> = {
  aegis_plate: {
    id: 'aegis_plate',
    name: '量子防護甲',
    icon: '🛡️',
    bonusGuard: 2,
    timeLossReductionSec: 1.2,
    stopEffPct: 0,
    luckBonus: 0,
    description: '額外 +2 防護格，破盾後受擊扣除秒數減少 1.2 秒。',
  },
  chrono_cloak: {
    id: 'chrono_cloak',
    name: '零秒時空斗篷',
    icon: '🧥',
    bonusGuard: 1,
    timeLossReductionSec: 0.6,
    stopEffPct: 22,
    luckBonus: 0.05,
    description: '時停消耗降低 22%，大幅延長凍結世界繞背開箱時間。',
  },
  lucky_jacket: {
    id: 'lucky_jacket',
    name: '幸運駭客戰衣',
    icon: '🍀',
    bonusGuard: 1,
    timeLossReductionSec: 0.5,
    stopEffPct: 8,
    luckBonus: 0.28,
    description: '大幅提升幸運值，寶箱與菁英更容易噴出史詩／傳說裝備！',
  },
  berserk_vest: {
    id: 'berserk_vest',
    name: '緋櫻瞬殺胸甲',
    icon: '🔥',
    bonusGuard: 1,
    timeLossReductionSec: 0.8,
    stopEffPct: 12,
    luckBonus: 0.08,
    description: '強化解凍爆發傷害與暴擊率，適合繞背一刀秒殺流。',
  },
};

export const PETS: Record<PetId, PetBaseSpec> = {
  turret_drone: {
    id: 'turret_drone',
    name: '重火浮游機',
    icon: '🤖',
    color: 0x38bdf8,
    attackDamage: 26,
    magnetBonus: 1.5,
    goldBonusPct: 0,
    stopRechargeBonus: 1.5,
    description: '貼身跟隨並自動射擊高能量子彈，穩定補刀。',
  },
  magnet_cat: {
    id: 'magnet_cat',
    name: '磁力電子貓',
    icon: '🐱',
    color: 0xf472b6,
    attackDamage: 14,
    magnetBonus: 7.5,
    goldBonusPct: 12,
    stopRechargeBonus: 2.0,
    description: '超大範圍磁力吸附經驗球、金幣與時間結晶！',
  },
  bounty_bot: {
    id: 'bounty_bot',
    name: '黃金點金機',
    icon: '🪙',
    color: 0xfacc15,
    attackDamage: 18,
    magnetBonus: 3.0,
    goldBonusPct: 40,
    stopRechargeBonus: 1.5,
    description: '金幣獲得 +40%，並會定期掃描敵人噴發額外賞金！',
  },
  chrono_owl: {
    id: 'chrono_owl',
    name: '時空貓頭鷹',
    icon: '🦉',
    color: 0x34d399,
    attackDamage: 20,
    magnetBonus: 2.5,
    goldBonusPct: 10,
    stopRechargeBonus: 5.5,
    description: '大幅加速時停充能，讓你幾乎隨時能按停世界！',
  },
};

const WEAPON_AFFIX_POOL: GearAffix[] = [
  { label: '攻擊力 +18%', damagePct: 0.18 },
  { label: '暴擊率 +15%', critPct: 0.15 },
  { label: '攻擊速度 +18%', attackSpeedPct: 0.18 },
  { label: '流血疊層 +2', bleedBonus: 2 },
  { label: '解凍爆發 +32%', unfreezeBurstPct: 0.32 },
  { label: '賞金掉落 +30%', goldBonusPct: 0.3 },
  { label: '時間掉落 +25%', timeDropPct: 0.25 },
];

const ARMOR_AFFIX_POOL: GearAffix[] = [
  { label: '防護格 +1', guardBonus: 1 },
  { label: '移動速度 +12%', moveSpeedPct: 0.12 },
  { label: '解凍爆發 +28%', unfreezeBurstPct: 0.28 },
  { label: '幸運值 +18%', luckBonus: 0.18 },
  { label: '時間掉落 +25%', timeDropPct: 0.25 },
  { label: '暴擊率 +12%', critPct: 0.12 },
];

const PET_AFFIX_POOL: GearAffix[] = [
  { label: '賞金掉落 +35%', goldBonusPct: 0.35 },
  { label: '幸運值 +22%', luckBonus: 0.22 },
  { label: '時間掉落 +28%', timeDropPct: 0.28 },
  { label: '攻擊力 +15%', damagePct: 0.15 },
  { label: '解凍爆發 +25%', unfreezeBurstPct: 0.25 },
  { label: '移動速度 +10%', moveSpeedPct: 0.1 },
];

export function rollGearLoot(
  slot: GearSlot,
  preferredId: string | null,
  zoneLevel: number,
  zeroDepth: number,
  luckBonus = 0,
  guaranteedMinRarity?: LootRarity
): GearItem {
  const order: LootRarity[] = RARITY_ORDER;
  const minIdx = guaranteedMinRarity ? Math.max(0, order.indexOf(guaranteedMinRarity)) : 0;
  const luck = zoneLevel * 0.045 + zeroDepth * 0.18 + luckBonus * 0.55;
  const r = Math.random();
  let rarityIdx = 0;
  if (r < 0.018 + Math.max(0, zeroDepth - 1) * 0.03 + luck * 0.08) rarityIdx = 4;
  else if (r < 0.09 + luck * 0.42) rarityIdx = 3;
  else if (r < 0.29 + luck * 0.65) rarityIdx = 2;
  else if (r < 0.66 + luck * 0.5) rarityIdx = 1;
  rarityIdx = Math.max(minIdx, Math.min(4, rarityIdx));

  const rarity = order[rarityIdx];
  const rMeta = RARITY_META[rarity];
  const scale = 1 + (zoneLevel - 1) * 0.08 + zeroDepth * 0.25;
  const uid = `${slot}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  if (slot === 'weapon') {
    const allIds = Object.keys(WEAPONS) as WeaponId[];
    const itemId = (preferredId && preferredId in WEAPONS ? preferredId : allIds[Math.floor(Math.random() * allIds.length)]) as WeaponId;
    const base = WEAPONS[itemId];
    const affixes = [...WEAPON_AFFIX_POOL].sort(() => Math.random() - 0.5).slice(0, rMeta.affixCount);
    const dmgBonus = affixes.reduce((s, a) => s + (a.damagePct || 0), 0);
    const spdBonus = affixes.reduce((s, a) => s + (a.attackSpeedPct || 0), 0);
    const damage = Math.round(base.baseDamage * rMeta.dmgMult * scale * (1 + dmgBonus));
    const attackCooldownMs = Math.max(110, Math.round(base.attackCooldownMs / (1 + spdBonus)));
    const powerRating = Math.round(damage * (1000 / attackCooldownMs) * (1 + rarityIdx * 0.24));
    return {
      uid,
      slot: 'weapon',
      itemId,
      name: `${rMeta.label}・${base.name}`,
      icon: base.icon,
      rarity,
      rarityLabel: rMeta.label,
      rarityColorHex: rMeta.hex,
      rarityColorNum: rMeta.num,
      powerRating,
      baseStatLabel: `傷害 ${damage}｜攻速 ${(1000 / attackCooldownMs).toFixed(1)}/s`,
      baseValue: damage,
      attackCooldownMs,
      affixes,
      isPermanent: false,
      permanentizeCost: rMeta.permCost,
    };
  }

  if (slot === 'armor') {
    const allIds = Object.keys(ARMORS) as ArmorId[];
    const itemId = (preferredId && preferredId in ARMORS ? preferredId : allIds[Math.floor(Math.random() * allIds.length)]) as ArmorId;
    const base = ARMORS[itemId];
    const affixes = [...ARMOR_AFFIX_POOL].sort(() => Math.random() - 0.5).slice(0, rMeta.affixCount);
    const extraGuard = affixes.reduce((s, a) => s + (a.guardBonus || 0), 0);
    const guardVal = base.bonusGuard + (rarityIdx >= 2 ? 1 : 0) + (rarityIdx >= 4 ? 1 : 0) + extraGuard;
    const powerRating = Math.round((85 + guardVal * 35) * rMeta.dmgMult * scale);
    return {
      uid,
      slot: 'armor',
      itemId,
      name: `${rMeta.label}・${base.name}`,
      icon: base.icon,
      rarity,
      rarityLabel: rMeta.label,
      rarityColorHex: rMeta.hex,
      rarityColorNum: rMeta.num,
      powerRating,
      baseStatLabel: `防護 +${guardVal}｜減扣秒 -${(base.timeLossReductionSec * (1 + rarityIdx * 0.15)).toFixed(1)}s`,
      baseValue: guardVal,
      affixes,
      isPermanent: false,
      permanentizeCost: rMeta.permCost,
    };
  }

  const allIds = Object.keys(PETS) as PetId[];
  const itemId = (preferredId && preferredId in PETS ? preferredId : allIds[Math.floor(Math.random() * allIds.length)]) as PetId;
  const base = PETS[itemId];
  const affixes = [...PET_AFFIX_POOL].sort(() => Math.random() - 0.5).slice(0, rMeta.affixCount);
  const petDmg = Math.round(base.attackDamage * rMeta.dmgMult * scale);
  const powerRating = Math.round((90 + petDmg * 3) * rMeta.dmgMult);
  return {
    uid,
    slot: 'pet',
    itemId,
    name: `${rMeta.label}・${base.name}`,
    icon: base.icon,
    rarity,
    rarityLabel: rMeta.label,
    rarityColorHex: rMeta.hex,
    rarityColorNum: rMeta.num,
    powerRating,
    baseStatLabel: `協戰火力 ${petDmg}｜磁力 +${base.magnetBonus.toFixed(0)}m`,
    baseValue: petDmg,
    affixes,
    isPermanent: false,
    permanentizeCost: rMeta.permCost,
  };
}

function getAffixPoolForSlot(slot: GearSlot): GearAffix[] {
  return slot === 'weapon' ? WEAPON_AFFIX_POOL : slot === 'armor' ? ARMOR_AFFIX_POOL : PET_AFFIX_POOL;
}

export function recalcGearFromAffixes(item: GearItem, targetRarity: LootRarity, affixes: GearAffix[]): GearItem {
  const rarityIdx = Math.max(0, RARITY_ORDER.indexOf(targetRarity));
  const rMeta = RARITY_META[targetRarity];
  const prevMeta = RARITY_META[item.rarity] || RARITY_META.common;
  const ratio = rMeta.dmgMult / Math.max(0.5, prevMeta.dmgMult);

  if (item.slot === 'weapon') {
    const base = WEAPONS[item.itemId as WeaponId] || WEAPONS.chrono_twinblade;
    const dmgBonus = affixes.reduce((s, a) => s + (a.damagePct || 0), 0);
    const spdBonus = affixes.reduce((s, a) => s + (a.attackSpeedPct || 0), 0);
    const prevDmgBonus = item.affixes.reduce((s, a) => s + (a.damagePct || 0), 0);
    const baseScaled = Math.max(base.baseDamage * rMeta.dmgMult, (item.baseValue / Math.max(1, 1 + prevDmgBonus)) * ratio);
    const damage = Math.round(baseScaled * (1 + dmgBonus));
    const attackCooldownMs = Math.max(108, Math.round(base.attackCooldownMs / (1 + spdBonus)));
    const powerRating = Math.round(damage * (1000 / attackCooldownMs) * (1 + rarityIdx * 0.25));
    return {
      ...item,
      rarity: targetRarity,
      rarityLabel: rMeta.label,
      rarityColorHex: rMeta.hex,
      rarityColorNum: rMeta.num,
      name: `${rMeta.label}・${base.name}`,
      powerRating,
      baseStatLabel: `傷害 ${damage}｜攻速 ${(1000 / attackCooldownMs).toFixed(1)}/s`,
      baseValue: damage,
      attackCooldownMs,
      affixes,
      permanentizeCost: rMeta.permCost,
    };
  }

  if (item.slot === 'armor') {
    const base = ARMORS[item.itemId as ArmorId] || ARMORS.aegis_plate;
    const extraGuard = affixes.reduce((s, a) => s + (a.guardBonus || 0), 0);
    const guardVal = base.bonusGuard + (rarityIdx >= 2 ? 1 : 0) + (rarityIdx >= 4 ? 1 : 0) + extraGuard;
    const powerRating = Math.round(Math.max(item.powerRating * ratio, (90 + guardVal * 38) * rMeta.dmgMult));
    return {
      ...item,
      rarity: targetRarity,
      rarityLabel: rMeta.label,
      rarityColorHex: rMeta.hex,
      rarityColorNum: rMeta.num,
      name: `${rMeta.label}・${base.name}`,
      powerRating,
      baseStatLabel: `防護 +${guardVal}｜減扣秒 -${(base.timeLossReductionSec * (1 + rarityIdx * 0.16)).toFixed(1)}s`,
      baseValue: guardVal,
      affixes,
      permanentizeCost: rMeta.permCost,
    };
  }

  const base = PETS[item.itemId as PetId] || PETS.turret_drone;
  const petDmg = Math.round(Math.max(base.attackDamage * rMeta.dmgMult, item.baseValue * ratio));
  const powerRating = Math.round((95 + petDmg * 3.2) * rMeta.dmgMult);
  return {
    ...item,
    rarity: targetRarity,
    rarityLabel: rMeta.label,
    rarityColorHex: rMeta.hex,
    rarityColorNum: rMeta.num,
    name: `${rMeta.label}・${base.name}`,
    powerRating,
    baseStatLabel: `協戰火力 ${petDmg}｜磁力 +${base.magnetBonus.toFixed(0)}m`,
    baseValue: petDmg,
    affixes,
    permanentizeCost: rMeta.permCost,
  };
}

export function getGearAscendCost(rarity: LootRarity): number {
  const costs: Record<LootRarity, number> = {
    common: 120,
    rare: 220,
    epic: 360,
    legendary: 580,
    mythic: 0,
  };
  return costs[rarity];
}

export function upgradeGearRarity(item: GearItem): GearItem | null {
  const idx = RARITY_ORDER.indexOf(item.rarity);
  if (idx < 0 || idx >= RARITY_ORDER.length - 1) return null;
  const nextRarity = RARITY_ORDER[idx + 1];
  const targetCount = RARITY_META[nextRarity].affixCount;
  const pool = getAffixPoolForSlot(item.slot);
  const existingLabels = new Set(item.affixes.map((a) => a.label));
  const nextAffixes = [...item.affixes];
  const candidates = [...pool].filter((a) => !existingLabels.has(a.label)).sort(() => Math.random() - 0.5);
  while (nextAffixes.length < targetCount && candidates.length > 0) {
    nextAffixes.push(candidates.shift()!);
  }
  return recalcGearFromAffixes(item, nextRarity, nextAffixes);
}

export function reforgeGearAffixes(item: GearItem, lockedIndex: number | null): GearItem {
  const targetCount = Math.max(1, RARITY_META[item.rarity]?.affixCount || 1);
  const pool = getAffixPoolForSlot(item.slot);
  const locked =
    lockedIndex !== null && lockedIndex >= 0 && lockedIndex < item.affixes.length
      ? item.affixes[lockedIndex]
      : null;
  const candidates = [...pool]
    .filter((a) => !locked || a.label !== locked.label)
    .sort(() => Math.random() - 0.5);
  const nextAffixes: GearAffix[] = [];
  if (locked) nextAffixes.push(locked);
  while (nextAffixes.length < targetCount && candidates.length > 0) {
    nextAffixes.push(candidates.shift()!);
  }
  return recalcGearFromAffixes(item, item.rarity, nextAffixes);
}

// 5 Distinct Procedural Dungeon Biomes (rotates/varies every floor!)
export const BIOMES: Record<BiomeId, BiomeSpec> = {
  cryo_lab: {
    id: 'cryo_lab',
    name: '冷凍零號實驗室',
    shortName: '冷凍實驗室',
    bgHex: 0x050b14,
    fogHex: 0x050b14,
    hemiSky: 0xcffafe,
    hemiGround: 0x1e293b,
    accentHex: '#22d3ee',
    accentNum: 0x22d3ee,
    floorBase: '#213640',
    floorTile: '#2d4854',
    floorSeam: '#101d24',
    floorBolt: '#4f7a8a',
    wallMain: '#1f3240',
    wallTrim: '#22d3ee',
    emberColor: 0x67e8f9,
  },
  crimson_reactor: {
    id: 'crimson_reactor',
    name: '緋紅熔爐反應區',
    shortName: '緋紅反應區',
    bgHex: 0x14060a,
    fogHex: 0x14060a,
    hemiSky: 0xfecdd3,
    hemiGround: 0x2a1218,
    accentHex: '#fb7185',
    accentNum: 0xfb7185,
    floorBase: '#331d23',
    floorTile: '#45262e',
    floorSeam: '#180c0f',
    floorBolt: '#804151',
    wallMain: '#2b181f',
    wallTrim: '#fb7185',
    emberColor: 0xfb923c,
  },
  neon_shrine: {
    id: 'neon_shrine',
    name: '霓虹緋櫻神社區',
    shortName: '霓虹神社區',
    bgHex: 0x0d0718,
    fogHex: 0x0d0718,
    hemiSky: 0xfbcfe8,
    hemiGround: 0x24163b,
    accentHex: '#f472b6',
    accentNum: 0xf472b6,
    floorBase: '#271e3d',
    floorTile: '#342852',
    floorSeam: '#140e21',
    floorBolt: '#6d4e9e',
    wallMain: '#261b3a',
    wallTrim: '#f472b6',
    emberColor: 0xf9a8d4,
  },
  golden_vault: {
    id: 'golden_vault',
    name: '黃金數據金庫區',
    shortName: '黃金金庫區',
    bgHex: 0x110e05,
    fogHex: 0x110e05,
    hemiSky: 0xfef08a,
    hemiGround: 0x292112,
    accentHex: '#facc15',
    accentNum: 0xfacc15,
    floorBase: '#36301b',
    floorTile: '#473f23',
    floorSeam: '#1a170c',
    floorBolt: '#8c7d42',
    wallMain: '#2d2718',
    wallTrim: '#facc15',
    emberColor: 0xfde047,
  },
  void_rift: {
    id: 'void_rift',
    name: '虛空奇點裂隙帶',
    shortName: '虛空裂隙帶',
    bgHex: 0x090416,
    fogHex: 0x090416,
    hemiSky: 0xe9d5ff,
    hemiGround: 0x1d1138,
    accentHex: '#c084fc',
    accentNum: 0xc084fc,
    floorBase: '#251a40',
    floorTile: '#312354',
    floorSeam: '#120b21',
    floorBolt: '#6f4eb3',
    wallMain: '#21163b',
    wallTrim: '#c084fc',
    emberColor: 0xe879f9,
  },
};

export const BIOME_ORDER: BiomeId[] = ['cryo_lab', 'crimson_reactor', 'neon_shrine', 'golden_vault', 'void_rift'];

// 4 Distinct Rotating Floor Bosses!
export const BOSS_SPECS: Record<BossArchetypeId, BossSpec> = {
  arbiter: {
    id: 'arbiter',
    name: '零秒審判機・阿爾法',
    title: '彈幕審判官',
    accentHex: '#fb7185',
    accentNum: 0xfb7185,
    speed: 3.3,
    hpMult: 1.0,
    mechanicHint: '善用時停繞背與極限閃避打滿破防條！',
  },
  onikiri: {
    id: 'onikiri',
    name: '緋櫻劍魔・鬼切',
    title: '瞬身居合斬機',
    accentHex: '#f472b6',
    accentNum: 0xf472b6,
    speed: 4.4,
    hpMult: 0.92,
    mechanicHint: '高速突進拔刀！抓預警紅線開時停或極限閃避反打！',
  },
  titan: {
    id: 'titan',
    name: '磁暴泰坦・宙斯',
    title: '重裝舉盾巨像',
    accentHex: '#38bdf8',
    accentNum: 0x38bdf8,
    speed: 2.7,
    hpMult: 1.18,
    mechanicHint: '正面重盾減傷 75%！必須繞背、破盾或用技能打背後破防！',
  },
  omega: {
    id: 'omega',
    name: '虛空母艦・歐米茄',
    title: '噬時奇點核心',
    accentHex: '#c084fc',
    accentNum: 0xc084fc,
    speed: 3.0,
    hpMult: 1.08,
    mechanicHint: '會召喚噬時無人機吸取秒數！優先斬殺無人機並趁破防傾瀉大招！',
  },
};

export const BOSS_ORDER: BossArchetypeId[] = ['arbiter', 'onikiri', 'titan', 'omega'];

// 4 Playable Sculpted 3D Anime Heroes — EACH with a Truly Distinct Class Mechanic & Combat Loop!
export const AVATARS: AvatarSpec[] = [
  {
    id: 'chrono',
    name: '時空行者',
    englishName: 'Chrono Walker',
    role: '奇點彈反 / 時間掌控者',
    accentHex: '#22d3ee',
    accentColor: 0x22d3ee,
    portraitUrl: '/art/hero_chrono.png',
    cardUrl: '/art/card_chrono.jpg',
    classMechanicName: '靜止奇點・彈幕反噬',
    classMechanicDesc: '時停消耗減半！時停中衝刺可布下最多 3 座「靜止奇點」，解凍瞬間將全場靜止子彈轉化為追蹤反擊彈並大量削韌！',
    classGaugeLabel: '奇點',
    classGaugeMax: 3,
    unfreezeSkillName: '重力奇點裂破',
    unfreezeSkillDesc: '引爆所有靜止奇點，將周圍敵彈反噬為追蹤雷射，並大幅削減 Boss 破防條！',
    cutInQuote: '「時間反轉——把彈幕全數奉還！」',
    starterWeapon: 'chrono_twinblade',
    description: '時間戰術大師：時停最持久，專精把致命彈幕反轉成己方火力、牽引聚怪破防。',
    luckBonus: 0.08,
    goldMult: 1.0,
    baseGuard: 3,
    moveSpeed: 8.2,
    stopDrainPerSec: 11,
    skill1: {
      id: 'chrono_blink',
      name: '裂空折躍斬',
      shortName: '折躍',
      icon: '⚡',
      cooldownSec: 3.2,
      description: '瞬身穿越敵人並直接繞至其背後，留下一枚引爆破防的時空奇點！',
    },
    skill2: {
      id: 'chrono_vortex',
      name: '重力反轉場',
      shortName: '反轉',
      icon: '🌀',
      cooldownSec: 5.8,
      description: '張開重力場將周圍敵方子彈全部反彈成追蹤光彈，同時牽引敵群！',
    },
    skill3: {
      id: 'chrono_swordrain',
      name: '穹頂光劍雨',
      shortName: '劍雨',
      icon: '☄️',
      cooldownSec: 10.0,
      description: '躍空召喚 12 把追蹤巨劍貫穿敵陣，對破防目標造成額外處決重擊！',
    },
  },
  {
    id: 'sakura',
    name: '緋櫻武士',
    englishName: 'Sakura Samurai',
    role: '蓄刃背擊 / 極限拔刀處決',
    accentHex: '#f472b6',
    accentColor: 0xf472b6,
    portraitUrl: '/art/hero_sakura.png',
    cardUrl: '/art/card_sakura.jpg',
    classMechanicName: '櫻魂刀意 (0–5 層)',
    classMechanicDesc: '近戰連斬、背擊與極限閃避疊加「櫻魂刀意」；達 5 層時下一招必定「極・居合破盾處決 (2.5× 傷害)」並刷新衝刺！',
    classGaugeLabel: '櫻魂',
    classGaugeMax: 5,
    unfreezeSkillName: '極・櫻吹雪拔刀',
    unfreezeSkillDesc: '瞬間消耗櫻魂刀意拔刀一閃，無視正面舉盾、繞背 2.5× 處決並引爆全部流血！',
    cutInQuote: '「櫻魂極意——一閃破甲！」',
    starterWeapon: 'sakura_katana',
    description: '高風險高回報近戰刺客：靠高速貼身連斬與繞背積蓄刀意，一刀斬碎盾怪與 Boss。',
    luckBonus: 0.05,
    goldMult: 1.0,
    baseGuard: 3,
    moveSpeed: 8.8,
    stopDrainPerSec: 18,
    skill1: {
      id: 'sakura_iaido',
      name: '緋櫻背刺閃',
      shortName: '居合',
      icon: '🌸',
      cooldownSec: 2.8,
      description: '低姿瞬閃穿過目標切到背後斬出必破盾居合，並累積 2 層櫻魂刀意！',
    },
    skill2: {
      id: 'sakura_tempest',
      name: '見切・反擊風暴',
      shortName: '見切',
      icon: '🌪️',
      cooldownSec: 5.5,
      description: '0.6 秒無敵見切格擋周圍彈幕並迴旋斬擊，成功消彈立刻回滿 3 層櫻魂！',
    },
    skill3: {
      id: 'sakura_judgement',
      name: '奧義・次元斬斷',
      shortName: '次元斬',
      icon: '⚔️',
      cooldownSec: 9.8,
      description: '無視護盾交錯斬裂全場空間，每層櫻魂額外提升 30% 處決傷害與破防值！',
    },
  },
  {
    id: 'gilded',
    name: '鎏金槍手',
    englishName: 'Gilded Gunslinger',
    role: '六發左輪 / 硬幣彈射破盾',
    accentHex: '#facc15',
    accentColor: 0xfacc15,
    portraitUrl: '/art/hero_gilded.png',
    cardUrl: '/art/card_gilded.jpg',
    classMechanicName: '黃金六發彈倉 & 戰術翻滾裝填',
    classMechanicDesc: '普攻消耗 6 發彈倉，第 6 發為必暴貫穿金彈！發動「衝刺」立刻完美裝填並獲得 2.5 秒狂射加速；技能 1 拋硬幣可折射破盾雷射！',
    classGaugeLabel: '金彈',
    classGaugeMax: 6,
    unfreezeSkillName: '黃金時刻・硬幣連環折射',
    unfreezeSkillDesc: '向空中拋出 3 枚黃金硬幣並瞬間齊射折射，必中敵人弱點背後並爆出金幣！',
    cutInQuote: '「正中紅心——黃金彈倉滿載！」',
    starterWeapon: 'gilded_pistols',
    description: '節奏操作型神射手：掌握「打空六發 → 翻滾完美換彈 → 拋幣折射弱點」的爽快槍手連招！',
    luckBonus: 0.16,
    goldMult: 1.25,
    baseGuard: 2,
    moveSpeed: 8.3,
    stopDrainPerSec: 18,
    skill1: {
      id: 'gilded_coin',
      name: '黃金硬幣彈射',
      shortName: '拋幣',
      icon: '🪙',
      cooldownSec: 3.0,
      description: '滑步同時拋出空中金幣並自動點射折射，貫穿繞背必暴破盾並瞬間填滿彈倉！',
    },
    skill2: {
      id: 'gilded_bulletstorm',
      name: '左輪速射狂潮',
      shortName: '速射',
      icon: '💥',
      cooldownSec: 6.0,
      description: '清空加強彈倉高速傾瀉 16 發追蹤穿甲金彈，對舉盾敵人強制擊退破防！',
    },
    skill3: {
      id: 'gilded_orbital',
      name: '衛星賞金雷射',
      shortName: '軌道砲',
      icon: '🛰️',
      cooldownSec: 10.2,
      description: '鎖定最高威脅目標降下 6 道天基黃金衛星光柱，直接轟碎護盾並噴灑金幣！',
    },
  },
  {
    id: 'hacker',
    name: '霓虹駭客',
    englishName: 'Neon Hacker',
    role: '木馬疊層 / 系統劫持破盾',
    accentHex: '#34d399',
    accentColor: 0x34d399,
    portraitUrl: '/art/hero_hacker.png',
    cardUrl: '/art/card_hacker.jpg',
    classMechanicName: '木馬感染 & 遠端系統劫持',
    classMechanicDesc: '普攻與技能持續植入「木馬病毒 (最高 5 層)」，減速敵人並削弱護盾；技能 2 直接駭入敵人癱瘓舉盾並引發內爆！',
    classGaugeLabel: '感染數',
    classGaugeMax: 10,
    unfreezeSkillName: 'ROOT 權限・全場過載引爆',
    unfreezeSkillDesc: '按全場所有敵人的木馬病毒總層數引發連鎖數據核爆，直接清空護盾並榨取秒數！',
    cutInQuote: '「權限覆寫完成——木馬全面引爆！」',
    starterWeapon: 'cyber_whip',
    description: '戰術控場與刷寶專家：鋪毒削弱敵軍、劫持癱瘓重盾精英、再用 Root 過載全場收割！',
    luckBonus: 0.45,
    goldMult: 1.55,
    baseGuard: 2,
    moveSpeed: 8.5,
    stopDrainPerSec: 17,
    skill1: {
      id: 'hacker_blink',
      name: '木馬瞬移播毒',
      shortName: '播毒',
      icon: '🦠',
      cooldownSec: 3.0,
      description: '數據瞬移穿越戰場，對路徑與落點敵人直接植入 3 層木馬病毒並減速！',
    },
    skill2: {
      id: 'hacker_emp',
      name: '系統劫持・破盾',
      shortName: '劫持',
      icon: '🔓',
      cooldownSec: 5.8,
      description: '駭入周圍受感染敵人：瞬間粉碎敵方護盾、強制昏迷 2 秒並清除周圍子彈！',
    },
    skill3: {
      id: 'hacker_jackpot',
      name: 'ROOT 數據核爆',
      shortName: '核爆',
      icon: '💻',
      cooldownSec: 9.8,
      description: '引爆全場每層木馬病毒造成巨量連鎖雷爆，同時榨出大量金幣與時間碎片！',
    },
  },
];

export type ChipRarity = 'common' | 'rare' | 'epic';

export interface TechChipSpec {
  id: string;
  name: string;
  icon: string;
  rarity: ChipRarity;
  rarityLabel: string;
  isVisualSkill: boolean;
  description: string;
}

// 12 High-Impact Roguelike Skill Modules (10 VISIBLE auto-triggering 3D combat skills + 2 Chrono Overclock cores!)
// Keep exact IDs matching firestore.rules allowlist OR wait: firestore.rules runRecords.chips allows any list size <= 16!
export const TECH_CHIPS: TechChipSpec[] = [
  {
    id: 'phantom_swords',
    name: '幻影飛劍陣',
    icon: '🗡️',
    rarity: 'epic',
    rarityLabel: '主動技能',
    isVisualSkill: true,
    description: '召喚 3D 發光飛劍環繞主角高速旋轉切割敵人，升級增加劍數與轉速！',
  },
  {
    id: 'orbital_lightning',
    name: '天譴落雷矩陣',
    icon: '⚡',
    rarity: 'epic',
    rarityLabel: '主動技能',
    isVisualSkill: true,
    description: '每 2.2 秒從空中劈下粗大連鎖雷柱重擊敵群並跳躍電弧，升級增加雷柱數！',
  },
  {
    id: 'homing_missiles',
    name: '追蹤微導彈莢艙',
    icon: '🚀',
    rarity: 'rare',
    rarityLabel: '主動技能',
    isVisualSkill: true,
    description: '定時從背後發射高拋弧線 3D 追蹤飛彈轟炸敵人並引發爆裂衝擊波！',
  },
  {
    id: 'black_hole',
    name: '黑洞奇點發生器',
    icon: '🕳️',
    rarity: 'epic',
    rarityLabel: '主動技能',
    isVisualSkill: true,
    description: '定時在敵陣中央生成旋轉 3D 黑洞，強力吸附敵群與子彈並持續碾壓！',
  },
  {
    id: 'meteor_rain',
    name: '炎爆流星墜落',
    icon: '☄️',
    rarity: 'epic',
    rarityLabel: '主動技能',
    isVisualSkill: true,
    description: '召喚燃燒隕石從天砸落戰場，炸出火環與巨額範圍爆傷！',
  },
  {
    id: 'cryo_nova',
    name: '絕對零度冰環',
    icon: '❄️',
    rarity: 'rare',
    rarityLabel: '主動技能',
    isVisualSkill: true,
    description: '定期以自身為中心爆發 3D 冰晶衝擊環，重創並大幅減緩敵人移速！',
  },
  {
    id: 'chrono_clone',
    name: '零秒殘影分身',
    icon: '👤',
    rarity: 'epic',
    rarityLabel: '主動技能',
    isVisualSkill: true,
    description: '每次衝刺或解凍爆發，都在原地留下 3D 全息分身持續 4.5 秒同步揮砍射擊！',
  },
  {
    id: 'sakura_waves',
    name: '緋櫻刀氣亂舞',
    icon: '🌸',
    rarity: 'rare',
    rarityLabel: '主動技能',
    isVisualSkill: true,
    description: '普攻與技能額外發射巨大的貫穿月牙斬波，橫掃整條實驗室走廊！',
  },
  {
    id: 'aegis_orbit',
    name: '聖盾反擊光環',
    icon: '🛡️',
    rarity: 'rare',
    rarityLabel: '主動技能',
    isVisualSkill: true,
    description: '生成實體 3D 護盾衛星環繞主角，碰觸即粉碎敵方子彈並立即 +1 防護格！',
  },
  {
    id: 'midas_laser',
    name: '黃金點金雷射',
    icon: '🪙',
    rarity: 'rare',
    rarityLabel: '主動技能',
    isVisualSkill: true,
    description: '定期發射貫穿掃射黃金雷射光束，命中敵人直接爆出額外金幣與時間碎片！',
  },
  {
    id: 'stop_duration',
    name: '零秒超頻電容',
    icon: '⏳',
    rarity: 'common',
    rarityLabel: '時停強化',
    isVisualSkill: false,
    description: '時停耗能 -25%、擊殺回能 +12%，且解除時停的爆發傷害 +40%！',
  },
  {
    id: 'rapid_trigger',
    name: '極速連技迴路',
    icon: '⏩',
    rarity: 'common',
    rarityLabel: '連技強化',
    isVisualSkill: false,
    description: '三招主動技能冷卻 -20%、普攻速度 +22%、移動與時間掉落 +20%！',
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
    description: '每級讓出擊倒數上限與起始秒數 +2.0 秒。',
    baseCost: 80,
    costStep: 70,
    maxLevel: 10,
    formatBonus: (lv) => `開局 ${(30 + lv * 2).toFixed(1)} 秒`,
  },
  {
    key: 'damageLevel',
    title: '堡壘武裝強化',
    description: '每級永久提升所有武器、主動技能與構築模組傷害 +12%。',
    baseCost: 90,
    costStep: 80,
    maxLevel: 10,
    formatBonus: (lv) => `全傷害 +${lv * 12}%`,
  },
  {
    key: 'stopGaugeLevel',
    title: '時停核心擴容',
    description: '每級降低時停耗能 5% 並提升充能速率，更容易越級開箱。',
    baseCost: 100,
    costStep: 85,
    maxLevel: 10,
    formatBonus: (lv) => `時停效率 +${lv * 5}%`,
  },
  {
    key: 'goldBoostLevel',
    title: '次元賞金與幸運',
    description: '每級提升金幣獲取 +15% 與幸運值，加快裝備永久化進度。',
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
  frozenCount?: number;
  npcRescuedThisRun?: boolean;
  maxCombo?: number;
  isDaily?: boolean;
  dailyDateKey?: string;
  evolutions?: SuperEvolutionId[];
  defeatedBosses?: BossArchetypeId[];
  miracleReviveUsed?: boolean;
  bossHpRemainingPct?: number;
  reason: 'time_up' | 'aborted';
}

export interface RunRecord
  extends Omit<
    RunSummary,
    | 'reason'
    | 'finalWeaponName'
    | 'frozenCount'
    | 'npcRescuedThisRun'
    | 'maxCombo'
    | 'isDaily'
    | 'dailyDateKey'
    | 'evolutions'
    | 'defeatedBosses'
    | 'miracleReviveUsed'
    | 'bossHpRemainingPct'
  > {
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

export function createDefaultVault(uid: string): PlayerVault {
  return {
    ownerId: uid,
    npcRescued: false,
    frozenGear: [],
    permanentGear: [],
    equippedWeaponId: null,
    equippedArmorId: null,
    equippedPetId: null,
  };
}

// ==================== v8.0 SUPER WEAPON EVOLUTIONS ====================
export type SuperEvolutionId =
  | 'crimson_senbonzakura'
  | 'golden_starfall'
  | 'chrono_singularity'
  | 'root_storm_overdrive'
  | 'solar_cataclysm'
  | 'absolute_zero_aegis';

export interface SuperEvolutionSpec {
  id: SuperEvolutionId;
  name: string;
  icon: string;
  accentHex: string;
  accentNum: number;
  requiredChipId: string;
  requiredChipLevel: number;
  matchingWeapons: WeaponId[];
  matchingAvatars: AvatarId[];
  recipeHint: string;
  description: string;
}

export const SUPER_EVOLUTIONS: SuperEvolutionSpec[] = [
  {
    id: 'crimson_senbonzakura',
    name: '紅月・千本櫻萬刃',
    icon: '🌺',
    accentHex: '#fb7185',
    accentNum: 0xfb7185,
    requiredChipId: 'phantom_swords',
    requiredChipLevel: 3,
    matchingWeapons: ['sakura_katana'],
    matchingAvatars: ['sakura'],
    recipeHint: '緋櫻太刀／緋櫻武士 ＋ 幻影飛劍陣 LV.3',
    description: '8 柄紅月巨劍環繞高速處決，每次攻擊額外齊射 3 道追蹤穿盾櫻月斬波！',
  },
  {
    id: 'golden_starfall',
    name: '天基・黃金衛星軌道砲',
    icon: '🛰️',
    accentHex: '#facc15',
    accentNum: 0xfacc15,
    requiredChipId: 'orbital_lightning',
    requiredChipLevel: 3,
    matchingWeapons: ['gilded_pistols', 'quantum_railgun'],
    matchingAvatars: ['gilded'],
    recipeHint: '鎏金雙槍／磁軌砲／鎏金槍手 ＋ 天譴落雷 LV.3',
    description: '每 1.8 秒從軌道降下三連發黃金穿甲雷射，必暴破盾並從敵人身上炸出金幣雨！',
  },
  {
    id: 'chrono_singularity',
    name: '終焉・零秒時空奇點',
    icon: '🌌',
    accentHex: '#22d3ee',
    accentNum: 0x22d3ee,
    requiredChipId: 'black_hole',
    requiredChipLevel: 3,
    matchingWeapons: ['chrono_twinblade'],
    matchingAvatars: ['chrono'],
    recipeHint: '時空雙刃／時空行者 ＋ 黑洞發生器 LV.3',
    description: '生成超大青金時空奇點，吞噬彈幕反轉成反擊雷射，每次奇點坍縮回復 +0.6 秒！',
  },
  {
    id: 'root_storm_overdrive',
    name: 'ROOT・病毒蜂群超載',
    icon: '🦠',
    accentHex: '#34d399',
    accentNum: 0x34d399,
    requiredChipId: 'homing_missiles',
    requiredChipLevel: 3,
    matchingWeapons: ['cyber_whip'],
    matchingAvatars: ['hacker'],
    recipeHint: '駭客電弧鞭／霓虹駭客 ＋ 追蹤微導彈 LV.3',
    description: '持續齊射翡翠病毒蜂群導彈，命中直接疊滿木馬病毒並引爆全房破盾連鎖核爆！',
  },
  {
    id: 'solar_cataclysm',
    name: '破界・熾陽滅世隕星',
    icon: '☀️',
    accentHex: '#f97316',
    accentNum: 0xf97316,
    requiredChipId: 'meteor_rain',
    requiredChipLevel: 3,
    matchingWeapons: ['breaker_greatsword'],
    matchingAvatars: [],
    recipeHint: '破界重劍 ＋ 炎爆流星墜落 LV.3',
    description: '每 2.1 秒召喚三連超巨熾陽隕星轟炸，造成 2 倍 Boss 破防值並燃燒全場！',
  },
  {
    id: 'absolute_zero_aegis',
    name: '極寒・絕對零度冰蓮',
    icon: '💠',
    accentHex: '#38bdf8',
    accentNum: 0x38bdf8,
    requiredChipId: 'cryo_nova',
    requiredChipLevel: 3,
    matchingWeapons: ['frost_drones'],
    matchingAvatars: [],
    recipeHint: '極寒浮游砲 ＋ 絕對零度冰環 LV.3',
    description: '每 1.9 秒爆發冰蓮衝擊環，直接凍結小怪並對所有冰緩目標觸發 1.85× 碎冰暴擊！',
  },
];

export function getEvolutionById(id: SuperEvolutionId): SuperEvolutionSpec | undefined {
  return SUPER_EVOLUTIONS.find((e) => e.id === id);
}

export function findNewlyAwakenedEvolution(
  avatarId: AvatarId,
  weaponId: WeaponId,
  chipCounts: Record<string, number>,
  alreadyUnlocked: Set<SuperEvolutionId>
): SuperEvolutionSpec | null {
  for (const evo of SUPER_EVOLUTIONS) {
    if (alreadyUnlocked.has(evo.id)) continue;
    const chipLv = chipCounts[evo.requiredChipId] || 0;
    if (chipLv < evo.requiredChipLevel) continue;
    if (evo.matchingWeapons.includes(weaponId) || evo.matchingAvatars.includes(avatarId)) {
      return evo;
    }
  }
  return null;
}

// ==================== v8.0 DUNGEON RANDOM EVENTS ====================
export type DungeonEventKind = 'time_altar' | 'black_market' | 'trial_monolith';

export interface DungeonEventChoice {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  disabled?: boolean;
  tone: 'danger' | 'gold' | 'cyan' | 'neutral';
}

export interface DungeonEventPrompt {
  eventId: string;
  kind: DungeonEventKind;
  kicker: string;
  title: string;
  icon: string;
  description: string;
  choices: DungeonEventChoice[];
}

// ==================== v8.0 DAILY GLOBAL SEED CHALLENGE ====================
export type DailyMutatorId =
  | 'dodge_fiesta'
  | 'glass_cannon'
  | 'chrono_overclock'
  | 'midas_rush'
  | 'breaker_frenzy'
  | 'bullet_storm'
  | 'evo_accel';

export interface DailyChallengeSpec {
  dateKey: string;
  seed: number;
  mutatorId: DailyMutatorId;
  mutatorName: string;
  mutatorIcon: string;
  mutatorDesc: string;
  damageMult: number;
  enemyBulletSpeedMult: number;
  stopDrainMult: number;
  goldMult: number;
  breakMult: number;
  dodgeTimeBonus: number;
  startTimeAdjust: number;
  xpMult: number;
}

const DAILY_MUTATORS: Omit<DailyChallengeSpec, 'dateKey' | 'seed'>[] = [
  {
    mutatorId: 'dodge_fiesta',
    mutatorName: '極限閃避嘉年華',
    mutatorIcon: '⚡',
    mutatorDesc: '極限閃避獎勵時間翻倍 (+2.4s) 且全技能冷卻極速刷新，但敵彈速度 +18%！',
    damageMult: 1.05,
    enemyBulletSpeedMult: 1.18,
    stopDrainMult: 1.0,
    goldMult: 1.35,
    breakMult: 1.25,
    dodgeTimeBonus: 2.4,
    startTimeAdjust: 0,
    xpMult: 1.2,
  },
  {
    mutatorId: 'glass_cannon',
    mutatorName: '玻璃大砲極限輸出',
    mutatorIcon: '💥',
    mutatorDesc: '主角全傷害 +65%！但起始秒數 -4 秒且敵方彈速 +22%，刀尖起舞！',
    damageMult: 1.65,
    enemyBulletSpeedMult: 1.22,
    stopDrainMult: 1.0,
    goldMult: 1.4,
    breakMult: 1.3,
    dodgeTimeBonus: 1.4,
    startTimeAdjust: -4,
    xpMult: 1.25,
  },
  {
    mutatorId: 'chrono_overclock',
    mutatorName: '無限時停超頻實驗',
    mutatorIcon: '⏳',
    mutatorDesc: '時停耗能大幅減少 45%！起手僅 25 秒，靠時停繞背與連殺滾出秒數！',
    damageMult: 1.1,
    enemyBulletSpeedMult: 1.12,
    stopDrainMult: 0.55,
    goldMult: 1.3,
    breakMult: 1.2,
    dodgeTimeBonus: 1.2,
    startTimeAdjust: -5,
    xpMult: 1.15,
  },
  {
    mutatorId: 'midas_rush',
    mutatorName: '黃金狂潮大淘金',
    mutatorIcon: '🪙',
    mutatorDesc: '金幣與經驗獲取 2.2 倍！盡情掃蕩黑市商人並快速覺醒超武衝高分！',
    damageMult: 1.0,
    enemyBulletSpeedMult: 1.08,
    stopDrainMult: 1.0,
    goldMult: 2.2,
    breakMult: 1.1,
    dodgeTimeBonus: 1.2,
    startTimeAdjust: 2,
    xpMult: 1.8,
  },
  {
    mutatorId: 'breaker_frenzy',
    mutatorName: '重裝破防狂宴',
    mutatorIcon: '🔨',
    mutatorDesc: 'Boss 破防速度 +100%、破防期間輸出超爽，挑戰單日最速推層！',
    damageMult: 1.2,
    enemyBulletSpeedMult: 1.15,
    stopDrainMult: 0.9,
    goldMult: 1.35,
    breakMult: 2.0,
    dodgeTimeBonus: 1.5,
    startTimeAdjust: 0,
    xpMult: 1.25,
  },
  {
    mutatorId: 'bullet_storm',
    mutatorName: '彈幕煉獄反殺賽',
    mutatorIcon: '🌀',
    mutatorDesc: '敵彈高速狂襲 (+26%)，但全傷害 +40% 且金幣 1.8 倍，時停反彈大顯神威！',
    damageMult: 1.4,
    enemyBulletSpeedMult: 1.26,
    stopDrainMult: 0.8,
    goldMult: 1.8,
    breakMult: 1.35,
    dodgeTimeBonus: 2.0,
    startTimeAdjust: 0,
    xpMult: 1.3,
  },
  {
    mutatorId: 'evo_accel',
    mutatorName: '超武極速覺醒日',
    mutatorIcon: '🌺',
    mutatorDesc: '升級經驗值獲取 2.0 倍！開局 90 秒內就能輕鬆覺醒紅月／衛星等超武！',
    damageMult: 1.15,
    enemyBulletSpeedMult: 1.1,
    stopDrainMult: 0.9,
    goldMult: 1.4,
    breakMult: 1.25,
    dodgeTimeBonus: 1.2,
    startTimeAdjust: 2,
    xpMult: 2.0,
  },
];

export function getTaiwanDateKey(now = new Date()): string {
  // Deterministic UTC+8 (Asia/Taipei) YYYY-MM-DD key so all players share the same daily seed
  const utcMs = now.getTime() + 8 * 3600 * 1000;
  const d = new Date(utcMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getDailyChallengeInfo(now = new Date()): DailyChallengeSpec {
  const dateKey = getTaiwanDateKey(now);
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i += 1) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const seed = hash >>> 0;
  const mutator = DAILY_MUTATORS[seed % DAILY_MUTATORS.length];
  return {
    dateKey,
    seed,
    ...mutator,
  };
}

export interface DailyLeaderboardEntry {
  ownerId: string;
  playerName: string;
  avatarId: AvatarId;
  score: number;
  zeroDepth: number;
  kills: number;
  dateKey: string;
}

// ==================== v8.0 3D HERO SKINS & SLASH VFX SHOP ====================
export type SkinId =
  | 'default'
  | 'sweet_cyber'
  | 'mecha_gold'
  | 'crimson_oni'
  | 'starlight_void'
  | 'emerald_matrix';

export type SlashVfxId =
  | 'default'
  | 'golden_dragon'
  | 'galaxy_prism'
  | 'sakura_storm'
  | 'plasma_cyan';

export interface HeroSkinSpec {
  id: SkinId;
  name: string;
  badge: string;
  icon: string;
  accentHex: string;
  description: string;
  priceGold: number;
  priceCrystals: number;
  passTierUnlock?: number;
  palette: {
    hair: number;
    coat: number;
    inner: number;
    pants: number;
    boot: number;
    cape: number;
    haloColor: number;
    crownKind: 'none' | 'heart' | 'wings' | 'oni_horns' | 'star_crown' | 'visor';
  } | null;
}

export const HERO_SKINS: HeroSkinSpec[] = [
  {
    id: 'default',
    name: '經典特工原裝',
    badge: '免費預設',
    icon: '🎖️',
    accentHex: '#38bdf8',
    description: '各化身專屬原創塗裝與立體飾品。',
    priceGold: 0,
    priceCrystals: 0,
    palette: null,
  },
  {
    id: 'sweet_cyber',
    name: '甜蜜星願・限定造型',
    badge: '人氣限定',
    icon: '🍓',
    accentHex: '#f472b6',
    description: '奶油白 × 草莓粉金邊禮服塗裝，附帶頭頂粉金星冠與櫻粉光環！',
    priceGold: 450,
    priceCrystals: 120,
    palette: {
      hair: 0xf472b6,
      coat: 0xfff1f2,
      inner: 0xfda4af,
      pants: 0xbe185d,
      boot: 0xfb7185,
      cape: 0xf9a8d4,
      haloColor: 0xf472b6,
      crownKind: 'heart',
    },
  },
  {
    id: 'mecha_gold',
    name: '黃金帝王・零秒機甲',
    badge: '戰令尊榮',
    icon: '👑',
    accentHex: '#facc15',
    description: '黑曜曜金戰甲配熾金雙翼光環，展現頂級神裝氣場！',
    priceGold: 900,
    priceCrystals: 240,
    passTierUnlock: 10,
    palette: {
      hair: 0xfde047,
      coat: 0x1c1917,
      inner: 0xfacc15,
      pants: 0x292524,
      boot: 0xeab308,
      cape: 0xfacc15,
      haloColor: 0xfde047,
      crownKind: 'wings',
    },
  },
  {
    id: 'crimson_oni',
    name: '緋紅鬼面・修羅浪人',
    badge: '史詩外觀',
    icon: '👹',
    accentHex: '#ef4444',
    description: '漆黑赤金武者鎧甲搭配雙赤焰鬼角，近戰衝陣霸氣十足！',
    priceGold: 620,
    priceCrystals: 160,
    palette: {
      hair: 0xfef2f2,
      coat: 0x450a0a,
      inner: 0xef4444,
      pants: 0x18181b,
      boot: 0xdc2626,
      cape: 0xf87171,
      haloColor: 0xef4444,
      crownKind: 'oni_horns',
    },
  },
  {
    id: 'starlight_void',
    name: '星河虛空・幻影使徒',
    badge: '傳說外觀',
    icon: '🌌',
    accentHex: '#c084fc',
    description: '深空紫羅蘭星雲長袍配懸浮星芒皇冠，時停開關極致華麗！',
    priceGold: 780,
    priceCrystals: 200,
    palette: {
      hair: 0xe9d5ff,
      coat: 0x1e1b4b,
      inner: 0xa855f7,
      pants: 0x0f172a,
      boot: 0x7c3aed,
      cape: 0xc084fc,
      haloColor: 0xd8b4fe,
      crownKind: 'star_crown',
    },
  },
  {
    id: 'emerald_matrix',
    name: '矩陣零號・霓虹特務',
    badge: '賽博塗裝',
    icon: '💚',
    accentHex: '#34d399',
    description: '全黑匿蹤塗裝搭配翡翠霓虹全息眼罩，科技感拉滿！',
    priceGold: 520,
    priceCrystals: 140,
    palette: {
      hair: 0x064e3b,
      coat: 0x052e16,
      inner: 0x34d399,
      pants: 0x090d16,
      boot: 0x10b981,
      cape: 0x34d399,
      haloColor: 0x34d399,
      crownKind: 'visor',
    },
  },
];

export interface SlashVfxSpec {
  id: SlashVfxId;
  name: string;
  icon: string;
  accentHex: string;
  colorNum: number | null;
  priceGold: number;
  priceCrystals: number;
  description: string;
}

export const SLASH_VFX_THEMES: SlashVfxSpec[] = [
  {
    id: 'default',
    name: '原生武器光弧',
    icon: '✨',
    accentHex: '#94a3b8',
    colorNum: null,
    priceGold: 0,
    priceCrystals: 0,
    description: '依照目前配戴武器呈現原始光刃色彩。',
  },
  {
    id: 'golden_dragon',
    name: '金龍烈焰刀光',
    icon: '🐉',
    accentHex: '#facc15',
    colorNum: 0xfacc15,
    priceGold: 380,
    priceCrystals: 100,
    description: '所有近戰斬擊、刀氣與解凍衝擊波化為熾金龍焰！',
  },
  {
    id: 'galaxy_prism',
    name: '星河極光刀光',
    icon: '🌠',
    accentHex: '#c084fc',
    colorNum: 0xc084fc,
    priceGold: 460,
    priceCrystals: 130,
    description: '紫羅蘭星塵斬擊拖尾與極光爆裂環！',
  },
  {
    id: 'sakura_storm',
    name: '紅月落櫻刀光',
    icon: '🌸',
    accentHex: '#fb7185',
    colorNum: 0xfb7185,
    priceGold: 420,
    priceCrystals: 110,
    description: '濃郁緋紅櫻嵐刀光，配任何角色都自帶拔刀氣勢！',
  },
  {
    id: 'plasma_cyan',
    name: '量子電漿刀光',
    icon: '⚡',
    accentHex: '#22d3ee',
    colorNum: 0x22d3ee,
    priceGold: 340,
    priceCrystals: 90,
    description: '高壓冰藍電漿弧光（賽季戰令 LV.5 免費軌亦可領取）！',
  },
];

export function getSkinById(id: SkinId): HeroSkinSpec {
  return HERO_SKINS.find((s) => s.id === id) || HERO_SKINS[0];
}

export function getSlashVfxById(id: SlashVfxId): SlashVfxSpec {
  return SLASH_VFX_THEMES.find((v) => v.id === id) || SLASH_VFX_THEMES[0];
}

// ==================== v8.0 ZERO SEASON 1 BATTLE PASS ====================
export interface SeasonReward {
  label: string;
  icon: string;
  gold?: number;
  crystals?: number;
  trialTickets?: number;
  skinId?: SkinId;
  vfxId?: SlashVfxId;
  gearDropRarity?: LootRarity;
}

export interface SeasonPassTier {
  level: number;
  xpRequired: number;
  freeReward: SeasonReward;
  premiumReward: SeasonReward;
}

export const SEASON_PASS_TIERS: SeasonPassTier[] = [
  {
    level: 1,
    xpRequired: 100,
    freeReward: { label: '堡壘金幣 +120', icon: '◆', gold: 120 },
    premiumReward: { label: '零秒結晶 +120', icon: '💎', crystals: 120 },
  },
  {
    level: 2,
    xpRequired: 250,
    freeReward: { label: '造型體驗券 ×2', icon: '🎟️', trialTickets: 2 },
    premiumReward: { label: '必出史詩裝備箱', icon: '📦', gearDropRarity: 'epic' },
  },
  {
    level: 3,
    xpRequired: 450,
    freeReward: { label: '堡壘金幣 +180', icon: '◆', gold: 180 },
    premiumReward: { label: '金龍烈焰刀光', icon: '🐉', vfxId: 'golden_dragon' },
  },
  {
    level: 4,
    xpRequired: 700,
    freeReward: { label: '零秒結晶 +60', icon: '💎', crystals: 60 },
    premiumReward: { label: '堡壘金幣 +350', icon: '◆', gold: 350 },
  },
  {
    level: 5,
    xpRequired: 1000,
    freeReward: { label: '量子電漿刀光', icon: '⚡', vfxId: 'plasma_cyan' },
    premiumReward: { label: '必出傳說裝備箱', icon: '🏆', gearDropRarity: 'legendary' },
  },
  {
    level: 6,
    xpRequired: 1350,
    freeReward: { label: '造型體驗券 ×2', icon: '🎟️', trialTickets: 2 },
    premiumReward: { label: '零秒結晶 +180', icon: '💎', crystals: 180 },
  },
  {
    level: 7,
    xpRequired: 1750,
    freeReward: { label: '必出史詩裝備箱', icon: '📦', gearDropRarity: 'epic' },
    premiumReward: { label: '星河極光刀光', icon: '🌠', vfxId: 'galaxy_prism' },
  },
  {
    level: 8,
    xpRequired: 2200,
    freeReward: { label: '堡壘金幣 +300', icon: '◆', gold: 300 },
    premiumReward: { label: '堡壘金幣 +600', icon: '◆', gold: 600 },
  },
  {
    level: 9,
    xpRequired: 2700,
    freeReward: { label: '零秒結晶 +100', icon: '💎', crystals: 100 },
    premiumReward: { label: '必出神話紅裝箱', icon: '🔴', gearDropRarity: 'mythic' },
  },
  {
    level: 10,
    xpRequired: 3300,
    freeReward: { label: '必出傳說裝備箱', icon: '🏆', gearDropRarity: 'legendary' },
    premiumReward: { label: '黃金帝王機甲 3D 造型', icon: '👑', skinId: 'mecha_gold' },
  },
];

export interface PlayerMetaV8 {
  crystals: number;
  trialTickets: number;
  vipPrivilege: boolean;
  seasonPremium: boolean;
  seasonXp: number;
  claimedFreeTiers: number[];
  claimedPremiumTiers: number[];
  unlockedSkins: SkinId[];
  equippedSkin: SkinId;
  trialSkin: SkinId | null;
  unlockedVfx: SlashVfxId[];
  equippedVfx: SlashVfxId;
  codexEvolutions: SuperEvolutionId[];
  codexBosses: BossArchetypeId[];
  dailyLastClearedKey: string | null;
  dailyBestDateKey: string | null;
  dailyBestScore: number;
  dailySupplyDateKey: string | null;
  updatedAtMs: number;
}

export function createDefaultMetaV8(): PlayerMetaV8 {
  return {
    crystals: 180, // Starter demo store crystals so players can immediately experience the shop/wardrobe!
    trialTickets: 2, // 2 free 1-run 3D skin trial tickets
    vipPrivilege: false,
    seasonPremium: false,
    seasonXp: 120, // Starts at Season Tier 1 ready to claim!
    claimedFreeTiers: [],
    claimedPremiumTiers: [],
    unlockedSkins: ['default'],
    equippedSkin: 'default',
    trialSkin: null,
    unlockedVfx: ['default'],
    equippedVfx: 'default',
    codexEvolutions: [],
    codexBosses: [],
    dailyLastClearedKey: null,
    dailyBestDateKey: null,
    dailyBestScore: 0,
    dailySupplyDateKey: null,
    updatedAtMs: Date.now(),
  };
}

export function getSeasonLevelFromXp(xp: number): number {
  let lv = 0;
  for (const t of SEASON_PASS_TIERS) {
    if (xp >= t.xpRequired) lv = t.level;
  }
  return lv;
}

export function getCodexMasteryBonus(meta: PlayerMetaV8): {
  unlockedCount: number;
  totalCount: number;
  dmgBonusPct: number;
  luckBonusPct: number;
} {
  const unlockedCount = meta.codexEvolutions.length + meta.codexBosses.length;
  const totalCount = SUPER_EVOLUTIONS.length + BOSS_ORDER.length;
  return {
    unlockedCount,
    totalCount,
    dmgBonusPct: unlockedCount * 2,
    luckBonusPct: unlockedCount * 2,
  };
}
