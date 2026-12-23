import type { PlayerSaveData, RegionId } from '../types';
import { BORDER_PATROL_COUNT, BORDER_REGION, cleanBorderWaveKills } from './borderSkirmish';

type MigratedRoute = Pick<PlayerSaveData, 'questIndex'|'questKills'|'campaignRouteVersion'|'unlockedRegions'|
  'templeBellsSolved'|'spiritFallsCleared'|'borderQuestAccepted'|'borderSkirmishCleared'|'borderWaveKills'>;

/** v1 had neither Temple/Falls nor Border; v2 added the first two. Preserve players already
 * beyond Ionia, but do not treat a v2 player waiting at the Falls as having won the Border.
 * Never replay a legacy quest reward. */
export function migrateCampaignRoute(parsed: Partial<PlayerSaveData>, base: PlayerSaveData): MigratedRoute {
  const oldIndex = parsed.questIndex ?? 0;
  const originalUnlocks = Array.isArray(parsed.unlockedRegions) && parsed.unlockedRegions.length > 0
    ? parsed.unlockedRegions : base.unlockedRegions;
  const oldV1 = parsed.campaignRouteVersion !== 2 && parsed.campaignRouteVersion !== 3;
  const inBeyondRegion = parsed.currentRegion === 'noxus_bastion' || parsed.currentRegion === 'shurima_ruins';
  const v1Beyond = oldV1 && (oldIndex > 3 || inBeyondRegion || (oldIndex === 3 && (parsed.questKills??0)>0));
  let index = v1Beyond && oldIndex >= 3 ? oldIndex + 2 : oldIndex;
  const allowed = new Set<RegionId>(oldV1 && !v1Beyond
    ? originalUnlocks.filter(id => id !== 'noxus_bastion' && id !== 'shurima_ruins') : originalUnlocks);
  const alreadyPastBorder = parsed.campaignRouteVersion !== 3 && index >= 5 &&
    (index > 5 || v1Beyond || inBeyondRegion || allowed.has('noxus_bastion') || allowed.has('shurima_ruins'));
  if (alreadyPastBorder) index++;
  const cleared = parsed.borderSkirmishCleared === true || alreadyPastBorder || (parsed.campaignRouteVersion === 3 && index >= 6);
  const fallsCleared = parsed.spiritFallsCleared===true || cleared || index>=5;
  const templeSolved = parsed.templeBellsSolved===true || fallsCleared || index>=4;
  if (fallsCleared) {
    allowed.add('ionia_wind_temple');
    allowed.add('ionia_spirit_falls');
    allowed.add(BORDER_REGION);
  }
  if (cleared) allowed.add('noxus_bastion');
  else {
    allowed.delete('noxus_bastion');
    allowed.delete('shurima_ruins');
  }
  const borderWaveKills = cleared ? Array.from({length:BORDER_PATROL_COUNT},(_,i)=>i) : cleanBorderWaveKills(parsed.borderWaveKills);
  const borderQuestAccepted = parsed.borderQuestAccepted===true || cleared;
  return {
    campaignRouteVersion:3,questIndex:index,
    questKills:index===5 ? borderQuestAccepted ? borderWaveKills.length : 0 : parsed.questKills??0,
    unlockedRegions:[...allowed],
    templeBellsSolved:templeSolved,spiritFallsCleared:fallsCleared,
    borderQuestAccepted,borderSkirmishCleared:cleared,borderWaveKills,
  };
}
