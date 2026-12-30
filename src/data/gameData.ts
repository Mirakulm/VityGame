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

// 4 Playable Articulated 3D Voxel Heroes — EACH with 3 Active Action Skills + Signature Unfreeze Ultimate!
export const AVATARS: AvatarSpec[] = [
  {
    id: 'chrono',
    name: '時空行者',
    englishName: 'Chrono Walker',
    role: '控場連斬 / 穹頂劍雨',
    accentHex: '#22d3ee',
    accentColor: 0x22d3ee,
    portraitUrl: '/art/hero_chrono.png',
    cardUrl: '/art/card_chrono.jpg',
    unfreezeSkillName: '重力奇點裂破',
    unfreezeSkillDesc: '解除時停瞬間躍空砸地展開重力奇點，牽引敵群並粉碎所有靜止彈幕！',
    cutInQuote: '「時間解凍——重力奇點，裂破！」',
    starterWeapon: 'chrono_twinblade',
    description: '雙持時空光刃的全能控場主角，具備瞬身穿刺、騰空旋風斬與穹頂劍雨三段動作連技！',
    luckBonus: 0.08,
    goldMult: 1.0,
    baseGuard: 3,
    moveSpeed: 8.0,
    stopDrainPerSec: 15,
    skill1: {
      id: 'chrono_blink',
      name: '裂空閃斬',
      shortName: '閃斬',
      icon: '⚡',
      cooldownSec: 3.4,
      description: '高速瞬身突進留下一排光刃殘影，撕裂路徑上所有敵人！',
    },
    skill2: {
      id: 'chrono_vortex',
      name: '時空旋風斬',
      shortName: '旋風',
      icon: '🌀',
      cooldownSec: 6.2,
      description: '騰空 360° 迴旋雙刃龍捲風，持續連擊並捲碎周圍敵方子彈！',
    },
    skill3: {
      id: 'chrono_swordrain',
      name: '穹頂光劍雨',
      shortName: '劍雨',
      icon: '☄️',
      cooldownSec: 10.5,
      description: '躍起高舉雙刃召喚 14 把 3D 巨型光劍從天而降，轟炸整片戰場！',
    },
  },
  {
    id: 'sakura',
    name: '緋櫻武士',
    englishName: 'Sakura Samurai',
    role: '居合拔刀 / 次元斬斷',
    accentHex: '#f472b6',
    accentColor: 0xf472b6,
    portraitUrl: '/art/hero_sakura.png',
    cardUrl: '/art/card_sakura.jpg',
    unfreezeSkillName: '居合・一閃拔刀斬',
    unfreezeSkillDesc: '解除時停瞬間低姿拔刀一閃，繞背必暴擊＋引爆全場流血！',
    cutInQuote: '「花落之瞬——居合拔刀，一刀兩斷！」',
    starterWeapon: 'sakura_katana',
    description: '高機動霓虹太刀劍豪，結合收刀居合突斬、千櫻龍捲與全場次元斬斷，打擊感最炸裂！',
    luckBonus: 0.05,
    goldMult: 1.0,
    baseGuard: 3,
    moveSpeed: 8.5,
    stopDrainPerSec: 19,
    skill1: {
      id: 'sakura_iaido',
      name: '緋櫻居合閃',
      shortName: '居合',
      icon: '🌸',
      cooldownSec: 3.0,
      description: '低姿收刀蓄勢後極速貫穿一閃，附帶 4 層流血與華麗櫻花尾跡！',
    },
    skill2: {
      id: 'sakura_tempest',
      name: '千櫻龍捲舞',
      shortName: '千櫻',
      icon: '🌪️',
      cooldownSec: 6.0,
      description: '躍起旋轉捲起巨大粉金櫻花劍刃風暴，多段斬殺周圍敵群！',
    },
    skill3: {
      id: 'sakura_judgement',
      name: '奧義・次元斬斷',
      shortName: '次元斬',
      icon: '⚔️',
      cooldownSec: 10.2,
      description: '高空收刀引爆 8 道交錯空間斬裂線，瞬間秒殺範圍內所有敵人！',
    },
  },
  {
    id: 'gilded',
    name: '鎏金槍手',
    englishName: 'Gilded Gunslinger',
    role: '極速槍舞 / 衛星砲擊',
    accentHex: '#facc15',
    accentColor: 0xfacc15,
    portraitUrl: '/art/hero_gilded.png',
    cardUrl: '/art/card_gilded.jpg',
    unfreezeSkillName: '黃金時刻・全彈齊射',
    unfreezeSkillDesc: '解除時停瞬間齊射 12 發追蹤金彈並召喚黃金軌道砲，命中爆金幣！',
    cutInQuote: '「全彈鎖定——黃金時刻，開火！」',
    starterWeapon: 'gilded_pistols',
    description: '雙槍雜技神射手，擁有滑步扇射、360° 槍林彈雨轉圈與衛星雷射轟炸！',
    luckBonus: 0.14,
    goldMult: 1.25,
    baseGuard: 2,
    moveSpeed: 8.1,
    stopDrainPerSec: 19,
    skill1: {
      id: 'gilded_slide',
      name: '滑步雙槍掃射',
      shortName: '滑射',
      icon: '🔫',
      cooldownSec: 3.2,
      description: '戰術滑步拉開距離同時傾瀉 9 發貫穿黃金穿甲彈！',
    },
    skill2: {
      id: 'gilded_bulletstorm',
      name: '黃金槍舞風暴',
      shortName: '槍舞',
      icon: '💥',
      cooldownSec: 6.4,
      description: '騰空高速自轉向 360° 狂掃 24 發追蹤金彈與手榴彈爆破！',
    },
    skill3: {
      id: 'gilded_orbital',
      name: '衛星賞金雷射',
      shortName: '軌道砲',
      icon: '🛰️',
      cooldownSec: 10.5,
      description: '鎖定戰場召喚 7 道天降黃金衛星光柱連續轟炸，擊殺爆雙倍金幣！',
    },
  },
  {
    id: 'hacker',
    name: '霓虹駭客',
    englishName: 'Neon Hacker',
    role: '矩陣雷爆 / 極致刷金',
    accentHex: '#34d399',
    accentColor: 0x34d399,
    portraitUrl: '/art/hero_hacker.png',
    cardUrl: '/art/card_hacker.jpg',
    unfreezeSkillName: '超頻點金駭入',
    unfreezeSkillDesc: '解除時停瞬間駭入全場敵人，傳導綠色雷電並直接挖出金幣與時間碎片！',
    cutInQuote: '「系統權限覆寫——點金協定啟動！」',
    starterWeapon: 'cyber_whip',
    description: '高幸運刷寶王者，具備代碼瞬移、EMP 病毒矩陣與系統超頻全屏點金風暴！',
    luckBonus: 0.45,
    goldMult: 1.55,
    baseGuard: 2,
    moveSpeed: 8.4,
    stopDrainPerSec: 18,
    skill1: {
      id: 'hacker_blink',
      name: '代碼瞬移爆破',
      shortName: '瞬駭',
      icon: '💚',
      cooldownSec: 3.1,
      description: '數據化瞬移衝刺並在起點與終點引爆雙重電磁代碼衝擊波！',
    },
    skill2: {
      id: 'hacker_emp',
      name: '病毒矩陣領域',
      shortName: '矩陣',
      icon: '⚡',
      cooldownSec: 6.2,
      description: '高舉終端展開駭客能量環，連鎖電擊敵群並清除來襲彈幕！',
    },
    skill3: {
      id: 'hacker_jackpot',
      name: '超頻點金風暴',
      shortName: '點金',
      icon: '🪙',
      cooldownSec: 10.0,
      description: '駭入整座實驗室降下綠色代碼雷雨，把命中的敵人直接爆成金幣噴泉！',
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
  reason: 'time_up' | 'aborted';
}

export interface RunRecord
  extends Omit<RunSummary, 'reason' | 'finalWeaponName' | 'frozenCount' | 'npcRescuedThisRun' | 'maxCombo'> {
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
