import { changeResource, type CombatResource } from './combatResource';

export const YASUO_FLOW_DISTANCE = 1200;
export const YASUO_FLOW_SHIELD_RATIO = .03;
export const YASUO_FLOW_SHIELD_WINDOW = 1.25;
export const YASUO_R_SHIELD_RATIO = .04;
export const YASUO_R_SHIELD_AFTER = 1;

/** Last Breath restores Flow once on a valid cast, without stacking shields. */
export function yasuoUltShield(resource: CombatResource | undefined, maxHp: number, previousShield: number, castSeconds:number) {
  if (resource?.kind === 'rage') resource.current = resource.max;
  return {shield:Math.max(previousShield,Math.round(maxHp*YASUO_R_SHIELD_RATIO)),
    shieldTimer:castSeconds+YASUO_R_SHIELD_AFTER};
}

/** Returns the newly prepared shield amount; the meter cannot bank a second shield. */
export function chargeYasuoFlow(
  resource: CombatResource | undefined, dx: number, dt: number, allowedSpeed: number,
  maxHp: number, shield: number, shieldTimer: number,
): number {
  if (!resource || resource.kind !== 'rage' || shield > 0 || shieldTimer > 0 || dt <= 0) return 0;
  // Count actual horizontal movement, not steering into a wall or teleporting.
  const distance = Math.min(Math.abs(dx), Math.max(0, allowedSpeed) * dt);
  changeResource(resource, distance * resource.max / YASUO_FLOW_DISTANCE);
  if (resource.current + 1e-8 < resource.max) return 0;
  resource.current = resource.max;
  return Math.max(1, Math.round(maxHp * YASUO_FLOW_SHIELD_RATIO));
}
