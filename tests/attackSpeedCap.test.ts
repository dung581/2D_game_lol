import assert from 'node:assert/strict';
import {test} from 'node:test';
import {getChampionBasicAttackTime,CHAMPION_BASE_STATS,getChampionMoveSpeed} from '../src/game/worldData';
import {YasuoGameEngine} from '../src/game/engine';
import {soundFX} from '../src/game/audio';
import {tryBasicAttackAllyChampion} from '../src/game/champions/ioniaAlliesCombat';
import {updateIonianBot} from '../src/game/champions/ionianBot';
import {buildHudSnapshot} from '../src/game/systems/hudSnapshot';
test('3ms per level, single 2.5 total hard cap including any multiplier',()=>{
 assert.equal(CHAMPION_BASE_STATS.attackIntervalPerLevelMs,3);
 assert.equal(getChampionBasicAttackTime('yasuo',1),.9);
 assert.equal(getChampionBasicAttackTime('yasuo',30),.813);
 assert.equal(getChampionBasicAttackTime('yasuo',100),.603);
 assert.equal(getChampionBasicAttackTime('yasuo',135),.498);
 assert.equal(getChampionBasicAttackTime('yasuo',167),.402);
 assert.equal(getChampionBasicAttackTime('yasuo',168),.4);
 assert.equal(getChampionBasicAttackTime('yasuo',9999),.4);
 assert.equal(getChampionBasicAttackTime('shen',135,1.5),.4);
 assert.equal(getChampionBasicAttackTime('irelia',9999,100),.4);
 assert.equal(getChampionBasicAttackTime('karma',30),.963);
 assert.equal(getChampionBasicAttackTime('karma',9999,100),.4);
 assert.equal(getChampionMoveSpeed('yasuo'),getChampionMoveSpeed('yasuo',{}));
});
test('Shen empowered player and bot use the same final 0.4s cap and HUD 2.5 attacks/s',()=>{
 const old={window:globalThis.window,Image:globalThis.Image},muted=soundFX.isMuted(),noop=()=>{};
 Object.assign(globalThis,{window:{innerWidth:1280,innerHeight:720,addEventListener:noop,removeEventListener:noop,matchMedia:()=>({matches:false})},Image:class{}});soundFX.setMuted(true);
 const eng:any=new YasuoGameEngine({clientWidth:1280,clientHeight:720,getContext:()=>({setTransform:noop})} as any,{onHudUpdate:noop,onGameStateChange:noop,onOpenNpc:noop,onToggleMap:noop,onToggleBag:noop});
 try{
  eng.startDevMode();eng.selectDevUnit('shen');eng.setDevConfig({level:135});const s=eng.state;
  s.allyChampion.shenQStrong=true;s.allyChampion.shenEmpowerStacks=3;
  assert.equal(buildHudSnapshot(s).attackSpeed,2.5);
  tryBasicAttackAllyChampion(s);assert.equal(s.player.basicAttackCooldown,.4);
  eng.selectDevUnit('shen_bot');s.dev.panelOpen=false;s.dev.enemyAiActive=true;
  const e=s.enemies.find((v:any)=>v.bot);const b=e.bot;
  updateIonianBot(s,e,b,'shen',.01);
  b.ionian.visual.shenQStrong=true;b.ionian.visual.shenEmpowerStacks=3;b.ionian.visual.shenQUntil=s.time+10;
  Object.assign(b.cooldowns,{basic:0,q:10,w:10,e:10,r:10});b.thinkDelay=0;b.ionian.cast=undefined;
  e.x=s.player.x+30;e.y=s.player.y;e.onGround=true;
  updateIonianBot(s,e,b,'shen',.01);
  assert.equal(b.cooldowns.basic,.4);
 }finally{eng.destroy();soundFX.setMuted(muted);Object.assign(globalThis,old);}
});
