import { PlayerSaveData } from './types';

const SAVE_KEY = 'yasuo_runeterra_save_v1';

export function createInitialSave(): PlayerSaveData {
  return {
    level: 1,
    exp: 0,
    expToNext: 100,
    gold: 120,
    hpPotions: 3,
    mpPotions: 3,
    windElixirs: 2,
    weaponTier: 0,
    armorTier: 0,
    currentRegion: 'wasteland_prologue',
    unlockedRegions: ['wasteland_prologue'],
    questIndex: 0,
    questKills: 0,
    totalKills: 0,
    bossesDefeated: [],
  };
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
    return {
      ...base,
      ...parsed,
      unlockedRegions: Array.isArray(parsed.unlockedRegions) && parsed.unlockedRegions.length > 0
        ? parsed.unlockedRegions
        : base.unlockedRegions,
      bossesDefeated: Array.isArray(parsed.bossesDefeated) ? parsed.bossesDefeated : [],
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
