import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createInitialSave, loadSaveData, writeSaveData } from '../src/game/save';
import { getOmnivampHeal, IONIA_GEAR } from '../src/game/systems/ioniaGear';
import { computeChampionStats, damageEnemy } from '../src/game/systems/combat';
import { spawnEnemyFromTemplate } from '../src/game/systems/enemies';
import { buildHudSnapshot } from '../src/game/systems/hudSnapshot';
import { soundFX } from '../src/game/audio';
import { YasuoGameEngine } from '../src/game/engine';
import { REGIONS } from '../src/game/worldData';
import { isBagItem } from '../src/game/systems/bagItems';

test('Doran Blade replaces old Ionia blade with +10 AD, +2.5% omnivamp and 450g price',()=>{
  assert.equal(isBagItem('blade'),false);
  assert.equal(isBagItem('doranBlade'),true);
  assert.equal(IONIA_GEAR.doranBlade.cost,450);
  assert.equal(IONIA_GEAR.doranBlade.minLevel,3);
  const before=computeChampionStats(3,'yasuo');
  const after=computeChampionStats(3,'yasuo',{doranBlade:true});
  assert.equal(after.attack,before.attack+10);
  assert.equal(after.magicPower,before.magicPower);
  assert.equal(after.maxHp,before.maxHp);
  assert.equal(after.omnivamp,0.025);
  assert.equal(getOmnivampHeal(1000,90,100,.025),10);
  assert.equal(getOmnivampHeal(10,50,100,.025),.25);
  assert.equal(getOmnivampHeal(100,0,100,.025),0);
});

test('retired Ionia blade is refunded at original purchase price once including valid dropped copies',()=>{
  const prev=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  let raw:string|null=null;
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{setItem(_k:string,v:string){raw=v},getItem(){return raw}}});
  try {
    const save=createInitialSave() as any;
    save.ioniaGear={guard:true,blade:true};
    save.ioniaGearStored={blade:true};
    save.bagDrops=[{item:'blade',regionId:'ionia_village',x:500,y:620},{item:'blade',regionId:'ionia_village',x:-40,y:620},{item:'doran',regionId:'ionia_village',x:600,y:620}];
    writeSaveData(save);
    const result=loadSaveData()!;
    assert.equal(result.gold,save.gold+540); // two retired owned gear and one valid drop
    assert.equal((result.ioniaGear as any).blade,undefined);
    assert.equal((result.ioniaGear as any)?.guard,undefined);
    assert.equal(result.ioniaGear?.doranBlade,undefined);
    assert.equal((result.ioniaGearStored as any)?.blade,undefined);
    assert.deepEqual(result.bagDrops?.map(i=>i.item),['doran']);
    assert.equal(loadSaveData()?.gold,result.gold);
  } finally {
    if(prev)Object.defineProperty(globalThis,'localStorage',prev);
    else delete (globalThis as any).localStorage;
  }
});

test('omnivamp includes shield, dummy, full overkill and AoE, but not instant execute or overheal',()=>{
  const before={window:globalThis.window,Image:globalThis.Image};
  const muted=soundFX.isMuted(),noop=()=>{};
  Object.assign(globalThis,{window:{innerWidth:1280,innerHeight:720,addEventListener:noop,removeEventListener:noop,matchMedia:()=>({matches:false})},Image:class{}});
  soundFX.setMuted(true);
  const engine:any=new YasuoGameEngine({clientWidth:1280,clientHeight:720,getContext:()=>({setTransform:noop})} as any,
    {onHudUpdate:noop,onGameStateChange:noop,onOpenNpc:noop,onToggleMap:noop,onToggleBag:noop});
  try {
    engine.startDevMode();
    const s=engine.state;
    s.dev.panelOpen=false;s.dev.godMode=false;s.enemies=[];
    s.save.gold=1000;s.save.level=2;
    const npc=REGIONS.ionia_village.npcs.find(n=>n.id==='merchant_irelia')!;
    Object.assign(s.player,{x:npc.x-s.player.w/2,y:npc.y-s.player.h,onGround:true});
    assert.equal(engine.buyIoniaGear('doranBlade').ok,false);
    s.save.level=3;
    assert.equal(engine.buyIoniaGear('blade').ok,false);
    assert.equal(engine.buyIoniaGear('doranBlade').ok,true);
    assert.equal(s.save.gold,550);
    assert.equal(buildHudSnapshot(s).omnivamp,.025);
    const newTarget=()=>{
      spawnEnemyFromTemplate(s,-1,'wasteland_stalker',500,620,100,1500);
      const e=s.enemies.at(-1)!;e.hp=e.maxHp=1000;return e;
    };
    const e=newTarget();
    const p=s.player;p.maxHp=1000;p.hp=500;
    const strike=(target:any,raw:number,kind:'physical'|'magic'|'true',hitType:'basic'|'skill'|'echo'='basic',execute=false)=>
      damageEnemy(s,target,raw,false,false,'Test',hitType,kind,undefined,execute,{allowRandomCrit:false,hitAudio:false});
    for(const kind of ['physical','magic','true'] as const) {
      let hp=p.hp,ehp=e.hp;
      strike(e,100,kind);
      assert.equal(p.hp-hp,(ehp-e.hp)*.025);
    }
    const extra=newTarget(), beforeAOE=p.hp;
    strike(e,100,'magic','skill');strike(extra,100,'magic','skill');
    assert.equal(p.hp-beforeAOE,5,'no AOE penalty');
    const prior=p.hp;e.hp=20;
    strike(e,100,'true','skill');
    assert.equal(p.hp-prior,2.5,'full resolved overkill counts');
    const large=newTarget();large.hp=1;
    const beforeLarge=p.hp;
    strike(large,10000,'true','skill');
    assert.equal(p.hp-beforeLarge,250,'10000 resolved damage heals 250');
    e.hp=100;
    const preExecute=p.hp;
    strike(e,100,'true','echo',true);
    assert.equal(p.hp,preExecute);
    e.hp=100;e.isDummy=true;e.dummyHealth={hp:1000,maxHp:1000,recoveryTimer:0};
    strike(e,100,'true','skill');
    assert.equal(p.hp,preExecute+2.5,'dummy damage counts');
    const shieldTarget=newTarget();
    shieldTarget.bot={champion:'yasuo',level:1,shield:1000,shieldTimer:1};
    strike(shieldTarget,100,'true','skill');
    assert.equal(p.hp,preExecute+5,'shield-only damage counts');
    const beforeUnequip=p.hp;
    assert.equal(engine.actOnBag('doranBlade','unequip').ok,true);
    strike(extra,100,'true','skill');
    assert.equal(p.hp,beforeUnequip);
    assert.equal(engine.actOnBag('doranBlade','equip').ok,true);
    p.hp=999;
    strike(extra,100,'true','skill');
    assert.equal(p.hp,1000);
  } finally {engine.destroy();Object.assign(globalThis,before);soundFX.setMuted(muted);}
});
