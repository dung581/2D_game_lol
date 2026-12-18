import { ChampionKind, EnemyKind, QuestDef, RegionDef, RegionId } from './types';

export const CRITICAL_HIT_ICON_SRC = '/assets/aistudio/criticon.png';
export const PORO_POTION_ICON_SRC = '/assets/icon/poro_health_potion.png';
export const IONIA_POTION_MERCHANT_SRC = '/assets/npc/ionia-potion-merchant.png';
export const PORO_POTION_BASE_HEAL_PERCENT = 8;
export const PORO_POTION_MAX_HEAL_PERCENT = 20;

export function getPoroPotionCapacity(healPercent: number): number {
  return 2 + Number(healPercent >= 10) + Number(healPercent >= 15) + Number(healPercent >= 20);
}

export function getNextPoroPotionUpgrade(healPercent: number): { healPercent: number; cost: number; addsPotion: boolean } | null {
  if (healPercent >= PORO_POTION_MAX_HEAL_PERCENT) return null;
  const nextPercent = healPercent + 1;
  const addsPotion = nextPercent === 10 || nextPercent === 15 || nextPercent === 20;
  // The 15% and 20% capacity premiums carry into later tiers so prices never decrease.
  const milestoneCost = (nextPercent >= 15 ? 2000 : 0) + (nextPercent >= 20 ? 2000 : 0);
  return { healPercent: nextPercent, cost: (nextPercent - 8) * 1000 + milestoneCost, addsPotion };
}
export const CHAMPION_PASSIVES = {
  yasuo: { icon: '/assets/aistudio/yasuo-passive.png', label: 'Đạo Của Lãng Khách' },
  yone: { icon: '/assets/yone/passive.png', label: 'Đạo Của Kẻ Săn' },
};
export const YASUO_PASSIVE_COOLDOWN = 18;
export const YASUO_W_MANA_COST = 22;
export const YASUO_R_MANA_COST = 35;
export const Q3_MIN_COOLDOWN = 1.25;

export const CHAMPION_BASE_STATS = {
  hp: 500,
  attack: 60,
  armor: 20,
  magicResist: 20,
  hpPerLevel: 60,
  attackPerLevel: 10,
  armorPerLevel: 5,
  magicResistPerLevel: 5,
  /** Basic attack interval: 900 ms at level 1, reduced by 5 ms each level. */
  attackIntervalMs: 900,
  attackIntervalPerLevelMs: 5,
  minAttackIntervalMs: 600,
  /** World-space horizontal movement speed in pixels per second. */
  moveSpeed: 320,
} as const;

export function getChampionBasicAttackTime(_champion: ChampionKind, level: number): number {
  const intervalMs = Math.max(
    CHAMPION_BASE_STATS.minAttackIntervalMs,
    CHAMPION_BASE_STATS.attackIntervalMs - (Math.max(1, level) - 1) * CHAMPION_BASE_STATS.attackIntervalPerLevelMs
  );
  return intervalMs / 1000;
}

export function getChampionAttackSpeedScale(champion: ChampionKind, level: number): number {
  return CHAMPION_BASE_STATS.attackIntervalMs / (getChampionBasicAttackTime(champion, level) * 1000);
}

export function getChampionQCooldown(champion: ChampionKind, level: number): number {
  const baseCooldown = champion === 'yone' ? 0.8 : 0.65;
  return baseCooldown / getChampionAttackSpeedScale(champion, level);
}

export const LAST_BREATH_ICON_SRC = '/assets/aistudio/image_0fc5ddfc.png';
export const CHAMPION_PORTRAITS = {
  yasuo: '/assets/aistudio/yasuo-hud-portrait.png',
  yone: '/assets/yone/portrait.png',
};
export const DEV_CHAMPION_LEVEL = 30;
export const YASUO_TORNADO = { speed: 640, life: 0.65 };
export const LAST_BREATH = { range: 285, groupRadius: 115, duration: 0.96 };

