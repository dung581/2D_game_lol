import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createElement,type ComponentProps} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {GameHud} from '../src/components/GameHud';
import {YasuoGameEngine} from '../src/game/engine';
import {buildHudSnapshot} from '../src/game/systems/hudSnapshot';
import {soundFX} from '../src/game/audio';
import {grantDarkSealKill,loseDarkSealStacks} from '../src/game/systems/ioniaGear';

test('Dark Seal status shows icon and actual 0–60 stack count only while equipped',()=>{
 const old={window:globalThis.window,Image:globalThis.Image},muted=soundFX.isMuted(),noop=()=>{};
 Object.assign(globalThis,{window:{innerWidth:1280,innerHeight:720,addEventListener:noop,removeEventListener:noop,matchMedia:()=>({matches:false})},Image:class{}});soundFX.setMuted(true);
 const eng:any=new YasuoGameEngine({clientWidth:1280,clientHeight:720,getContext:()=>({setTransform:noop})} as any,{onHudUpdate:noop,onGameStateChange:noop,onOpenNpc:noop,onToggleMap:noop,onToggleBag:noop});
 try{
  eng.startDevMode();const s=eng.state;
  const render=()=>renderToStaticMarkup(createElement(GameHud,{hud:buildHudSnapshot(s)} as ComponentProps<typeof GameHud>));
  const badge=(n:number)=>assert.match(render(),new RegExp('data-dark-seal-stack=""[^>]*>'+n+'</span>'));
  assert.doesNotMatch(render(),/data-dark-seal-status=/);
  s.save.ioniaGear={darkSeal:true};s.save.darkSealStacks=0;badge(0);assert.match(render(),/\/assets\/items\/dark-seal.png/);
  grantDarkSealKill(s.save,false);badge(1);grantDarkSealKill(s.save,true);badge(4);assert.match(render(),/\+2 SMPT/);
  s.save.darkSealStacks=60;badge(60);
  s.save.ioniaGear={};s.save.ioniaGearStored={darkSeal:true};assert.doesNotMatch(render(),/data-dark-seal-status=/);
  s.save.ioniaGear={darkSeal:true};badge(60);loseDarkSealStacks(s.save);badge(0);
 }finally{eng.destroy();soundFX.setMuted(muted);Object.assign(globalThis,old);}
});
