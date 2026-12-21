export const KARMA_MANTRA_E_RADIUS = 240;
export const KARMA_E = { shieldRatio: 0.10, shieldSeconds: 2.25, boostSeconds: 0, healRatio: 0 } as const;
export const KARMA_MANTRA_E = { shieldRatio: 0.15, shieldSeconds: 2.25, boostSeconds: 0, healRatio: 0.06 } as const;

export function healFromKarmaE(target: { hp: number; maxHp: number }, healRatio: number): number {
  if (target.hp <= 0 || target.hp >= target.maxHp || healRatio <= 0) return 0;
  const heal = Math.min(target.maxHp - target.hp, Math.round(target.maxHp * healRatio));
  target.hp += heal;
  return heal;
}
