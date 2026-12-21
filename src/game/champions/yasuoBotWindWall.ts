import type { GameEngineContext } from '../systems/context';
import { steerHomingProjectile } from '../systems/homingProjectile';
import type { EnemyEntity } from '../types';

const STEP = 1 / 120;
const HORIZON = .55;
export function botWindWallBounds(e: EnemyEntity, facing: 1 | -1) {
  return { x: e.x + e.w / 2 + facing * 34 - 12, y: e.y + e.h - 121, w: 24, h: 126 };
}

export function blockableByBotWindWall(proj: GameEngineContext['projectiles'][number]): boolean {
  return proj.fromPlayer && Boolean(proj.isSkill || proj.lockedTargetOnly);
}

export function predictBotWindWall(ctx: GameEngineContext, e: EnemyEntity, startup: number):
  { facing: 1 | -1; covered: boolean } | undefined {
  let earliest = Infinity;
  let result: { facing: 1 | -1; covered: boolean } | undefined;
  const centerX = e.x + e.w / 2, centerY = e.y + e.h / 2;
  const target = { x: centerX, y: centerY };
  for (const shot of [...(ctx.projectiles ?? []).filter(blockableByBotWindWall), ...(ctx.tornadoes ?? []).filter(t => !t.owner)]) {
    if (Math.hypot(shot.x - centerX, shot.y - centerY) > 520) continue;
    const projectile = 'fromPlayer' in shot ? shot : undefined;
    const homing = projectile?.homing;
    const locked = projectile?.lockedTargetOnly ? homing?.target : undefined;
    if (locked && (locked.kind !== 'enemy' || locked.uid !== e.uid)) continue;
    const facing = shot.x < centerX ? -1 : 1;
    if ((centerX - shot.x) * shot.vx <= 0 && !homing) continue;
    const wall = botWindWallBounds(e, facing);
    const velocity = { x: shot.x, y: shot.y, vx: shot.vx, vy: projectile?.vy ?? 0 };
    let candidate = false;
    let covered = false;
    for (let time = STEP; time <= Math.min(HORIZON, shot.life); time += STEP) {
      if (homing?.target.kind === 'enemy' && homing.target.uid === e.uid) {
        steerHomingProjectile(velocity, target, homing.turnRate, STEP);
      }
      const previousX = velocity.x, previousY = velocity.y;
      velocity.x += velocity.vx * STEP;
      velocity.y += velocity.vy * STEP;
      const intersects = (rect: {x: number; y: number; w: number; h: number}) => {
        const ry = projectile ? shot.radius : 12;
        return Math.min(previousX, velocity.x) - shot.radius <= rect.x + rect.w &&
          Math.max(previousX, velocity.x) + shot.radius >= rect.x &&
          Math.min(previousY, velocity.y) - ry <= rect.y + rect.h &&
          Math.max(previousY, velocity.y) + ry >= rect.y;
      };
      if (time >= startup && intersects(wall)) candidate = true;
      if (ctx.windWalls?.some(active => active.owner && active.life > time && intersects(active))) covered = true;
      if (!intersects(e)) continue;
      if ((candidate || covered) && time < earliest) {
        earliest = time;
        result = { facing, covered };
      }
      break;
    }
  }
  return result;
}
