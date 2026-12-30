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

export type LootRarity = 'common' | 'rare' | 'epic' | 'legendary';
export type ZoneId = 'center' | 'west' | 'north' | 'east' | 'boss';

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
  tacticalSkill: SkillSpec;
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

export const RARITY_META: Record<
  LootRarity,
  { label: string; hex: string; num: number; dmgMult: number; affixCount: number; permCost: number }
> = {
  common: { label: '一般', hex: '#cbd5e1', num: 0xcbd5e1, dmgMult: 1.0, affixCount: 0, permCost: 90 },
  rare: { label: '稀有', hex: '#38bdf8', num: 0x38bdf8, dmgMult: 1.26, affixCount: 1, permCost: 160 },
  epic: { label: '史詩', hex: '#e879f9', num: 0xe879f9, dmgMult: 1.58, affixCount: 2, permCost: 260 },
  legendary: { label: '傳說', hex: '#facc15', num: 0xfacc15, dmgMult: 2.05, affixCount: 3, permCost: 420 },
};

export const WEAPONS: Record<WeaponId, WeaponBaseSpec> = {
  chrono_twinblade: {
    id: 'chrono_twinblade',
    name: '時空雙刃',
    category: 'melee',
    icon: '⚔️',
    baseDamage: 34,
    attackCooldownMs: 300,
    range: 4.5,
    arcRad: 2.4,
    color: 0x22d3ee,
    description: '自動鎖敵高速雙刃連斬並釋放寬幅時空刀氣。',
  },
  sakura_katana: {
    id: 'sakura_katana',
    name: '緋櫻太刀',
    category: 'melee',
    icon: '🌸',
    baseDamage: 42,
    attackCooldownMs: 340,
    range: 5.0,
    arcRad: 2.95,
    color: 0xf472b6,
    description: '超大粉紅炎居合橫掃，每一擊疊加流血並強化拔刀斬。',
  },
  gilded_pistols: {
    id: 'gilded_pistols',
    name: '鎏金雙槍',
    category: 'ranged',
    icon: '🔫',
    baseDamage: 26,
    attackCooldownMs: 205,
    range: 10.2,
    arcRad: 0.4,
    color: 0xfacc15,
    description: '高速雙槍連發，遠距壓制彈幕敵群並提升賞金效率。',
  },
  cyber_whip: {
    id: 'cyber_whip',
    name: '駭客電弧鞭',
    category: 'chain',
    icon: '💚',
    baseDamage: 30,
    attackCooldownMs: 265,
    range: 8.6,
    arcRad: 1.5,
    color: 0x34d399,
    description: '釋放高壓駭客代碼電弧，自動在鄰近機甲間連鎖跳躍。',
  },
  breaker_greatsword: {
    id: 'breaker_greatsword',
    name: '破界重劍',
    category: 'melee',
    icon: '🗡️',
    baseDamage: 66,
    attackCooldownMs: 490,
    range: 5.4,
    arcRad: 2.7,
    color: 0xf97316,
    description: '重型橘炎大劈斬，強力擊退與超長頓幀，專破高階重甲。',
  },
  quantum_railgun: {
    id: 'quantum_railgun',
    name: '量子磁軌砲',
    category: 'ranged',
    icon: '⚡',
    baseDamage: 52,
    attackCooldownMs: 430,
    range: 13.5,
    arcRad: 0.2,
    color: 0x38bdf8,
    description: '貫穿整排機甲的瞬發高能雷射光束，直線開路神兵。',
  },
  frost_drones: {
    id: 'frost_drones',
    name: '霜月浮游砲',
    category: 'drone',
    icon: '🛸',
    baseDamage: 27,
    attackCooldownMs: 245,
    range: 9.6,
    arcRad: 6.28,
    color: 0xa78bfa,
    description: '3 台體素浮游砲環繞自動鎖敵齊射，走位極度自由。',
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
    attackDamage: 24,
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
    attackDamage: 12,
    magnetBonus: 7.0,
    goldBonusPct: 12,
    stopRechargeBonus: 2.0,
    description: '超大範圍磁力吸附經驗球、金幣與時間結晶！',
  },
  bounty_bot: {
    id: 'bounty_bot',
    name: '黃金點金機',
    icon: '🪙',
    color: 0xfacc15,
    attackDamage: 16,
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
    attackDamage: 18,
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
  const order: LootRarity[] = ['common', 'rare', 'epic', 'legendary'];
  const minIdx = guaranteedMinRarity ? order.indexOf(guaranteedMinRarity) : 0;
  const luck = zoneLevel * 0.045 + zeroDepth * 0.18 + luckBonus * 0.55;
  const r = Math.random();
  let rarityIdx = 0;
  if (r < 0.08 + luck * 0.42) rarityIdx = 3;
  else if (r < 0.28 + luck * 0.65) rarityIdx = 2;
  else if (r < 0.66 + luck * 0.5) rarityIdx = 1;
  rarityIdx = Math.max(minIdx, Math.min(3, rarityIdx));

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
    const attackCooldownMs = Math.max(115, Math.round(base.attackCooldownMs / (1 + spdBonus)));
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
    const guardVal = base.bonusGuard + (rarityIdx >= 2 ? 1 : 0) + extraGuard;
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

export const AVATARS: AvatarSpec[] = [
  {
    id: 'chrono',
    name: '時空行者',
    englishName: 'Chrono Walker',
    role: '時停控場 / 重力奇點',
    accentHex: '#22d3ee',
    accentColor: 0x22d3ee,
    portraitUrl: '/art/hero_chrono.png',
    cardUrl: '/art/card_chrono.jpg',
    unfreezeSkillName: '重力奇點裂破',
    unfreezeSkillDesc: '解除時停瞬間聚怪、粉碎周圍靜止彈幕並引爆廣域時空震波！',
    cutInQuote: '「時間解凍——重力奇點，裂破！」',
    starterWeapon: 'chrono_twinblade',
    description: '最長時停續航的控場核心，擅長凍結滿屏彈幕後切入敵陣正中央清彈反殺。',
    luckBonus: 0.08,
    goldMult: 1.0,
    baseGuard: 3,
    moveSpeed: 7.8,
    stopDrainPerSec: 15,
    tacticalSkill: {
      id: 'chrono_blink',
      name: '裂空閃斬',
      shortName: '閃斬',
      icon: '⚡',
      cooldownSec: 4.0,
      description: '常態下高速穿刺突進撕裂路徑敵人（時停中自動轉為蓄勢）。',
    },
  },
  {
    id: 'sakura',
    name: '緋櫻武士',
    englishName: 'Sakura Samurai',
    role: '繞背拔刀 / 一閃瞬殺',
    accentHex: '#f472b6',
    accentColor: 0xf472b6,
    portraitUrl: '/art/hero_sakura.png',
    cardUrl: '/art/card_sakura.jpg',
    unfreezeSkillName: '居合・一閃拔刀斬',
    unfreezeSkillDesc: '解除時停瞬間揮出超大扇形拔刀斬，繞背必暴擊＋全場流血瞬爆！',
    cutInQuote: '「花落之瞬——居合拔刀，一刀兩斷！」',
    starterWeapon: 'sakura_katana',
    description: '主打「時停繞到 Boss 背後→解凍瞬間拔刀秒殺」的極致動作快感流派。',
    luckBonus: 0.05,
    goldMult: 1.0,
    baseGuard: 3,
    moveSpeed: 8.3,
    stopDrainPerSec: 19,
    tacticalSkill: {
      id: 'sakura_iaido',
      name: '櫻華連閃',
      shortName: '連閃',
      icon: '🌸',
      cooldownSec: 3.4,
      description: '常態下極速橫斬疊加 4 層流血，為下一次解凍拔刀蓄滿爆發。',
    },
  },
  {
    id: 'gilded',
    name: '鎏金槍手',
    englishName: 'Gilded Gunslinger',
    role: '彈幕齊射 / 軌道轟炸',
    accentHex: '#facc15',
    accentColor: 0xfacc15,
    portraitUrl: '/art/hero_gilded.png',
    cardUrl: '/art/card_gilded.jpg',
    unfreezeSkillName: '黃金時刻・全彈齊射',
    unfreezeSkillDesc: '解除時停瞬間齊射 12 發追蹤金彈並降下黃金軌道砲，命中噴發金幣！',
    cutInQuote: '「全彈鎖定——黃金時刻，開火！」',
    starterWeapon: 'gilded_pistols',
    description: '遠程高頻輸出手，解凍瞬間將全場鎖定目標轟成漫天金幣。',
    luckBonus: 0.14,
    goldMult: 1.2,
    baseGuard: 2,
    moveSpeed: 7.9,
    stopDrainPerSec: 19,
    tacticalSkill: {
      id: 'gilded_fanfire',
      name: '鎏金扇射',
      shortName: '扇射',
      icon: '🔥',
      cooldownSec: 3.6,
      description: '常態下朝前方傾瀉 7 發貫穿金彈掃蕩機甲群。',
    },
  },
  {
    id: 'hacker',
    name: '霓虹駭客',
    englishName: 'Neon Hacker',
    role: '極致幸運 / 狂賺刷寶',
    accentHex: '#34d399',
    accentColor: 0x34d399,
    portraitUrl: '/art/hero_hacker.png',
    cardUrl: '/art/card_hacker.jpg',
    unfreezeSkillName: '超頻點金駭入',
    unfreezeSkillDesc: '解除時停瞬間駭入周圍所有敵人，引爆連鎖代碼雷電並直接噴出金幣與時間碎片！',
    cutInQuote: '「系統權限覆寫——點金協定啟動！」',
    starterWeapon: 'cyber_whip',
    description: '超高幸運值與金幣倍率！農基地強化、越級偷金庫與刷傳說永久裝備的首選化身。',
    luckBonus: 0.45,
    goldMult: 1.5,
    baseGuard: 2,
    moveSpeed: 8.2,
    stopDrainPerSec: 18,
    tacticalSkill: {
      id: 'hacker_surge',
      name: '病毒超頻',
      shortName: '駭入',
      icon: '💚',
      cooldownSec: 3.8,
      description: '常態下釋放範圍電磁駭入脈衝，連鎖癱瘓敵群並額外掉落金幣。',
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
  description: string;
}

export const TECH_CHIPS: TechChipSpec[] = [
  {
    id: 'multi_shot',
    name: '多重斬擊模組',
    icon: '✦',
    rarity: 'epic',
    rarityLabel: '史詩',
    description: '普攻額外追加刀氣波或額外彈道，刷怪與升級速度倍增。',
  },
  {
    id: 'ricochet_shot',
    name: '連鎖躍遷稜鏡',
    icon: '⤿',
    rarity: 'rare',
    rarityLabel: '稀有',
    description: '攻擊命中後引發連鎖電弧跳躍至鄰近機甲，清群神技。',
  },
  {
    id: 'crimson_bleed',
    name: '緋櫻出血刃',
    icon: '🩸',
    rarity: 'rare',
    rarityLabel: '稀有',
    description: '所有攻擊附帶流血疊層，解除時停瞬間一次引爆高額傷害！',
  },
  {
    id: 'stop_duration',
    name: '時停電容超頻',
    icon: '⏳',
    rarity: 'epic',
    rarityLabel: '史詩',
    description: '時停能量消耗降低 25%，讓你能在凍結世界衝進高危區開完寶箱再撤！',
  },
  {
    id: 'chrono_recharge',
    name: '獵殺充能核心',
    icon: '⚡',
    rarity: 'common',
    rarityLabel: '一般',
    description: '每次擊殺回復 +10% 時停能量，打造無縫「時停→拔刀→再時停」循環。',
  },
  {
    id: 'chrono_nova',
    name: '解凍爆發增幅',
    icon: '💥',
    rarity: 'epic',
    rarityLabel: '史詩',
    description: '解除時停觸發的「化身專屬爆發技」傷害 +45%、範圍 +25%！',
  },
  {
    id: 'time_vampire',
    name: '時間掠奪晶片',
    icon: '⌛',
    rarity: 'rare',
    rarityLabel: '稀有',
    description: '擊殺菁英、寶箱與時間碎片提供的秒數延長效果 +30%。',
  },
  {
    id: 'rapid_trigger',
    name: '光速冷卻迴路',
    icon: '⏩',
    rarity: 'common',
    rarityLabel: '一般',
    description: '自動武器攻速 +20%，且主動超頻技冷卻縮短 18%。',
  },
  {
    id: 'crit_overdrive',
    name: '背擊暴擊超載',
    icon: '🎯',
    rarity: 'rare',
    rarityLabel: '稀有',
    description: '暴擊率 +16%、暴擊傷害 +45%，繞背解凍爆發一刀見底！',
  },
  {
    id: 'gold_power',
    name: '黃金幸運增幅',
    icon: '◆',
    rarity: 'rare',
    rarityLabel: '稀有',
    description: '金幣獲取 +35%、幸運掉寶率大幅提高，每 60 金幣 +7% 全傷害。',
  },
  {
    id: 'magnet_field',
    name: '全區重力磁場',
    icon: '🧲',
    rarity: 'common',
    rarityLabel: '一般',
    description: '大幅擴大經驗球、金幣與時間結晶的吸附半徑（時停中也能極速掃球！）。',
  },
  {
    id: 'aegis_shield',
    name: '量子防護核心',
    icon: '🛡',
    rarity: 'common',
    rarityLabel: '一般',
    description: '立即補滿並額外獲得 +2 格防護盾，大幅減少挨打扣秒風險。',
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
    description: '每級永久提升所有武器、寵物與解凍爆發傷害 +12%。',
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
  reason: 'time_up' | 'aborted';
}

export interface RunRecord extends Omit<RunSummary, 'reason' | 'finalWeaponName' | 'frozenCount' | 'npcRescuedThisRun'> {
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
