import type { GameEngineContext } from '../systems/context';

export const KARMA_MANTRA_HIT_REFUND_SECONDS = 0.75;
export const KARMA_MANTRA_HOLD_SECONDS = 7;
export const KARMA_W_LINK_SECONDS = 1.75;
export const KARMA_W_STUN_SECONDS = .75;
export const KARMA_MANTRA_W_STUN_SECONDS = 1.5;
/** Full W: 85% AP normally, 105% AP with Mantra, before per-hit rounding. */
export const KARMA_MANTRA_W_TICK_RATIO = .12;
export const KARMA_MANTRA_W_BURST_RATIO = .69;
export const KARMA_W_TICK_RATIO = .10;
export const KARMA_W_BURST_RATIO = .55;
const KARMA_W_TICK_TIMES = [.45, .90, 1.35] as const;

export interface KarmaWTimeline { remaining: number; ticks: number; }

export function advanceKarmaW(tether: KarmaWTimeline, dt: number): number {
  tether.remaining = Math.max(0, tether.remaining - dt);
  const elapsed = KARMA_W_LINK_SECONDS - tether.remaining;
  const previous = tether.ticks;
  while (tether.ticks < KARMA_W_TICK_TIMES.length &&
      elapsed + 1e-9 >= KARMA_W_TICK_TIMES[tether.ticks]) tether.ticks++;
  return tether.ticks - previous;
}

/** Returns post-expiry time from this simulation step, or null while still armed. */
export function tickKarmaMantra(state: { karmaMantra: boolean; karmaMantraTimer: number }, dt: number): number | null {
  if (!state.karmaMantra) return null;
  if (dt + 1e-9 < state.karmaMantraTimer) {
    state.karmaMantraTimer -= dt;
    return null;
  }
  const overshoot = Math.max(0, dt - state.karmaMantraTimer);
  state.karmaMantra = false;
  state.karmaMantraTimer = 0;
  return overshoot;
}

/** Call once, at the confirmed hit of a non-Mantra Q/W cast. */
export function refundKarmaMantraOnHit(ctx: GameEngineContext): void {
  if (ctx.getChampion() !== 'karma' || ctx.player.hp <= 0 || ctx.player.cdR <= 0) return;
  ctx.player.cdR = Math.max(0, ctx.player.cdR - KARMA_MANTRA_HIT_REFUND_SECONDS);
  ctx.hudVitalDirty = true;
}
