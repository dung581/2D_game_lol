import type { EnemyEntity } from './types';
import { DUELIST_R_COOLDOWN } from './worldData';

export const YONE_ASSETS = '/assets/yone';
export const YONE_SPIRIT_DURATION = 4;
export const YONE_COOLDOWNS = { Q: 0.8, W: 6, E: 10, R: DUELIST_R_COOLDOWN };
export const YONE_Q3_RECOVERY = 0.25;
export const YONE_Q3_DASH = { distance: 182, start: 0.06, end: 0.32 };
export const YONE_R_DAMAGE_SCALE = 0.66;
export const YONE_R_DASH = { distance: 381, endAt: 0.79 };
export const YONE_R_PULL_DURATION = 0.34;
export const YONE_R_GUST_DELAY = 0.29;

export function crossesYoneRGust(previous: number, current: number, strikeAt: number, hit: boolean): boolean {
  const cue = strikeAt + YONE_R_GUST_DELAY;
  return hit && previous < cue && current >= cue;
}
export const YONE_SPIRIT_TRAVEL_HINT = 'Nhập Xác trước khi chuyển vùng';
export const YONE_RECALL_WINDUP = 0.18;
export const YONE_RECALL_MAX_DURATION = 0.90;
export const YONE_EXECUTE_HP_RATIO = 0.07;
export const YONE_E_ECHO_RATIO = 0.40;
export const YONE_E_UNTARGETABLE_SECONDS = 0.10;
export function isYonePlayerUntargetable(champion: string, action: {kind:string;elapsed:number}|null|undefined):boolean {return champion==='yone' && action?.kind==='eStart' && action.elapsed<YONE_E_UNTARGETABLE_SECONDS;}
export function isYoneBotUntargetable(enemy: {bot?: {champion:string; action?: {move:string;elapsed:number}|null}}):boolean {
  const a=enemy.bot?.action;return enemy.bot?.champion==='yone' && a?.move==='e' && a.elapsed<YONE_E_UNTARGETABLE_SECONDS;
}

interface YoneStrike {
  at: number;
  reach: number;
  height: number;
  multiplier: number;
  label: string;
}

export interface YoneMove {
  duration: number;
  strike?: YoneStrike;
}

export const YONE_MOVES = {
  slashLeft: { duration: 0.36, strike: { at: 0.16, reach: 84, height: 46, multiplier: 0.74, label: 'Chém trái' } },
  slashRight: { duration: 0.36, strike: { at: 0.16, reach: 84, height: 46, multiplier: 0.74, label: 'Chém phải' } },
  qLeft: { duration: 0.36, strike: { at: 0.16, reach: 172, height: 37, multiplier: 1.00, label: 'Q1 Tử Kiếm' } },
  qRight: { duration: 0.36, strike: { at: 0.16, reach: 172, height: 37, multiplier: 1.00, label: 'Q2 Tử Kiếm' } },
  q3: { duration: 0.46, strike: { at: 0.17, reach: 248, height: 54, multiplier: 1.50, label: 'Q3 Tử Kiếm' } },
  w: { duration: 0.46, strike: { at: 0.20, reach: 153, height: 72, multiplier: 1.05, label: 'W Trảm Hồn' } },
  eStart: { duration: 0.24 },
  eBack: { duration: YONE_RECALL_MAX_DURATION },
  r: { duration: 1.12, strike: { at: 0.55, reach: 417, height: 86, multiplier: 2.35 * YONE_R_DAMAGE_SCALE, label: 'R Đoạt Mệnh' } },
} satisfies Record<string, YoneMove>;

export const YONE_R_PHASES = [
  { pose: 'r1', end: 0.32 },
  { pose: 'r2', end: YONE_MOVES.r.strike.at },
  { pose: 'r3', end: YONE_R_DASH.endAt },
  { pose: 'r4', end: YONE_MOVES.r.duration },
] as const;

export interface YoneAction {
  kind: keyof typeof YONE_MOVES;
  elapsed: number;
  duration: number;
  /** Whether the R preview should follow a platform or stay at the cast height. */
  rGroundedAtCast?: boolean;
  rDidHit?: boolean;
  basicTargetUid?: number;
  q3TargetUid?: number;
  q3TargetHit?: boolean;
  x: number;
  y: number;
  endX: number;
  facing: 1 | -1;
  impacts: Array<{ x: number; y: number }>;
  /** Enemies hit by R and their positions when the pull begins. */
  rTargets?: Array<{ enemy: EnemyEntity; startX: number; startY: number }>;
}

export interface YoneSpiritAnchor {
  x: number;
  y: number;
  facing: 1 | -1;
  remaining: number;
}

export interface YoneSpirit extends YoneSpiritAnchor {
  damage: Map<EnemyEntity, number>;
}

export function hasYoneSpiritMark(enemy: EnemyEntity, spirit: YoneSpirit | null | undefined): boolean {
  return !enemy.dead && enemy.hp > 0 && (spirit?.damage.get(enemy) ?? 0) > 0;
}

export function isYoneExecuteReady(enemy: EnemyEntity, spirit: YoneSpirit | null | undefined): boolean {
  return !enemy.isDummy && enemy.hp <= enemy.maxHp * YONE_EXECUTE_HP_RATIO && hasYoneSpiritMark(enemy, spirit);
}

type RecallPosition = Pick<YoneSpiritAnchor, 'x' | 'y'>;

export function getYoneRecallDuration(origin: RecallPosition, anchor: RecallPosition): number {
  const distance = Math.hypot(origin.x - anchor.x, origin.y - anchor.y);
  return Math.min(YONE_RECALL_MAX_DURATION, YONE_RECALL_WINDUP + 0.10 + distance / 620);
}

export function sampleYoneRecall(origin: RecallPosition, anchor: RecallPosition, elapsed: number, duration: number) {
  const pullDuration = duration - YONE_RECALL_WINDUP;
  const progress = Math.max(0, Math.min(1, (elapsed - YONE_RECALL_WINDUP) / pullDuration));
  const eased = progress * progress * (3 - 2 * progress);
  const dx = anchor.x - origin.x;
  const dy = anchor.y - origin.y;
  return { x: origin.x + dx * eased, y: origin.y + dy * eased };
}
