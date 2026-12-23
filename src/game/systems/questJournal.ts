import { cleanStarterQuestIds, STARTER_QUESTS, STARTER_QUEST_EXP, STARTER_QUEST_GOLD, starterQuestInstruction } from './starterQuests';
import type { HudSnapshot, PlayerSaveData, RegionId } from '../types';
import { QUESTS } from '../worldData';

export const POTION_QUEST_ID = 'q_karma_first_potions';
export const TRACE_QUEST_ID = 'q_atakhan_trace';
type CompletionState = Pick<PlayerSaveData, 'questIndex' | 'firstPotionGranted' | 'unlockedRegions' | 'bossesDefeated' | 'questCompletionOrder' | 'starterQuestCompletedIds'>;

/** Reconstruct a route-ordered history for saves which predate the journal.
 * Keep the exact historical order from recorded completions whenever available.
 * The progression flags remain the authority; the journal cannot complete a quest. */
export function getQuestCompletionOrder(save: CompletionState): string[] {
  const completed = QUESTS.slice(0, Math.max(0, save.questIndex)).map(q => q.id);
  if (save.firstPotionGranted) completed.splice(Math.min(1, completed.length), 0, POTION_QUEST_ID);
  if (save.questIndex > 2 && save.bossesDefeated.includes('boss_azakana') &&
      (save.unlockedRegions.includes('ionia_wind_temple') || save.unlockedRegions.includes('noxus_bastion'))) {
    const afterYone = completed.indexOf('q_ionia_boss') + 1;
    completed.splice(afterYone, 0, TRACE_QUEST_ID);
  }
  completed.push(...cleanStarterQuestIds(save.starterQuestCompletedIds));
  const known = new Set(completed);
  const history = Array.isArray(save.questCompletionOrder)
    ? [...new Set(save.questCompletionOrder.filter(id => known.has(id)))]
    : [];
  return [...completed.filter(id => !history.includes(id)), ...history];
}

/** Call just before changing the associated progression flag. */
export function recordQuestCompletion(save: PlayerSaveData, id: string): void {
  const history = getQuestCompletionOrder(save);
  save.questCompletionOrder = history.includes(id) ? history : [...history, id];
}

// Automatic objectives are received on entering their area; the two NPC
// quests are only received after the actual interaction. Retain accepted
// IDs when travelling back, but never expose a future main quest.
const autoQuestRegion:Record<string,RegionId>={
  q_tutorial_wasteland:'wasteland_prologue',
  q_ionia_spirits:'ionia_forest',
  q_ionia_boss:'ionia_forest',
  q_ionia_spirit_falls:'ionia_spirit_falls',
  q_noxus_troopers:'noxus_bastion',
  q_noxus_boss:'noxus_bastion',
  q_shurima_final:'shurima_ruins',
};
type AcceptanceState=Pick<PlayerSaveData,'questIndex'|'questKills'|'firstPotionGranted'|'questAcceptedIds'|'templeQuestAccepted'|'borderQuestAccepted'|'starterQuestCompletedIds'> & {
  currentRegion?:RegionId;regionId?:RegionId;
};
export function getQuestAcceptedIds(s:AcceptanceState):string[]{
  const region=s.currentRegion??s.regionId;
  const current=QUESTS[s.questIndex]?.id;
  const stored=Array.isArray(s.questAcceptedIds)?s.questAcceptedIds:[];
  const accepted:string[]=[];
  if(current){
    const explicit=current==='q_ionia_wind_temple'?s.templeQuestAccepted
      :current==='q_ionia_border_gate'?s.borderQuestAccepted:undefined;
    const isNpc=current==='q_ionia_wind_temple'||current==='q_ionia_border_gate';
    if(isNpc?explicit:stored.includes(current)||autoQuestRegion[current]===region||s.questKills>0)accepted.push(current);
  }
  // The village arrival banner automatically assigns the Poro objective.
  if(!s.firstPotionGranted&&(region==='ionia_village'||stored.includes(POTION_QUEST_ID)))accepted.push(POTION_QUEST_ID);
  const done=new Set(cleanStarterQuestIds(s.starterQuestCompletedIds));
  accepted.push(...cleanStarterQuestIds(stored).filter(id=>!done.has(id)));
  return accepted;
}
export function recordQuestAcceptance(save:PlayerSaveData):void {
  save.questAcceptedIds=getQuestAcceptedIds(save);
}

