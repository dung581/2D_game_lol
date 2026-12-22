import type { ChampionKind, PlayerSaveData } from '../types';
import type { GameEngineContext } from './context';

export const TRIAL_ITEM_ICON = '/assets/items/champion-trial.png';
export const TRIAL_COST = 600;
export const TRIAL_SECONDS = 90;
export const TRIAL_CAPACITY = 3;
export const TRIAL_CHAMPIONS = ['karma', 'shen', 'irelia', 'yone'] as const;
export type TrialChampion = typeof TRIAL_CHAMPIONS[number];

export function isTrialChampion(value: unknown): value is TrialChampion {
  return TRIAL_CHAMPIONS.some(champion => champion === value);
}

export function metTrialChampions(save: PlayerSaveData): TrialChampion[] {
  return TRIAL_CHAMPIONS.filter(champion => save.metChampions?.includes(champion) ||
    (champion === 'karma' && save.firstPotionGranted) ||
    (champion === 'yone' && save.bossesDefeated.includes('boss_yone')));
}

export function recordCampaignChampions(ctx: GameEngineContext, ...champions: TrialChampion[]): void {
  if (ctx.dev.isDevMode) return;
  const existing = ctx.save.metChampions ?? [];
  const next = [...new Set([...existing, ...champions])];
  if (next.length === existing.length) return;
  ctx.save.metChampions = next;
  ctx.persistSave();
}

export function canSelectTrialChampion(save: PlayerSaveData, choice: ChampionKind): boolean {
  return isTrialChampion(choice) && metTrialChampions(save).includes(choice);
}
