import type { EnemyEntity } from '../types';
import { ENEMY_TEMPLATES, REGIONS } from '../worldData';
import type { GameEngineContext } from './context';
import { getWalkableSpanAt } from './terrainAwareness';

const MIN_DROP = 55;
const LANDING_MARGIN = 24;

/** Shared pursuit step for champion bots and regular bosses in the Dev room. */
export function updateDevBossDescent(ctx: GameEngineContext, enemy: EnemyEntity): boolean {
  const player = ctx.player;
  if (!ctx.dev.isDevMode || !ctx.dev.enemyAiActive || ctx.dev.panelOpen ||
      (!enemy.isBoss && !enemy.bot) || player.hp <= 0 || enemy.dead ||
      (ctx.save.currentRegion === 'ionia_village' && (enemy.bot?.ionian?.tether ?? 0) > 0) ||
      enemy.airborneTimer > 0 || enemy.stunnedUntilLanding || enemy.suspendedTimer > 0) {
    enemy.devDrop = undefined;
    return false;
  }
  const footY = enemy.y + enemy.h;
  if (enemy.devDrop && (footY > enemy.devDrop.fromY + 12 || footY < enemy.devDrop.fromY - 1 ||
      (enemy.onGround && footY !== enemy.devDrop.fromY))) enemy.devDrop = undefined;

  if (!enemy.devDrop && enemy.onGround && player.onGround && !enemy.bot?.action && !enemy.atakhanAction &&
      enemy.aiState !== 'windup' && enemy.aiState !== 'recover') {
    const region = REGIONS[ctx.save.currentRegion];
    const x = enemy.x + enemy.w / 2;
    const playerX = player.x + player.w / 2;
    const playerY = player.y + player.h;
    if (playerY - footY <= MIN_DROP) return false;
    const upper = getWalkableSpanAt(region, x, footY, enemy.w);
    const lower = getWalkableSpanAt(region, playerX, playerY, enemy.w);
    if (!upper || !lower) return false;

    // An edge is usable only if it leaves the whole body above the same
    // continuous lower floor as the player, with space to start falling.
    const exits = ([-1, 1] as const).map(direction => ({
      direction,
      x: direction < 0 ? upper.minX - enemy.w / 2 : upper.maxX + enemy.w / 2,
    })).filter(exit => exit.x - LANDING_MARGIN >= lower.minCenter && exit.x + LANDING_MARGIN <= lower.maxCenter);
    const score = (exit: { x: number }) => Math.abs(exit.x - x) + Math.abs(exit.x - playerX);
    exits.sort((a, b) => score(a) - score(b));
    if (exits[0]) enemy.devDrop = { fromY: footY, direction: exits[0].direction };
  }

  if (!enemy.devDrop) return false;
  // Don't reverse immediately at the edge: otherwise collision can put the
  // boss right back on the platform before its feet have cleared the surface.
  enemy.facing = enemy.devDrop.direction;
  enemy.vx = enemy.facing * ENEMY_TEMPLATES[enemy.kind].speed;
  return true;
}
