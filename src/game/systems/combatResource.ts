import type { ChampionKind, CombatSkill } from '../types';

export type CombatResourceKind = 'mana' | 'energy' | 'rage';
export type CombatResourceConfig = { kind: 'none' } | {
  kind: CombatResourceKind;
  max: number;
  perLevel?: number;
  initial?: 'empty' | 'full';
  perSecond?: number;
};

export interface CombatResource {
  kind: CombatResourceKind;
  current: number;
  max: number;
  perSecond: number;
}
export type ResourceMeter = Pick<CombatResource, 'kind' | 'current' | 'max'>;

export const RESOURCE_STYLE: Record<CombatResourceKind, { label: string; color: string }> = {
  mana: { label: 'MP', color: '#38bdf8' },
  energy: { label: 'Nội năng', color: '#facc15' },
  rage: { label: 'Nộ', color: '#fb923c' },
};

export function resourceStyle(kind: CombatResourceKind, champion?: ChampionKind) {
  return kind==='rage' && champion==='yasuo'
    ? {label:'Nộ',color:RESOURCE_STYLE.mana.color}
    : RESOURCE_STYLE[kind];
}

export const CHAMPION_RESOURCE: Record<ChampionKind, CombatResourceConfig> = {
  yasuo: { kind: 'rage', max: 100, initial: 'empty' },
  yone: { kind: 'none' },
  zed: { kind: 'none' }, // Preserve resource-free behavior of the merged kit.
  shen: { kind: 'energy', max: 100, perSecond: 5 },
  karma: { kind: 'mana', max: 420, perLevel: 35, perSecond: 12 },
  irelia: { kind: 'mana', max: 350, perLevel: 30, perSecond: 10 },
};

export const MANA_COST: Partial<Record<ChampionKind, Record<CombatSkill, number>>> = {
  shen: { Q: 35, W: 10, E: 40, R: 0 },
  karma: { Q: 45, W: 50, E: 55, R: 25 },
  irelia: { Q: 20, W: 55, E: 45, R: 80 },
};

export function championSkillCost(champ: ChampionKind, skill: CombatSkill, recast = false): number {
  if (champ === 'irelia' && skill === 'E' && recast) return 0;
  return MANA_COST[champ]?.[skill] ?? 0;
}

export function newCombatResource(config: CombatResourceConfig | undefined, level = 1): CombatResource | undefined {
  if (!config || config.kind === 'none' || !(config.max > 0)) return;
  const max = config.max + Math.max(0, level - 1) * (config.perLevel ?? 0);
  const empty = config.initial ? config.initial === 'empty' : config.kind === 'rage';
  return { kind: config.kind, current: empty ? 0 : max, max, perSecond: config.perSecond ?? 0 };
}

export function canSpendResource(resource: CombatResource | undefined, cost: number): boolean {
  return cost === 0 || !!resource && resource.current + 1e-8 >= cost;
}
export function spendResource(resource: CombatResource | undefined, cost: number): boolean {
  if (!canSpendResource(resource, cost)) return false;
  if (resource && cost > 0) changeResource(resource, -cost);
  return true;
}

export function changeResource(resource: CombatResource, delta: number): void {
  resource.current = Math.min(resource.max, Math.max(0, resource.current + delta));
}

export function updateResource(resource: CombatResource | undefined, dt: number): void {
  if (resource?.perSecond) changeResource(resource, resource.perSecond * dt);
}

export function snapshotResource(resource: CombatResource | undefined): ResourceMeter | undefined {
  if (!resource) return;
  return { kind: resource.kind, current: Math.floor(resource.current + 1e-8), max: resource.max };
}
