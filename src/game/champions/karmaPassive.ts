import type { GameEngineContext } from '../systems/context';

export const KARMA_MANTRA_HIT_REFUND_SECONDS = 0.75;

/** Call once, at the confirmed hit of a non-Mantra Q/W cast. */
export function refundKarmaMantraOnHit(ctx: GameEngineContext): void {
  if (ctx.getChampion() !== 'karma' || ctx.player.hp <= 0 || ctx.player.cdR <= 0) return;
  ctx.player.cdR = Math.max(0, ctx.player.cdR - KARMA_MANTRA_HIT_REFUND_SECONDS);
  ctx.hudVitalDirty = true;
}
