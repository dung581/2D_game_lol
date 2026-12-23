export const IRELIA_W_MOTION_PHASES = 8;

export function ireliaWHoldMotionPhase(seconds: number): number {
  return Math.floor(Math.max(0, seconds) * 12) % IRELIA_W_MOTION_PHASES;
}

function ramp(lo: number, hi: number, value: number): number {
  const t = Math.max(0, Math.min(1, (value - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
}

// Normalized coordinates on the supplied cast model. Smoothly pin each
// attachment near the head/waist; never move the visible hand or the boots.
export function ireliaWHoldOffset(x: number, y: number, phase: number): [number, number] {
  const hair = (1 - ramp(.37,.51,x)) * ramp(.34,.39,y) * (1-ramp(.54,.572,y));
  const leftCloth = (1-ramp(.27,.43,x)) * ramp(.596,.636,y) * (1-ramp(.79,.84,y));
  const rightCloth = ramp(.765,.88,x) * ramp(.52,.57,y) * (1-ramp(.745,.79,y));
  const angle = (phase % IRELIA_W_MOTION_PHASES) / IRELIA_W_MOTION_PHASES * Math.PI * 2;
  return [
    hair * Math.sin(angle) * .008 + leftCloth * Math.cos(angle) * .006 + rightCloth * Math.sin(angle + 1) * .007,
    hair * Math.cos(angle) * .009 + leftCloth * Math.sin(angle + .7) * .017 + rightCloth * Math.cos(angle + .8) * .016,
  ];
}
