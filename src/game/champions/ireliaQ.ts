export const IRELIA_Q_RANGE_X = 300;
export const IRELIA_Q_STOP_GAP = 5;
export const IRELIA_Q_MISS_DISTANCE = 180;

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
