export const IRELIA_Q_RANGE_X = 300;
export const IRELIA_Q_STOP_GAP = 5;
export const IRELIA_Q_MISS_DISTANCE = 180;

export const IRELIA_Q_KILL_HEAL_RATIO = 0.10;
export const IRELIA_Q_KILL_HEAL_CAP = 35;

export function healIreliaQKill(caster: { hp: number; maxHp: number }, damage: number): number {
  if (caster.hp <= 0 || damage <= 0) return 0;
  const heal = Math.max(0, Math.min(caster.maxHp - caster.hp, IRELIA_Q_KILL_HEAL_CAP,
    Math.round(damage * IRELIA_Q_KILL_HEAL_RATIO)));
  caster.hp += heal;
  return heal;
}

type Hitbox = { x: number; w: number };

/** Left edge at contact, on the far side of the target (for either facing). */
export function getIreliaQLandingX(caster: Hitbox, target: Hitbox, facing: 1 | -1): number {
  const dx = target.x + target.w / 2 - (caster.x + caster.w / 2);
  const approach = dx === 0 ? facing : Math.sign(dx);
  return approach > 0 ? target.x + target.w + IRELIA_Q_STOP_GAP : target.x - caster.w - IRELIA_Q_STOP_GAP;
}


export function getIreliaQFacingAtLanding(caster: Hitbox, target: Hitbox, travelFacing: 1 | -1): 1 | -1 {
  const dx = target.x + target.w / 2 - (caster.x + caster.w / 2);
  return dx === 0 ? travelFacing === 1 ? -1 : 1 : dx > 0 ? 1 : -1;
}
