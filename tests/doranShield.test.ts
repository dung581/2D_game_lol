import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeIncomingDamage, computeChampionStats, damagePlayer } from '../src/game/systems/combat';
import { getDoranShieldReduction, IONIA_GEAR } from '../src/game/systems/ioniaGear';
import { isBagItem, isGear, cleanBagDrops } from '../src/game/systems/bagItems';
import { createInitialSave, loadSaveData, writeSaveData } from '../src/game/save';
import { YasuoGameEngine } from '../src/game/engine';
import { soundFX } from '../src/game/audio';
import { startDevMode } from '../src/game/systems/devSandbox';
import { REGIONS } from '../src/game/worldData';

test('Doran scales with missing HP, caps per hit, halves true damage reduction and grants 3 armor and magic resist',()=>{
  assert.equal(IONIA_GEAR.doran.cost,450);
  assert.equal(IONIA_GEAR.doran.minLevel,3);
  assert.equal(getDoranShieldReduction(1000,1000,1000,false),0);
  assert.equal(getDoranShieldReduction(1000,800,1000,false),20);
  assert.equal(getDoranShieldReduction(1000,800,1000,true),10);
  assert.equal(getDoranShieldReduction(100,100,1000,false),40);
  assert.equal(getDoranShieldReduction(100,100,1000,true),20);
  assert.equal(getDoranShieldReduction(4,100,1000,false),1);
  const base=computeChampionStats(3,'yasuo');
  assert.deepEqual(computeChampionStats(3,'yasuo',{doran:true}),{...base,armor:base.armor+3,magicResist:base.magicResist+3});
  assert.equal(IONIA_GEAR.doran.defense,3);
});

test('Doran reduces post-resistance and Irelia W damage before shield, and never mitigates execute',()=>{
  const core={rawAtk:155,hitType:'skill' as const,defense:100,champion:'yasuo' as const,passiveCd:0,
    yoneShield:25,maxHp:1000,currentHp:500,doranShield:true};
  for(const kind of ['physical','magic','crit'] as const) {
    const r=computeIncomingDamage({...core,kind});
    assert.equal(r.mitigated,100);
    assert.equal(r.shieldAbsorbed,25);
    assert.equal(r.finalDamage,35);
  }
  assert.equal(computeIncomingDamage({...core,champion:'irelia',ireliaWHolding:true}).finalDamage,0);
  // W first leaves 20, Doran caps at 8; only then do shields consume remaining 12.
  assert.equal(computeIncomingDamage({...core,champion:'irelia',ireliaWHolding:true}).shieldAbsorbed,12);
  assert.equal(computeIncomingDamage({...core,kind:'true',rawAtk:100}).finalDamage,55);
  assert.equal(computeIncomingDamage({...core,mode:'echo',rawAtk:100}).finalDamage,55);
  assert.equal(computeIncomingDamage({...core,mode:'execute'}).finalDamage,155);
  const guarded=computeIncomingDamage({...core,bridgeShield:15});
  assert.equal(guarded.bridgeShieldAbsorbed,15);
  assert.equal(guarded.shieldAbsorbed,25);
  assert.equal(guarded.finalDamage,20);
});

test('Doran is a valid bag item and saved gear cannot be equipped and stored simultaneously',()=>{
  assert.equal(isBagItem('doran'),true);
  assert.equal(isGear('doran'),true);
  assert.equal(isGear('__proto__'),false);
  const item={item:'doran',regionId:'ionia_village',x:600,y:620};
  assert.deepEqual(cleanBagDrops([item]),[item]);
  const prev=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  let raw:string|null=null;
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{setItem(_k:string,v:string){raw=v},getItem(){return raw}}});
  try {
    const save=createInitialSave();
    save.ioniaGearStored={doran:true};
    writeSaveData(save);
    assert.equal(loadSaveData()?.ioniaGearStored?.doran,true);
    save.ioniaGear={doran:true};
    writeSaveData(save);
    assert.equal(loadSaveData()?.ioniaGear?.doran,true);
    assert.notEqual(loadSaveData()?.ioniaGearStored?.doran,true);
    save.ioniaGear=undefined;save.ioniaGearStored=undefined;save.bagDrops=cleanBagDrops([item]);
    writeSaveData(save);
    assert.deepEqual(loadSaveData()?.bagDrops,[item]);
  } finally {
    if(prev)Object.defineProperty(globalThis,'localStorage',prev);
    else delete (globalThis as any).localStorage;
  }
});

test('Shen sells Doran at level 3 for 450 gold; it can be unequipped, dropped, picked up, re-equipped and reduces real hits only when equipped',()=>{
  const before={window:globalThis.window,Image:globalThis.Image};
  const muted=soundFX.isMuted(),noop=()=>{};
  Object.assign(globalThis,{window:{innerWidth:1280,innerHeight:720,addEventListener:noop,removeEventListener:noop,matchMedia:()=>({matches:false})},Image:class{}});
  soundFX.setMuted(true);
  const engine:any=new YasuoGameEngine({clientWidth:1280,clientHeight:720,getContext:()=>({setTransform:noop})} as any,
    {onHudUpdate:noop,onGameStateChange:noop,onOpenNpc:noop,onToggleMap:noop,onToggleBag:noop});
  try {
    startDevMode(engine.state);
    const s=engine.state;
    engine.loadRegion('ionia_village');
    s.enemies=[];
    s.dev.panelOpen=false;
    s.dev.godMode=false;
    s.save.gold=500;
    const place=(id:string)=>{
      const npc=REGIONS.ionia_village.npcs.find(n=>n.id===id)!;
      Object.assign(s.player,{x:npc.x-s.player.w/2,y:npc.y-s.player.h,onGround:true});
    };
    s.save.level=2;
    place('merchant_shen');
    assert.equal(engine.buyIoniaGear('doran').ok,false);
    assert.equal(s.save.gold,500);
    s.save.level=3;
    place('merchant_irelia');
    assert.equal(engine.buyIoniaGear('doran').ok,false);
    place('merchant_shen');
    assert.equal(engine.buyIoniaGear('doran').ok,true);
    assert.equal(s.save.gold,50);
    assert.equal(engine.buyIoniaGear('doran').ok,false);
    assert.equal(s.save.ioniaGear.doran,true);
    const hit=()=>{
      Object.assign(s.player,{maxHp:1000,hp:500,invulnTimer:0,passiveCd:100});
      s.yone.shield=0;
      return damagePlayer(s,100,'skill','Test','normal','true');
    };
    assert.equal(hit(),80);
    Object.assign(s.player,{maxHp:1000,hp:1000,invulnTimer:0,passiveCd:100});s.yone.shield=0;
    assert.equal(damagePlayer(s,100,'skill','Test','normal','physical'),86);
    Object.assign(s.player,{maxHp:1000,hp:1000,invulnTimer:0,passiveCd:100});s.yone.shield=0;
    assert.equal(damagePlayer(s,100,'skill','Test','normal','magic'),86);
    assert.equal(engine.actOnBag('doran','drop').ok,false);
    assert.equal(engine.actOnBag('doran','unequip').ok,true);
    assert.equal(hit(),100);
    assert.equal(engine.actOnBag('doran','drop').ok,true);
    assert.equal(s.save.bagDrops[0].item,'doran');
    engine.triggerSkillFromUi('INTERACT');
    assert.equal(s.save.bagDrops.length,0);
    assert.equal(s.save.ioniaGearStored.doran,true);
    assert.equal(engine.actOnBag('doran','equip').ok,true);
    assert.equal(hit(),80);
  } finally {
    engine.destroy();Object.assign(globalThis,before);soundFX.setMuted(muted);
  }
});
