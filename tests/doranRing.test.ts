import assert from 'node:assert/strict';
import {test} from 'node:test';
import {computeChampionStats,damageEnemy,armDoranRing,tickDoranRing} from '../src/game/systems/combat';
import {IONIA_GEAR,DORAN_RING_INTERVAL,DORAN_RING_RESTORE} from '../src/game/systems/ioniaGear';
import {isBagItem} from '../src/game/systems/bagItems';
import {YasuoGameEngine} from '../src/game/engine';
import {REGIONS} from '../src/game/worldData';
import {soundFX} from '../src/game/audio';
import {spawnEnemyFromTemplate} from '../src/game/systems/enemies';

test('Doran Ring grants only 10 AP, price 450, and removes retired guard from items',()=>{
 assert.equal(isBagItem('guard'),false);
 assert.equal(IONIA_GEAR.doranRing.cost,450);
 assert.equal(IONIA_GEAR.doranRing.minLevel,3);
 const base=computeChampionStats(3,'karma'),ring=computeChampionStats(3,'karma',{doranRing:true});
 assert.deepEqual(ring,{...base,magicPower:base.magicPower+10});
 assert.equal(DORAN_RING_INTERVAL,5);assert.equal(DORAN_RING_RESTORE,3);
});

test('Doran Ring damage starts one recovery, hits cannot refresh, mana only, no overflow',()=>{
 const s:any={save:{ioniaGear:{doranRing:true}},player:{hp:600,resource:{kind:'mana',current:30,max:100}}};
 const resource=s.player.resource;
 armDoranRing(s);tickDoranRing(s,2);armDoranRing(s);
 assert.equal(s.doranRingRecovery.remaining,3);
 tickDoranRing(s,2.9);assert.equal(resource.current,30);
 tickDoranRing(s,.1);assert.equal(resource.current,33);assert.equal(s.doranRingRecovery,undefined);
 tickDoranRing(s,5);assert.equal(resource.current,33,'no repeated recovery without another hit');
 armDoranRing(s);resource.current=99;tickDoranRing(s,5);assert.equal(resource.current,100);
 resource.kind='energy';resource.current=20;armDoranRing(s);tickDoranRing(s,5);assert.equal(resource.current,20);
 resource.kind='rage';resource.current=40;armDoranRing(s);tickDoranRing(s,5);assert.equal(resource.current,40);
 resource.kind='mana';armDoranRing(s);s.save.ioniaGear.doranRing=false;tickDoranRing(s,5);assert.equal(resource.current,40);
});

test('Karma sells Ring, old guard and trial purchase rejected, real hit arms effect',()=>{
 const oldWindow=globalThis.window,oldImage=globalThis.Image,muted=soundFX.isMuted(),noop=()=>{};
 Object.assign(globalThis,{window:{innerWidth:1280,innerHeight:720,addEventListener:noop,removeEventListener:noop,matchMedia:()=>({matches:false})},Image:class{}});
 soundFX.setMuted(true);
 const engine:any=new YasuoGameEngine({clientWidth:1280,clientHeight:720,getContext:()=>({setTransform:noop})} as any,{onHudUpdate:noop,onGameStateChange:noop,onOpenNpc:noop,onToggleMap:noop,onToggleBag:noop});
 try{
  engine.startDevMode();const s=engine.state;s.enemies=[];s.dev.godMode=false;s.dev.enemyAiActive=false;s.save.gold=9999;s.save.level=3;
  const npc=REGIONS.ionia_village.npcs.find(n=>n.id==='merchant_arelia')!;
  Object.assign(s.player,{x:npc.x-s.player.w/2,y:npc.y-s.player.h,onGround:true,hp:500,resource:{kind:'mana',current:20,max:100,perSecond:0}});
  assert.equal(engine.buyIoniaGear('guard').ok,false);assert.equal(engine.buyTrialCard().ok,false);
  assert.equal(engine.buyIoniaGear('doranRing').ok,true);assert.equal(s.save.gold,9549);
  spawnEnemyFromTemplate(s,-1,'wasteland_stalker',500,620,100,1500);
  const e=s.enemies[0];damageEnemy(s,e,100,false,false,'test','basic','magic',undefined,false,{allowRandomCrit:false,hitAudio:false});
  assert.equal(s.doranRingRecovery.remaining,5);tickDoranRing(s,5);assert.equal(s.player.resource.current,23);
 }finally{engine.destroy();soundFX.setMuted(muted);Object.assign(globalThis,{window:oldWindow,Image:oldImage});}
});
