import React from 'react';
import type { CombatResourceKind } from '../game/systems/combatResource';

export interface SkillResourceCostValue { kind: CombatResourceKind; amount: number }

const COST_COLOR: Record<CombatResourceKind, string> = {
  mana: '#38bdf8',
  rage: '#f87171',
  energy: '#facc15',
};

export function SkillResourceCost({ cost, placement = 'corner' }: { cost?: SkillResourceCostValue; placement?: 'corner' | 'radial' }) {
  if (!cost || cost.amount <= 0) return null;
  return (
    <span aria-hidden="true" data-skill-resource-cost={cost.kind}
      className={placement === 'radial'
        ? 'pointer-events-none absolute left-[75%] top-[93.3%] z-40 -translate-x-1/2 -translate-y-1/2 flex h-[15px] min-w-[18px] items-center justify-center whitespace-nowrap rounded-full border border-slate-500/90 bg-[#070b14]/95 px-[3px] text-[10px] leading-none font-bold tabular-nums'
        : 'pointer-events-none absolute bottom-0 right-0 z-40 min-w-3 border-l border-t border-slate-700/70 bg-[#070b14]/95 px-[3px] text-right text-[9px] leading-3 font-bold tabular-nums'}
      style={{ color: COST_COLOR[cost.kind] }}>
      {cost.amount}
    </span>
  );
}
