import React from 'react';
import type { CombatResourceKind } from '../game/systems/combatResource';

export interface SkillResourceCostValue { kind: CombatResourceKind; amount: number }

const COST_COLOR: Record<CombatResourceKind, string> = {
  mana: '#38bdf8',
  rage: '#f87171',
  energy: '#facc15',
};

export function SkillResourceCost({ cost }: { cost?: SkillResourceCostValue }) {
  if (!cost || cost.amount <= 0) return null;
  return (
    <span aria-hidden="true" data-skill-resource-cost={cost.kind}
      className="pointer-events-none absolute bottom-0 right-0 z-40 min-w-3 border-l border-t border-slate-700/70 bg-[#070b14]/95 px-[3px] text-right text-[9px] leading-3 font-bold tabular-nums"
      style={{ color: COST_COLOR[cost.kind] }}>
      {cost.amount}
    </span>
  );
}
