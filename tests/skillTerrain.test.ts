import assert from 'node:assert/strict';
import { test } from 'node:test';
import { YasuoGameEngine } from '../src/game/engine';
import { soundFX } from '../src/game/audio';
import { REGIONS } from '../src/game/worldData';
import { intersectsSolidTerrain, limitSkillTravelX } from '../src/game/systems/skillTerrain';
import type { ChampionKind, RegionId } from '../src/game/types';

function withEngine(champ: ChampionKind, region: RegionId, fn:(engine:any,s:any,p:any)=>void) {
  const savedWindow=globalThis.window, savedImage=globalThis.Image, muted=soundFX.isMuted();
  const noop=()=>{};
  Object.assign(globalThis,{window:{innerWidth:1280,innerHeight:720,addEventListener:noop,removeEventListener:noop},Image:class{}});
  soundFX.setMuted(true);
  const engine:any=new YasuoGameEngine({clientWidth:1280,clientHeight:720,getContext:()=>({setTransform:noop})} as any,
    {onHudUpdate:noop,onGameStateChange:noop,onOpenNpc:noop,onToggleMap:noop,onToggleBag:noop});
  try{
    engine.startDevMode();engine.selectDevUnit(champ);engine.loadRegion(region);
    const s=engine.state,p=s.player;
    Object.assign(s.dev,{panelOpen:false,enemyAiActive:false,noCooldown:false,godMode:false});
    s.enemies=[];p.invulnTimer=0;
    fn(engine,s,p);
  } finally {engine.destroy();soundFX.setMuted(muted);Object.assign(globalThis,{window:savedWindow,Image:savedImage});}
}
const place=(p:any,x:number,foot:number,facing:1|-1)=>Object.assign(p,{x,y:foot-p.h,facing,vx:0,vy:0,onGround:true,jumpsLeft:2});
const simulate=(e:any,frames:number)=>{for(let i=0;i<frames;i++)e.update(1/60);};
const cases = [
  ['irelia','Q'],['yasuo','E'],['shen','E'],['yone','Q'],['yone','E'],['yone','R']
] as const;
for (const [champ,skill] of cases) {
  test(champ+' '+skill+' stops at real temple uphill wall and does not fall through map',()=>withEngine(champ,'ionia_wind_temple',(engine,s,p)=>{
    place(p,650,700,1);
    if(champ==='yone'&&skill==='Q'){p.qStacks=2;p.qStackTimer=8;}
    engine.triggerSkillFromUi(skill);
    for(let i=0;i<240;i++){
      engine.update(1/60);
      assert.ok(!intersectsSolidTerrain(REGIONS.ionia_wind_temple,p), 'never inside solid terrain');
    }
    assert.ok(p.x+p.w<=715+1e-6,'wall stops dash');
    assert.equal(p.y+p.h,700);assert.equal(p.onGround,true);
  }));
  test(champ+' '+skill+' stops at real waterfall uphill wall facing left',()=>withEngine(champ,'ionia_spirit_falls',(engine,s,p)=>{
    place(p,980,765,-1);
    if(champ==='yone'&&skill==='Q'){p.qStacks=2;p.qStackTimer=8;}
    engine.triggerSkillFromUi(skill);
    for(let i=0;i<240;i++){
      engine.update(1/60);
      assert.ok(!intersectsSolidTerrain(REGIONS.ionia_spirit_falls,p), 'never inside solid terrain');
    }
    assert.ok(p.x>=942-1e-6);
    assert.equal(p.y+p.h,765);assert.equal(p.onGround,true);
  }));
}
test('Irelia targeted Q cannot hit a marked enemy through a solid uphill wall',()=>withEngine('irelia','ionia_wind_temple',(engine,s,p)=>{
  engine.selectDevUnit('dummy');const target=s.enemies.find((e:any)=>e.isDummy);
  s.enemies=[target];place(p,650,700,1);
  Object.assign(target,{x:790,y:645-target.h,onGround:true,ireliaMarkTimer:3});
  const before=s.dev.totalDamageDealt;
  engine.triggerSkillFromUi('Q');
  assert.equal(s.dev.totalDamageDealt,before);
  assert.ok(target.ireliaMarkTimer>0);assert.ok(p.cdQ>0);
  simulate(engine,180);assert.equal(p.y+p.h,700);
}));
test('Irelia Q still lands behind target on an unobstructed floor and can step down naturally',()=>withEngine('irelia','ionia_wind_temple',(engine,s,p)=>{
  engine.selectDevUnit('dummy');const target=s.enemies.find((e:any)=>e.isDummy);
  s.enemies=[target];place(p,850,645,1);Object.assign(target,{x:965,y:645-target.h,onGround:true,ireliaMarkTimer:3});
  engine.triggerSkillFromUi('Q');assert.ok(p.x>=target.x+target.w);assert.equal(p.facing,-1);assert.equal(p.cdQ,0);
  s.enemies=[];place(p,1200,645,1);p.cdQ=0;engine.triggerSkillFromUi('Q');simulate(engine,120);
  assert.ok([697,750].includes(p.y+p.h));assert.equal(p.onGround,true);
}));
test('Irelia Q cannot bypass the locked bell gate, and can cross after solving',()=>withEngine('irelia','ionia_wind_temple',(engine,s,p)=>{
  place(p,1810,750,1);s.save.templeBellsSolved=false;s.templeBellStep=0;
  engine.triggerSkillFromUi('Q');assert.ok(p.x+p.w<=1920+1e-6);
  s.save.templeBellsSolved=true;p.cdQ=0;engine.triggerSkillFromUi('Q');assert.ok(p.x+p.w>1920);
}));
test('one-way platform remains passable from below for dash',()=>withEngine('irelia','ionia_village',(_engine,s,p)=>{
  place(p,190,590,1);
  assert.equal(limitSkillTravelX(s,p,390),390);
}));
for(const map of ['ionia_village','ionia_forest','ionia_wind_temple','ionia_spirit_falls','noxus_bastion','shurima_ruins'] as const) {
  test('out-of-map player recovers on '+map+' without losing HP, gold, level or cooldowns',()=>withEngine('irelia',map,(engine,s,p)=>{
    const floor=REGIONS[map].platforms.find(f=>!f.oneWay)!;
    place(p,floor.x+80,floor.y,1);
    simulate(engine,2);
    const hp=p.hp, gold=s.save.gold,level=s.save.level,quest=s.save.questIndex;
    p.y=REGIONS[map].height+30;p.onGround=false;p.cdQ=5;
    engine.update(1/60);
    assert.ok(p.y+p.h<=REGIONS[map].height);assert.equal(p.onGround,true);
    assert.equal(p.hp,hp);assert.equal(s.save.gold,gold);assert.equal(s.save.level,level);assert.equal(s.save.questIndex,quest);
    assert.ok(p.cdQ>4);
  }));
}
test('safe Yasuo R lands on actual floor beside airborne target near a stepped ledge',()=>withEngine('yasuo','ionia_wind_temple',(engine,s,p)=>{
  engine.selectDevUnit('dummy');const target=s.enemies.find((e:any)=>e.isDummy);
  s.enemies=[target];place(p,650,700,1);
  Object.assign(target,{x:730,y:615-target.h,onGround:false,airborneTimer:2,knockedUpAt:s.time,stunnedUntilLanding:false});
  engine.triggerSkillFromUi('R');assert.ok(p.ultTimer>0);
  simulate(engine,180);
  assert.ok(!intersectsSolidTerrain(REGIONS.ionia_wind_temple,p));assert.equal(p.onGround,true);
}));
test('Shen solo R chooses a safe footing on real uneven terrain',()=>withEngine('shen','ionia_spirit_falls',(engine,s,p)=>{
  place(p,820,700,1);engine.triggerSkillFromUi('R');
  assert.ok(s.allyChampion.shenR);
  simulate(engine,210);
  assert.ok(!intersectsSolidTerrain(REGIONS.ionia_spirit_falls,p));assert.ok(p.y+p.h<=REGIONS.ionia_spirit_falls.height);
}));
test('Yone E return keeps safe original anchor and exits spirit',()=>withEngine('yone','ionia_wind_temple',(engine,s,p)=>{
  place(p,650,700,1);engine.triggerSkillFromUi('E');assert.ok(s.yone.spirit);
  simulate(engine,25);p.x=400;engine.triggerSkillFromUi('E');simulate(engine,120);
  assert.equal(s.yone.spirit,null);assert.equal(p.x,650);assert.equal(p.y+p.h,700);
}));
test('Dev natural fall at ravine still retries from the initial floor',()=>withEngine('yasuo','wasteland_prologue',(engine,s,p)=>{
  const gold=s.save.gold,level=s.save.level;
  Object.assign(p,{x:500,y:REGIONS.wasteland_prologue.height+40,onGround:false});
  engine.update(1/60);
  assert.equal(p.x,REGIONS.wasteland_prologue.spawnX);assert.equal(p.y+p.h,1120);
  assert.equal(s.save.gold,gold);assert.equal(s.save.level,level);
}));
test('nonfinite position recovers without restarting game',()=>withEngine('irelia','ionia_village',(engine,s,p)=>{
  place(p,200,700,1);engine.update(1/60);p.x=NaN;p.y=NaN;p.onGround=false;
  engine.update(1/60);assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.y));assert.equal(p.y+p.h,700);
}));
test('bot Yasuo does not choose standalone E across disconnected same-height platforms',async()=>{
  const {chooseBotMove,createChampionBot,HARD_DEV_YASUO_BOT_POLICY}=await import('../src/game/championBot');
  const b=createChampionBot('yasuo',30);b.yasuoPolicy=HARD_DEV_YASUO_BOT_POLICY;b.cooldowns.q=1;
  const sense:any={distance:160,height:0,opponentAttacking:false,opponentKnockedUp:false,opponentInvuln:0,opponentGrounded:true,opponentAirborne:false,healthRatio:1,projectileInbound:false,safeDashLane:false};
  assert.notEqual(chooseBotMove(b,sense),'e');assert.equal(chooseBotMove(b,{...sense,safeDashLane:true}),'e');
});
test('Story ravine allows a dash off a real ledge and preserves the genuine fall-death rule',()=>withEngine('yasuo','wasteland_prologue',(engine,s,p)=>{
  engine.startNewGame();s.enemies=[];
  const region=REGIONS.wasteland_prologue, saved=region.platforms;
  // Controlled ledge fixture with the actual ravine flag and engine death flow.
  region.platforms=[{x:0,y:1120,w:360,h:300,style:'stone'}];
  try{
    place(p,315,1120,1);const level=s.save.level;
    engine.triggerSkillFromUi('E');
    simulate(engine,15);assert.ok(p.x>=360,'dash may leave platform; no invisible wall');
    simulate(engine,180);assert.equal(p.hp,0);assert.equal(s.gameState,'GAME_OVER');assert.equal(s.save.level,level);
  } finally {region.platforms=saved;}
}));
test('a player embedded in a solid normal-map wall is rescued immediately',()=>withEngine('irelia','ionia_wind_temple',(engine,s,p)=>{
  place(p,650,700,1);engine.update(1/60);
  p.x=835;assert.ok(intersectsSolidTerrain(REGIONS.ionia_wind_temple,p));
  const hp=p.hp;engine.update(1/60);
  assert.ok(!intersectsSolidTerrain(REGIONS.ionia_wind_temple,p));assert.equal(p.y+p.h,700);assert.equal(p.hp,hp);
}));
test('first browser RAF timestamp cannot run the physics backwards or trigger false terrain rescue',()=>withEngine('yasuo','ionia_village',(engine,s,p)=>{
  place(p,640,700,1); const t=s.time, banner=s.bannerMessage;
  engine.update(-1/60);engine.update(0);
  assert.equal(s.time,t);assert.equal(p.y+p.h,700);assert.equal(s.bannerMessage,banner);
}));
