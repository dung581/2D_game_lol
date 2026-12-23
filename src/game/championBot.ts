import type { KarmaEShieldVisual } from './champions/karmaShield';
import type { ChampionKind } from './types';
import { DUELIST_R_COOLDOWN, LAST_BREATH, Q3_MIN_COOLDOWN, SWEEPING_BLADE } from './worldData';
import { YONE_COOLDOWNS, YONE_MOVES, YONE_Q3_DASH, YONE_R_DAMAGE_SCALE, YONE_R_DASH } from './yone';

export type BotMoveId = 'basic' | 'q1' | 'q2' | 'q3' | 'eq1' | 'eq2' | 'eq3' | 'w' | 'e' | 'r' | 'recall';
export const isBotEQ = (move: BotMoveId|undefined) => move==='eq1'||move==='eq2'||move==='eq3';
type BotSlot = 'basic' | 'q' | 'w' | 'e' | 'r';

export interface BotMove {
  duration: number;
  at: number;
  reach: number;
  power: number;
  slot?: BotSlot;
  cooldown?: number;
  dash?: { distance: number; start: number; end: number };
}

const yasuoSpin: BotMove = { duration: .51, at: .26, reach: 105, power: 1.2, slot: 'e', cooldown: SWEEPING_BLADE.missCooldown, dash: { distance: 146, start: .09, end: .34 } };
const yasuoThrust: BotMove = { duration: 0.44, at: 0.21, reach: 128, power: 1, slot: 'q', cooldown: 0.90 };

export const BOT_MOVES: Record<ChampionKind, Partial<Record<BotMoveId, BotMove>>> = {
  yasuo: {
    basic: { duration: 0.39, at: 0.20, reach: 81, power: 0.78, slot: 'basic', cooldown: 0.9 },
    q1: yasuoThrust,
    q2: yasuoThrust,
    q3: { ...yasuoThrust, at: 0.25, reach: 325, power: 1.45, cooldown: Q3_MIN_COOLDOWN },
    eq1: yasuoSpin, eq2: yasuoSpin, eq3: {...yasuoSpin,power:1.60},
    w: { duration: 0.34, at: 0.14, reach: 0, power: 0, slot: 'w', cooldown: 8.5 },
    e: { duration: 0.34, at: 0.19, reach: 160, power: 0.85, slot: 'e', cooldown: 3,
      dash: { distance: 150, start: 0.05, end: 0.29 } },
    r: { duration: LAST_BREATH.duration, at: 0.61, reach: 120, power: 1.85, slot: 'r', cooldown: DUELIST_R_COOLDOWN,
      dash: { distance: 350, start: 0.14, end: 0.32 } },
  },
  yone: {
    basic: { duration: YONE_MOVES.slashLeft.duration, at: 0.16, reach: 84, power: 0.78, slot: 'basic', cooldown: 0.9 },
    q1: { duration: 0.42, at: 0.20, reach: YONE_MOVES.qLeft.strike.reach, power: 0.95, slot: 'q', cooldown: 0.93 },
    q2: { duration: 0.42, at: 0.20, reach: YONE_MOVES.qRight.strike.reach, power: 0.95, slot: 'q', cooldown: 0.93 },
    q3: { duration: YONE_MOVES.q3.duration, at: 0.22, reach: YONE_MOVES.q3.strike.reach, power: 1.39,
      slot: 'q', cooldown: Q3_MIN_COOLDOWN, dash: YONE_Q3_DASH },
    w: { duration: YONE_MOVES.w.duration, at: YONE_MOVES.w.strike.at, reach: YONE_MOVES.w.strike.reach,
      power: 1.03, slot: 'w', cooldown: YONE_COOLDOWNS.W },
    e: { duration: YONE_MOVES.eStart.duration, at: 0.08, reach: 0, power: 0,
      dash: { distance: 58, start: 0.04, end: 0.19 } },
    r: { duration: YONE_MOVES.r.duration, at: YONE_MOVES.r.strike.at, reach: YONE_MOVES.r.strike.reach,
      power: 1.85 * YONE_R_DAMAGE_SCALE, slot: 'r', cooldown: YONE_COOLDOWNS.R,
      dash: { distance: YONE_R_DASH.distance, start: YONE_MOVES.r.strike.at, end: YONE_R_DASH.endAt } },
    recall: { duration: YONE_MOVES.eBack.duration, at: YONE_MOVES.eBack.duration, reach: 0, power: 0 },
  },
  karma: {},
  shen: {},
  irelia: {},
  zed: {
    basic: { duration: 0.39, at: 0.20, reach: 81, power: 0.78, slot: 'basic', cooldown: 0.9 },
    q1: { duration: 0.42, at: 0.20, reach: 132, power: 1.08, slot: 'q', cooldown: 4.2 },
    q2: { duration: 0.42, at: 0.20, reach: 132, power: 1.08, slot: 'q', cooldown: 4.2 },
  },
};

