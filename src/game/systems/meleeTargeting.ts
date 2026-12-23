import {jumpSpeedScale} from './bootEffects';
import {isYoneBotUntargetable} from '../yone';
import type { ChampionKind, EnemyEntity } from '../types';
import { IRELIA_BASIC_REACH, REGIONS, getChampionMoveSpeed } from '../worldData';
import { GRAVITY, JUMP_SPEED } from './physics';
import type { GameEngineContext, PlayerCombatState } from './context';
import { isTargetInView, KARMA_TARGET_RANGE, selectRangedBasicTarget } from './rangedBasicTarget';
import { getWalkableSpanAt, type WalkableSpan } from './terrainAwareness';

type Body = Pick<PlayerCombatState, 'x' | 'y' | 'w' | 'h'>;
const centerX = (body: Body) => body.x + body.w / 2;

export function isMeleeBasicInRange(champion: ChampionKind, p: Body, e: Body): boolean {
  const dx = Math.abs(centerX(e) - centerX(p));
  const dy = Math.abs(e.y + e.h / 2 - (p.y + p.h / 2));
  if (champion === 'yasuo') return dx - e.w / 2 < 84 && dy <= (p.h + e.h) * 0.42;
  if (champion === 'yone') return dx - e.w / 2 <= 84 && dy <= 46 + e.h * 0.25;
  if (champion === 'shen') return dx - e.w / 2 <= 92 && e.y + e.h >= p.y - 16 && e.y <= p.y + p.h + 10;
  if (champion === 'irelia') return dx - e.w / 2 <= IRELIA_BASIC_REACH && e.y + e.h >= p.y - 18 && e.y <= p.y + p.h + 12;
  return false;
}

export function isApproachAttackInRange(champion: ChampionKind, p: Body, e: Body): boolean {
  if (champion !== 'karma') return isMeleeBasicInRange(champion, p, e);
  return Math.hypot(centerX(e) - centerX(p), e.y + e.h / 2 - (p.y + p.h / 2)) <= KARMA_TARGET_RANGE.basic;
}

/** A locked melee approach aims for the target's footing, not a hit from
 * an overlapping ledge above or below it. Ranged and airborne targets still
 * use ordinary weapon reach. */
export function canAttackFromApproach(ctx: GameEngineContext, p: Body, target: EnemyEntity): boolean {
  const champion = ctx.getChampion();
  if (!isApproachAttackInRange(champion, p, target)) return false;
  if (champion === 'karma') return true;
  const region = REGIONS[ctx.save.currentRegion];
  const targetSpan = getWalkableSpanAt(region, centerX(target), target.y + target.h, target.w);
  if (!targetSpan) return true;
  const playerSpan = getWalkableSpanAt(region, centerX(p), p.y + p.h, p.w);
  return playerSpan?.y === targetSpan.y && playerSpan.minX === targetSpan.minX && playerSpan.maxX === targetSpan.maxX;
}

export function isBasicTargetable(ctx: GameEngineContext, e: EnemyEntity): boolean {
  return !e.dead && !isYoneBotUntargetable(e) && (!e.bridgeSkirmish || Boolean(ctx.bridgeAssist?.opened));
}

export function getLockedBasicTarget(ctx: GameEngineContext): EnemyEntity | undefined {
  const uid = ctx.rangedBasicTargetUid;
  if (uid === undefined) return undefined;
  const { viewW, viewH } = ctx.getViewportSize();
  const view = { x: ctx.cameraX, y: ctx.cameraY, width: viewW, height: viewH };
  return ctx.player.hp > 0 ? ctx.enemies.find(e => e.uid === uid && isBasicTargetable(ctx, e) && isTargetInView(e, view)) : undefined;
}

/** Manual target wins. Free swings only turn toward a target they can actually reach. */
export function aimMeleeBasicAttack(ctx: GameEngineContext): number | undefined {
  if (!ctx.meleeTargetingEnabled && ctx.rangedBasicTargetUid === undefined) return undefined;
  const p = ctx.player, champion = ctx.getChampion();
  const locked = getLockedBasicTarget(ctx);
  const target = locked ?? selectRangedBasicTarget(champion, p, ctx.enemies.filter(e =>
    isBasicTargetable(ctx, e) && isMeleeBasicInRange(champion, p, e)));
  if (target && centerX(target) !== centerX(p)) p.facing = centerX(target) >= centerX(p) ? 1 : -1;
  return locked?.uid;
}

