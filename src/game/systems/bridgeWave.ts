import type { PlayerSaveData } from '../types';
import { REGIONS } from '../worldData';

export function bridgeCleared(save: PlayerSaveData): boolean {
  // Existing saves that reached the village never repeat the prologue.
  return !!save.bridgeAtakhanCleared || save.unlockedRegions.includes('ionia_village');
}

export function bridgeWaveRemaining(save: PlayerSaveData): number {
  if (bridgeCleared(save)) return 0;
  return REGIONS.ionia_bridge.spawns.filter((_, index) => !save.bridgeWaveKills?.includes(index)).length;
}
