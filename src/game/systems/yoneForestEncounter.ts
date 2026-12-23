import type { EnemyEntity } from '../types';
import type { GameEngineContext } from './context';

export function isForestYone(ctx: GameEngineContext, enemy: EnemyEntity): boolean {
  return !ctx.dev.isDevMode && ctx.save.currentRegion === 'ionia_forest' && enemy.kind === 'boss_yone';
}

export function getEngagedForestYone(ctx: GameEngineContext): EnemyEntity | undefined {
  if (ctx.dev.isDevMode || ctx.save.currentRegion !== 'ionia_forest') return undefined;
  return ctx.enemies.find(enemy => enemy.kind === 'boss_yone' && !enemy.dead && enemy.bossEngaged);
}
