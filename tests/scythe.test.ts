import assert from 'node:assert/strict';
import {test} from 'node:test';
import {YasuoGameEngine} from '../src/game/engine';
import {soundFX} from '../src/game/audio';
import {REGIONS} from '../src/game/worldData';
import {IONIA_GEAR,equippedGearInSlot,ioniaGearBonus,scytheKillGold} from '../src/game/systems/ioniaGear';
import {shopSellPrice} from '../src/game/systems/shopResale';
import {handleEnemyDeath} from '../src/game/systems/quests';
import {spawnEnemyFromTemplate} from '../src/game/systems/enemies';
import type {EnemyKind} from '../src/game/types';

function withEngine(run:(engine:any,s:any)=>void,dev=false){
 const before={window:globalThis.window,Image:globalThis.Image},muted=soundFX.isMuted(),noop=()=>{};
 Object.assign(globalThis,{window:{innerWidth:1280,innerHeight:720,addEventListener:noop,removeEventListener:noop,matchMedia:()=>({matches:false})},Image:class{}});soundFX.setMuted(true);
 const eng:any=new YasuoGameEngine({clientWidth:1280,clientHeight:720,getContext:()=>({setTransform:noop})} as any,
 {onHudUpdate:noop,onGameStateChange:noop,onOpenNpc:noop,onToggleMap:noop,onToggleBag:noop});
 try{if(dev)eng.startDevMode();else eng.startNewGame();run(eng,eng.state);}finally{eng.destroy();soundFX.setMuted(muted);Object.assign(globalThis,before);}
}

test('Scythe is sold by Irelia at level 10, one slot, +15 AD; resale 216',()=>withEngine((eng,s)=>{
 s.enemies=[];s.dev.panelOpen=false;s.dev.enemyAiActive=false;s.save.gold=2000;s.save.level=9;
 const npc=REGIONS.ionia_village.npcs.find(n=>n.id==='merchant_irelia')!;
 Object.assign(s.player,{x:npc.x-s.player.w/2,y:npc.y-s.player.h,onGround:true});
 assert.equal(eng.buyIoniaGear('scythe').ok,false);
 s.save.level=10;assert.equal(eng.buyIoniaGear('doranBlade').ok,true);
 assert.equal(eng.buyIoniaGear('scythe').ok,true);
 assert.equal(s.save.gold,900);assert.equal(eng.buyIoniaGear('scythe').ok,false);
 assert.equal(equippedGearInSlot(s.save.ioniaGear,'advanced'),'scythe');assert.equal(equippedGearInSlot(s.save.ioniaGear,'starter'),'doranBlade');
 assert.equal(ioniaGearBonus(s.save.ioniaGear).attack,25);
 assert.equal(eng.actOnBag('scythe','unequip').ok,true);assert.equal(ioniaGearBonus(s.save.ioniaGear).attack,10);
 assert.equal(eng.actOnBag('scythe','equip').ok,true);assert.equal(shopSellPrice('scythe'),216);
 assert.equal(eng.sellShopItem('scythe',1).ok,true);assert.equal(s.save.gold,1116);
},true));

test('Scythe awards exact gold once per campaign kill, only when equipped',()=>withEngine((eng,s)=>{
 eng.loadRegion('ionia_forest');s.save.ioniaGear={scythe:true};s.save.questIndex=0;
 const kill=(kind:EnemyKind,amount:number)=>{
  spawnEnemyFromTemplate(s,-1,kind,300,REGIONS.ionia_forest.groundY,200,400);
  const e=s.enemies.at(-1)!;const gold=s.save.gold;
  handleEnemyDeath(s,e);assert.equal(s.save.gold,gold+amount);handleEnemyDeath(s,e);assert.equal(s.save.gold,gold+amount);
 };
 kill('spirit_wisp',IONIA_GEAR.scythe.monsterGold);
 kill('boss_yone',IONIA_GEAR.scythe.bossGold);
 kill('dummy',0);kill('yasuo_bot',0);
 s.save.ioniaGear={};s.save.ioniaGearStored={scythe:true};kill('spirit_wisp',0);
}));

test('Dev kills never provide Scythe gold',()=>withEngine((_eng,s)=>{
 s.save.ioniaGear={scythe:true};const start=s.save.gold;
 spawnEnemyFromTemplate(s,-1,'spirit_wisp',300,REGIONS.ionia_village.groundY,200,400);
 handleEnemyDeath(s,s.enemies.at(-1)!);assert.equal(s.save.gold,start);
},true));

test('scythe scales reward by actual player vs base enemy levels, not player-scaled monster label',()=>{
 const gear={scythe:true};
 for(const [gap,normal] of [[0,4],[1,4],[2,3],[3,3],[4,2],[5,2],[6,1],[99,1]]){
  assert.equal(scytheKillGold(gear,false,100,100-gap),normal);
  assert.equal(scytheKillGold(gear,true,100,100-gap),normal*3);
 }
 assert.equal(scytheKillGold(gear,false,10,15),4);assert.equal(scytheKillGold({},false,10,10),0);
});
test('level 100 player who returns to opening map earns only 1 despite monster level scaling',()=>withEngine((eng,s)=>{
 s.save.level=100;eng.loadRegion('wasteland_prologue');s.save.ioniaGear={scythe:true};
 spawnEnemyFromTemplate(s,-1,'wasteland_stalker',300,REGIONS.wasteland_prologue.groundY,200,400);
 const e=s.enemies.at(-1)!;assert.equal(e.level,100);const before=s.save.gold;handleEnemyDeath(s,e);assert.equal(s.save.gold,before+1);assert.equal(s.scytheProc.gold,1);
}));
