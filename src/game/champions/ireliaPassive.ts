export const IRELIA_PASSIVE_MAX = 4;
export const IRELIA_PASSIVE_SECONDS = 6;
export const IRELIA_PASSIVE_ATTACK = 6;
export const IRELIA_PASSIVE_ATTACK_SPEED = .05;
export const IRELIA_MARK_SECONDS = 3;

export type IreliaPassiveCast = { counted: boolean };
type PassiveState = {ireliaPassiveStacks: number; ireliaPassiveRemaining: number};

export function newIreliaPassiveCast(): IreliaPassiveCast { return {counted:false}; }

export function recordIreliaPassiveHit(state: PassiveState, hit: IreliaPassiveCast | 'basic', elite: boolean): void {
  if (hit !== 'basic' && !hit.counted) {
    hit.counted = true;
    if (state.ireliaPassiveStacks === 0) state.ireliaPassiveRemaining = IRELIA_PASSIVE_SECONDS;
    state.ireliaPassiveStacks = Math.min(IRELIA_PASSIVE_MAX,state.ireliaPassiveStacks+1);
  }
  if (elite && state.ireliaPassiveStacks > 0) state.ireliaPassiveRemaining = IRELIA_PASSIVE_SECONDS;
}

export function tickIreliaPassive(state: PassiveState, dt: number): void {
  if (!state.ireliaPassiveStacks) return;
  state.ireliaPassiveRemaining = Math.max(0,state.ireliaPassiveRemaining-dt);
  if (state.ireliaPassiveRemaining <= 1e-8) {
    state.ireliaPassiveStacks = 0;
    state.ireliaPassiveRemaining = 0;
  }
}

export const ireliaPassiveAttackBonus = (stacks: number) => stacks * IRELIA_PASSIVE_ATTACK;
export const ireliaPassiveAttackSpeedMultiplier = (stacks: number) => 1 + stacks * IRELIA_PASSIVE_ATTACK_SPEED;
