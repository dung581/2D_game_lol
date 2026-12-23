import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {YasuoGameEngine} from '../src/game/engine';
import {NpcDialogue} from '../src/components/NpcDialogue';
import {soundFX} from '../src/game/audio';
import {REGIONS} from '../src/game/worldData';
import {IONIA_GEAR} from '../src/game/systems/ioniaGear';
import {STARTER_QUESTS, STARTER_QUEST_GOLD, STARTER_QUEST_EXP} from '../src/game/systems/starterQuests';
import {buildQuestJournal} from '../src/game/systems/questJournal';
import {buildHudSnapshot} from '../src/game/systems/hudSnapshot';
import {createInitialSave,loadSaveData,writeSaveData} from '../src/game/save';

function withEngine(run:(engine:YasuoGameEngine,s:any)=>void){
 const before={window:globalThis.window,Image:globalThis.Image};const muted=soundFX.isMuted(),noop=()=>{};
 Object.assign(globalThis,{window:{innerWidth:1280,innerHeight:720,addEventListener:noop,removeEventListener:noop},Image:class{}});
 soundFX.setMuted(true);
 const engine=new YasuoGameEngine({clientWidth:1280,clientHeight:720,getContext:()=>({setTransform:noop})} as any,
   {onHudUpdate:noop,onGameStateChange:noop,onOpenNpc:noop,onToggleMap:noop,onToggleBag:noop});
 try {engine.startNewGame(); engine.loadRegion('ionia_village');run(engine,(engine as any).state);}
 finally {engine.destroy();soundFX.setMuted(muted);Object.assign(globalThis,before);}
}
function near(s:any,id:string){const npc=REGIONS.ionia_village.npcs.find(n=>n.id===id)!;
 Object.assign(s.player,{x:npc.x-s.player.w/2,y:npc.y-s.player.h,onGround:true});}
const entries=(s:any)=>buildQuestJournal(buildHudSnapshot(s));

