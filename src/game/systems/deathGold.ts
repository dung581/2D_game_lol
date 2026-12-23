import {deathGoldScale} from './bootEffects';
import { soundFX } from '../audio';
import type { DeathGoldPouch, RegionId } from '../types';
import { REGIONS } from '../worldData';
import type { GameEngineContext } from './context';
import { getWalkableSpanAt } from './terrainAwareness';

export type DeathGoldFooting = Pick<DeathGoldPouch, 'regionId' | 'x' | 'y'>;

export function deathGoldPercent(level: number): number {
  return Math.min(30, 20 + 2 * Math.floor((Math.max(1, level) - 1) / 5));
}

export function resolveDeathGoldFooting(regionId: RegionId, x: number, y: number): DeathGoldFooting | undefined {
  const span = getWalkableSpanAt(REGIONS[regionId], x, y, 32);
  if (!span) return;
  return { regionId, x: Math.max(span.minCenter, Math.min(span.maxCenter, x)), y: span.y };
}

export function sanitizeDeathGoldPouch(pouch: DeathGoldPouch | undefined): DeathGoldPouch | undefined {
  if (!pouch || !Object.prototype.hasOwnProperty.call(REGIONS, pouch.regionId) ||
      !Number.isFinite(pouch.x) || !Number.isFinite(pouch.y) || !Number.isSafeInteger(pouch.amount) || pouch.amount <= 0) return;
  const footing = resolveDeathGoldFooting(pouch.regionId, pouch.x, pouch.y);
  return footing && { ...footing, amount: pouch.amount };
}

/** Replace the old pouch even when there is no gold left to drop. */
export function recordDeathGold(ctx: GameEngineContext, lastSafe?: DeathGoldFooting): void {
  if (ctx.dev.isDevMode) return;
  const { save, player: p } = ctx;
  const region = REGIONS[save.currentRegion];
  const amount = Math.floor(Math.max(0, save.gold) * deathGoldPercent(save.level) / 100 * deathGoldScale(save.ioniaGear));
  const footing = resolveDeathGoldFooting(region.id, p.x + p.w / 2, p.y + p.h)
    ?? (lastSafe?.regionId === region.id ? lastSafe : undefined)
    ?? resolveDeathGoldFooting(region.id, region.spawnX + p.w / 2, region.spawnY);
  save.deathGoldPouch = undefined;
  if (amount > 0 && footing) {
    save.gold -= amount;
    save.deathGoldPouch = { ...footing, amount };
  }
  ctx.persistSave();
}

export function getNearbyDeathGold(ctx: GameEngineContext): DeathGoldPouch | undefined {
  const { save, player: p } = ctx;
  const pouch = save.deathGoldPouch;
  if (ctx.dev.isDevMode || ctx.gameState !== 'PLAYING' || p.hp <= 0 || !p.onGround ||
      !pouch || pouch.regionId !== save.currentRegion ||
      Math.abs(p.x + p.w / 2 - pouch.x) > 44 || Math.abs(p.y + p.h - pouch.y) > 12) return;
  return pouch;
}

export function recoverDeathGold(ctx: GameEngineContext): boolean {
  const pouch = getNearbyDeathGold(ctx);
  if (!pouch) return false;
  ctx.save.deathGoldPouch = undefined;
  ctx.save.gold += pouch.amount;
  ctx.persistSave();
  soundFX.playCoin();
  ctx.showBanner(`Đã nhặt lại ${pouch.amount} vàng.`);
  ctx.emitHud();
  return true;
}
