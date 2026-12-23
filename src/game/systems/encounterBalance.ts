import type { DamageKind, EnemyEntity, EnemyKind, RegionId } from '../types';
import { CHAMPION_BASE_STATS, ENEMY_TEMPLATES, REGION_MIN_LEVEL } from '../worldData';

const ELITES: ReadonlySet<EnemyKind> = new Set(['noxus_cannoneer', 'sun_mage']);

/** Pre-scaling level used for level-sensitive reward eligibility. */
export function getCampaignEnemyBaseLevel(region:RegionId,kind:EnemyKind):number{
 return REGION_MIN_LEVEL[region]+(ENEMY_TEMPLATES[kind].isBoss?2:ELITES.has(kind)?1:0);
}
export function getEnemyOffense(enemy: Pick<EnemyEntity, 'atk' | 'magicPower'>, kind: DamageKind): number {
  return kind === 'magic' ? enemy.magicPower ?? enemy.atk : enemy.atk;
}

export function getCampaignEnemyStats(region: RegionId, kind: EnemyKind, playerLevel: number) {
  const base = ENEMY_TEMPLATES[kind];
  if (base.isDummy || base.botChampion) return { hp: base.hp, atk: base.atk, level: undefined };

  const regionLevel = REGION_MIN_LEVEL[region];
  const isElite = ELITES.has(kind);
  const level = Math.max(regionLevel, playerLevel) + (base.isBoss ? 2 : isElite ? 1 : 0);
  const opening = region === 'wasteland_prologue' || region === 'ionia_bridge';
  const anchorLevel = opening ? 1 : regionLevel;
  if (base.isBoss) {
    // Boss templates had modest ATK; give them a damage floor without changing attack timing.
    const anchorDelta = anchorLevel + 1; // (region level + 2 boss levels) - 1
    const baselineHp = CHAMPION_BASE_STATS.hp + CHAMPION_BASE_STATS.hpPerLevel * anchorDelta;
    const baselineAtk = CHAMPION_BASE_STATS.attack + CHAMPION_BASE_STATS.attackPerLevel * anchorDelta;
    const extra = level - (anchorLevel + 2);
    return {
      level,
      hp: Math.max(base.hp, Math.round(baselineHp * 1.6)) + extra * 90,
      atk: Math.max(base.atk, Math.round(baselineAtk * 1.15)) + extra * 4,
      ...(base.magicPower !== undefined ? {
        magicPower: Math.max(base.magicPower, Math.round(
          (CHAMPION_BASE_STATS.magicPower + CHAMPION_BASE_STATS.magicPowerPerLevel * anchorDelta) * 1.15,
        )) + extra * 4,
      } : {}),
    };
  }

  const extra = level - anchorLevel;
  const tutorial = region === 'wasteland_prologue';
  const atk = tutorial && kind === 'wasteland_stalker' ? 46 : tutorial && kind === 'shadow_archer' ? 52 : base.atk;
  return {
    level,
    hp: (tutorial && kind === 'shadow_archer' ? 300 : base.hp) + extra * (opening ? 18 : isElite ? 38 : 32),
    atk: atk + extra * (opening ? 1 : isElite ? 3 : 2),
    ...(base.magicPower !== undefined ? { magicPower: base.magicPower + extra * (opening ? 1 : isElite ? 3 : 2) } : {}),
  };
}
