import assert from 'node:assert/strict';
import {test} from 'node:test';
import {REGIONS} from '../src/game/worldData';
import {YasuoGameEngine} from '../src/game/engine';
import {soundFX} from '../src/game/audio';
import {updateAllyChampionCombat} from '../src/game/champions/ioniaAlliesCombat';
import {startDevMode} from '../src/game/systems/devSandbox';
function withDevEngine(run:(engine:any,state:any)=>void){
 const win=globalThis.window,img=globalThis.Image,muted=soundFX.isMuted(),noop=()=>{};
 Object.assign(globalThis,{window:{innerWidth:1280,innerHeight:720,addEventListener:noop,removeEventListener:noop},Image:class{}});
 soundFX.setMuted(true);const engine:any=new YasuoGameEngine({clientWidth:1280,clientHeight:720,getContext:()=>({setTransform:noop})} as any,{onHudUpdate:noop,onGameStateChange:noop,onOpenNpc:noop,onToggleMap:noop,onToggleBag:noop});
 try{startDevMode(engine.state);engine.state.dev.noCooldown=false;run(engine,engine.state)}finally{engine.destroy();soundFX.setMuted(muted);Object.assign(globalThis,{window:win,Image:img})}
}
test('Shen taunt overrides idle Dev AI and forces every champion bot to use real basic attack animations',()=>withDevEngine((engine,s)=>{
 for(const champ of ['yasuo','yone','irelia','shen','karma','zed']) {
  engine.selectDevUnit('shen');engine.selectDevUnit(champ+'_bot');
  const p=s.player,e=s.enemies[0],b=e.bot;
  s.dev.panelOpen=false;s.dev.enemyAiActive=false;s.dev.noCooldown=false;s.dev.damageLogs=[];s.enemies=[e];
  const floor=REGIONS[s.save.currentRegion as keyof typeof REGIONS].groundY;
  Object.assign(p,{x:900,y:floor-p.h,facing:1,onGround:true,vx:0,vy:0,invulnTimer:0,cdE:0});
  Object.assign(e,{x:p.x+35,y:floor-e.h,facing:1,onGround:true,vx:0,vy:0,stunTimer:0,suspendedTimer:0,airborneTimer:0,stunnedUntilLanding:false});
  b.cooldowns.basic=0;
  engine.triggerSkillFromUi('E');updateAllyChampionCombat(s,1/60);
  assert.ok(e.shenTauntedUntil>s.time,champ+' taunted');
  p.dashingTimer=0;p.vx=0; // Shen has crossed the victim and now stands on the opposite side.
  p.x=e.x+45;
  let started=false;
  for(let i=0;i<60;i++){
   engine.update(1/60);
   if(b.action?.move==='basic'||b.ionian?.cast?.move==='basic')started=true;
   if(b.action)assert.equal(b.action.move,'basic',champ+' no skill during taunt');
   if(b.ionian?.cast)assert.equal(b.ionian.cast.move,'basic',champ+' no skill during taunt');
  }
  assert.ok(started,champ+' starts an animated basic attack even with AI off');
  assert.ok(s.dev.damageLogs.some((log:any)=>log.hitType==='basic'&&log.sourceName.includes(e.name)),champ+' basic actually hits Shen');
 }
}));

test('Shen taunt pauses attacks only while victim is hard controlled and resumes afterward',()=>withDevEngine((engine,s)=>{
 engine.selectDevUnit('shen');engine.selectDevUnit('yasuo_bot');
 const p=s.player,e=s.enemies[0],b=e.bot,floor=REGIONS[s.save.currentRegion as keyof typeof REGIONS].groundY;
 s.dev.panelOpen=false;s.dev.enemyAiActive=false;s.dev.damageLogs=[];s.enemies=[e];
 Object.assign(p,{x:900,y:floor-p.h,onGround:true,invulnTimer:0,vx:0});
 Object.assign(e,{x:945,y:floor-e.h,onGround:true,shenTauntedUntil:s.time+1.5,stunTimer:.45,airborneTimer:0,suspendedTimer:0,stunnedUntilLanding:false});
 b.cooldowns.basic=0;
 for(let i=0;i<20;i++)engine.update(1/60);
 assert.equal(b.action,null);assert.equal(s.dev.damageLogs.filter((log:any)=>log.hitType==='basic').length,0);
 let started=false;for(let i=0;i<35;i++){engine.update(1/60);if(b.action?.move==='basic')started=true;}
 assert.ok(started);assert.ok(s.dev.damageLogs.some((log:any)=>log.hitType==='basic'));
}));


test('taunted ordinary monsters attack even with Dev idle mode; ranged attack is a basic projectile',()=>withDevEngine((engine,s)=>{
 engine.selectDevUnit('shen');engine.selectDevUnit('shadow_archer');
 const p=s.player,e=s.enemies[0],floor=REGIONS[s.save.currentRegion as keyof typeof REGIONS].groundY;
 s.dev.enemyAiActive=false;s.dev.panelOpen=false;s.enemies=[e];s.projectiles=[];
 Object.assign(p,{x:900,y:floor-p.h,onGround:true,vx:0,invulnTimer:0});
 Object.assign(e,{x:1100,y:floor-e.h,onGround:true,facing:1,shenTauntedUntil:s.time+1.5,attackCooldown:0,stunTimer:0});
 engine.update(1/60);
 assert.equal(e.facing,-1);assert.ok(s.projectiles.some((shot:any)=>shot.owner===e&&!shot.isSkill&&shot.homing?.target.kind==='player'));
}));
