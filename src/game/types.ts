import type { IoniaGear } from './systems/ioniaGear';
import type { TrialChampion } from './systems/championTrial';
import type { BagGroundDrop } from './systems/bagItems';
import type { CombatResource, ResourceMeter } from './systems/combatResource';
import type { IreliaRVolleyVisual } from './systems/ireliaRVisual';
import type { IreliaPassiveCast } from './champions/ireliaPassive';
import type { ProjectileHoming } from './systems/homingProjectile';
import type { ChampionBotState } from './championBot';

export type GameScreenState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER' | 'VICTORY';
export type ChampionKind = 'yasuo' | 'yone' | 'karma' | 'shen' | 'irelia' | 'zed';
export type CombatSkill = 'Q' | 'W' | 'E' | 'R';
export type AttackAnimKind = 'basic' | 'q1' | 'q2' | 'q3' | 'eq' | 'w' | 'e' | 'r';
export type DevUnitKind = ChampionKind | EnemyKind;

export type RegionId = 'wasteland_prologue' | 'ionia_bridge' | 'ionia_village' | 'ionia_forest' | 'ionia_wind_temple' | 'ionia_spirit_falls' | 'ionia_border_gate' | 'noxus_bastion' | 'shurima_ruins';

export type EnemyKind =
  | 'yasuo_bot'
  | 'yone_bot'
  | 'zed_bot'
  | 'karma_bot'
  | 'shen_bot'
  | 'irelia_bot'
  | 'wasteland_stalker'
  | 'wasteland_scout'
  | 'dummy'
  | 'spirit_wisp'
  | 'temple_sentinel'
  | 'temple_echo'
  | 'falls_skimmer'
  | 'falls_channeler'
  | 'shadow_archer'
  | 'boss_azakana'
  | 'boss_yone'
  | 'noxus_trooper'
  | 'noxus_cannoneer'
  | 'boss_darius'
  | 'sand_sentinel'
  | 'sun_mage'
  | 'boss_azir';

export interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
  oneWay?: boolean;
  style?: 'wood' | 'stone' | 'iron' | 'sandstone' | 'moss' | 'bridge';
}

export interface Portal {
  id: string;
  x: number;
  y: number;
  targetRegion: RegionId;
  targetX: number;
  targetY: number;
  label: string;
  requiredQuestIndex?: number;
}

export type NpcId = 'temple_shen' | 'border_irelia' | 'merchant_hayun' | 'merchant_arelia' | 'merchant_irelia' | 'merchant_shen';

export interface NpcDef {
  id: NpcId;
  name: string;
  title: string;
  x: number;
  y: number;
  dialog: string;
}

export interface EnemySpawn {
  kind: EnemyKind;
  x: number;
  y: number;
  patrolMinX: number;
  patrolMaxX: number;
  respawnSec: number;
}

export interface RegionDef {
  id: RegionId;
  name: string;
  subtitle: string;
  bgImage: string;
  width: number;
  height: number;
  groundY: number;
  ambientColor: string;
  skyTop: string;
  skyBottom: string;
  particleType: 'sakura' | 'spirit' | 'ember' | 'sand';
  isSafeZone?: boolean;
  resetOnFall?: boolean;
  spawnX: number;
  spawnY: number;
  platforms: Platform[];
  portals: Portal[];
  npcs: NpcDef[];
  spawns: EnemySpawn[];
}

export interface QuestDef {
  id: string;
  title: string;
  description: string;
  regionHint: string;
  targetEnemyKind?: EnemyKind;
  giver?: string;
  targetCount: number;
  rewardGold: number;
  rewardExp: number;
  unlocksRegion?: RegionId;
}

export interface DeathGoldPouch {
  regionId: RegionId;
  x: number;
  y: number;
  amount: number;
}