export const SWEEPING_BLADE = {
  hitCooldown: 0.75,
  missCooldown: 3,
  markDuration: 3,
};

export const WEAPON_TIERS = [
  { name: 'Kiếm Thép Lãng Khách', atkBonus: 0, cost: 0, color: '#cbd5e1' },
  { name: 'Phong Kiếm Ionia', atkBonus: 18, cost: 160, color: '#2dd4bf' },
  { name: 'Bão Tố Đoạn Hồn', atkBonus: 42, cost: 420, color: '#38bdf8' },
  { name: 'Vô Cực Phong Kiếm', atkBonus: 78, cost: 880, color: '#fbbf24' },
];

export const ARMOR_TIERS = [
  { name: 'Áo Vải Lãng Du', hpBonus: 0, defBonus: 0, cost: 0 },
  { name: 'Giáp Vai Cổ Tự', hpBonus: 90, defBonus: 6, cost: 140 },
  { name: 'Giáp Gió Bất Khuất', hpBonus: 210, defBonus: 14, cost: 380 },
  { name: 'Chiến Giáp Runeterra', hpBonus: 390, defBonus: 25, cost: 780 },
];

export const QUESTS: QuestDef[] = [
  {
    id: 'q_tutorial_wasteland',
    title: 'Thoát Khỏi Đèo Hoang',
    description: 'Thử chiêu thức và tiêu diệt 3 kẻ truy sát nơi hoang mạc để mở đường tới Làng Cổ Ionia.',
    regionHint: 'Đèo Gió Hoang Vắng',
    targetEnemyKind: 'wasteland_stalker',
    targetCount: 3,
    rewardGold: 90,
    rewardExp: 80,
    unlocksRegion: 'ionia_village',
  },
  {
    id: 'q_ionia_spirits',
    title: 'Thanh Tẩy Rừng Linh Hồn',
    description: 'Tiêu diệt Bóng Ma Rừng đang quấy nhiễu vùng rừng cổ Ionia.',
    regionHint: 'Rừng Linh Hồn Ionia',
    targetEnemyKind: 'spirit_wisp',
    targetCount: 5,
    rewardGold: 180,
    rewardExp: 140,
  },
  {
    id: 'q_ionia_boss',
    title: 'Trảm Ác Linh Azakana',
    description: 'Dùng Lốc Xoáy (Q3) và Trăn Trối (R) đánh bại Ác Linh Azakana ở cuối Rừng Linh Hồn.',
    regionHint: 'Rừng Linh Hồn Ionia',
    targetEnemyKind: 'boss_azakana',
    targetCount: 1,
    rewardGold: 320,
    rewardExp: 280,
    unlocksRegion: 'noxus_bastion',
  },
  {
    id: 'q_noxus_troopers',
    title: 'Đột Kích Tiền Đồn Noxus',
    description: 'Tiến vào Pháo Đài Noxus và hạ gục 6 Lính Xung Kích Noxus.',
    regionHint: 'Pháo Đài Noxus',
    targetEnemyKind: 'noxus_trooper',
    targetCount: 6,
    rewardGold: 420,
    rewardExp: 420,
  },
  {
    id: 'q_noxus_boss',
    title: 'Quyết Đấu Tướng Quân Darius',
    description: 'Hạ gục Darius Bóng Tối tại đỉnh Pháo Đài Noxus để mở đường tới Shurima.',
    regionHint: 'Pháo Đài Noxus',
    targetEnemyKind: 'boss_darius',
    targetCount: 1,
    rewardGold: 680,
    rewardExp: 650,
    unlocksRegion: 'shurima_ruins',
  },
  {
    id: 'q_shurima_final',
    title: 'Chinh Phục Đĩa Mặt Trời',
    description: 'Khám phá Phế Tích Shurima và đánh bại Hoàng Đế Cát Azir Huyễn Ảnh.',
    regionHint: 'Phế Tích Shurima',
    targetEnemyKind: 'boss_azir',
    targetCount: 1,
    rewardGold: 1200,
    rewardExp: 1200,
  },
];

