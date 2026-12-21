import type { EnemyEntity } from '../types';

/** Training dummies test champion-targeted mechanics without gaining bot AI or boss behavior. */
export function isChampionTarget(target: Pick<EnemyEntity, 'bot' | 'isDummy'>): boolean {
  return target.isDummy || target.bot !== undefined;
}