export interface PlayerSaveData {
  level: number;
  exp: number;
  expToNext: number;
  gold: number;
  hpPotions: number;
  manaPotions?: number;
  manaPotionHealPercent?: number;
  manaPotionBalanceVersion?: 1;
  trialCards?: number;
  shopPurchased?: import("./systems/shopResale").PurchasedStock;
  shopPurchasedPrices?: import("./systems/shopResale").PurchasedPotionPrices;
  templeBellsSolved?: boolean;
  spiritFallsCleared?: boolean;
  templeQuestAccepted?: boolean;
  borderQuestAccepted?: boolean;
  borderSkirmishCleared?: boolean;
  borderWaveKills?: number[];
  campaignRouteVersion?: 2 | 3;
  metChampions?: TrialChampion[];
  bagDrops?: BagGroundDrop[];
  ioniaGearStored?: Partial<Record<IoniaGear, boolean>>;
  /** Dark Seal stack count in half-AP units (0–60). */
  darkSealStacks?: number;
  firstPotionGranted: boolean;
  hpPotionHealPercent: number;
  currentRegion: RegionId;
  unlockedRegions: RegionId[];
  questIndex: number;
  /** IDs in chronological completion order (oldest first). */
  questCompletionOrder?: string[];
  questAcceptedIds?: string[];
  starterQuestCompletedIds?: string[];
  questKills: number;
  totalKills: number;
  bossesDefeated: EnemyKind[];
  deathGoldPouch?: DeathGoldPouch;
  ravineQuestRewardClaimed?: boolean;
  bridgeAtakhanCleared?: boolean;
  bridgeWaveKills?: number[];
  ioniaGear?: Partial<Record<IoniaGear, boolean>>;
}

export interface AtakhanAction {
  kind: 'cleave' | 'volley' | 'rupture' | 'dive';
  elapsed: number;
  windup: number;
  facing: 1 | -1;
  originX: number;
  originY: number;
  angle: number;
  zones: Array<{ x: number; y: number; w: number; h: number }>;
  enraged: boolean;
  resolved: boolean;
  diveToX?: number;
  targetRef?: { kind: 'player' } | { kind: 'ally'; id: 'irelia' | 'shen' | 'karma' };
}

export interface EnemyEntity {
  zedMark?: { remaining: number; recordedDamage: number };
  zedHitSources?: Set<string>;
  atakhanAction?: AtakhanAction;
  atakhanMoveIndex?: number;
  atakhanLastMove?: AtakhanAction['kind'];
  atakhanFlightPose?: 'lift'|'glide'|'dive';
  atakhanDiveReadyAt?: number;
  atakhanDodgeCd?: number;
  atakhanEnragedNotified?: boolean;
  uid: number;
  spawnIndex: number;
  kind: EnemyKind;
  name: string;
  /** Transient per-spawn boss encounter flag. */
  bossEngaged?: boolean;
  aggroAlert?: boolean;
  /** Set by an attack against/by a champion bot, never for a dummy. */
  botEngaged?: boolean;
  /** Campaign level, snapshotted when this enemy spawns. */
  level?: number;
  isBoss: boolean;
  isDummy: boolean;
  devPracticeMinion?: boolean;
  bot?: ChampionBotState;
  resource?: CombatResource;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  dummyHealth?: { hp: number; maxHp: number; recoveryTimer: number };
  atk: number;
  magicPower?: number;
  expReward: number;
  goldReward: number;
  patrolMinX: number;
  patrolMaxX: number;
  onGround: boolean;
  airborneTimer: number;
  knockedUpAt: number;
  suspendedTimer: number;
  suspendedMaxDuration?: number;
  stunnedUntilLanding: boolean;
  stunTimer?: number;
  stunMaxDuration?: number;
  shenQSlowUntil?: number;
  shenTauntedUntil?: number;
  shenTauntMaxDuration?: number;
  hitFlashTimer: number;
  aiState: 'patrol' | 'chase' | 'windup' | 'attack' | 'recover';
  aiTimer: number;
  attackCooldown: number;
  telegraphDuration: number;
  attackType: 'melee' | 'ranged' | 'leap' | 'summon';
  markedByETimer: number;
  ireliaMarkTimer?: number;
  dead: boolean;
  retreatTime?: number;
  bridgeSkirmish?: boolean;
  devDrop?: { fromY: number; direction: 1 | -1 };
}