export interface EnemyTemplate {
  name: string;
  isBoss: boolean;
  isDummy?: boolean;
  botChampion?: ChampionKind;
  hovers?: boolean;
  w: number;
  h: number;
  hp: number;
  atk: number;
  expReward: number;
  goldReward: number;
  speed: number;
  attackRange: number;
  attackType: 'melee' | 'ranged' | 'leap' | 'summon';
  telegraphDuration: number;
  primaryColor: string;
  accentColor: string;
}

const DUEL_BOT = {
  isBoss: false, w: 38, h: 68, hp: 438, atk: 58, expReward: 0, goldReward: 0,
  speed: 232, attackRange: 172, attackType: 'melee', telegraphDuration: 0.24, primaryColor: '#111827',
} as const;

export const ENEMY_TEMPLATES: Record<EnemyKind, EnemyTemplate> = {
  yasuo_bot: { ...DUEL_BOT, name: 'Bot Yasuo', botChampion: 'yasuo', accentColor: '#67e8f9' },
  yone_bot: { ...DUEL_BOT, name: 'Bot Yone', botChampion: 'yone', accentColor: '#fb7185' },
  wasteland_stalker: {
    name: 'Kẻ Truy Sát Hoang Mạc',
    isBoss: false,
    w: 42,
    h: 64,
    hp: 155,
    atk: 13,
    expReward: 28,
    goldReward: 26,
    speed: 86,
    attackRange: 64,
    attackType: 'melee',
    telegraphDuration: 0.6,
    primaryColor: '#3f3f46',
    accentColor: '#a1a1aa',
  },
  wasteland_scout: {
    name: 'Lính Canh Hoang Đảo',
    isBoss: false,
    w: 40,
    h: 62,
    hp: 130,
    atk: 14,
    expReward: 30,
    goldReward: 28,
    speed: 68,
    attackRange: 340,
    attackType: 'ranged',
    telegraphDuration: 0.72,
    primaryColor: '#52525b',
    accentColor: '#f59e0b',
  },
  dummy: {
    name: 'Bù Nhìn Tập Kiếm',
    isBoss: false,
    isDummy: true,
    w: 38,
    h: 68,
    hp: Number.POSITIVE_INFINITY,
    atk: 0,
    expReward: 0,
    goldReward: 0,
    speed: 0,
    attackRange: 0,
    attackType: 'melee',
    telegraphDuration: 0.5,
    primaryColor: '#a16207',
    accentColor: '#fef08a',
  },
  spirit_wisp: {
    name: 'Bóng Ma Rừng',
    isBoss: false,
    hovers: true,
    w: 42,
    h: 54,
    hp: 220,
    atk: 20,
    expReward: 40,
    goldReward: 32,
    speed: 102,
    attackRange: 64,
    attackType: 'melee',
    telegraphDuration: 0.45,
    primaryColor: '#0f766e',
    accentColor: '#5eead4',
  },
  shadow_archer: {
    name: 'Xạ Thủ Bóng Tối',
    isBoss: false,
    w: 40,
    h: 62,
    hp: 185,
    atk: 23,
    expReward: 48,
    goldReward: 38,
    speed: 80,
    attackRange: 380,
    attackType: 'ranged',
    telegraphDuration: 0.6,
    primaryColor: '#4c1d95',
    accentColor: '#c084fc',
  },
  boss_azakana: {
    name: 'Ác Linh Azakana',
    isBoss: true,
    w: 76,
    h: 96,
    hp: 1150,
    atk: 34,
    expReward: 250,
    goldReward: 260,
    speed: 138,
    attackRange: 360,
    attackType: 'leap',
    telegraphDuration: 0.65,
    primaryColor: '#881337',
    accentColor: '#fb7185',
  },
  noxus_trooper: {
    name: 'Lính Xung Kích Noxus',
    isBoss: false,
    w: 48,
    h: 68,
    hp: 240,
    atk: 28,
    expReward: 74,
    goldReward: 55,
    speed: 115,
    attackRange: 72,
    attackType: 'melee',
    telegraphDuration: 0.5,
    primaryColor: '#7f1d1d',
    accentColor: '#f87171',
  },
  noxus_cannoneer: {
    name: 'Pháo Thủ Hắc Hỏa',
    isBoss: false,
    w: 52,
    h: 68,
    hp: 210,
    atk: 34,
    expReward: 84,
    goldReward: 64,
    speed: 68,
    attackRange: 440,
    attackType: 'ranged',
    telegraphDuration: 0.72,
    primaryColor: '#450a0a',
    accentColor: '#fb923c',
  },
  boss_darius: {
    name: 'Tướng Quân Darius Bóng Tối',
    isBoss: true,
    w: 84,
    h: 108,
    hp: 1650,
    atk: 46,
    expReward: 460,
    goldReward: 480,
    speed: 145,
    attackRange: 140,
    attackType: 'leap',
    telegraphDuration: 0.68,
    primaryColor: '#450a0a',
    accentColor: '#ef4444',
  },
  sand_sentinel: {
    name: 'Vệ Binh Cát Shurima',
    isBoss: false,
    w: 46,
    h: 72,
    hp: 380,
    atk: 42,
    expReward: 125,
    goldReward: 95,
    speed: 132,
    attackRange: 88,
    attackType: 'melee',
    telegraphDuration: 0.45,
    primaryColor: '#92400e',
    accentColor: '#fbbf24',
  },
  sun_mage: {
    name: 'Pháp Sư Thái Dương',
    isBoss: false,
    hovers: true,
    w: 44,
    h: 68,
    hp: 320,
    atk: 48,
    expReward: 140,
    goldReward: 108,
    speed: 82,
    attackRange: 460,
    attackType: 'ranged',
    telegraphDuration: 0.65,
    primaryColor: '#78350f',
    accentColor: '#fde047',
  },
  boss_azir: {
    name: 'Hoàng Đế Cát Azir Huyễn Ảnh',
    isBoss: true,
    hovers: true,
    w: 88,
    h: 116,
    hp: 2900,
    atk: 58,
    expReward: 900,
    goldReward: 950,
    speed: 130,
    attackRange: 480,
    attackType: 'summon',
    telegraphDuration: 0.72,
    primaryColor: '#713f12',
    accentColor: '#facc15',
  },
};

