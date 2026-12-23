import assert from 'node:assert/strict';
import { test } from 'node:test';
import { modalBlocksGameplay, nearbyShopModal, canKeepShopOpen, guardedShopTrade } from '../src/game/systems/liveShopModal';
import { YasuoGameEngine } from '../src/game/engine';
import { soundFX } from '../src/game/audio';
import { REGIONS } from '../src/game/worldData';
import { spawnEnemyFromTemplate } from '../src/game/systems/enemies';
import { damageEnemy } from '../src/game/systems/combat';

test('live shop does not block gameplay, other popups and loading still block it',()=>{
  for(const modal of ['NPC_MERCHANT','NPC_SHEN','NPC_IRELIA','NPC_HAYUN'] as const) {
    assert.equal(modalBlocksGameplay(modal,false),false);
    assert.equal(modalBlocksGameplay(modal,true),true);
  }
  for(const modal of ['WORLD_MAP','PLAYER_STATS','AUDIO','QUEST_LOG','BAG_UPGRADE'] as const)
    assert.equal(modalBlocksGameplay(modal,false),true);
  assert.equal(modalBlocksGameplay(null,false),false);
});

test('real engine: each live shop allows walking out, then rejects stale trade and reopens cleanly', ()=>{
  const win=globalThis.window,img=globalThis.Image,muted=soundFX.isMuted(),noop=()=>{};
  Object.assign(globalThis,{window:{innerWidth:1280,innerHeight:720,addEventListener:noop,removeEventListener:noop},Image:class{}});
  soundFX.setMuted(true);
  const e=new YasuoGameEngine({clientWidth:1280,clientHeight:720,getContext:()=>({setTransform:noop})} as any,{
    onHudUpdate:noop,onGameStateChange:noop,onOpenNpc:noop,onToggleMap:noop,onToggleBag:noop,
  });
  try {
    e.startNewGame();
    const s=(e as any).state,p=s.player;
    s.save.firstPotionGranted=true;
    e.loadRegion('ionia_village');
    for(const [id,modal] of [['merchant_arelia','NPC_MERCHANT'],['merchant_shen','NPC_SHEN'],['merchant_irelia','NPC_IRELIA'],['merchant_hayun','NPC_HAYUN']] as const) {
      const npc=REGIONS.ionia_village.npcs.find(n=>n.id===id)!;
      Object.assign(p,{x:npc.x-p.w/2,y:npc.y-p.h,vx:0,vy:0,onGround:true});
      assert.equal(nearbyShopModal(e),modal);
      e.setInputPaused(modalBlocksGameplay(modal,false));
      const oldX=p.x;
      const direction=npc.x<REGIONS.ionia_village.width/2?1:-1;
      const code=direction>0?'ArrowRight':'ArrowLeft';
      e.setTouchKey(code,true);
      for(let i=0;i<90&&canKeepShopOpen(modal,e);i++)(e as any).update(1/60);
      e.setTouchKey(code,false);
      assert.ok(Math.abs(p.x-oldX)>95,modal);
      assert.equal(canKeepShopOpen(modal,e),false,modal);
      let trades=0;
      assert.equal(guardedShopTrade(modal,e,()=>{trades++;return {ok:true};}).ok,false);
      assert.equal(trades,0);
      Object.assign(p,{x:npc.x-p.w/2,y:npc.y-p.h,vx:0,vy:0,onGround:true});
      assert.equal(canKeepShopOpen(modal,e),true);
      assert.equal(guardedShopTrade(modal,e,()=>{trades++;return {ok:true};}).ok,true);
      assert.equal(trades,1);
    }
    const npc=REGIONS.ionia_village.npcs.find(n=>n.id==='merchant_arelia')!;
    Object.assign(p,{x:npc.x-p.w/2,y:npc.y-p.h,onGround:true});
    const gold=s.save.gold;
    s.dev.isDevMode=true;s.dev.enemyAiActive=true;s.dev.panelOpen=false;
    s.enemies=[];
    spawnEnemyFromTemplate(s,-1,'karma_bot',npc.x+160,npc.y,0,REGIONS.ionia_village.width);
    damageEnemy(s,s.enemies[0],10,false,false);
    assert.equal(canKeepShopOpen('NPC_MERCHANT',e),false,'combat closes the open shop');
    assert.equal(guardedShopTrade('NPC_MERCHANT',e,()=>e.buyPotion('hp')).ok,false);
    assert.equal(s.save.gold,gold);
    s.enemies=[];
    p.hp=0;
    assert.equal(canKeepShopOpen('NPC_MERCHANT',e),false,'death blocks sale');
    p.hp=p.maxHp;
    e.loadRegion('ionia_forest');
    assert.equal(canKeepShopOpen('NPC_MERCHANT',e),false,'map change closes the open shop');
  } finally {
    e.destroy();soundFX.setMuted(muted);
    Object.assign(globalThis,{window:win,Image:img});
  }
});
