import { recordQuestCompletion, TRACE_QUEST_ID } from './questJournal';
import type { EnemyEntity, PlayerSaveData, RegionDef } from '../types';
import { QUESTS } from '../worldData';
import type { GameEngineContext } from './context';

// Keep the existing saved enemy key so pre-update clears and quest indexes stay valid.
export const ATAKHAN_LEGACY_KIND = 'boss_azakana';
export const ATAKHAN_QUEST = 'q_ionia_boss';
export const ATAKHAN_SPEECH_SEC = 1.45;
export const ATAKHAN_LIFT_SEC = 0.43;
export const ATAKHAN_OUTRO_SEC = 2.75;
export const ATAKHAN_TRACE_HINT = 'Atakhan chưa biến mất. Một dấu Hoa Hồng Đen đang hiện ra.';
export const ATAKHAN_TRACE_RECOVERY_HINT = 'Nếu bỏ lỡ cảnh Atakhan rút lui, kiểm tra dấu Hoa Hồng Đen gần lối đông.';

export function hasPendingAtakhanTrace(save: PlayerSaveData): boolean {
  const bossQuestIndex = QUESTS.findIndex((quest) => quest.id === ATAKHAN_QUEST);
  return bossQuestIndex >= 0 && save.questIndex > bossQuestIndex
    && save.bossesDefeated.includes(ATAKHAN_LEGACY_KIND)
    && !save.unlockedRegions.includes('ionia_wind_temple') && !save.unlockedRegions.includes('noxus_bastion');
}

export function getAtakhanTracePosition(region: RegionDef, save: PlayerSaveData, dev: boolean) {
  if (dev || region.id !== 'ionia_forest' || !hasPendingAtakhanTrace(save)) return null;
  const gate = region.portals.find((portal) => portal.targetRegion === 'ionia_wind_temple');
  return gate ? { x: gate.x - 215, y: gate.y } : null;
}

export function locateAtakhanOutro(enemies: EnemyEntity[]) {
  return enemies.find((enemy) => enemy.kind === ATAKHAN_LEGACY_KIND && enemy.dead && enemy.retreatTime !== undefined);
}

export function isAtakhanOutroPlaying(ctx: GameEngineContext): boolean {
  const enemy = locateAtakhanOutro(ctx.enemies);
  return enemy?.retreatTime !== undefined && ctx.time - enemy.retreatTime < ATAKHAN_OUTRO_SEC;
}

export function unlockTempleFromAtakhan(ctx: GameEngineContext): boolean {
  if (ctx.dev.isDevMode || ctx.save.currentRegion !== 'ionia_forest' || !hasPendingAtakhanTrace(ctx.save)) return false;
  recordQuestCompletion(ctx.save, TRACE_QUEST_ID);
  ctx.save.unlockedRegions.push('ionia_wind_temple');
  ctx.showBanner('Dấu Hoa Hồng Đen dẫn đến Đền Ba Chuông Gió, sâu trong Ionia.');
  ctx.persistSave();
  ctx.emitHud();
  return true;
}

export function updateAtakhanOutro(ctx: GameEngineContext): void {
  if (ctx.dev.isDevMode || ctx.save.currentRegion !== 'ionia_forest' || !hasPendingAtakhanTrace(ctx.save)) return;
  const enemy = locateAtakhanOutro(ctx.enemies);
  if (enemy?.retreatTime !== undefined && ctx.time - enemy.retreatTime >= ATAKHAN_OUTRO_SEC) unlockTempleFromAtakhan(ctx);
}