test('starter missions appear only on NPC talk and grant real purchase rewards exactly once',()=>withEngine((engine,s)=>{
 s.save.level=3;s.save.gold=5000;s.save.exp=0;s.save.expToNext=10000;
 s.save.firstPotionGranted=true;
 assert.ok(!entries(s).pending.some(q=>q.id.startsWith('q_starter_')));
 for(const q of STARTER_QUESTS){
   near(s,q.npc);
   engine.triggerSkillFromUi('INTERACT');
   assert.ok(engine.getNpcDialogue(q.npc)?.line.includes(IONIA_GEAR[q.item].title));
   assert.deepEqual(entries(s).pending.filter(e=>e.id.startsWith('q_starter_')).map(e=>e.id),[q.id]);
   const gold=s.save.gold,exp=s.save.exp;
   assert.ok(engine.buyIoniaGear(q.item).ok);
   assert.equal(s.save.gold,gold-IONIA_GEAR[q.item].cost+STARTER_QUEST_GOLD);
   assert.equal(s.save.exp,exp+STARTER_QUEST_EXP);
   assert.equal(entries(s).completed[0].id,q.id);
   assert.ok(!entries(s).pending.some(e=>e.id===q.id));
   const after=s.save.gold;
   engine.triggerSkillFromUi('INTERACT');
   assert.equal(engine.buyIoniaGear(q.item).ok,false);
   assert.equal(s.save.gold,after);
 }
 assert.equal(s.save.ioniaGear.doranBlade,true);
 assert.equal(s.save.ioniaGearStored.doran,true);
 assert.equal(s.save.ioniaGearStored.doranRing,true);
 assert.equal(s.save.ioniaGear.boots,true);
 assert.equal(s.save.starterQuestCompletedIds.length,4);
 // Selling and buying back does not reward the mission a second time.
 near(s,'merchant_irelia');const gold=s.save.gold,exp=s.save.exp;
 assert.ok(engine.sellShopItem('doranBlade',1).ok);
 assert.ok(engine.buyIoniaGear('doranBlade').ok);
 assert.equal(s.save.gold,gold-300);assert.equal(s.save.exp,exp);
}));
test('failed purchase and old ownership: reward only on accepted valid mission, Dev never earns it',()=>withEngine((engine,s)=>{
 s.save.level=2;s.save.gold=100;s.save.exp=0;s.save.expToNext=10000;
 near(s,'merchant_shen');engine.triggerSkillFromUi('INTERACT');
 assert.equal(engine.buyIoniaGear('doran').ok,false);
 assert.equal(s.save.gold,100);assert.equal(s.save.exp,0);
 s.save.level=3;assert.equal(engine.buyIoniaGear('doran').ok,false);
 near(s,'merchant_irelia');s.save.gold=500;
 assert.equal(engine.buyIoniaGear('doran').ok,false);
 assert.ok(engine.buyIoniaGear('doranBlade').ok,'shop works without accepting a quest');
 assert.equal(s.save.gold,50);assert.equal(s.save.exp,0);
 engine.triggerSkillFromUi('INTERACT');
 assert.equal(s.save.gold,150);assert.equal(s.save.exp,100);
 engine.triggerSkillFromUi('INTERACT');assert.equal(s.save.gold,150);
 s.dev.isDevMode=true;s.save.gold=2000;near(s,'merchant_hayun');
 engine.triggerSkillFromUi('INTERACT');
 assert.ok(engine.buyIoniaGear('boots').ok);assert.equal(s.save.gold,1600);
 assert.ok(!entries(s).pending.some(q=>q.id==='q_starter_hayun'));
 assert.ok(!entries(s).completed.some(q=>q.id==='q_starter_hayun'));
}));
test('Karma retains the first-potion intro before ring purchase',()=>withEngine((engine,s)=>{
 s.save.level=3;s.save.gold=1000;s.save.exp=0;s.save.expToNext=10000;
 near(s,'merchant_arelia');engine.triggerSkillFromUi('INTERACT');
 assert.equal(engine.buyIoniaGear('doranRing').ok,false);
 assert.equal(engine.finishAreliaIntro(),true);assert.equal(s.save.hpPotions,2);
 assert.ok(engine.buyIoniaGear('doranRing').ok);
 assert.equal(s.save.gold,650);assert.equal(s.save.exp,100);
 assert.ok(entries(s).completed.some(q=>q.id==='q_starter_karma'));
}));
test('starter completion and pending acceptance survive save reload and reject bogus IDs',()=>{
 const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');let raw:string|null=null;
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>raw,setItem:(_k:string,v:string)=>{raw=v}}});
 try{
   const save=createInitialSave();
   save.questAcceptedIds=['q_starter_shen','unknown','q_starter_irelia'];
   save.starterQuestCompletedIds=['q_starter_shen','unknown','q_starter_shen'];
   save.questCompletionOrder=['q_starter_shen'];writeSaveData(save);
   const loaded=loadSaveData()!;
   assert.deepEqual(loaded.starterQuestCompletedIds,['q_starter_shen']);
   assert.deepEqual(buildQuestJournal(loaded).completed.map(q=>q.id),['q_starter_shen']);
   assert.deepEqual(buildQuestJournal(loaded).pending.filter(q=>q.id.startsWith('q_starter_')).map(q=>q.id),['q_starter_irelia']);
 } finally {if(old)Object.defineProperty(globalThis,'localStorage',old);else delete (globalThis as any).localStorage;}
});
test('merchant tutorial dialogue offers immediate shop button with guidance',()=>{
 const html=renderToStaticMarkup(createElement(NpcDialogue,{anchor:{x:100,y:100},mode:'merchant',speaker:'Shen',line:'Mở cửa hàng và mua Khiên Doran',advanceRef:{current:null},onClaim:()=>true,onClose:()=>{},onMenu:()=>{},canOpenShop:true}));
 assert.match(html,/Mở cửa hàng và mua Khiên Doran/);assert.match(html,/<button[^>]*>Mở cửa hàng<\/button>/);
});
