import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createInitialSave,grantFirstPoroPotions,loadSaveData,writeSaveData} from '../src/game/save';
import {shopSellPrice,markShopPurchase,spendShopStock,listShopSales,removeShopSale,shopBuyPrice,shopSaleGold} from '../src/game/systems/shopResale';
import {buyPotion,sellShopItem,actOnBagItem,pickUpBagDrop} from '../src/game/systems/quests';
import {YasuoGameEngine} from '../src/game/engine';
import {soundFX} from '../src/game/audio';
import {REGIONS} from '../src/game/worldData';

test('common resale uses one third of original unit price, rounding down, and free gift is not saleable',()=>{
  assert.equal(shopSellPrice('hp'),11);assert.equal(shopSellPrice('mp'),13);
  assert.equal(shopSellPrice('doran'),150);assert.equal(shopSellPrice('trial'),200);assert.equal(shopSellPrice('doranRing'),150);assert.equal(shopSellPrice('doranBlade'),150);
  const s=createInitialSave();grantFirstPoroPotions(s);assert.deepEqual(listShopSales(s),[]);
  markShopPurchase(s,'hp');s.hpPotions++;
  markShopPurchase(s,'hp');s.hpPotions++;
  assert.equal(listShopSales(s)[0].count,2);
  assert.equal(removeShopSale(s,'hp',3),undefined);
  assert.equal(removeShopSale(s,'hp',2),22);
  assert.equal(s.hpPotions,2);assert.equal(s.gold,142);assert.equal(removeShopSale(s,'hp',1),undefined);
});
test('consume free potion first, then decrement paid stock; stored/equipped gear sale removes bonuses',()=>{
  const s=createInitialSave();grantFirstPoroPotions(s);
  markShopPurchase(s,'hp');s.hpPotions++;
  assert.equal(spendShopStock(s,'hp'),false);s.hpPotions--;
  assert.equal(spendShopStock(s,'hp'),false);s.hpPotions--;
  assert.equal(spendShopStock(s,'hp'),true);s.hpPotions--;
  assert.deepEqual(listShopSales(s),[]);
  s.ioniaGear={doranRing:true,doran:true};s.ioniaGearStored={doranBlade:true};
  assert.equal(listShopSales(s).find(i=>i.id==='doranRing')?.equipped,true);
  assert.equal(removeShopSale(s,'doranRing',1),150);
  assert.equal(removeShopSale(s,'doranBlade',1),150);
  assert.equal(removeShopSale(s,'doran',1),150);assert.equal(s.ioniaGear.doran,false);
  assert.equal(s.ioniaGear.doranRing,false);assert.equal(s.ioniaGearStored.doranBlade,false);
  assert.equal(removeShopSale(s,'doranRing',1),undefined);
});
test('shop-only sale checks NPC and stores paid provenance after save/reload',()=>{
  const oldWindow=globalThis.window,oldImage=globalThis.Image,oldStorage=Object.getOwnPropertyDescriptor(globalThis,'localStorage'),muted=soundFX.isMuted();
  let raw:string|null=null;
  const noop=()=>{};
  Object.assign(globalThis,{window:{innerWidth:1280,innerHeight:720,addEventListener:noop,removeEventListener:noop},Image:class{}});
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{setItem(_k:string,v:string){raw=v;},getItem(){return raw;}}});
  soundFX.setMuted(true);
  try {
    const eng:any=new YasuoGameEngine({clientWidth:1280,clientHeight:720,getContext:()=>({setTransform:noop})} as any,{onHudUpdate:noop,onGameStateChange:noop,onOpenNpc:noop,onToggleMap:noop,onToggleBag:noop});
    eng.startDevMode();const s=eng.state;s.dev.isDevMode=false;s.dev.panelOpen=false;s.save=createInitialSave();eng.loadRegion('ionia_village');
    const p=s.player;const npc=REGIONS.ionia_village.npcs.find(x=>x.id==='merchant_arelia')!;
    Object.assign(p,{x:npc.x-p.w/2,y:npc.y-p.h,onGround:true});
    grantFirstPoroPotions(s.save);
    assert.equal(buyPotion(s,'hp').ok,true);
    const gold=s.save.gold;
    p.x=100;assert.equal(sellShopItem(s,'hp',1).ok,false);assert.equal(s.save.gold,gold);
    p.x=npc.x-p.w/2;assert.equal(sellShopItem(s,'hp',0).ok,false);
    assert.equal(sellShopItem(s,'hp',1).ok,true);
    assert.equal(s.save.gold,gold+11);assert.equal(s.save.hpPotions,2);
    assert.equal(sellShopItem(s,'hp',1).ok,false);
    p.x=100;p.y=REGIONS.ionia_village.groundY-p.h;p.onGround=true;
    // Only paid copies remaining: dropping/picking one preserves resale provenance.
    s.save.hpPotions=0;s.save.shopPurchased={};markShopPurchase(s.save,'hp');s.save.hpPotions++;
    assert.equal(actOnBagItem(s,'hp','drop').ok,true);
    assert.equal(s.save.bagDrops[0].shopPurchased,true);
    assert.equal(listShopSales(s.save).length,0);
    assert.equal(pickUpBagDrop(s),true);assert.equal(listShopSales(s.save)[0].count,1);
    writeSaveData(s.save);assert.equal(listShopSales(loadSaveData()!)[0].count,1);
  } finally {
    Object.assign(globalThis,{window:oldWindow,Image:oldImage});soundFX.setMuted(muted);
    if(oldStorage)Object.defineProperty(globalThis,'localStorage',oldStorage);else delete (globalThis as any).localStorage;
  }
});