/** Never walk off the current connected surface. Find a reachable attack position first. */
export function getMeleeApproachVelocity(ctx: GameEngineContext, target: EnemyEntity, dt: number): number | undefined {
  const p = ctx.player;
  if (!p.onGround || dt <= 0) return undefined;
  const span = getWalkableSpanAt(REGIONS[ctx.save.currentRegion], centerX(p), p.y + p.h, p.w);
  if (!span) return undefined;
  const offset = 1;
  const min = Math.min(span.maxCenter, span.minCenter + offset);
  const max = Math.max(min, span.maxCenter - offset);
  const safeCenter = Math.max(min, Math.min(max, centerX(target)));
  if (!canAttackFromApproach(ctx, { ...p, x: safeCenter - p.w / 2 }, target)) return undefined;
  const moveSpeed = getChampionMoveSpeed(ctx.getChampion(),ctx.save.ioniaGear);
  return Math.max(-moveSpeed, Math.min(moveSpeed, (safeCenter - centerX(p)) / dt));
}

export interface MeleeJumpPlan {
  launchX: number;
  launchY: number;
  landingX: number;
  landingY: number;
  launched: boolean;
  dropThrough?: boolean;
}

type Region = (typeof REGIONS)[keyof typeof REGIONS];
const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));
const safeMin = (s: WalkableSpan) => Math.min(s.maxCenter, s.minCenter + 3);
const safeMax = (s: WalkableSpan) => Math.max(safeMin(s), s.maxCenter - 3);

function getJumpStep(region: Region, a: WalkableSpan, b: WalkableSpan, width: number, x: number, targetX: number, dt: number, moveSpeed: number, maxFall: number, allowDropThrough: boolean, jumpSpeed: number, maxDrop: number): MeleeJumpPlan | undefined {
  const step = clamp(dt, allowDropThrough ? 1/60 : 1/120, 0.05);
  // Prefer a controlled drop through a one-way platform when the same physics
  // and timer as manual drop predict a safe landing; otherwise try a normal jump.
  if (allowDropThrough && b.y > a.y && b.y - a.y <= maxDrop) {
    const from = Math.max(safeMin(a), safeMin(b));
    const to = Math.min(safeMax(a), safeMax(b));
    if (from <= to) {
      for (const dropX of [clamp(x, from, to), clamp(targetX, from, to), (from + to) / 2]) {
        const supportedBySolid = region.platforms.some(p => !p.oneWay && Math.abs(p.y - a.y) <= 6 &&
          dropX + width / 2 > p.x + 4 && dropX - width / 2 < p.x + p.w - 4);
        if (supportedBySolid) continue;
        let y = a.y + 4, vy = 0;
        for (let elapsed = 0; elapsed < 1; elapsed += step) {
          vy = Math.min(maxFall, vy + GRAVITY * step);
          const nextY = y + vy * step;
          const hit = region.platforms.find(p => (!p.oneWay || elapsed >= 0.24) &&
            y <= p.y + 10 && nextY >= p.y &&
            dropX + width / 2 > p.x + 4 && dropX - width / 2 < p.x + p.w - 4);
          if (hit) {
            if (hit.y === b.y) return { launchX: dropX, launchY: a.y, landingX: dropX, landingY: b.y, launched: false, dropThrough: true };
            break;
          }
          y = nextY;
        }
      }
    }
  }
  const arc = jumpSpeed - GRAVITY * step / 2;
  const disc = arc ** 2 + 2 * GRAVITY * (b.y - a.y);
  if (disc <= 0 || b.y - a.y > maxDrop) return undefined;
  const time = (arc + Math.sqrt(disc)) / GRAVITY;
  const landOptions = [clamp(x, safeMin(b), safeMax(b)), clamp(targetX, safeMin(b), safeMax(b)), (safeMin(b) + safeMax(b)) / 2];
  if (b.y > a.y) {
    // To land below a solid ledge, clear it with the entire body on descent.
    for (const outside of [a.minX - width / 2 - 4, a.maxX + width / 2 + 4]) {
      if (outside >= safeMin(b) && outside <= safeMax(b)) landOptions.push(outside);
    }
    landOptions.push(safeMin(b), safeMax(b));
  }
  for (const landingX of landOptions) {
    const launchX = clamp(landingX, safeMin(a), safeMax(a));
    const velocity = (landingX - launchX) / Math.max(0.01, time - step);
    if (Math.abs(velocity) > moveSpeed) continue;
    let y = a.y, vy = -jumpSpeed, currentX = launchX;
    for (let elapsed = 0; elapsed < time + step * 3; elapsed += step) {
      currentX += clamp(landingX - currentX, -moveSpeed * step, moveSpeed * step);
      vy = Math.min(maxFall, vy + GRAVITY * step);
      const nextY = y + vy * step;
      if (vy >= 0) {
        const hit = region.platforms.find(p => y <= p.y + 10 && nextY >= p.y &&
          currentX + width / 2 > p.x + 4 && currentX - width / 2 < p.x + p.w - 4);
        if (hit) {
          if (hit.y === b.y && currentX >= safeMin(b) && currentX <= safeMax(b)) {
            return { launchX, launchY: a.y, landingX, landingY: b.y, launched: false };
          }
          break;
        }
      }
      y = nextY;
    }
  }
  return undefined;
}