export const REGIONS: Record<RegionId, RegionDef> = {
  wasteland_prologue: {
    id: 'wasteland_prologue',
    name: 'Đèo Gió Hoang Vắng',
    subtitle: 'Khúc Mở Đầu · Luyện Kiếm',
    bgImage: '/src/assets/images/region_shurima_bg_1797381567048.jpg',
    width: 2300,
    height: 900,
    groundY: 700,
    ambientColor: '#94a3b8',
    skyTop: '#0b0c12',
    skyBottom: '#1c1921',
    particleType: 'sand',
    spawnX: 160,
    spawnY: 620,
    platforms: [
      { x: 0, y: 700, w: 2300, h: 240, style: 'stone' },
      { x: 380, y: 565, w: 260, h: 22, oneWay: true, style: 'stone' },
      { x: 780, y: 460, w: 280, h: 22, oneWay: true, style: 'sandstone' },
      { x: 1200, y: 560, w: 280, h: 22, oneWay: true, style: 'stone' },
      { x: 1600, y: 455, w: 260, h: 22, oneWay: true, style: 'sandstone' },
    ],
    portals: [
      {
        id: 'prologue_to_village',
        x: 2170,
        y: 700,
        targetRegion: 'ionia_village',
        targetX: 260,
        targetY: 620,
        label: 'Làng Cổ Ionia',
        requiredQuestIndex: 1,
      },
    ],
    npcs: [],
    spawns: [
      { kind: 'wasteland_stalker', x: 560, y: 700, patrolMinX: 430, patrolMaxX: 720, respawnSec: 8 },
      { kind: 'wasteland_scout', x: 920, y: 460, patrolMinX: 800, patrolMaxX: 1030, respawnSec: 9 },
      { kind: 'wasteland_stalker', x: 1180, y: 700, patrolMinX: 980, patrolMaxX: 1380, respawnSec: 8 },
      { kind: 'wasteland_stalker', x: 1580, y: 700, patrolMinX: 1420, patrolMaxX: 1820, respawnSec: 8 },
      { kind: 'wasteland_scout', x: 1730, y: 455, patrolMinX: 1620, patrolMaxX: 1840, respawnSec: 9 },
    ],
  },

  ionia_village: {
    id: 'ionia_village',
    name: 'Làng Cổ Ionia',
    subtitle: 'Khu An Toàn · Đạo Quán Gió',
    bgImage: '/src/assets/images/region_ionia_bg_1797381566781.jpg',
    width: 1900,
    height: 900,
    groundY: 700,
    ambientColor: '#2dd4bf',
    skyTop: '#0b1d26',
    skyBottom: '#163842',
    particleType: 'sakura',
    isSafeZone: true,
    spawnX: 260,
    spawnY: 620,
    platforms: [
      { x: 0, y: 700, w: 1900, h: 240, style: 'moss' },
      { x: 240, y: 560, w: 260, h: 22, oneWay: true, style: 'wood' },
      { x: 640, y: 470, w: 280, h: 22, oneWay: true, style: 'wood' },
      { x: 1040, y: 550, w: 300, h: 22, oneWay: true, style: 'wood' },
      { x: 1420, y: 440, w: 260, h: 22, oneWay: true, style: 'wood' },
    ],
    portals: [
      {
        id: 'to_ionia_forest',
        x: 1760,
        y: 700,
        targetRegion: 'ionia_forest',
        targetX: 160,
        targetY: 620,
        label: 'Rừng Linh Hồn',
      },
    ],
    npcs: [
      {
        id: 'elder_souma',
        name: 'Sư Phụ Souma',
        title: 'Nhiệm Vụ Runeterra',
        x: 420,
        y: 700,
        dialog: 'Ngọn gió đang xao động khắp Runeterra, Yasuo. Hãy hoàn thành thử thách từng vùng đất!',
      },
      {
        id: 'merchant_arelia',
        name: 'Arelia',
        title: 'Thương Nhân Dược Phẩm',
        x: 860,
        y: 700,
        dialog: 'Ngươi đã vượt qua Đèo Gió. Cầm lấy Bình máu Poro này trước khi tiến vào Rừng Linh Hồn!',
      },
    ],
    spawns: [
      { kind: 'dummy', x: 1320, y: 700, patrolMinX: 1320, patrolMaxX: 1320, respawnSec: 2 },
    ],
  },

  ionia_forest: {
    id: 'ionia_forest',
    name: 'Rừng Linh Hồn Ionia',
    subtitle: 'Vùng Chiến Đấu · Cấp 1–4',
    bgImage: '/src/assets/images/region_ionia_bg_1797381566781.jpg',
    width: 3000,
    height: 900,
    groundY: 700,
    ambientColor: '#5eead4',
    skyTop: '#071720',
    skyBottom: '#13353d',
    particleType: 'spirit',
    spawnX: 160,
    spawnY: 620,
    platforms: [
      { x: 0, y: 700, w: 3000, h: 240, style: 'moss' },
      { x: 340, y: 560, w: 260, h: 22, oneWay: true, style: 'wood' },
      { x: 680, y: 430, w: 280, h: 22, oneWay: true, style: 'wood' },
      { x: 1050, y: 540, w: 300, h: 22, oneWay: true, style: 'stone' },
      { x: 1460, y: 420, w: 260, h: 22, oneWay: true, style: 'wood' },
      { x: 1840, y: 550, w: 320, h: 22, oneWay: true, style: 'stone' },
      { x: 2260, y: 430, w: 280, h: 22, oneWay: true, style: 'wood' },
    ],
    portals: [
      {
        id: 'back_to_village',
        x: 90,
        y: 700,
        targetRegion: 'ionia_village',
        targetX: 1640,
        targetY: 620,
        label: 'Làng Cổ Ionia',
      },
      {
        id: 'to_noxus',
        x: 2890,
        y: 700,
        targetRegion: 'noxus_bastion',
        targetX: 160,
        targetY: 620,
        label: 'Pháo Đài Noxus',
        requiredQuestIndex: 3,
      },
    ],
    npcs: [],
    spawns: [
      { kind: 'spirit_wisp', x: 520, y: 700, patrolMinX: 380, patrolMaxX: 760, respawnSec: 6 },
      { kind: 'spirit_wisp', x: 820, y: 430, patrolMinX: 690, patrolMaxX: 940, respawnSec: 6 },
      { kind: 'shadow_archer', x: 1180, y: 540, patrolMinX: 1060, patrolMaxX: 1330, respawnSec: 7 },
      { kind: 'spirit_wisp', x: 1360, y: 700, patrolMinX: 1150, patrolMaxX: 1640, respawnSec: 6 },
      { kind: 'shadow_archer', x: 1580, y: 420, patrolMinX: 1470, patrolMaxX: 1700, respawnSec: 7 },
      { kind: 'spirit_wisp', x: 1960, y: 550, patrolMinX: 1850, patrolMaxX: 2140, respawnSec: 6 },
      { kind: 'shadow_archer', x: 2140, y: 700, patrolMinX: 1920, patrolMaxX: 2380, respawnSec: 7 },
      { kind: 'boss_azakana', x: 2580, y: 700, patrolMinX: 2320, patrolMaxX: 2800, respawnSec: 18 },
    ],
  },

  noxus_bastion: {
    id: 'noxus_bastion',
    name: 'Pháo Đài Noxus',
    subtitle: 'Vùng Chiến Đấu · Cấp 4–8',
    bgImage: '/src/assets/images/region_noxus_bg_1797381566853.jpg',
    width: 3100,
    height: 900,
    groundY: 700,
    ambientColor: '#f87171',
    skyTop: '#16090c',
    skyBottom: '#2d1115',
    particleType: 'ember',
    spawnX: 160,
    spawnY: 620,
    platforms: [
      { x: 0, y: 700, w: 3100, h: 240, style: 'iron' },
      { x: 380, y: 560, w: 280, h: 24, oneWay: true, style: 'iron' },
      { x: 760, y: 440, w: 280, h: 24, oneWay: true, style: 'iron' },
      { x: 1140, y: 550, w: 320, h: 24, oneWay: true, style: 'iron' },
      { x: 1560, y: 420, w: 280, h: 24, oneWay: true, style: 'iron' },
      { x: 1940, y: 550, w: 320, h: 24, oneWay: true, style: 'iron' },
      { x: 2380, y: 430, w: 260, h: 24, oneWay: true, style: 'iron' },
    ],
    portals: [
      {
        id: 'back_to_forest',
        x: 90,
        y: 700,
        targetRegion: 'ionia_forest',
        targetX: 2740,
        targetY: 620,
        label: 'Rừng Linh Hồn',
      },
      {
        id: 'to_shurima',
        x: 2980,
        y: 700,
        targetRegion: 'shurima_ruins',
        targetX: 160,
        targetY: 620,
        label: 'Phế Tích Shurima',
        requiredQuestIndex: 5,
      },
    ],
    npcs: [],
    spawns: [
      { kind: 'noxus_trooper', x: 520, y: 700, patrolMinX: 380, patrolMaxX: 780, respawnSec: 6 },
      { kind: 'noxus_cannoneer', x: 890, y: 440, patrolMinX: 770, patrolMaxX: 1020, respawnSec: 7 },
      { kind: 'noxus_trooper', x: 1260, y: 550, patrolMinX: 1150, patrolMaxX: 1440, respawnSec: 6 },
      { kind: 'noxus_trooper', x: 1480, y: 700, patrolMinX: 1240, patrolMaxX: 1760, respawnSec: 6 },
      { kind: 'noxus_cannoneer', x: 1690, y: 420, patrolMinX: 1570, patrolMaxX: 1820, respawnSec: 7 },
      { kind: 'noxus_trooper', x: 2060, y: 550, patrolMinX: 1950, patrolMaxX: 2240, respawnSec: 6 },
      { kind: 'noxus_cannoneer', x: 2200, y: 700, patrolMinX: 1980, patrolMaxX: 2400, respawnSec: 7 },
      { kind: 'boss_darius', x: 2680, y: 700, patrolMinX: 2400, patrolMaxX: 2880, respawnSec: 20 },
    ],
  },

  shurima_ruins: {
    id: 'shurima_ruins',
    name: 'Phế Tích Shurima',
    subtitle: 'Vùng Chiến Đấu · Cấp 8+',
    bgImage: '/src/assets/images/region_shurima_bg_1797381567048.jpg',
    width: 3200,
    height: 900,
    groundY: 700,
    ambientColor: '#fbbf24',
    skyTop: '#241507',
    skyBottom: '#42280c',
    particleType: 'sand',
    spawnX: 160,
    spawnY: 620,
    platforms: [
      { x: 0, y: 700, w: 3200, h: 240, style: 'sandstone' },
      { x: 360, y: 560, w: 280, h: 24, oneWay: true, style: 'sandstone' },
      { x: 740, y: 430, w: 290, h: 24, oneWay: true, style: 'sandstone' },
      { x: 1130, y: 540, w: 320, h: 24, oneWay: true, style: 'sandstone' },
      { x: 1560, y: 410, w: 280, h: 24, oneWay: true, style: 'sandstone' },
      { x: 1960, y: 540, w: 320, h: 24, oneWay: true, style: 'sandstone' },
      { x: 2400, y: 420, w: 280, h: 24, oneWay: true, style: 'sandstone' },
    ],
    portals: [
      {
        id: 'back_to_noxus',
        x: 90,
        y: 700,
        targetRegion: 'noxus_bastion',
        targetX: 2820,
        targetY: 620,
        label: 'Pháo Đài Noxus',
      },
    ],
    npcs: [],
    spawns: [
      { kind: 'sand_sentinel', x: 540, y: 700, patrolMinX: 380, patrolMaxX: 780, respawnSec: 6 },
      { kind: 'sun_mage', x: 880, y: 430, patrolMinX: 750, patrolMaxX: 1010, respawnSec: 7 },
      { kind: 'sand_sentinel', x: 1280, y: 540, patrolMinX: 1140, patrolMaxX: 1430, respawnSec: 6 },
      { kind: 'sand_sentinel', x: 1540, y: 700, patrolMinX: 1320, patrolMaxX: 1800, respawnSec: 6 },
      { kind: 'sun_mage', x: 1700, y: 410, patrolMinX: 1570, patrolMaxX: 1820, respawnSec: 7 },
      { kind: 'sand_sentinel', x: 2100, y: 540, patrolMinX: 1970, patrolMaxX: 2260, respawnSec: 6 },
      { kind: 'sun_mage', x: 2280, y: 700, patrolMinX: 2050, patrolMaxX: 2460, respawnSec: 7 },
      { kind: 'boss_azir', x: 2760, y: 700, patrolMinX: 2460, patrolMaxX: 3000, respawnSec: 22 },
    ],
  },
};

export const REGION_ORDER: RegionId[] = [
  'wasteland_prologue',
  'ionia_village',
  'ionia_forest',
  'noxus_bastion',
  'shurima_ruins',
];