test('all merchants expose a sale tab; Doran appears for purchase only in Shen shop',async()=>{
  const {renderToStaticMarkup}=await import('react-dom/server');
  const {createElement}=await import('react');
  const {GameModals}=await import('../src/components/GameModals');
  const hud={gold:500,level:3,champion:'yasuo',hpPotions:3,manaPotions:0,trialCards:0,firstPotionGranted:true,hpPotionHealPercent:8,shopPurchased:{hp:1},ioniaGearStored:{doran:true}};
  for(const activeModal of ['NPC_HAYUN','NPC_MERCHANT','NPC_SHEN','NPC_IRELIA']){
    const html=renderToStaticMarkup(createElement(GameModals,{hud,gameState:'PLAYING',activeModal} as any));
    assert.match(html,/Bán \(2\)/);
    assert.match(html,/data-merchant-layout="responsive"/);
    assert.match(html,/data-shop-grid="buy"/);
    assert.match(html,/grid-cols-4/);
    const expected=activeModal==='NPC_SHEN'?['doran','doranHelmet']:activeModal==='NPC_IRELIA'?['doranBlade','scythe']:activeModal==='NPC_HAYUN'?['boots']:['hp','mp','doranRing','darkSeal'];
    assert.deepEqual([...html.matchAll(/data-shop-item="([^"]+)"/g)].map(m=>m[1]),expected);
    if(activeModal==='NPC_SHEN')assert.match(html,/Khiên Doran/);
    else assert.doesNotMatch(html,/Khiên Doran/);
  }
});

test('potion prices scale 10 gold per own upgrade, old stock sells at the actually paid price',()=>{
 const s=createInitialSave();grantFirstPoroPotions(s);
 assert.equal(shopBuyPrice('hp',s),35);assert.equal(shopBuyPrice('mp',s),40);
 markShopPurchase(s,'hp');s.hpPotions++;
 s.hpPotionHealPercent=20;
 assert.equal(shopBuyPrice('hp',s),155);assert.equal(shopBuyPrice('mp',s),40);
 markShopPurchase(s,'hp');s.hpPotions++;
 s.manaPotionHealPercent=22;
 assert.equal(shopBuyPrice('mp',s),160);assert.equal(shopBuyPrice('hp',s),155);
 const sale=listShopSales(s).find(x=>x.id==='hp')!;
 assert.equal(sale.price,11);assert.equal(sale.maxPrice,51);assert.equal(shopSaleGold(sale,2),62);
 const prior=s.gold;assert.equal(removeShopSale(s,'hp',1),11);
 assert.equal(removeShopSale(s,'hp',1),51);assert.equal(s.gold,prior+62);assert.equal(s.hpPotions,2);
});

test('upgraded potion purchase charges quoted price and drop/reload keeps exact cost',()=>{
 const oldWindow=globalThis.window,oldImage=globalThis.Image,oldStorage=Object.getOwnPropertyDescriptor(globalThis,'localStorage'),muted=soundFX.isMuted();let raw:string|null=null;const noop=()=>{};
 Object.assign(globalThis,{window:{innerWidth:1280,innerHeight:720,addEventListener:noop,removeEventListener:noop},Image:class{}});
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{setItem(_k:string,v:string){raw=v;},getItem(){return raw;}}});
 soundFX.setMuted(true);
 try {
  const eng:any=new YasuoGameEngine({clientWidth:1280,clientHeight:720,getContext:()=>({setTransform:noop})} as any,{onHudUpdate:noop,onGameStateChange:noop,onOpenNpc:noop,onToggleMap:noop,onToggleBag:noop});
  try{
   eng.startDevMode();const s=eng.state;s.dev.isDevMode=false;s.dev.panelOpen=false;s.save=createInitialSave();eng.loadRegion('ionia_village');
   s.save.firstPotionGranted=true;s.save.hpPotions=0;s.save.hpPotionHealPercent=20;s.save.gold=154;
   const p=s.player,npc=REGIONS.ionia_village.npcs.find(x=>x.id==='merchant_arelia')!;
   Object.assign(p,{x:npc.x-p.w/2,y:npc.y-p.h,onGround:true});
   assert.equal(buyPotion(s,'hp').ok,false);s.save.gold=300;assert.equal(buyPotion(s,'hp').ok,true);assert.equal(s.save.gold,145);
   p.x=100;p.y=REGIONS.ionia_village.groundY-p.h;p.onGround=true;
   assert.equal(actOnBagItem(s,'hp','drop').ok,true);assert.equal(s.save.bagDrops[0].shopPrice,155);
   writeSaveData(s.save);s.save=loadSaveData()!;assert.equal(s.save.bagDrops[0].shopPrice,155);
   assert.equal(pickUpBagDrop(s),true);assert.equal(listShopSales(s.save)[0].price,51);
   writeSaveData(s.save);assert.equal(listShopSales(loadSaveData()!)[0].price,51);
  }finally{eng.destroy();}
 }finally{Object.assign(globalThis,{window:oldWindow,Image:oldImage});soundFX.setMuted(muted);if(oldStorage)Object.defineProperty(globalThis,'localStorage',oldStorage);else delete (globalThis as any).localStorage;}
});