type JournalState = Pick<HudSnapshot, 'questIndex' | 'questKills' | 'firstPotionGranted' | 'unlockedRegions' | 'bossesDefeated' | 'questCompletionOrder' | 'atakhanTracePending'> & AcceptanceState;
export interface QuestJournalEntry {
  id: string;
  title: string;
  description: string;
  regionHint: string;
  giver?: string;
  rewardGold?: number;
  rewardExp?: number;
  rewardItem?: string;
  status: 'done' | 'active' | 'locked';
  progress?: string;
  routeOrder: number;
}

export function buildQuestJournal(hud: JournalState): { pending: QuestJournalEntry[]; completed: QuestJournalEntry[] } {
  const history = getQuestCompletionOrder(hud);
  const accepted=new Set(getQuestAcceptedIds(hud));
  const entries: QuestJournalEntry[] = QUESTS.map((q, idx) => ({
    ...q, title: `${idx + 1}. ${q.title}`, routeOrder: idx * 10,
    status: idx < hud.questIndex ? 'done' : idx === hud.questIndex ? 'active' : 'locked',
    progress: idx === hud.questIndex ? `${Math.min(hud.questKills, q.targetCount)}/${q.targetCount}` : undefined,
  })).filter(q=>q.status==='done'||accepted.has(q.id)) as QuestJournalEntry[];
  if(hud.firstPotionGranted||accepted.has(POTION_QUEST_ID)) entries.push({
    id: POTION_QUEST_ID, title: 'Nhiệm vụ phụ · Gặp Karma nhận 2 Bình máu Poro',
    description:'Nói chuyện với Karma tại Làng Cổ Ionia để nhận 2 Bình máu Poro miễn phí.',
    regionHint: 'Làng Cổ Ionia', rewardItem: '+2 Bình máu Poro', routeOrder: 5,
    status: hud.firstPotionGranted ? 'done' : 'active',
  });
  const starterDone=new Set(cleanStarterQuestIds(hud.starterQuestCompletedIds));
  for(const [index,q] of STARTER_QUESTS.entries())if(starterDone.has(q.id)||accepted.has(q.id)){
    entries.push({id:q.id,title:'Nhiệm vụ phụ · '+q.title,description:starterQuestInstruction(q),
      regionHint:'Làng Cổ Ionia',giver:q.giver,rewardGold:STARTER_QUEST_GOLD,rewardExp:STARTER_QUEST_EXP,
      routeOrder:6+index,status:starterDone.has(q.id)?'done':'active',progress:starterDone.has(q.id)?undefined:'0/1'});
  }
  if (hud.atakhanTracePending || history.includes(TRACE_QUEST_ID)) entries.push({
    id: TRACE_QUEST_ID, title: 'Dấu vết của Atakhan',
    description:'Theo dấu về phía đông Rừng Linh Hồn.', regionHint:'Rừng Linh Hồn Ionia',
    routeOrder: 25, status: hud.atakhanTracePending ? 'active' : 'done',
  });
  // Current objectives (including prerequisite side quests) precede future ones.
  const pending = entries.filter(q => q.status === 'active').sort((a,b)=>
    Number(a.status !== 'active') - Number(b.status !== 'active') || a.routeOrder - b.routeOrder);
  const completed = entries.filter(q => q.status === 'done').sort((a,b)=>
    history.indexOf(b.id) - history.indexOf(a.id) || b.routeOrder - a.routeOrder);
  return { pending, completed };
}
