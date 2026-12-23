import assert from 'node:assert/strict';
import {test} from 'node:test';
import { createInitialSave, loadSaveData, writeSaveData } from '../src/game/save';
import {computeChampionStats,armDoranRing,tickDoranRing} from '../src/game/systems/combat';
import {equipIoniaGear,equippedGearInSlot,isIoniaGearEquipped} from '../src/game/systems/ioniaGear';
import {YasuoGameEngine} from '../src/game/engine';
import {REGIONS} from '../src/game/worldData';
import {soundFX} from '../src/game/audio';

test('old saves with all three Doran equipped keep one starter slot and return other gear to bag',()=>{
 const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');let raw:string|null=null;
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>raw,setItem:(_k:string,v:string)=>raw=v}});
 try{
  const save=createInitialSave();save.level=3;save.ioniaGear={doran:true,doranRing:true,doranBlade:true};
  writeSaveData(save);const result=loadSaveData()!;
  assert.equal(equippedGearInSlot(result.ioniaGear,'starter'),'doranBlade');
  assert.equal(result.ioniaGearStored?.doran,true);assert.equal(result.ioniaGearStored?.doranRing,true);
  assert.equal(Object.values(result.ioniaGear??{}).filter(Boolean).length,1);
  const base=computeChampionStats(3,'karma');
  const invalid=computeChampionStats(3,'karma',save.ioniaGear);
  assert.equal(invalid.attack,base.attack+10);assert.equal(invalid.magicPower,base.magicPower);
  assert.equal(isIoniaGearEquipped(save.ioniaGear,'doran'),false);
  equipIoniaGear(result,'doranRing');assert.equal(result.ioniaGearStored?.doranBlade,true);
  writeSaveData(result);assert.equal(equippedGearInSlot(loadSaveData()?.ioniaGear,'starter'),'doranRing');
 }finally{if(old)Object.defineProperty(globalThis,'localStorage',old);else delete(globalThis as any).localStorage;}
});

test('buy all three starter items and switch without loss; active bonus only, ring pending canceled',()=>{
 const before={window:globalThis.window,Image:globalThis.Image},muted=soundFX.isMuted(),noop=()=>{};
 Object.assign(globalThis,{window:{innerWidth:1280,innerHeight:720,addEventListener:noop,removeEventListener:noop,matchMedia:()=>({matches:false})},Image:class{}});soundFX.setMuted(true);
 const e:any=new YasuoGameEngine({clientWidth:1280,clientHeight:720,getContext:()=>({setTransform:noop})} as any,{onHudUpdate:noop,onGameStateChange:noop,onOpenNpc:noop,onToggleMap:noop,onToggleBag:noop});
 try{
  e.startDevMode();const s=e.state;s.enemies=[];s.dev.enemyAiActive=false;s.save.level=3;s.save.gold=2000;
  const approach=(id:string)=>{const npc=REGIONS.ionia_village.npcs.find(n=>n.id===id)!;Object.assign(s.player,{x:npc.x-s.player.w/2,y:npc.y-s.player.h,onGround:true});};
  approach('merchant_irelia');assert.equal(e.buyIoniaGear('doranBlade').ok,true);
  approach('merchant_arelia');assert.equal(e.buyIoniaGear('doranRing').ok,true);assert.equal(s.save.ioniaGearStored.doranBlade,true);
  s.player.resource={kind:'mana',current:20,max:100,perSecond:0};armDoranRing(s);
  approach('merchant_shen');assert.equal(e.buyIoniaGear('doran').ok,true);
  assert.equal(s.save.ioniaGearStored.doranRing,true);assert.equal(s.doranRingRecovery,undefined);tickDoranRing(s,5);assert.equal(s.player.resource.current,20);
  assert.equal(s.save.gold,650);assert.equal(Object.values(s.save.ioniaGear).filter(Boolean).length,1);
  assert.equal(e.actOnBag('doranBlade','equip').ok,true);assert.equal(s.save.ioniaGearStored.doran,true);
  assert.equal(e.actOnBag('doranRing','equip').ok,true);assert.equal(s.save.ioniaGearStored.doranBlade,true);
  assert.equal(Object.values(s.save.ioniaGear).filter(Boolean).length,1);
  assert.equal(e.buyIoniaGear('doran').ok,false,'already stored shield cannot be bought again');
  const base=computeChampionStats(3,'karma'),stats=computeChampionStats(3,'karma',s.save.ioniaGear);
  assert.equal(stats.attack,base.attack);assert.equal(stats.magicPower,base.magicPower+10);assert.equal(stats.omnivamp,0);
  assert.equal(e.actOnBag('doranRing','unequip').ok,true);assert.equal(equippedGearInSlot(s.save.ioniaGear,'starter'),undefined);
 }finally{e.destroy();soundFX.setMuted(muted);Object.assign(globalThis,before);}
});