export interface Projectile {
  /** Friendly campaign carrier; never attributed to the player’s combat stats. */
  bridgeAlly?: 'irelia'|'shen'|'karma';
  bridgeAllyMove?: 'basic'|'q'|'r';
  owner?: EnemyEntity;
  homing?: ProjectileHoming;
  lockedTargetOnly?: boolean;
  refundKarmaMantraOnHit?: boolean;
  karmaMantraBlastDamage?: number;
  karmaQVisual?: 'normal' | 'mantra' | 'basic';
  karmaFlight?: import('./systems/karmaProjectileOrigin').KarmaProjectileFlight;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color: string;
  glowColor: string;
  fromPlayer: boolean;
  life: number;
  style: 'arrow' | 'orb' | 'cannon' | 'sunbolt';
  isSkill?: boolean;
  sourceName?: string;
  damageKind?: DamageKind;
  splashRadius?: number;
  piercing?: boolean;
  hitIds?: Set<number>;
  markOnHit?: boolean;
  ireliaPassiveCast?: IreliaPassiveCast;
  ireliaRVolleyVisual?: IreliaRVolleyVisual;
  ireliaRBladeId?: 0 | 1 | 2 | 3;
}

export interface TornadoProjectile {
  x: number;
  y: number;
  vx: number;
  radius: number;
  life: number;
  damage: number;
  hitIds: Set<number>;
  rotation: number;
  owner?: EnemyEntity;
}

export interface WindWallEntity {
  x: number;
  y: number;
  w: number;
  h: number;
  facing: 1 | -1;
  life: number;
  maxLife: number;
  owner?: EnemyEntity;
}

export interface SlashArcEffect {
  x: number;
  y: number;
  facing: 1 | -1;
  angle: number;
  radius: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'q_thrust' | 'q_spin' | 'e_dash' | 'r_slash' | 'yone_w_hit' | 'irelia_r_wall';
  /** Contact height of Vanguard’s Edge before the wall fans out. */
  ireliaRImpactY?: number;
  ireliaRSlow?: { hostile: boolean; hitTarget: object };
  /** Optional moving target of an impact sprite (not part of combat geometry). */
  target?: { x: number; y: number; w: number; h: number };
}

export interface DropItem {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: 'gold';
  amount: number;
  life: number;
  floorY?: number;
  minX?: number;
  maxX?: number;
}

export interface Particle {
  visualOffsetY?:number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
}

export type DamageKind = 'physical' | 'magic' | 'crit' | 'true';

export interface FloatingText {
  visualOffsetY?:number;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  critical: boolean;
  category?: 'damage' | 'status' | 'info';
  life: number;
  maxLife: number;
}

export type PhysicalMagicDamageSplit = { physical: number; magic: number };

export interface DevDamageLogEntry {
  id: number;
  sourceName: string;
  targetName: string;
  hitType: 'basic' | 'skill';
  rawDamage: number;
  finalDamage: number;
  damageSplit?: PhysicalMagicDamageSplit;
  note: string;
  timeSec: number;
}

