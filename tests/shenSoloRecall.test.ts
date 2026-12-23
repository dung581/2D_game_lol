import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findShenSoloLanding, shenSoloRecovery } from '../src/game/systems/shenSoloRecall';
import { REGIONS } from '../src/game/worldData';

test('Shen solo R rejects narrow ledges, overhead solids, danger and the far side of a locked gate',()=>{
  const region = {...REGIONS.ionia_village,width:1550,height:900,platforms:[
    {x:0,y:620,w:65,h:100},
    {x:300,y:620,w:360,h:100},
    {x:690,y:620,w:320,h:100},
    {x:1050,y:620,w:380,h:100},
  ]};
  const caster={x:515,y:560,w:44,h:60};
  const foes=[{x:350,y:560,w:64,h:60}];
  const zones=[{x:685,y:540,w:45,h:100}];
  for(const roll of [0,.24,.57,.99]) {
    const land=findShenSoloLanding(region,caster,foes,zones,[1015],roll);
    assert.ok(land);
    assert.equal(land.footY,620);
    assert.ok(land.x - (foes[0].x+foes[0].w)>=250);
    assert.ok(land.x>=zones[0].x+zones[0].w+24);
    assert.ok(land.x+caster.w<=1010-26);
  }
  assert.equal(findShenSoloLanding(region,caster,foes,[{x:640,y:500,w:400,h:120}],[1015],.5),undefined);
  assert.deepEqual(shenSoloRecovery({hp:500,maxHp:2000}),{heal:225,shield:100});
});

test('Shen solo R chooses maximum actual displacement independent of roll and enemy clearance',()=>{
  const region={...REGIONS.ionia_village,width:2000,height:900,platforms:[{x:0,y:620,w:2000,h:100}]};
  const caster={x:400,y:560,w:44,h:60};
  // The far end of the current map is reachable, even beyond the old 660px limit.
  // Random rolls never shorten the jump.
  const threats=[{x:1395,y:560,w:64,h:60}];
  for(const roll of [0,.24,.57,.99]) assert.deepEqual(findShenSoloLanding(region,caster,threats,[],[],roll),{x:1930,footY:620});
  // Tight hazard/overhead bounds are handled to the last safe pixel rather
  // than shortening the jump by up to the old ~52px sampling interval.
  const hazard={x:1790,y:560,w:210,h:60};
  assert.deepEqual(findShenSoloLanding(region,caster,[],[hazard],[],.9),{x:1722,footY:620});
  // Can't bypass a locked portal or force an unsafe teleport.
  assert.deepEqual(findShenSoloLanding(region,caster,[],[],[950],.9),{x:870,footY:620});
});

test('Shen solo R reaches a far elevated platform beyond the old horizontal and vertical limits',()=>{
  const region={...REGIONS.ionia_village,width:2000,height:1000,platforms:[
    {x:0,y:650,w:2000,h:100},
    {x:1300,y:220,w:700,h:100},
    {x:1300,y:300,w:60,h:30},
  ]};
  const caster={x:720,y:590,w:44,h:60};
  assert.deepEqual(findShenSoloLanding(region,caster,[],[],[],0),{x:1930,footY:220});
});

test('Shen solo R bot chooses the same farthest landing after its channel',async()=>{
  const {YasuoGameEngine}=await import('../src/game/engine');
  const {soundFX}=await import('../src/game/audio');
  const {updateIonianBot}=await import('../src/game/champions/ionianBot');
  const {findShenSoloLandingFor}=await import('../src/game/systems/shenSoloRecall');
  const previousWindow=globalThis.window,previousImage=globalThis.Image,muted=soundFX.isMuted(),noop=()=>{};
  Object.assign(globalThis,{window:{addEventListener:noop,removeEventListener:noop,innerWidth:1280,innerHeight:720},Image:class{}});
  soundFX.setMuted(true);
  const engine:any=new YasuoGameEngine({clientWidth:1280,clientHeight:720,getContext:()=>({setTransform:noop})} as any,{onHudUpdate:noop,onGameStateChange:noop,onOpenNpc:noop,onToggleMap:noop,onToggleBag:noop});
  try {
    engine.startDevMode();engine.selectDevUnit('shen_bot');
    const s=engine.state,p=s.player,e=s.enemies[0],b=e.bot;
    s.save.currentRegion='ionia_village';s.dev.panelOpen=false;s.dev.enemyAiActive=true;
    const floor=REGIONS.ionia_village.groundY;
    Object.assign(e,{x:850,y:floor-e.h,onGround:true,hp:e.maxHp*.25,vx:0,vy:0});
    Object.assign(p,{x:900,y:floor-p.h,onGround:true,vx:0,vy:0,invulnTimer:0});
    Object.assign(b.cooldowns,{r:0,q:99,w:99,e:99,basic:99});b.thinkDelay=0;
    const expected=findShenSoloLandingFor(s,e,0,true);assert.ok(expected);assert.ok(Math.abs(expected.x-e.x)>660);
    updateIonianBot(s,e,b,'shen',.01);assert.equal(b.ionian.cast.move,'r');
    s.time+=.35;updateIonianBot(s,e,b,'shen',.35);assert.ok(b.ionian.visual.shenRBot);
    s.time+=3;updateIonianBot(s,e,b,'shen',3);
    assert.equal(e.x,expected.x);assert.equal(e.y+e.h,expected.footY);
    assert.equal(e.onGround,true);assert.equal(e.vx,0);assert.equal(e.vy,0);
  } finally { engine.destroy();soundFX.setMuted(muted);Object.assign(globalThis,{window:previousWindow,Image:previousImage}); }
});
