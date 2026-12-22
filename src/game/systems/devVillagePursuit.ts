import type { EnemyEntity } from '../types';
import { ENEMY_TEMPLATES, REGIONS } from '../worldData';
import type { GameEngineContext } from './context';
import { getIreliaRMoveScale } from './ireliaRVisual';
import { findSafePlatformRoute, type MeleeJumpPlan } from './meleeTargeting';
import { getWalkableSpanAt } from './terrainAwareness';

const BOT_JUMP_SPEED = 755;
const DROP_THROUGH_SECONDS = .24;
const ROUTE_RANGE_X = 620;
type Route = { plan: MeleeJumpPlan; target: string; dropTime: number };
const routes = new WeakMap<EnemyEntity, Route>();

export function cancelDevVillageRoute(enemy: EnemyEntity): void { routes.delete(enemy); }

export function devVillageDropThrough(enemy: EnemyEntity): boolean {
  return (routes.get(enemy)?.dropTime ?? 0) > 0;
}

/** Only the Dev village uses this route; campaign ledges retain their limits. */
export function updateDevVillagePursuit(ctx: GameEngineContext, e: EnemyEntity, dt: number): boolean {
  const { player, dev } = ctx;
  if (ctx.save.currentRegion !== 'ionia_village' || !dev.isDevMode || !dev.enemyAiActive || dev.panelOpen ||
      !e.bot || player.hp <= 0 || e.dead || e.suspendedTimer > 0 || e.airborneTimer > 0 ||
      e.stunnedUntilLanding || (e.stunTimer ?? 0) > 0 || e.bot.action || e.bot.ionian?.cast || (e.bot.ionian?.tether ?? 0) > 0 || dt <= 0) {
    cancelDevVillageRoute(e);
    return false;
  }
  const region = REGIONS.ionia_village;
  const x = e.x + e.w / 2, foot = e.y + e.h;
  const px = player.x + player.w / 2, py = player.y + player.h;
  const speed = ENEMY_TEMPLATES[e.kind].speed;
  const steer = (goalX: number) => {
    const offset = goalX - x;
    e.vx = Math.max(-speed, Math.min(speed, offset / dt));
    if (Math.abs(offset) > .5) e.facing = offset > 0 ? 1 : -1;
  };
  let route = routes.get(e);
  if (route?.plan.launched && !e.onGround) {
    route.dropTime = Math.max(0, route.dropTime - dt);
    steer(route.plan.landingX);
    return true;
  }
  // Finish the committed landing before recomputing a route, even if the
  // player changes floors while the bot is in the air.
  if (!e.onGround || !player.onGround || Math.abs(x - px) > ROUTE_RANGE_X) {
    cancelDevVillageRoute(e);
    return false;
  }
  const start = getWalkableSpanAt(region, x, foot, e.w);
  const goal = getWalkableSpanAt(region, px, py, player.w);
  if (!start || !goal || start.y === goal.y && start.minX === goal.minX) {
    cancelDevVillageRoute(e);
    return false;
  }
  const key = `${goal.y}:${goal.minX}`;
  if (!route || route.target !== key || route.plan.launched || route.plan.launchY !== start.y) {
    const scale = getIreliaRMoveScale(ctx.slashArcs, e, x, foot, false);
    const plan = findSafePlatformRoute(region, e, px, py, dt, speed * scale,
      span => span.y === goal.y && span.minX === goal.minX, { jumpSpeed: BOT_JUMP_SPEED, maxFall: 920 });
    if (!plan) {
      cancelDevVillageRoute(e);
      return false;
    }
    route = { plan, target: key, dropTime: 0 };
    routes.set(e, route);
  }
  const { plan } = route;
  e.devDrop = undefined;
  if (Math.abs(plan.launchX - x) > .5) {
    steer(plan.launchX);
    return true;
  }
  plan.launched = true;
  e.onGround = false;
  e.vy = plan.dropThrough ? 0 : -BOT_JUMP_SPEED;
  if (plan.dropThrough) {
    e.y += 4;
    route.dropTime = DROP_THROUGH_SECONDS;
  }
  steer(plan.landingX);
  return true;
}