/** Search only connected platforms joined by simulated, single-jump landings. */
export function findMeleeJumpPlan(ctx: GameEngineContext, target: EnemyEntity, dt: number): MeleeJumpPlan | undefined {
  const p = ctx.player, region = REGIONS[ctx.save.currentRegion];
  return findSafePlatformRoute(region, p, centerX(target), target.y + target.h, dt, getChampionMoveSpeed(ctx.getChampion(),ctx.save.ioniaGear), span => {
    const safeX = clamp(centerX(target), safeMin(span), safeMax(span));
    return canAttackFromApproach(ctx, { ...p, x: safeX - p.w / 2, y: span.y - p.h }, target);
  },{jumpSpeed:JUMP_SPEED*jumpSpeedScale(ctx.save.ioniaGear)});
}

export function findSafePlatformRoute(
  region: Region, body: Body & { onGround: boolean }, targetX: number, targetY: number,
  dt: number, moveSpeed: number, isGoal: (span: WalkableSpan) => boolean,
  { maxFall = 980, allowDropThrough = true, maxHops = 5, jumpSpeed = JUMP_SPEED, maxDrop = 230 } = {},
): MeleeJumpPlan | undefined {
  const start = getWalkableSpanAt(region, centerX(body), body.y + body.h, body.w);
  if (!start || !body.onGround) return undefined;
  const key = (span: WalkableSpan) => [span.minX, span.maxX, span.y].join(':');
  const spans = new Map<string, WalkableSpan>();
  for (const pl of region.platforms) {
    const span = getWalkableSpanAt(region, pl.x + pl.w / 2, pl.y, body.w);
    if (span) spans.set(key(span), span);
  }
  const visited = new Set([key(start)]);
  const queue: Array<{ at: WalkableSpan; x: number; first?: MeleeJumpPlan; hops: number }> = [
    { at: start, x: centerX(body), hops: 0 },
  ];
  for (let i = 0; i < queue.length; i++) {
    const from = queue[i];
    if (from.hops > 0 && isGoal(from.at)) return from.first;
    if (from.hops >= maxHops) continue;
    const rows = [...spans.values()].sort((a, b) =>
      Math.abs(a.y - targetY) - Math.abs(b.y - targetY));
    for (const to of rows) {
      const id = key(to);
      if (visited.has(id)) continue;
      const step = getJumpStep(region, from.at, to, body.w, from.x, targetX, dt, moveSpeed, maxFall, allowDropThrough, jumpSpeed, maxDrop);
      if (!step) continue;
      visited.add(id);
      queue.push({ at: to, x: step.landingX, first: from.first ?? step, hops: from.hops + 1 });
    }
  }
  return undefined;
}
