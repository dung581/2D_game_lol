import assert from 'node:assert/strict';
import {test} from 'node:test';
import {YasuoGameEngine} from '../src/game/engine';
import {REGIONS} from '../src/game/worldData';
import {soundFX} from '../src/game/audio';

test('P opens all four nearby merchant interfaces in Campaign and Dev, not far away or typing',()=>{
 const oldWindow=globalThis.window, oldImage=globalThis.Image, muted=soundFX.isMuted(),noop=()=>{};
 Object.assign(globalThis,{window:{innerWidth:1280,innerHeight:720,addEventListener:noop,removeEventListener:noop},Image:class{}});
 soundFX.setMuted(true);
 const opened:string[]=[];
 const engine=new YasuoGameEngine({clientWidth:1280,clientHeight:720,getContext:()=>({setTransform:noop})} as any,{
  onHudUpdate:noop,onGameStateChange:noop,onOpenNpc:noop,onToggleMap:noop,onToggleBag:noop,
  onOpenNearbyShop:()=>{
   if(engine.canOpenHayunShop())opened.push('merchant_hayun');
   else if(engine.canOpenShenShop())opened.push('merchant_shen');
   else if(engine.canOpenIreliaShop())opened.push('merchant_irelia');
   else if(engine.canOpenAreliaShop())opened.push('merchant_arelia');
  }
 });
 const press=(extra:Record<string,unknown>={})=>(engine as any).handleKeyDown({code:'KeyP',repeat:false,preventDefault:noop,...extra});
 try{
  engine.startNewGame();
  const s=(engine as any).state;
  engine.loadRegion('ionia_village');
  s.save.firstPotionGranted=true;
  s.enemies=[];
  for(const dev of [false,true]){
   s.dev.isDevMode=dev;s.dev.panelOpen=dev;
   for(const npc of REGIONS.ionia_village.npcs){
    Object.assign(s.player,{x:npc.x-s.player.w/2,y:npc.y-s.player.h,onGround:true});
    press();
    assert.equal(opened.at(-1),npc.id);
    const count=opened.length;
    press({repeat:true});press({ctrlKey:true});press({target:{closest:()=>({})}});
    assert.equal(opened.length,count);
   }
  }
  const count=opened.length;
  s.player.x=-10000;press();assert.equal(opened.length,count);
  const npc=REGIONS.ionia_village.npcs[0];
  Object.assign(s.player,{x:npc.x-s.player.w/2,y:npc.y-s.player.h});
  engine.setInputPaused(true);press();assert.equal(opened.length,count);
 }finally{engine.destroy();soundFX.setMuted(muted);Object.assign(globalThis,{window:oldWindow,Image:oldImage});}
});
