import type { EnemyEntity } from '../types';
import { ENEMY_TEMPLATES, REGIONS } from '../worldData';
import type { GameEngineContext } from './context';
import { findSafePlatformRoute, type MeleeJumpPlan } from './meleeTargeting';
import { GRAVITY, JUMP_SPEED } from './physics';
import { getWalkableSpanAt, type WalkableSpan } from './terrainAwareness';

const DETECT_RANGE = 540;
// All neighboring ravine terraces are separated by at most 119 px.
const MAX_CHASE_TERRACE_GAP = 130;
const JUMP_TRAVEL_SPEED = 300;
const MAX_FALL_SPEED = 920;
type Route = { plan?: MeleeJumpPlan; from: string; to: string; retryAt: number };
const routes = new WeakMap<EnemyEntity, Route>();
const xCenter = (body: {x: number; w: number}) => body.x + body.w/2;
const key = (s: WalkableSpan) => `${s.y}:${s.minX}:${s.maxX}`;
const toward = (gap: number, speed: number, dt: number) =>
  Math.max(-speed, Math.min(speed, gap / Math.max(1e-6, dt)));

export function isRavineMeleePursuer(ctx: GameEngineContext, enemy: EnemyEntity): boolean {
  return ctx.save.currentRegion === 'wasteland_prologue' && enemy.kind === 'wasteland_stalker';
}

export function cancelRavinePursuit(enemy: EnemyEntity): void { routes.delete(enemy); }

/** Starting or changing an airborne path is forbidden. Finish the prechecked
 * jump even if the player moves or falls while the stalker is in the air. */
export function updateRavinePursuit(ctx: GameEngineContext, enemy: EnemyEntity, dt: number): boolean {
  const p = ctx.player, region = REGIONS.wasteland_prologue, tmpl = ENEMY_TEMPLATES[enemy.kind];
  const ex = xCenter(enemy), px = xCenter(p);
  let route = routes.get(enemy);
  if (!enemy.onGround) {
    enemy.aggroAlert = Boolean(route?.plan?.launched);
    enemy.vx = route?.plan?.launched ? toward(route.plan.landingX - ex, JUMP_TRAVEL_SPEED, dt) : 0;
    return true;
  }
  if (route?.plan?.launched) { routes.delete(enemy); route = undefined; }
  const distance = Math.hypot(px-ex, p.y+p.h/2 - (enemy.y+enemy.h/2));
  if (p.hp <= 0 || distance > DETECT_RANGE) { enemy.aggroAlert = false; routes.delete(enemy); return false; }
  const here = getWalkableSpanAt(region, ex, enemy.y+enemy.h, enemy.w);
  const there = p.onGround ? getWalkableSpanAt(region, px, p.y+p.h, p.w) : null;
  if (!here || !there || Math.abs(here.y - there.y) > MAX_CHASE_TERRACE_GAP) {
    enemy.aggroAlert = false;
    routes.delete(enemy);
    return false;
  }
  enemy.aggroAlert = true;
  enemy.facing = px >= ex ? 1 : -1;
  if (key(here) === key(there)) {
    routes.delete(enemy);
    enemy.vx = 0;
    if (distance <= tmpl.attackRange && enemy.attackCooldown <= 0) {
      enemy.aiState = 'windup';
      enemy.aiTimer = enemy.telegraphDuration;
    } else if (distance > tmpl.attackRange * .72) {
      const safeX = Math.max(here.minCenter + 1, Math.min(here.maxCenter - 1, px));
      enemy.vx = toward(safeX - ex, tmpl.speed, dt);
    }
    return true;
  }
  const from = key(here), to = key(there);
  if (!route || route.from !== from || route.to !== to || (!route.plan && ctx.time >= route.retryAt)) {
    const plan = findSafePlatformRoute(region, enemy, px, there.y, dt, JUMP_TRAVEL_SPEED,
      span => key(span) === to, { maxFall: MAX_FALL_SPEED, allowDropThrough: false, maxHops: 1 });
    route = {plan, from, to, retryAt: ctx.time + .24};
    routes.set(enemy, route);
  }
  const plan = route.plan;
  enemy.vx = 0;
  if (!plan) return true;
  const gap = plan.launchX - ex;
  if (Math.abs(gap) > .35) {
    enemy.vx = toward(gap, tmpl.speed, dt);
    enemy.facing = gap > 0 ? 1 : -1;
    return true;
  }
  plan.launched = true;
  enemy.vx = toward(plan.landingX - ex, JUMP_TRAVEL_SPEED, dt);
  if (enemy.vx) enemy.facing = enemy.vx > 0 ? 1 : -1;
  // Enemy AI runs after gravity, so account for the first step here.
  enemy.vy = -JUMP_SPEED + GRAVITY * dt;
  enemy.onGround = false;
  return true;
}
