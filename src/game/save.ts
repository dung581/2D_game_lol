import { isTrialChampion, TRIAL_CAPACITY } from './systems/championTrial';
import { cleanBagDrops, manaPotionCapacity,sanitizeManaPotionPercent } from './systems/bagItems';
import { sanitizeDeathGoldPouch } from './systems/deathGold';
import { PlayerSaveData } from './types';
import { PORO_POTION_BASE_HEAL_PERCENT, PORO_POTION_MAX_HEAL_PERCENT, REGIONS, getPoroPotionCapacity } from './worldData';

const SAVE_KEY = 'yasuo_runeterra_save_v1';

export function createInitialSave(): PlayerSaveData {
  return {
    level: 1,
    exp: 0,
    expToNext: 100,
    gold: 120,
    hpPotions: 0,
    manaPotionHealPercent:20,
    firstPotionGranted: false,
    hpPotionHealPercent: PORO_POTION_BASE_HEAL_PERCENT,
    currentRegion: 'wasteland_prologue',
    unlockedRegions: ['wasteland_prologue'],
    questIndex: 0,
    campaignRouteVersion: 2,
    questKills: 0,
    totalKills: 0,
    bossesDefeated: [],
  };
}

export function grantFirstPoroPotions(save: PlayerSaveData): boolean {
  if (save.firstPotionGranted) return false;
  save.hpPotions = Math.min(getPoroPotionCapacity(save.hpPotionHealPercent), save.hpPotions + 2);
  save.firstPotionGranted = true;
  return true;
}

export function loadSaveData(): PlayerSaveData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PlayerSaveData>;
    if (typeof parsed.level !== 'number' || typeof parsed.gold !== 'number') {
      return null;
    }
    const base = createInitialSave();
    const healPercent = typeof parsed.hpPotionHealPercent === 'number' && Number.isFinite(parsed.hpPotionHealPercent)
      ? Math.max(PORO_POTION_BASE_HEAL_PERCENT, Math.min(PORO_POTION_MAX_HEAL_PERCENT, Math.floor(parsed.hpPotionHealPercent)))
      : PORO_POTION_BASE_HEAL_PERCENT;
    const { bridgeWaveKills, deathGoldPouch, manaPotions, manaPotionHealPercent, trialCards, metChampions, templeBellsSolved, bagDrops, ioniaGearStored, ...stored } = parsed;
    const safePouch = sanitizeDeathGoldPouch(deathGoldPouch);
    const bagGround = cleanBagDrops(bagDrops);
    const gearStored = {
      blade: ioniaGearStored?.blade === true && parsed.ioniaGear?.blade !== true,
      guard: ioniaGearStored?.guard === true && parsed.ioniaGear?.guard !== true,
    };
    const oldIndex = parsed.questIndex ?? 0;
    const oldRoute = parsed.campaignRouteVersion !== 2;
    const alreadyBeyondIonia = oldIndex > 3 || parsed.currentRegion === 'noxus_bastion' ||
      parsed.currentRegion === 'shurima_ruins' || (oldIndex===3 && (parsed.questKills??0)>0);
    const routeUnlocks = Array.isArray(parsed.unlockedRegions) && parsed.unlockedRegions.length>0
      ? parsed.unlockedRegions : base.unlockedRegions;
    return {
      ...base,
      ...stored,
      campaignRouteVersion:2,
      questIndex:oldRoute && alreadyBeyondIonia && oldIndex>=3 ? oldIndex+2 : oldIndex,
      ...(safePouch ? { deathGoldPouch: safePouch } : {}),
      firstPotionGranted: typeof parsed.firstPotionGranted === 'boolean'
        ? parsed.firstPotionGranted
        : (typeof parsed.questIndex === 'number' && parsed.questIndex > 0) ||
          (typeof parsed.totalKills === 'number' && parsed.totalKills > 0) ||
          (Array.isArray(parsed.unlockedRegions) && parsed.unlockedRegions.includes('ionia_forest')),
      hpPotionHealPercent: healPercent,
      manaPotionHealPercent:sanitizeManaPotionPercent(manaPotionHealPercent),
      ...(typeof manaPotions==='number' && Number.isFinite(manaPotions) ?
        {manaPotions:Math.max(0,Math.min(manaPotionCapacity(false,sanitizeManaPotionPercent(manaPotionHealPercent)),Math.floor(manaPotions)))} : {}),
      ...(typeof trialCards === 'number' && Number.isFinite(trialCards) ? { trialCards: Math.max(0, Math.min(TRIAL_CAPACITY, Math.floor(trialCards))) } : {}),
      ...(Array.isArray(metChampions) ? { metChampions: [...new Set(metChampions.filter(isTrialChampion))] } : {}),
      ...(templeBellsSolved === true ? {templeBellsSolved:true} : {}),
      ...(bagGround ? {bagDrops:bagGround} : {}),
      ...(gearStored.blade || gearStored.guard ? {ioniaGearStored:gearStored} : {}),
      hpPotions: typeof parsed.hpPotions === 'number' && Number.isFinite(parsed.hpPotions)
        ? Math.max(0, Math.min(getPoroPotionCapacity(healPercent), Math.floor(parsed.hpPotions)))
        : base.hpPotions,
      unlockedRegions:oldRoute && !alreadyBeyondIonia
        ? routeUnlocks.filter(id=>id!=='noxus_bastion' && id!=='shurima_ruins') : routeUnlocks,
      bossesDefeated: Array.isArray(parsed.bossesDefeated) ? parsed.bossesDefeated : [],
      ...(Array.isArray(bridgeWaveKills) ? {
        bridgeWaveKills: [...new Set(bridgeWaveKills.filter((i) => Number.isInteger(i) && i >= 0 && i < REGIONS.ionia_bridge.spawns.length))],
      } : {}),
    };
  } catch {
    return null;
  }
}

export function writeSaveData(data: PlayerSaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export function clearSaveData(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Ignore
  }
}
