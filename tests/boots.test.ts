import assert from 'node:assert/strict';
import {test} from 'node:test';
import {YasuoGameEngine} from '../src/game/engine';
import {soundFX} from '../src/game/audio';
import {REGIONS,getChampionMoveSpeed} from '../src/game/worldData';
import {IONIA_GEAR,equippedGearInSlot} from '../src/game/systems/ioniaGear';
import {buildHudSnapshot} from '../src/game/systems/hudSnapshot';
import {shopSellPrice} from '../src/game/systems/shopResale';

test('boots have their own slot, 400 gold, lv3, +10 walk speed; no bonus without equip',()=>{
 assert.equal(IONIA_GEAR.boots.cost,400);
 assert.equal(IONIA_GEAR.boots.minLevel,3);assert.equal(IONIA_GEAR.boots.slot,'boots');
 assert.equal(shopSellPrice('boots'),133);
 assert.equal(getChampionMoveSpeed('yasuo',{boots:true}),getChampionMoveSpeed('yasuo')+10);
 assert.equal(getChampionMoveSpeed('karma',{boots:true}),getChampionMoveSpeed('karma')+10);
 assert.equal(getChampionMoveSpeed('yasuo',{doran:true,boots:true}),getChampionMoveSpeed('yasuo')+10);
});
test('Hayun sells boots; they stack with one Starter, update walking and HUD and can be sold',()=>{
 const before={window:globalThis.window,Image:globalThis.Image},muted=soundFX.isMuted(),noop=()=>{};
 Object.assign(globalThis,{window:{innerWidth:1280,innerHeight:720,addEventListener:noop,removeEventListener:noop,matchMedia:()=>({matches:false})},Image:class{}});soundFX.setMuted(true);
 const eng:any=new YasuoGameEngine({clientWidth:1280,clientHeight:720,getContext:()=>({setTransform:noop})} as any,
 {onHudUpdate:noop,onGameStateChange:noop,onOpenNpc:noop,onToggleMap:noop,onToggleBag:noop});
 try{
  eng.startDevMode();const s=eng.state;const base=getChampionMoveSpeed(s.getChampion());s.enemies=[];s.dev.panelOpen=false;s.dev.enemyAiActive=false;s.save.gold=2000;s.save.level=2;
  const place=(id:string)=>{const npc=REGIONS.ionia_village.npcs.find(n=>n.id===id)!;Object.assign(s.player,{x:npc.x-s.player.w/2,y:npc.y-s.player.h,onGround:true});};
  place('merchant_hayun');assert.equal(eng.buyIoniaGear('boots').ok,false);assert.equal(s.save.gold,2000);
  s.save.level=3;place('merchant_shen');assert.equal(eng.buyIoniaGear('boots').ok,false);
  assert.equal(eng.buyIoniaGear('doran').ok,true);
  place('merchant_hayun');assert.equal(eng.buyIoniaGear('boots').ok,true);assert.equal(s.save.gold,1150);
  assert.equal(eng.buyIoniaGear('boots').ok,false);
  assert.equal(equippedGearInSlot(s.save.ioniaGear,'starter'),'doran');assert.equal(equippedGearInSlot(s.save.ioniaGear,'boots'),'boots');
  assert.equal(buildHudSnapshot(s).moveSpeed,base+10);
  eng.setTouchKey('ArrowRight',true);eng.update(1/60);assert.equal(s.player.vx,base+10);eng.setTouchKey('ArrowRight',false);
  place('merchant_irelia');assert.equal(eng.buyIoniaGear('doranBlade').ok,true);
  assert.equal(equippedGearInSlot(s.save.ioniaGear,'boots'),'boots');assert.equal(s.save.ioniaGearStored.doran,true);
  assert.equal(eng.actOnBag('boots','unequip').ok,true);assert.equal(buildHudSnapshot(s).moveSpeed,base);
  assert.equal(eng.actOnBag('boots','equip').ok,true);assert.equal(buildHudSnapshot(s).moveSpeed,base+10);
  place('merchant_hayun');const paid=s.save.gold;assert.equal(eng.sellShopItem('boots',1).ok,true);
  assert.equal(s.save.gold,paid+133);assert.equal(buildHudSnapshot(s).moveSpeed,base);assert.equal(equippedGearInSlot(s.save.ioniaGear,'starter'),'doranBlade');
 }finally{eng.destroy();soundFX.setMuted(muted);Object.assign(globalThis,before);}
});