export interface BotAction {
  move: BotMoveId;
  spec: BotMove;
  elapsed: number;
  rGroundedAtCast?: boolean;
  rDidHit?: boolean;
  x: number;
  y: number;
  endX: number;
  endY: number;
  facing: 1 | -1;
  impacts: Array<{ x: number; y: number }>;
}

export interface YasuoBotPolicy {
  pursuitSpacing: number;
  neuralSpacing?: readonly number[];
  closeGap?: number;
  readMotion?: boolean;
  punishOpening?: boolean;
  thinkPeriod: number;
  retreatBefore: number;
  dashMax: number;
  tornadoMax: number;
  spinMax: number;
}

export const BASELINE_YASUO_BOT_POLICY: Readonly<YasuoBotPolicy> = {
  pursuitSpacing: 96, thinkPeriod: 0.17, retreatBefore: 55, dashMax: 185, tornadoMax: 325, spinMax: 185,
};

// Selected offline using Dev duels; only assigned to sandbox spawns.
export const TRAINED_DEV_YASUO_BOT_POLICY: Readonly<YasuoBotPolicy> = {
  ...BASELINE_YASUO_BOT_POLICY, pursuitSpacing: 66, thinkPeriod: 0.135, retreatBefore: 0,
};

export interface YoneBotPolicy {
  pursuitSpacing: number;
  thinkPeriod: number;
  reactR: boolean;
  eMin: number;
  earlyQ: boolean;
  q3Range: number;
  lowHpRecall: number;
  prioritizeW: boolean;
  retreatBefore: number;
}

export const BASELINE_YONE_BOT_POLICY: Readonly<YoneBotPolicy> = {
  pursuitSpacing: 110, thinkPeriod: 0.17, reactR: false, eMin: 106, earlyQ: false, q3Range: 227, lowHpRecall: 0.23, prioritizeW: false, retreatBefore: 55,
};

export const TRAINED_YONE_BOT_POLICY: Readonly<YoneBotPolicy> = {
  ...BASELINE_YONE_BOT_POLICY, pursuitSpacing: 72, earlyQ: true, retreatBefore: 0,
};

// A deliberately opt-in Dev challenge. Same move specs, cooldowns and damage.
export const HARD_DEV_YASUO_BOT_POLICY: Readonly<YasuoBotPolicy> = {
  ...TRAINED_DEV_YASUO_BOT_POLICY,
  thinkPeriod: 0.06,
  closeGap: 245,
  punishOpening: true,
};

export const HARD_DEV_YONE_BOT_POLICY: Readonly<YoneBotPolicy> = {
  ...TRAINED_YONE_BOT_POLICY, pursuitSpacing: 50, thinkPeriod: 0.07, eMin: 145,
};

export interface ChampionBotState {
  devGear?: import('./systems/devBotGear').DevBotGearState;
  yonePolicy?: Readonly<YoneBotPolicy>;
  ionian?: import('./champions/ionianBot').IonianBotState;
  champion: ChampionKind;
  yasuoPolicy?: Readonly<YasuoBotPolicy>;
  level: number;
  cooldowns: Record<BotSlot, number>;
  action: BotAction | null;
  thinkDelay: number;
  jumpCooldown: number;
  jumpCount: number;
  basicAttackVariant: 1 | 2;
  passiveCd: number;
  qStacks: number;
  qTimer: number;
  q3ReadyFadeTimer: number;
  q3Recovery: number;
  targetLock: number;
  shield: number;
  shieldTimer: number;
  karmaEShieldVisual?: KarmaEShieldVisual;
  yoneWShieldRemaining?: number;
  hpPotions: number;
  hpPotionCooldown: number;
  hpPotionRegenTimer: number;
  hpPotionRegenMaxDuration: number;
  hpPotionRegenTickTimer: number;
  spirit: { x: number; y: number; facing: 1 | -1; remaining: number; damage: number } | null;
  nextRight: boolean;
}

export function createChampionBot(champion: ChampionKind, level: number): ChampionBotState {
  return {
    champion, level, cooldowns: { basic: 0, q: 0, w: 0, e: 0, r: 0 }, action: null,
    thinkDelay: 0.35, jumpCooldown: 0, jumpCount: 0, basicAttackVariant: 1, passiveCd: 0, qStacks: 0, qTimer: 0, q3ReadyFadeTimer: 0, q3Recovery: 0, targetLock: 0,
    shield: 0, shieldTimer: 0, hpPotions: 2, hpPotionCooldown: 0,
    hpPotionRegenTimer: 0, hpPotionRegenMaxDuration: 0, hpPotionRegenTickTimer: 0,
    spirit: null, nextRight: false,
  };
}

interface BotSituation {
  safeDashLane?: boolean;
  opponentOpening?: boolean;
  opponentGrounded?: boolean;
  opponentForwardSpeed?: number;
  tornadoInterceptHeight?: number;
  distance: number;
  height: number;
  opponentAirborne: boolean;
  opponentKnockedUp: boolean;
  opponentAttacking: boolean;
  opponentInvuln: number;
  projectileInbound: boolean;
  executeReady: boolean;
  healthRatio: number;
}

