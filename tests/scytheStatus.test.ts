import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createElement,type ComponentProps} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {GameHud} from '../src/components/GameHud';
import {YasuoGameEngine} from '../src/game/engine';
import {buildHudSnapshot} from '../src/game/systems/hudSnapshot';
import {soundFX} from '../src/game/audio';
import {IONIA_GEAR} from '../src/game/systems/ioniaGear';
import {REGIONS} from '../src/game/worldData';
import {handleEnemyDeath} from '../src/game/systems/quests';
import {spawnEnemyFromTemplate} from '../src/game/systems/enemies';
import {recordHelmetHit} from '../src/game/systems/doranHelmet';

test('Scythe status appears for real kill bonus, updates for boss, disappears after 1.5s or unequip; helmet stays visible while equipped',()=>{
 const old={window:globalThis.window,Image:globalThis.Image},muted=soundFX.isMuted(),noop=()=>{};
 Object.assign(globalThis,{window:{innerWidth:1280,innerHeight:720,addEventListener:noop,removeEventListener:noop,matchMedia:()=>({matches:false})},Image:class{}});soundFX.setMuted(true);
 const eng:any=new YasuoGameEngine({clientWidth:1280,clientHeight:720,getContext:()=>({setTransform:noop})} as any,{onHudUpdate:noop,onGameStateChange:noop,onOpenNpc:noop,onToggleMap:noop,onToggleBag:noop});
 try{
  eng.startNewGame();const s=eng.state;eng.loadRegion('ionia_forest');s.save.questIndex=0;
  s.save.ioniaGear={scythe:true};
  const render=()=>renderToStaticMarkup(createElement(GameHud,{hud:buildHudSnapshot(s)} as ComponentProps<typeof GameHud>));
  const badge=(n:number)=>assert.match(render(),new RegExp('data-scythe-gold=""[^>]*>\\+'+n+'</span>'));
  assert.doesNotMatch(render(),/data-scythe-status=/);
  const kill=(kind:'spirit_wisp'|'boss_yone'|'dummy'|'yasuo_bot')=>{
   spawnEnemyFromTemplate(s,-1,kind,300,REGIONS.ionia_forest.groundY,200,400);handleEnemyDeath(s,s.enemies.at(-1)!);
  };
  kill('dummy');kill('yasuo_bot');assert.doesNotMatch(render(),/data-scythe-status=/);
  kill('spirit_wisp');badge(IONIA_GEAR.scythe.monsterGold);
  assert.match(render(),/data-scythe-status=""[\s\S]*?data-status-clock=""[\s\S]*?data-status-countdown=""[^>]*>1,5<\/span>/);
  s.time+=1;badge(IONIA_GEAR.scythe.monsterGold);assert.match(render(),/data-scythe-status=""[\s\S]*?data-status-countdown=""[^>]*>0,5<\/span>/);kill('boss_yone');badge(IONIA_GEAR.scythe.bossGold);
  s.time+=1.49;badge(IONIA_GEAR.scythe.bossGold);s.time+=.02;assert.doesNotMatch(render(),/data-scythe-status=/);
  s.save.level=100;kill('spirit_wisp');badge(1);
  kill('spirit_wisp');badge(1);
  s.save.ioniaGear={doranHelmet:true};assert.doesNotMatch(render(),/data-scythe-status=/);assert.match(render(),/data-doran-helmet-stack=""[^>]*>0<\/span>/);
  recordHelmetHit(s,10);
  assert.match(render(),/data-doran-helmet-status=""[\s\S]*?data-status-clock=""[\s\S]*?data-status-countdown=""[^>]*>8,0<\/span>/);
  s.save.ioniaGear.bootsGlutton=true; s.bootProc={id:'bootsGlutton',bonus:.02,until:s.time+2.5};
  assert.match(render(),/data-boot-buff="bootsGlutton"[\s\S]*?data-status-clock=""[\s\S]*?data-status-countdown=""[^>]*>2,5<\/span>/);
  s.time+=1;assert.match(render(),/data-boot-buff="bootsGlutton"[\s\S]*?data-status-countdown=""[^>]*>1,5<\/span>/);
  assert.match(render(),/data-doran-helmet-stack=""[^>]*>1<\/span>/);
  s.save.ioniaGear={};assert.doesNotMatch(render(),/data-doran-helmet-status=/);
 }finally{eng.destroy();soundFX.setMuted(muted);Object.assign(globalThis,old);}
});
