import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createInitialSave, grantFirstPoroPotions, loadSaveData, writeSaveData } from '../src/game/save';
import { buildQuestJournal, getQuestCompletionOrder, recordQuestAcceptance, POTION_QUEST_ID, TRACE_QUEST_ID } from '../src/game/systems/questJournal';
import { completeCurrentQuest } from '../src/game/systems/quests';
import { unlockTempleFromAtakhan } from '../src/game/systems/atakhanStory';
import { soundFX } from '../src/game/audio';
import { QUESTS } from '../src/game/worldData';

test('journal hides all unreceived missions and reveals only the automatic current objective or NPC quest',()=>{
  const save=createInitialSave();
  let result=buildQuestJournal(save);
  assert.equal(result.completed.length,0);
  assert.deepEqual(result.pending.map(q=>q.id),[QUESTS[0].id]);
  save.questIndex=1;
  save.currentRegion='ionia_bridge'; recordQuestAcceptance(save);
  assert.equal(buildQuestJournal(save).pending.length,0,'no forest or future quest spoilers on the bridge');
  save.currentRegion='ionia_village';save.unlockedRegions.push('ionia_village');recordQuestAcceptance(save);
  assert.deepEqual(buildQuestJournal(save).pending.map(q=>q.id),[POTION_QUEST_ID]);
  save.currentRegion='ionia_forest';save.questKills=2;recordQuestAcceptance(save);
  result=buildQuestJournal(save);
  assert.deepEqual(result.pending.map(q=>[q.id,q.status]),[[POTION_QUEST_ID,'active'],[QUESTS[1].id,'active']]);
  assert.deepEqual(result.pending[1].progress,'2/5');
  assert.deepEqual(result.completed.map(q=>q.id),[QUESTS[0].id]);
  save.currentRegion='ionia_bridge';recordQuestAcceptance(save);
  assert.equal(buildQuestJournal(save).pending.length,2,'received objectives remain on backtracking');
  save.firstPotionGranted=true;save.questIndex=3;save.questKills=0;save.currentRegion='ionia_wind_temple';
  recordQuestAcceptance(save);
  assert.equal(buildQuestJournal(save).pending.length,0,'do not reveal temple until Shen gives the quest');
  save.templeQuestAccepted=true;recordQuestAcceptance(save);
  assert.deepEqual(buildQuestJournal(save).pending.map(q=>q.id),[QUESTS[3].id]);
  save.questIndex=5;save.currentRegion='ionia_border_gate';recordQuestAcceptance(save);
  assert.equal(buildQuestJournal(save).pending.length,0,'do not reveal border objective until Irelia gives it');
  save.borderQuestAccepted=true;recordQuestAcceptance(save);
  assert.deepEqual(buildQuestJournal(save).pending.map(q=>q.id),[QUESTS[5].id]);
  save.questAcceptedIds?.push(QUESTS[8].id);
  assert.ok(!JSON.stringify(buildQuestJournal(save)).includes(QUESTS[8].title),'even a stale future ID cannot leak details');
});

test('completion sequence uses actual order, including out-of-order side quest, and preserves it on reload',()=>{
  const save=createInitialSave();
  // Simulate old or manually imported progress before the optional potion grant.
  save.questIndex=2;
  assert.equal(grantFirstPoroPotions(save),true);
  assert.equal(grantFirstPoroPotions(save),false);
  assert.deepEqual(buildQuestJournal(save).completed.map(q=>q.id),[POTION_QUEST_ID,QUESTS[1].id,QUESTS[0].id]);
  const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  let value:string|null=null;
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    setItem(_key:string,next:string){value=next},getItem(){return value}
  }});
  try {
    writeSaveData(save);
    assert.deepEqual(loadSaveData()?.questCompletionOrder,save.questCompletionOrder);
    assert.deepEqual(buildQuestJournal(loadSaveData()!).completed.map(q=>q.id),
      [POTION_QUEST_ID,QUESTS[1].id,QUESTS[0].id]);
  } finally {
    if(previous) Object.defineProperty(globalThis,'localStorage',previous);
    else delete (globalThis as any).localStorage;
  }
});

test('legacy histories are reconstructed in route order and invalid duplicate IDs cannot complete quests',()=>{
  const save=createInitialSave();
  save.questIndex=3;
  save.firstPotionGranted=true;
  save.questCompletionOrder=undefined;
  assert.deepEqual(getQuestCompletionOrder(save),[QUESTS[0].id,POTION_QUEST_ID,QUESTS[1].id,QUESTS[2].id]);
  save.questCompletionOrder=[QUESTS[0].id,QUESTS[0].id,'unknown',QUESTS[3].id];
  const ids=getQuestCompletionOrder(save);
  assert.equal(ids.length,4);
  assert.ok(!ids.includes(QUESTS[3].id));
  assert.ok(!ids.includes('unknown'));
});

test('main completion and legacy trace completion move between tabs and persist a single history entry',()=>{
  const muted=soundFX.isMuted(); soundFX.setMuted(true);
  try {
    const save=createInitialSave();
    save.questIndex=3;
    save.currentRegion='ionia_forest';
    save.bossesDefeated.push('boss_azakana');
    const noop=()=>{};
    const ctx={save,dev:{isDevMode:false},player:{x:0,y:0,w:40,h:60},floatingTexts:[],particles:[],
      showBanner:noop,persistSave:noop,emitHud:noop,recalcPlayerStats:noop,victoryShownOnce:false} as any;
    assert.equal(buildQuestJournal({...save,atakhanTracePending:true}).pending[0].id,TRACE_QUEST_ID);
    assert.equal(unlockTempleFromAtakhan(ctx),true);
    assert.equal(unlockTempleFromAtakhan(ctx),false);
    assert.equal(buildQuestJournal(save).completed[0].id,TRACE_QUEST_ID);
    completeCurrentQuest(ctx);
    assert.deepEqual(buildQuestJournal(save).completed.slice(0,2).map(q=>q.id),[QUESTS[3].id,TRACE_QUEST_ID]);
    assert.equal(buildQuestJournal(save).pending.length,0);
    save.currentRegion='ionia_spirit_falls';recordQuestAcceptance(save);
    assert.equal(buildQuestJournal(save).pending[0].id,QUESTS[4].id);
  } finally {soundFX.setMuted(muted);}
});