export interface HudSnapshot {
  tauntRemaining?: number;
  tauntMaxDuration?: number;
  resource?: ResourceMeter;
  hp: number;
  maxHp: number;
  passiveCd: number;
  passiveMaxCd: number;
  yasuoShieldWindow?: number;
  level: number;
  attackDamage: number;
  omnivamp?: number;
  magicPower: number;
  armor: number;
  magicResist: number;
  attackSpeed: number;
  moveSpeed: number;
  exp: number;
  expToNext: number;
  gold: number;
  hpPotions: number;
  manaPotions?: number;
  manaPotionHealPercent?: number;
  trialCards?: number;
  shopPurchased?: import("./systems/shopResale").PurchasedStock;
  shopPurchasedPrices?: import("./systems/shopResale").PurchasedPotionPrices;
  templeBellProgress?: number;
  metChampions?: TrialChampion[];
  trialRemaining?: number;
  manaPotionRegen?: number;
  manaPotionCooldown?: number;
  manaPotionRegenMaxDuration?: number;
  ioniaGearStored?: PlayerSaveData['ioniaGearStored'];
  darkSealStacks?: number;
  doranHelmetStacks?: number;
  bootBuff?: {id:'bootsGlutton'|'bootsImmortal';bonus:number;remaining:number};
  scytheProcGold?: number;
  scytheProcRemaining?: number;
  doranHelmetRemaining?: number;
  firstPotionGranted: boolean;
  hpPotionHealPercent: number;
  hpPotionCooldown: number;
  hpPotionRegenTimer: number;
  hpPotionRegenMaxDuration: number;
  maxPotionCooldown: number;
  qStacks: number;
  qStackTimer: number;
  cdQ: number;
  maxCdQ: number;
  cdW: number;
  maxCdW: number;
  cdE: number;
  maxCdE: number;
  cdR: number;
  maxCdR: number;
  rReadyAirborne: boolean;
  regionId: RegionId;
  regionName: string;
  regionSubtitle: string;
  questIndex: number;
  /** IDs in chronological completion order (oldest first). */
  questCompletionOrder?: string[];
  questAcceptedIds?: string[];
  starterQuestCompletedIds?: string[];
  templeQuestAccepted?: boolean;
  borderQuestAccepted?: boolean;
  questKills: number;
  unlockedRegions: RegionId[];
  totalKills: number;
  bossesDefeated: EnemyKind[];
  nearbyPrompt: string | null;
  deathGoldAmount?: number;
  bossTravelLockReason?: string;
  openingHint?: string;
  atakhanTracePending?: boolean;
  bridgeEncounter?: { integrity:number; maxIntegrity:number; phase:1|2|3; collapsing:boolean };
  bridgeCollapsed?: boolean;
  bridgeRetryAvailable?: boolean;
  nearbyNpcId: NpcId | null;
  ioniaGear?: PlayerSaveData['ioniaGear'];
  activeBoss: {
    resource?: ResourceMeter;
    uid: number;
    name: string;
    isDummy: boolean;
    hp: number;
    maxHp: number;
    shield: number;
    yoneExecuteReady: boolean;
    champion?: ChampionKind;
    level?: number;
    passiveCd: number;
    hpPotionRegenTimer: number;
    hpPotionRegenMaxDuration: number;
    devGear?:IoniaGear[];
    hpPotions?:number;
    mpPotions?:number;
    mpPotionRegen?:number;
    yoneShieldTimer: number;
    yoneSpiritTimer: number | null;
    yoneSpiritMaxDuration: number;
    markedByETimer: number;
    tauntRemaining?: number;
    tauntMaxDuration?: number;
    shenRRemaining?: number;
    crowdControl: 'airborne' | 'stunned' | 'suspended' | null;
    stunRemaining?: number;
    airborneRemaining?: number;
    stunMaxDuration?: number;
    suspendedRemaining?: number;
    suspendedMaxDuration?: number;
  } | null;
  bannerMessage: string | null;
  tutorialFlags: {
    moved: boolean;
    qTornado: boolean;
    windWall: boolean;
    dash: boolean;
    ult: boolean;
  };
  isDevMode: boolean;
  devDuel: boolean;
  duelPlayerExecuteReady: boolean;
  champion: ChampionKind;
  yoneShield: number;
  yoneWShieldTimer: number;
  yoneSpiritTimer: number | null;
  yoneRecallTimer: number | null;
  allyChampion?: {
    karmaMantra: boolean;
    karmaMantraTimer: number;
    ireliaWHoldRemaining?: number;
    ireliaERecastRemaining?: number;
    ireliaPassiveStacks?: number;
    ireliaPassiveRemaining?: number;
    shenEmpowerStacks: number;
    shenRRemaining?: number;
    shenDomeTimer: number;
    moveBoostTimer: number;
    actionTimer: number;
  };
  devSelectedUnit: DevUnitKind;
  devTimeScale: number;
  devGodMode: boolean;
  devNoCooldown: boolean;
  devEnemyAiActive: boolean;
  devAnimationOverride: string;
  devActiveEnemiesCount: number;
  devLastDamageDealt: number;
  devTotalDamageDealt: number;
  devLastDamageTaken: number;
  devTotalDamageTaken: number;
  devDamageLogs: DevDamageLogEntry[];
}
