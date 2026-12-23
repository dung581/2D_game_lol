import assert from 'node:assert/strict';
import {test} from 'node:test';
import {YasuoGameEngine} from '../src/game/engine';
import {soundFX} from '../src/game/audio';
import {REGIONS} from '../src/game/worldData';
import {IONIA_GEAR,equippedGearInSlot,normalizeIoniaGearLoadout} from '../src/game/systems/ioniaGear';
import {shopSellPrice} from '../src/game/systems/shopResale';
import {handleEnemyDeath} from '../src/game/systems/quests';
import {spawnEnemyFromTemplate} from '../src/game/systems/enemies';
import {computeChampionStats,damagePlayer} from '../src/game/systems/combat';
import {helmetStacks,helmetDefense,recordHelmetHit} from '../src/game/systems/doranHelmet';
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

test('Three 650g items share T2 slot, switch returns old item, preserve Dark Seal stacks and update HP immediately',()=>withEngine((eng,s)=>{
 s.enemies=[];s.dev.panelOpen=false;s.dev.enemyAiActive=false;s.save.gold=3000;s.save.level=9;
 const approach=(id:string)=>{const npc=REGIONS.ionia_village.npcs.find(n=>n.id===id)!;Object.assign(s.player,{x:npc.x-s.player.w/2,y:npc.y-s.player.h,onGround:true});};
 approach('merchant_shen');assert.equal(eng.buyIoniaGear('doranHelmet').ok,false);
 s.save.level=10;s.recalcPlayerStats(true);
 const base=computeChampionStats(10,s.getChampion());
 assert.equal(eng.buyIoniaGear('doran').ok,true);assert.equal(eng.buyIoniaGear('doranHelmet').ok,true);
 assert.equal(s.player.maxHp,base.maxHp+100);assert.equal(buildHudSnapshot(s).armor,base.armor+13);
 assert.equal(buildHudSnapshot(s).magicResist,base.magicResist+13);
 recordHelmetHit(s,1);assert.equal(helmetDefense(s),.5);
 approach('merchant_arelia');assert.equal(eng.buyIoniaGear('darkSeal').ok,true);
 assert.equal(s.player.maxHp,base.maxHp+50);assert.equal(s.save.ioniaGearStored.doranHelmet,true);assert.equal(helmetStacks(s),0);
 s.save.darkSealStacks=11;
 approach('merchant_irelia');assert.equal(eng.buyIoniaGear('scythe').ok,true);
 assert.equal(s.player.maxHp,base.maxHp);assert.equal(s.save.darkSealStacks,11);assert.equal(s.save.ioniaGearStored.darkSeal,true);
 assert.equal(equippedGearInSlot(s.save.ioniaGear,'advanced'),'scythe');assert.equal(equippedGearInSlot(s.save.ioniaGear,'starter'),'doran');
 assert.equal(eng.actOnBag('doranHelmet','equip').ok,true);assert.equal(s.player.maxHp,base.maxHp+100);assert.equal(helmetStacks(s),0);
 assert.equal(eng.actOnBag('darkSeal','equip').ok,true);assert.equal(s.player.maxHp,base.maxHp+50);assert.equal(buildHudSnapshot(s).magicPower,base.magicPower+20.5);
 assert.equal(eng.buyIoniaGear('darkSeal').ok,false);assert.equal(shopSellPrice('doranHelmet'),216);
},true));

test('Mũ Doran takes only positive HP damage, half-point each, cooldown .5s, true damage counts, 6s hold and accelerating 2s decay',()=>withEngine((eng,s)=>{
 s.save.ioniaGear={doranHelmet:true};s.save.level=10;s.recalcPlayerStats(true);s.dev.godMode=false;
 const base=computeChampionStats(10,s.getChampion(),s.save.ioniaGear);
 s.player.invulnTimer=0;s.player.passiveCd=100;s.yone.shield=100;
 damagePlayer(s,1,'skill','Test','normal','physical');assert.equal(helmetStacks(s),0);
 s.yone.shield=0;
 const hit=()=>{s.player.invulnTimer=0;s.player.hp=s.player.maxHp;damagePlayer(s,10,'skill','Test','normal','true');};
 hit();assert.equal(helmetDefense(s),.5);assert.equal(buildHudSnapshot(s).armor,base.armor+.5);
 s.time+=.1;hit();assert.equal(helmetStacks(s),1);
 s.time+=.4;hit();assert.equal(helmetStacks(s),2);
 for(let i=0;i<35;i++){s.time+=.5;hit();}
 assert.equal(helmetDefense(s),15);assert.equal(buildHudSnapshot(s).magicResist,base.magicResist+15);
 const last=s.time;s.time=last+6;assert.equal(helmetStacks(s),30);s.time=last+6.5;const early=helmetStacks(s);s.time=last+7.5;const late=helmetStacks(s);assert.ok(early>25&&late<15);
 s.time=last+8;assert.equal(helmetStacks(s),0);hit();assert.equal(helmetStacks(s),1);
 eng.setGameState('GAME_OVER');assert.equal(helmetStacks(s),0);
},true));

test('Migrating save with multiple T2 equipped keeps all ownership, exactly one active, keeps Seal stacks',()=>{
 const s=createInitialSave();s.ioniaGear={scythe:true,darkSeal:true,doranHelmet:true,doran:true,boots:true};s.darkSealStacks=18;
 normalizeIoniaGearLoadout(s);
 assert.equal(equippedGearInSlot(s.ioniaGear,'advanced'),'scythe');
 assert.equal(s.ioniaGearStored?.darkSeal,true);assert.equal(s.ioniaGearStored?.doranHelmet,true);
 assert.equal(s.darkSealStacks,18);assert.equal(s.ioniaGear?.doran,true);assert.equal(s.ioniaGear?.boots,true);
});
