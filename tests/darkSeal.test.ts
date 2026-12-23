import assert from 'node:assert/strict';
import {test} from 'node:test';
import {YasuoGameEngine} from '../src/game/engine';
import {soundFX} from '../src/game/audio';
import {REGIONS} from '../src/game/worldData';
import {IONIA_GEAR,equippedGearInSlot,grantDarkSealKill} from '../src/game/systems/ioniaGear';
import {shopSellPrice} from '../src/game/systems/shopResale';
import {handleEnemyDeath} from '../src/game/systems/quests';
import {spawnEnemyFromTemplate} from '../src/game/systems/enemies';
import {computeChampionStats,damagePlayer} from '../src/game/systems/combat';
import {buildHudSnapshot} from '../src/game/systems/hudSnapshot';
import {createInitialSave,writeSaveData,loadSaveData} from '../src/game/save';
import type {EnemyKind} from '../src/game/types';

function withEngine(run:(engine:any,s:any)=>void,dev=false){
 const before={window:globalThis.window,Image:globalThis.Image},muted=soundFX.isMuted(),noop=()=>{};
 Object.assign(globalThis,{window:{innerWidth:1280,innerHeight:720,addEventListener:noop,removeEventListener:noop,matchMedia:()=>({matches:false})},Image:class{}});soundFX.setMuted(true);
 const eng:any=new YasuoGameEngine({clientWidth:1280,clientHeight:720,getContext:()=>({setTransform:noop})} as any,
 {onHudUpdate:noop,onGameStateChange:noop,onOpenNpc:noop,onToggleMap:noop,onToggleBag:noop});
 try{if(dev)eng.startDevMode();else eng.startNewGame();run(eng,eng.state);}finally{eng.destroy();soundFX.setMuted(muted);Object.assign(globalThis,before);}
}

test('Karma sells level 10 Dark Seal, only one slot, +15 AP and +50 max HP; gear stats refresh immediately',()=>withEngine((eng,s)=>{
 s.enemies=[];s.dev.panelOpen=false;s.dev.enemyAiActive=false;s.save.gold=2500;s.save.level=9;
 const npc=REGIONS.ionia_village.npcs.find(n=>n.id==='merchant_arelia')!;
 Object.assign(s.player,{x:npc.x-s.player.w/2,y:npc.y-s.player.h,onGround:true});
 assert.equal(eng.buyIoniaGear('darkSeal').ok,false);
 s.save.level=10;s.recalcPlayerStats(true);
 const base=computeChampionStats(10,s.getChampion());
 assert.equal(eng.buyIoniaGear('darkSeal').ok,true);
 assert.equal(s.save.gold,1850);assert.equal(shopSellPrice('darkSeal'),216);
 assert.equal(eng.buyIoniaGear('darkSeal').ok,false);
 assert.equal(equippedGearInSlot(s.save.ioniaGear,'advanced'),'darkSeal');
 assert.equal(s.player.maxHp,base.maxHp+50);
 assert.equal(s.player.hp,base.maxHp,'equip must not heal');
 assert.equal(buildHudSnapshot(s).magicPower,base.magicPower+15);
 assert.equal(eng.buyIoniaGear('doranRing').ok,true);
 s.save.darkSealStacks=11;
 assert.equal(buildHudSnapshot(s).magicPower,base.magicPower+30.5);
 assert.equal(eng.actOnBag('darkSeal','unequip').ok,true);assert.equal(s.save.darkSealStacks,11);
 assert.equal(s.player.maxHp,base.maxHp);assert.equal(buildHudSnapshot(s).magicPower,base.magicPower+10);
 assert.equal(eng.actOnBag('darkSeal','equip').ok,true);assert.equal(buildHudSnapshot(s).magicPower,base.magicPower+30.5);
 assert.equal(eng.sellShopItem('darkSeal',1).ok,true);assert.equal(s.save.darkSealStacks??0,0);
 assert.equal(s.player.maxHp,base.maxHp);
 assert.equal(eng.buyIoniaGear('darkSeal').ok,true);assert.equal(s.save.darkSealStacks,0);
},true));

test('Only real Campaign kills grant stacks, +0.5 AP per creature +1.5 per boss, capped at +30 AP',()=>withEngine((eng,s)=>{
 eng.loadRegion('ionia_forest');s.save.ioniaGear={darkSeal:true};s.save.questIndex=0;
 const kill=(kind:EnemyKind,amount:number)=>{
  spawnEnemyFromTemplate(s,-1,kind,300,REGIONS.ionia_forest.groundY,200,400);
  const e=s.enemies.at(-1)!;const before=s.save.darkSealStacks??0;
  handleEnemyDeath(s,e);assert.equal(s.save.darkSealStacks??0,Math.min(60,before+amount));
  handleEnemyDeath(s,e);assert.equal(s.save.darkSealStacks??0,Math.min(60,before+amount));
 };
 kill('spirit_wisp',1);kill('boss_yone',3);kill('dummy',0);kill('yasuo_bot',0);
 s.save.darkSealStacks=59;kill('boss_yone',3);kill('spirit_wisp',1);
 assert.equal(buildHudSnapshot(s).magicPower,computeChampionStats(s.save.level,s.getChampion()).magicPower+45);
 s.save.ioniaGear={};s.save.ioniaGearStored={darkSeal:true};s.save.darkSealStacks=9;kill('spirit_wisp',0);
 s.save.gold=0;s.player.invulnTimer=0;s.player.hp=1;
 damagePlayer(s,10000,'skill','Test','normal','true');
 assert.equal(s.player.hp,0);assert.equal(s.save.darkSealStacks,0,'lethal hit clears bagged stacks even at zero gold');
}));

test('Dev kills never grant stacks; Game Over clears stacks on pit collapse too',()=>withEngine((eng,s)=>{
 s.save.ioniaGear={darkSeal:true};s.save.darkSealStacks=8;
 spawnEnemyFromTemplate(s,-1,'spirit_wisp',300,REGIONS.ionia_village.groundY,200,400);
 handleEnemyDeath(s,s.enemies.at(-1)!);assert.equal(s.save.darkSealStacks,8);
 eng.setGameState('GAME_OVER');assert.equal(s.save.darkSealStacks,0);
},true));

test('Save migration preserves stored stacks, clamps invalid values and removes orphan stacks',()=>{
 const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');let raw:string|null=null;
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>raw,setItem:(_k:string,v:string)=>raw=v}});
 try{
  const s=createInitialSave();s.ioniaGearStored={darkSeal:true};s.darkSealStacks=17;writeSaveData(s);
  assert.equal(loadSaveData()?.darkSealStacks,17);
  s.darkSealStacks=99;writeSaveData(s);assert.equal(loadSaveData()?.darkSealStacks,60);
  s.ioniaGearStored={};writeSaveData(s);assert.equal(loadSaveData()?.darkSealStacks,undefined);
 }finally{if(old)Object.defineProperty(globalThis,'localStorage',old);else delete(globalThis as any).localStorage;}
});