function alreadyInRange(distance: number, estimate: number, reach: number): boolean {
  return distance <= reach && estimate >= -12 && estimate <= reach + 45;
}

export function chooseBotMove(bot: ChampionBotState, sense: BotSituation): BotMoveId | undefined {
  const { distance, height } = sense;
  const { q, w, e, r, basic } = bot.cooldowns;
  const aligned = height <= 65;
  const canHitSoon = sense.opponentInvuln <= 0.17;
  const q3Ready = bot.qStacks >= 2 && q <= 0;

  if (bot.champion === 'yasuo') {
    const policy = bot.yasuoPolicy ?? BASELINE_YASUO_BOT_POLICY;
    if (w <= 0 && sense.projectileInbound) return 'w';
    if (r <= 0 && sense.opponentKnockedUp && sense.opponentInvuln < 0.60 && Math.hypot(distance, height) <= LAST_BREATH.range) return 'r';
    const gap = sense.safeDashLane ? policy.closeGap ?? 0 : 0;
    const opening = policy.punishOpening && sense.opponentOpening;
    const drift = sense.opponentForwardSpeed ?? 0;
    const estimate = distance + (policy.readMotion ? drift * 0.20 : 0);
    const tornadoWindow = !policy.readMotion || sense.opponentGrounded !== false ||
      Math.abs(sense.tornadoInterceptHeight ?? height) < 50 || bot.qTimer < 0.33;
    const tryTornado = q3Ready && (aligned || !!policy.readMotion && tornadoWindow) &&
      alreadyInRange(distance, estimate, policy.tornadoMax) && tornadoWindow && (canHitSoon || distance > 175);
    if (canHitSoon && aligned && e <= 0 && bot.targetLock <= 0 && distance >= 107) {
      if (!q3Ready && q<=0 && sense.safeDashLane!==false && distance<=policy.spinMax && estimate>=35 && estimate<=225) return bot.qStacks===1?'eq2':'eq1';
      if (q3Ready && sense.safeDashLane!==false && distance <= policy.spinMax && (!policy.readMotion || (estimate >= 35 && estimate <= 225 && tornadoWindow))) return 'eq3';
      if (!q3Ready && sense.safeDashLane!==false && ((distance <= policy.dashMax && (distance > 140 || (distance >= 114 && q > 0))) ||
          (gap > 0 && distance > 155 && distance <= gap && (drift > 45 || opening || distance > 200)))) return 'e';
    }
    if (tryTornado) return 'q3';
    if (opening && bot.qStacks < 2 && q <= 0 && canHitSoon && aligned && estimate >= 0 && estimate <= 143 && distance <= 155) {
      return bot.qStacks === 1 ? 'q2' : 'q1';
    }
    // Do not let the generic melee-Q fallback fire a tornado we just chose to hold.
    if (policy.readMotion && q3Ready) return basic <= 0 && canHitSoon && height <= 49 && distance < 86 ? 'basic' : undefined;
  } else if (bot.champion === 'yone') {
    const policy = bot.yonePolicy ?? BASELINE_YONE_BOT_POLICY;
    if (bot.spirit && (sense.executeReady || bot.spirit.remaining <= 0.30 || sense.healthRatio < policy.lowHpRecall)) return 'recall';
    // Spend R on confirmed crowd control rather than telegraph it against a free-moving target.
    if (r <= 0 && sense.opponentKnockedUp && height <= 95 && sense.opponentInvuln < 0.45 && distance <= Math.round(YONE_MOVES.r.strike.reach * 325 / 390)) return 'r';
    if (q3Ready && canHitSoon && aligned && distance <= policy.q3Range) return 'q3';
    if (policy.earlyQ && q <= 0 && !q3Ready && canHitSoon && aligned && distance <= 172) return bot.qStacks === 1 ? 'q2' : 'q1';
    if (policy.reactR && r <= 0 && sense.opponentAttacking && !sense.opponentAirborne
      && canHitSoon && height <= 40 && distance <= 150) return 'r';
    if (policy.prioritizeW && w <= 0 && bot.shield <= 0 && canHitSoon && aligned && distance <= 156) return 'w';
    if (e <= 0 && !bot.spirit && aligned && distance >= policy.eMin && distance < 235) return 'e';
    if (w <= 0 && bot.shield <= 0 && canHitSoon && aligned && distance <= 156) return 'w';
  } else if (bot.champion === 'zed') {
    if (q <= 0 && canHitSoon && aligned && distance <= 132) return q3Ready ? 'q2' : 'q1';
  }

  if (bot.champion !== 'yasuo' && bot.champion !== 'yone' && bot.champion !== 'zed') return undefined;
  if (q <= 0 && canHitSoon && aligned && distance <= (bot.champion === 'yasuo' ? 132 : 172)) {
    return bot.qStacks >= 2 ? 'q3' : bot.qStacks === 1 ? 'q2' : 'q1';
  }
  if (basic <= 0 && canHitSoon && height <= 49 && distance < 86) return 'basic';
}
