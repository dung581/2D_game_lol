import {isYoneBotUntargetable} from '../yone';
import type { ChampionKind, EnemyEntity } from '../types';

export const RANGED_BASIC_TURN_RATE = 11;
export const KARMA_TARGET_RANGE = { basic: 480, q: 520, w: 360 } as const;
const BASIC_RANGES: Record<ChampionKind, number> = {
  karma: KARMA_TARGET_RANGE.basic, yasuo: 480, yone: 480, shen: 480, irelia: 480, zed: 480,
};

type Target = Pick<EnemyEntity, 'uid' | 'x' | 'y' | 'w' | 'h' | 'dead'> & Partial<Pick<EnemyEntity,'bot'>>;
export interface TargetView { x: number; y: number; width: number; height: number }

export function isTargetInView(e: Target, v: TargetView): boolean {
  return e.x < v.x + v.width && e.x + e.w > v.x &&
    e.y < v.y + v.height && e.y + e.h > v.y;
}

type Attacker = Pick<Target, 'x' | 'y' | 'w' | 'h'> & { hp: number };

export function hasBasicTargeting(champion: ChampionKind | undefined): boolean {
  return champion !== undefined && BASIC_RANGES[champion] !== undefined;
}

function rankedTargets<T extends Target>(champion: ChampionKind | undefined, attacker: Attacker, enemies: readonly T[], maxRange?: number) {
  const range = champion && (maxRange ?? BASIC_RANGES[champion]);
  if (!range || attacker.hp <= 0) return [];
  const x = attacker.x + attacker.w / 2;
  const y = attacker.y + attacker.h / 2;
  return enemies.filter(e => !e.dead && !isYoneBotUntargetable(e)).map(e => ({
    enemy: e, distance: (e.x + e.w / 2 - x) ** 2 + (e.y + e.h / 2 - y) ** 2,
  })).filter(e => e.distance <= range * range)
    .sort((a, b) => a.distance - b.distance || a.enemy.uid - b.enemy.uid)
    .map(e => e.enemy);
}

/** Shared by the preview marker and the attack, independent of facing. */
export function selectRangedBasicTarget<T extends Target>(
  champion: ChampionKind | undefined, attacker: Attacker, enemies: readonly T[], manualUid?: number, maxRange?: number, strictLock = false,
): T | undefined {
  const targets = rankedTargets(champion, attacker, enemies, maxRange);
  return strictLock && manualUid !== undefined ? targets.find(e => e.uid === manualUid) :
    targets.find(e => e.uid === manualUid) ?? targets[0];
}

export function cycleRangedBasicTarget(
  champion: ChampionKind | undefined, attacker: Attacker, enemies: readonly Target[], manualUid: number | undefined, view: TargetView,
): number | undefined {
  const targets = rankedTargets(champion, attacker, enemies.filter(e => isTargetInView(e, view)), Infinity);
  if (!targets.length) return undefined;
  // Advance from the automatic in-range preview when there is no manual lock.
  const current = targets.findIndex(e => e.uid === (manualUid ?? selectRangedBasicTarget(champion, attacker, targets)?.uid));
  return targets[(current + 1) % targets.length].uid;
}

export function drawRangedBasicTarget(ctx: CanvasRenderingContext2D, enemy: Target): void {
  const x = enemy.x + enemy.w / 2;
  const y = enemy.y + enemy.h * 0.46;
  const r = Math.max(16, Math.min(24, enemy.w * 0.43));
  ctx.save();
  ctx.beginPath();
  for (const side of [-1, 1]) {
    ctx.moveTo(x + side * (r + 7), y - 8);
    ctx.lineTo(x + side * r, y);
    ctx.lineTo(x + side * (r + 7), y + 8);
  }
  ctx.strokeStyle = '#222024';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

// Small travel-speed tuning only; matching lifetimes keep full reach.
export const KARMA_BASIC_BOLT_SPEED=590;
export const KARMA_BASIC_BOLT_LIFETIME=.82;
export const KARMA_BOT_BASIC_BOLT_SPEED=625;
export const KARMA_BOT_BASIC_BOLT_LIFETIME=1.09;
