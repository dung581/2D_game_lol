import assert from 'node:assert/strict';
import { test } from 'node:test';
import { migrateCampaignRoute } from '../src/game/systems/campaignRoute';
import { BORDER_PATROL_COUNT } from '../src/game/systems/borderSkirmish';
import { createInitialSave } from '../src/game/save';
import { REGIONS,QUESTS,REGION_ORDER } from '../src/game/worldData';
import { YasuoGameEngine } from '../src/game/engine';
import { soundFX } from '../src/game/audio';

test('border route lies between Falls and Noxus, has seven nonboss patrols and reverse portals',()=>{
  const border=REGIONS.ionia_border_gate;
  assert.equal(REGION_ORDER.indexOf('ionia_border_gate'),REGION_ORDER.indexOf('ionia_spirit_falls')+1);
  assert.equal(REGION_ORDER.indexOf('noxus_bastion'),REGION_ORDER.indexOf('ionia_border_gate')+1);
  assert.equal(border.spawns.length,BORDER_PATROL_COUNT);
  assert.ok(border.spawns.every(sp=>!sp.kind.startsWith('boss_')));
  assert.equal(border.portals[0].targetRegion,'ionia_spirit_falls');
  assert.equal(REGIONS.noxus_bastion.portals[0].targetRegion,'ionia_border_gate');
  assert.equal(QUESTS[5].id,'q_ionia_border_gate');assert.equal(QUESTS[5].giver,'Irelia');
});
test('v2 player at Falls is given Border without bypassing it or skipping their next quest',()=>{
  const base=createInitialSave();
  const migrated=migrateCampaignRoute({...base,campaignRouteVersion:2,currentRegion:'ionia_spirit_falls',questIndex:5,spiritFallsCleared:true,unlockedRegions:['wasteland_prologue','ionia_spirit_falls']},base);
  assert.equal(migrated.questIndex,5);assert.equal(migrated.campaignRouteVersion,3);
  assert.ok(migrated.unlockedRegions.includes('ionia_border_gate'));assert.ok(!migrated.unlockedRegions.includes('noxus_bastion'));
  assert.equal(migrated.borderSkirmishCleared,false);
});
test('v2 legacy Noxus and v1 legacy Noxus progress migrate once with no repeated quest',()=>{
  const base=createInitialSave();
  for(const [version,index] of [[undefined,3],[2,5]] as const) {
    const migrated=migrateCampaignRoute({...base,campaignRouteVersion:version,currentRegion:'noxus_bastion',questIndex:index,questKills:4,unlockedRegions:['ionia_forest','noxus_bastion']},base);
    assert.equal(migrated.questIndex,6);assert.equal(migrated.questKills,4);assert.equal(migrated.borderSkirmishCleared,true);assert.equal(migrated.borderWaveKills?.length,BORDER_PATROL_COUNT);
    assert.deepEqual(migrateCampaignRoute({...base,...migrated},base),migrated);
  }
});
test('v3 in-progress border deduplicates spawn slots across saves and preserves gate lock',()=>{
  const base=createInitialSave();
  const saved=migrateCampaignRoute({...base,questIndex:5,questKills:99,borderQuestAccepted:true,spiritFallsCleared:true,borderWaveKills:[1,2,1,-2,100],unlockedRegions:['ionia_spirit_falls','ionia_border_gate']},base);
  assert.deepEqual(saved.borderWaveKills,[1,2]);assert.equal(saved.questKills,2);assert.equal(saved.borderSkirmishCleared,false);
  assert.ok(!saved.unlockedRegions.includes('noxus_bastion'));
});
test('player can traverse border bastion and descend to the eastern road, without clipping or reset',()=>{
  const w=globalThis.window,img=globalThis.Image,muted=soundFX.isMuted(),noop=()=>{};
  Object.assign(globalThis,{window:{innerWidth:390,innerHeight:844,addEventListener:noop,removeEventListener:noop},Image:class{}});
  soundFX.setMuted(true);
  const engine:any=new YasuoGameEngine({clientWidth:390,clientHeight:844,getContext:()=>({setTransform:noop})} as any,{onHudUpdate:noop,onGameStateChange:noop,onOpenNpc:noop,onToggleMap:noop,onToggleBag:noop});
  try {
    engine.startNewGame();engine.loadRegion('ionia_border_gate');const s=engine.state,p=s.player;
    s.enemies=[];Object.assign(p,{x:1055,y:700-p.h,onGround:true,vx:0,vy:0});
    engine.setTouchKey('ArrowRight',true);
    for(let i=0;i<25;i++)engine.update(1/60);
    assert.ok(p.x+p.w<=1120.001,'raised rampart blocks walking through stone');
    engine.setTouchKey('Space',true);for(let i=0;i<45;i++)engine.update(1/60);engine.setTouchKey('Space',false);
    assert.equal(p.y+p.h,635);
    for(let i=0;i<240;i++)engine.update(1/60);
    engine.setTouchKey('ArrowRight',false);
    assert.ok(p.x>1900);assert.ok([573,725].includes(p.y+p.h));assert.ok(p.hp>0);
  } finally {engine.destroy();soundFX.setMuted(muted);Object.assign(globalThis,{window:w,Image:img});}
});
