import { changeResource, type CombatResource } from '../systems/combatResource';

export const SHEN_PASSIVE_COOLDOWN = 10;
export const SHEN_PASSIVE_SHIELD_SECONDS = 2;
export const SHEN_Q_SLOW_SECONDS = .25;
export const SHEN_Q_SLOW_MOVE_SCALE = .1;
export const SHEN_W_SECONDS = 1.75;
export const SHEN_W_ARM_SECONDS = 2;
export const SHEN_W_RADIUS = 86;
export const SHEN_E_TAUNT_SECONDS = 1.5;
export const SHEN_E_MAGIC_POWER_RATIO = .15;

export function shenEDamage(maxHp: number, magicPower: number): number {
  return 35 + Math.max(0,maxHp - 700) * .09 + Math.max(0,magicPower) * SHEN_E_MAGIC_POWER_RATIO;
}
export const SHEN_R_CHANNEL_SECONDS = 3;
export const SHEN_R_SHIELD_SECONDS = 5;

export type ShenPoint = { x: number; y: number };
export type ShenBox = ShenPoint & { w: number; h: number };
export type ShenBlade = ShenPoint & { pull?: { at: number; from: ShenPoint }; hits: Set<object> };
export type ShenKitState = {
  shenBlade?: ShenBlade;
  shenEmpowerStacks: number;
  shenQStrong?: boolean;
  shenQUntil?: number;
  shenDomeTimer: number;
  shenWArming?: number;
  shenPassiveCd?: number;
  shenERefunded?: boolean;
};
type Caster = ShenBox & { facing: 1 | -1; resource?: CombatResource };
export const shenCenter = (unit: ShenBox): ShenPoint => ({ x:unit.x + unit.w / 2, y:unit.y + unit.h / 2 });
export const shenHomeBlade = (unit: Caster): ShenPoint => {
  const a = shenCenter(unit);
  return {x:a.x - unit.facing * 65,y:a.y};
};
export function getShenBlade(state: ShenKitState, unit: Caster): ShenBlade {
  const center = shenCenter(unit);
  if (!state.shenBlade || (!state.shenBlade.pull && Math.hypot(center.x - state.shenBlade.x, center.y - state.shenBlade.y) > 850)) {
    state.shenBlade = { ...shenHomeBlade(unit), hits: new Set() };
  }
  return state.shenBlade;
}
export function beginShenQ(state: ShenKitState, unit: Caster, now: number): void {
  const blade = getShenBlade(state, unit);
  blade.pull = {at:now,from:{x:blade.x,y:blade.y}};
  blade.hits.clear();
  state.shenQStrong = false;
  state.shenEmpowerStacks = 3;
  state.shenQUntil = now + 8;
}
const PULL_SECONDS = .23;
export function shenBladeCrosses(from: ShenPoint, to: ShenPoint, e: ShenBox): boolean {
  const dx = to.x - from.x, dy = to.y - from.y;
  if (dx * dx + dy * dy < .01) return false;
  let low = 0, high = 1;
  for (const [start, delta, min, max] of [
    [from.x,dx,e.x - 8,e.x + e.w + 8], [from.y,dy,e.y - 8,e.y + e.h + 8],
  ]) {
    if (Math.abs(delta) < 1e-8) { if (start < min || start > max) return false; continue; }
    const a = (min-start)/delta, b = (max-start)/delta;
    low = Math.max(low,Math.min(a,b)); high = Math.min(high,Math.max(a,b));
    if (low > high) return false;
  }
  return true;
}
export function tickShenKit<T extends ShenBox>(
  state: ShenKitState, unit: Caster, now: number, dt: number, enemies: readonly T[],
  onPullHit: (e:T) => boolean, allies: readonly ShenBox[] = [],
): void {
  state.shenPassiveCd = Math.max(0,(state.shenPassiveCd ?? 0) - dt);
  if ((state.shenQUntil ?? 0) <= now) state.shenEmpowerStacks = 0;
  const blade = getShenBlade(state,unit);
  if (blade.pull) {
    const progress = Math.min(1,Math.max(0,(now - blade.pull.at) / PULL_SECONDS + 1e-8));
    const to = shenCenter(unit);
    const next = { x: blade.pull.from.x + (to.x - blade.pull.from.x) * progress,
      y: blade.pull.from.y + (to.y - blade.pull.from.y) * progress };
    for (const enemy of enemies) {
      if (blade.hits.has(enemy) || !shenBladeCrosses(blade, next, enemy)) continue;
      blade.hits.add(enemy);
      if (onPullHit(enemy)) {
        if (!state.shenQStrong) refreshShenPassive(state);
        state.shenQStrong = true;
      }
    }
    blade.x = next.x; blade.y = next.y;
    if (progress === 1) blade.pull = undefined;
  }
  if (state.shenWArming !== undefined) {
    state.shenWArming -= dt;
    if (state.shenWArming <= 1e-8 || shenInsideRefuge(blade, unit) || allies.some(a => shenInsideRefuge(blade,a))) {
      state.shenWArming = undefined;
      state.shenDomeTimer = SHEN_W_SECONDS;
    }
  }
}
export function shenInsideRefuge(blade: ShenPoint, unit: ShenBox): boolean {
  const at = shenCenter(unit);
  return Math.hypot(blade.x - at.x, blade.y - at.y) <= SHEN_W_RADIUS;
}
export function shenRefugeProtects(state: ShenKitState, unit: ShenBox): boolean {
  return state.shenDomeTimer > 0 && !!state.shenBlade && shenInsideRefuge(state.shenBlade,unit);
}
export function beginShenW(state: ShenKitState, caster: Caster, allies: readonly ShenBox[] = []): void {
  const blade = getShenBlade(state,caster);
  if (shenInsideRefuge(blade,caster) || allies.some(a => shenInsideRefuge(blade,a))) state.shenDomeTimer = SHEN_W_SECONDS;
  else state.shenWArming = SHEN_W_ARM_SECONDS;
}
export function shenQDamage(targetMaxHp: number, ap: number, strong: boolean): number {
  return (Number.isFinite(targetMaxHp) ? Math.max(0,targetMaxHp) : 0) * (strong ? .065 : .04) + (Number.isFinite(ap) ? Math.max(0,ap) : 0) * (strong ? .30 : .20);
}
export function shenQSpeed(state: ShenKitState): number { return state.shenQStrong && state.shenEmpowerStacks > 0 ? 1.5 : 1; }
export function refundShenEnergy(resource: CombatResource | undefined): void {
  if (resource?.kind === 'energy') changeResource(resource, 10);
}
export function refreshShenPassive(state: ShenKitState): void {
  state.shenPassiveCd = Math.max(0,(state.shenPassiveCd ?? 0) - 4);
}
export function triggerShenPassive(state: ShenKitState, maxHp: number, grant: (shield:number, seconds:number)=>void): void {
  if ((state.shenPassiveCd ?? 0) > 0) return;
  state.shenPassiveCd = SHEN_PASSIVE_COOLDOWN;
  grant(Math.round(25 + maxHp * .05), SHEN_PASSIVE_SHIELD_SECONDS);
}
export const SHEN_R_MAGIC_POWER_RATIO = .05;

export function shenRShield(unit: {hp:number;maxHp:number}, magicPower: number): number {
  return Math.round(unit.maxHp * .20 + Math.max(0,unit.maxHp - unit.hp) * .22 + Math.max(0,magicPower) * SHEN_R_MAGIC_POWER_RATIO);
}
