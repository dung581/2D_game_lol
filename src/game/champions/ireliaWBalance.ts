export const IRELIA_BOT_W_CHANNEL_SECONDS = .23;
import type { DamageKind } from '../types';

export const IRELIA_W_COOLDOWN = 10;
export const IRELIA_W_MAX_HOLD = 2.75;
const TAP_RATIO = .55;
const MAX_RATIO = 1.35;

export function ireliaWStrikeRatio(seconds: number): number {
  const charge = Math.max(0, Math.min(1, seconds / IRELIA_W_MAX_HOLD));
  return TAP_RATIO + (MAX_RATIO - TAP_RATIO) * charge;
}

// Applied to the damage that would otherwise be received, before any shield
// granted by another source. This is not a shield or a stat change.
export function ireliaWGuardMultiplier(kind: DamageKind): number {
  return kind === 'true' ? .60 : .20;
}
