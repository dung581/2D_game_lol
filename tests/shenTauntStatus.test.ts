import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {readFileSync} from 'node:fs';
import {GameHud} from '../src/components/GameHud';
import {YasuoGameEngine} from '../src/game/engine';
import {soundFX} from '../src/game/audio';
import {buildHudSnapshot} from '../src/game/systems/hudSnapshot';
import {drawShenTaunt,TAUNT_ICON} from '../src/game/systems/shenTauntVisual';
import type {EnemyEntity} from '../src/game/types';

test('Khiêu khích uses icon and text only on the enemy head and expires',()=>{
 const png=readFileSync('public'+TAUNT_ICON);assert.equal(png.readUInt32BE(16),40);assert.equal(png.readUInt32BE(20),40);
 const e={x:200,y:400,w:42,h:60,hp:100,dead:false,markedByETimer:0,shenTauntedUntil:2,shenTauntMaxDuration:1.5} as EnemyEntity;
 const calls:string[]=[];const ctx=new Proxy({}, {get(_t,p){return (...a:any[])=>{if(p==='measureText')return {width:60};if(p==='drawImage'||p==='arc')calls.push(String(p)+':'+a.length);if(p==='fillText')calls.push(String(a[0]));}},set(){return true;}}) as CanvasRenderingContext2D;
 drawShenTaunt(ctx,e,1,0,{} as CanvasImageSource);assert.ok(calls.includes('drawImage:5'));assert.ok(calls.includes('Khiêu khích'));assert.equal(calls.filter(x=>x==='arc:5').length,0);
 const n=calls.length;drawShenTaunt(ctx,e,2,0,{} as CanvasImageSource);assert.equal(calls.length,n);
});
test('Khiêu khích status bar shows shared clock on taunted target and player, with real durations',()=>{
 const oldWindow=globalThis.window,oldImage=globalThis.Image,muted=soundFX.isMuted(),noop=()=>{};
 Object.assign(globalThis,{window:{innerWidth:1280,innerHeight:720,addEventListener:noop,removeEventListener:noop,matchMedia:()=>({matches:false})},Image:class{}});soundFX.setMuted(true);
 const engine:any=new YasuoGameEngine({clientWidth:1280,clientHeight:720,getContext:()=>({setTransform:noop})} as any,{onHudUpdate:noop,onGameStateChange:noop,onOpenNpc:noop,onToggleMap:noop,onToggleBag:noop});
 try{
  engine.startDevMode();engine.selectDevUnit('shen_bot');const s=engine.state,p=s.player,e=s.enemies[0];
  Object.assign(e,{x:p.x+100,y:p.y,shenTauntedUntil:s.time+.7,shenTauntMaxDuration:1,markedByETimer:0});
  s.shenTaunt={uid:e.uid,until:s.time+.5,maxDuration:1};
  const render=()=>renderToStaticMarkup(createElement(GameHud,{hud:buildHudSnapshot(s)} as any));
  const html=render();assert.equal((html.match(/src="\/assets\/icons\/lol-taunt.png"/g)||[]).length,3); // enemy desktop/mobile and player
  assert.match(html,/Khiêu khích[\s\S]*?data-status-clock=""[\s\S]*?data-status-countdown=""[^>]*>0,7<\/span>/);
  assert.match(html,/data-status-countdown=""[^>]*>0,5<\/span>/);
  assert.doesNotMatch(html,/Đang bị Yasuo đánh dấu E/);
  s.time+=1.01;assert.doesNotMatch(render(),/lol-taunt.png/);
 }finally{engine.destroy();soundFX.setMuted(muted);Object.assign(globalThis,{window:oldWindow,Image:oldImage});}
});
