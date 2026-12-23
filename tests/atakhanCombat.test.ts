import { respawnInVillage } from '../src/game/systems/quests';
import { createBridgeAllies, getBridgeIntroCenter, updateBridgeEncounter } from '../src/game/systems/bridgeEncounter';
import { REGIONS } from '../src/game/worldData';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { YasuoGameEngine } from '../src/game/engine';
import { soundFX } from '../src/game/audio';
import { beginAtakhanAttack, chooseAtakhanMove, sampleAtakhanDive, updateAtakhanCombat } from '../src/game/systems/atakhanCombat';
import { spawnEnemyFromTemplate, updateEnemies } from '../src/game/systems/enemies';
import { updateProjectiles } from '../src/game/systems/projectiles';

function withFight(run: (state: any, enemy: any) => void) {
  const windowBefore = globalThis.window, imageBefore = globalThis.Image;
  const muted = soundFX.isMuted(), noop = () => {};
  Object.assign(globalThis, { window: { innerWidth: 1280, innerHeight: 720,
    addEventListener: noop, removeEventListener: noop }, Image: class {} });
  soundFX.setMuted(true);
  try {
    const engine: any = new YasuoGameEngine({
      clientWidth: 1280, clientHeight: 720, getContext: () => ({ setTransform: noop }),
    } as any, { onHudUpdate: noop, onGameStateChange: noop, onOpenNpc: noop, onToggleMap: noop, onToggleBag: noop });
    engine.startDevMode();
    const s = engine.state;
    s.dev.panelOpen = false;
    s.dev.enemyAiActive = true;
    s.dev.godMode = false;
    s.save.level = 3;
    s.enemies = [];
    spawnEnemyFromTemplate(s, -1, 'boss_azakana', 500, 700, 100, 1500);
    const e = s.enemies[0];
    e.atk = 100; e.onGround = true; e.attackCooldown = 0;
    s.player.x = 550; s.player.y = 700 - s.player.h;
    s.player.hp = s.player.maxHp = 1000; s.player.passiveCd = 99; s.player.invulnTimer = 0;
    run(s, e);
  } finally {
    Object.assign(globalThis, { window: windowBefore, Image: imageBefore });
    soundFX.setMuted(muted);
  }
}

test('Atakhan prioritizes melee nearby, warns first, and hits once per cast', () => withFight((s, e) => {
  updateAtakhanCombat(s, e, .01);
  assert.equal(e.atakhanAction.kind, 'cleave');
  updateAtakhanCombat(s, e, .6);
  assert.equal(s.player.hp, 1000);
  updateAtakhanCombat(s, e, .11);
  assert.ok(s.player.hp < 1000);
  const after = s.player.hp;
  s.player.invulnTimer = 0;
  updateAtakhanCombat(s, e, .1);
  assert.equal(s.player.hp, after);
  assert.equal(e.aiState, 'recover');
}));

test('melee facing is locked so moving behind Atakhan evades the strike', () => withFight((s, e) => {
  beginAtakhanAttack(s, e, 'cleave');
  s.player.x = e.x - 150;
  updateAtakhanCombat(s, e, .71);
  assert.equal(s.player.hp, 1000);
}));

test('ranged volley homes with limited turning, expires and is blocked by Wind Wall', () => withFight((s, e) => {
  s.player.x = 850;
  updateAtakhanCombat(s, e, .01);
  assert.equal(e.atakhanAction.kind, 'volley');
  updateAtakhanCombat(s, e, .86);
  assert.equal(s.projectiles.length, 3);
  const shot = s.projectiles[1];
  const angle = Math.atan2(shot.vy, shot.vx);
  s.player.y -= 200;
  updateProjectiles(s, .05);
  const turned = Math.atan2(shot.vy, shot.vx) - angle;
  assert.ok(turned < 0 && Math.abs(turned) <= 1.6 * .05 + 1e-6);
  s.windWalls = [{ x: shot.x - 15, y: shot.y - 100, w: 40, h: 200, life: 1, maxLife: 1, facing: 1 }];
  updateProjectiles(s, .01);
  assert.equal(s.projectiles.length, 0);
  s.windWalls = [];
  beginAtakhanAttack(s, e, 'volley');
  updateAtakhanCombat(s, e, .86);
  updateProjectiles(s, 3);
  assert.equal(s.projectiles.length, 0);
}));

test('rupture locks its ground zone and jumping clear avoids it; low HP increases zones and shots', () => withFight((s, e) => {
  beginAtakhanAttack(s, e, 'rupture');
  assert.equal(e.atakhanAction.zones.length, 1);
  const z = e.atakhanAction.zones[0];
  s.player.y = z.y - s.player.h - 1;
  updateAtakhanCombat(s, e, 1.06);
  assert.equal(s.player.hp, 1000);
  s.player.y = z.y + z.h - s.player.h;
  beginAtakhanAttack(s, e, 'rupture');
  updateAtakhanCombat(s, e, 1.06);
  assert.ok(s.player.hp < 1000, 'remaining in the marked ground zone takes damage');
  e.hp = e.maxHp * .5;
  beginAtakhanAttack(s, e, 'rupture');
  assert.equal(e.atakhanAction.zones.length, 3);
  assert.equal(e.atakhanAction.enraged, true);
  beginAtakhanAttack(s, e, 'volley');
  updateAtakhanCombat(s, e, .86);
  assert.equal(s.projectiles.length, 5);
}));

test('suspension and opening the Dev panel cancel pending attacks', () => withFight((s, e) => {
  beginAtakhanAttack(s, e, 'volley');
  e.suspendedTimer = 1;
  updateEnemies(s, .05);
  assert.equal(e.atakhanAction, undefined);
  assert.equal(s.projectiles.length, 0);
  e.suspendedTimer = 0;
  beginAtakhanAttack(s, e, 'cleave');
  s.dev.panelOpen = true;
  updateAtakhanCombat(s, e, 1);
  assert.equal(e.atakhanAction, undefined);
  assert.equal(s.player.hp, 1000);
}));

test('Shen can absorb damage from the new melee skill', () => withFight((s, e) => {
  s.bridgeAssist = { enemy: e, opened:true, guardUntil: s.time + 2, guardHp: 1000 };
  beginAtakhanAttack(s, e, 'cleave');
  updateAtakhanCombat(s, e, .71);
  assert.equal(s.player.hp, 1000);
  assert.ok(s.bridgeAssist.guardHp < 1000);
}));


test('Campaign Atakhan picks a ground strike around Wind Wall, while Dev retains its base rotation',()=>withFight((s,e)=>{
  s.dev.isDevMode=false;
  s.save.currentRegion='ionia_bridge';
  e.bridgeSkirmish=true;
  s.bridgeAssist={enemy:e,opened:true};
  const floor=REGIONS.ionia_bridge.groundY;
  e.y=floor-e.h;
  const target={kind:'player' as const,x:e.x+370,y:floor-s.player.h/2,bottomY:floor,dist:345};
  s.windWalls=[{x:e.x+130,y:floor-150,w:28,h:150,life:2,maxLife:2,facing:1}];
  assert.equal(chooseAtakhanMove(s,e,target),'rupture');
  s.dev.isDevMode=true;
  assert.equal(chooseAtakhanMove(s,e,target),'volley');
}));

test('Enraged bridge Atakhan mixes a close rupture after cleave; the warning never chases the player',()=>withFight((s,e)=>{
  s.dev.isDevMode=false;
  s.save.currentRegion='ionia_bridge';
  e.bridgeSkirmish=true;
  s.bridgeAssist={enemy:e,opened:true};
  const floor=REGIONS.ionia_bridge.groundY;
  e.y=floor-e.h;
  e.hp=e.maxHp*.45;
  e.atakhanLastMove='cleave';
  e.atakhanDiveReadyAt=99;
  Object.assign(s.player,{x:e.x+80,y:floor-s.player.h,onGround:true,vx:230});
  const x=s.player.x+s.player.w/2;
  updateAtakhanCombat(s,e,.01);
  assert.equal(e.atakhanAction.kind,'rupture');
  assert.ok(e.atakhanAction.zones[1].x+42>x);
  const zone=JSON.stringify(e.atakhanAction.zones);
  s.player.x+=112;
  s.player.vx=-230;
  updateAtakhanCombat(s,e,.20);
  assert.equal(JSON.stringify(e.atakhanAction.zones),zone);
  assert.equal(s.player.hp,1000);
}));


test('Atakhan dive takes off, leaves the warning locked and lands at the announced point',()=>withFight((s,e)=>{
  const floor=REGIONS.ionia_bridge.groundY;
  s.dev.isDevMode=false;
  s.save.currentRegion='ionia_bridge';
  e.bridgeSkirmish=true;
  e.y=floor-e.h;
  s.bridgeAssist={enemy:e,opened:true,phase:3};
  s.player.x=e.x+260;
  s.player.y=floor-s.player.h;
  updateAtakhanCombat(s,e,.01);
  assert.equal(e.atakhanAction.kind,'dive');
  const zone=JSON.stringify(e.atakhanAction.zones),land=e.atakhanAction.diveToX;
  updateAtakhanCombat(s,e,.36);
  assert.equal(e.onGround,false);
  assert.ok(e.y+e.h<floor-120);
  assert.equal(sampleAtakhanDive(.48,0,620,200).stage,'glide');
  assert.equal(sampleAtakhanDive(.83,0,620,200).stage,'dive');
  s.player.x-=240;
  updateAtakhanCombat(s,e,.82);
  assert.equal(JSON.stringify(e.atakhanAction.zones),zone);
  assert.equal(e.x+e.w/2,land);
  assert.equal(e.onGround,true);
  assert.equal(s.player.hp,1000);
}));

test('bridge collapse drops the full group and roars before GAME_OVER without giving victory',()=>withFight((s,e)=>{
  const floor=REGIONS.ionia_bridge.groundY;
  s.dev.isDevMode=false;s.save.currentRegion='ionia_bridge';
  s.save.unlockedRegions=['wasteland_prologue','ionia_bridge'];
  s.save.bridgeAtakhanCleared=false;
  const allies=createBridgeAllies(850,floor,s.time);
  s.bridgeAssist={enemy:e,opened:true,phase:2,bridgeIntegrity:.01,allies};
  for(const ally of Object.values(allies)) assert.ok(ally.y<floor);
  const hp=s.player.hp;
  const playerY=s.player.y;
  updateBridgeEncounter(s,.1);
  assert.equal(s.bridgeAssist.bridgeIntegrity,0);
  assert.ok(s.bridgeAssist.collapse);
  assert.equal(s.gameState,'PLAYING');
  s.time+=.6;
  updateBridgeEncounter(s,.6);
  assert.ok(s.bridgeAssist.collapse.roared);
  assert.ok(s.player.y>playerY+100);
  assert.ok(Object.values(allies).every(ally=>ally.y>floor+100));
  assert.equal(s.player.hp,hp);
  s.time+=.7;
  updateBridgeEncounter(s,.7);
  assert.equal(s.gameState,'GAME_OVER');
  assert.equal(s.save.bridgeAtakhanCleared,false);
  assert.equal(e.dead,false);
  s.save.bridgeWaveKills=[0,1,2,3,4,5];
  const gold=s.save.gold,level=s.save.level;
  respawnInVillage(s,()=>assert.fail('not a Dev duel'));
  assert.equal(s.save.currentRegion,'ionia_bridge');
  assert.equal(s.gameState,'PLAYING');
  assert.equal(s.bridgeAssist,undefined);
  assert.equal(s.enemies.length,0);
  assert.equal(s.save.gold,gold);
  assert.equal(s.save.level,level);
  s.player.x+=80;
  updateBridgeEncounter(s,.01);
  assert.equal(s.bridgeAssist.phase,1);
  assert.equal(s.bridgeAssist.bridgeIntegrity,100);
}));

test('bridge teammates move out of announced danger and shield a threatened ally, not the player standing safely away',()=>withFight((s,e)=>{
  s.dev.isDevMode=false; s.save.currentRegion='ionia_bridge';
  s.save.unlockedRegions=['wasteland_prologue','ionia_bridge']; s.save.bridgeAtakhanCleared=false;
  const floor=REGIONS.ionia_bridge.groundY;
  const allies=createBridgeAllies(e.x,floor,s.time-9);
  e.y=floor-e.h;
  e.x=getBridgeIntroCenter()-e.w/2;
  e.bridgeSkirmish=true;
  const bossX=e.x+e.w/2;
  allies.irelia.x=bossX-101; allies.irelia.hp=60;
  allies.shen.x=bossX+108;
  allies.karma.x=bossX-290;
  s.player.x=bossX+400;
  s.bridgeAssist={enemy:e,opened:true,phase:1,bridgeIntegrity:100,allies,nextIreliaAt:0,
    nextKarmaAt:0,nextShenAt:0,guardUntil:0,guardHp:0,contributed:true};
  beginAtakhanAttack(s,e,'cleave',{kind:'ally',allyId:'irelia',x:allies.irelia.x,y:allies.irelia.y+30,
    bottomY:floor,dist:101});
  const prior=allies.irelia.x;
  updateBridgeEncounter(s,.05);
  assert.ok(allies.irelia.x<prior,'Irelia moves toward safe floor away from the marked strike');
  assert.ok((allies.irelia.barrier?.amount ?? 0)>0,'Shen protects the exposed low-health ally');
  assert.equal(s.bridgeAssist.guardHp,0,'no wasted global shield on the safe player');
}));

function structuralFight(s:any,e:any,phase:1|2|3=1) {
  s.dev.isDevMode=false;
  s.save.currentRegion='ionia_bridge';
  s.save.unlockedRegions=['wasteland_prologue','ionia_bridge'];
  s.save.bridgeAtakhanCleared=false;
  e.bridgeSkirmish=true;
  const floor=REGIONS.ionia_bridge.groundY;
  const center=getBridgeIntroCenter();
  e.x=center-e.w/2;
  e.y=floor-e.h;
  s.player.x=center+90;
  s.player.y=floor-s.player.h;
  s.bridgeAssist={enemy:e,opened:true,phase,bridgeIntegrity:100};
  return {floor,center};
}

test('Atakhan resolved strikes damage the deck even when the player dodges, once per cast',()=>withFight((s,e)=>{
  const {center}=structuralFight(s,e);
  beginAtakhanAttack(s,e,'cleave');
  // Same otherwise valid attack, but player exits its hitbox during the warning.
  s.player.x=center-200;
  updateAtakhanCombat(s,e,.60);
  assert.equal(s.bridgeAssist.bridgeIntegrity,100,'warning cannot damage the deck');
  updateAtakhanCombat(s,e,.11);
  assert.ok(Math.abs(s.bridgeAssist.bridgeIntegrity-98.35)<1e-8);
  assert.equal(s.player.hp,1000,'dodging still prevents player damage');
  updateAtakhanCombat(s,e,1);
  assert.ok(Math.abs(s.bridgeAssist.bridgeIntegrity-98.35)<1e-8,'recovery cannot repeat damage');
}));

test('bridge phase rupture damage scales with ground zones; dive damages the deck more than cleave',()=>withFight((s,e)=>{
  const {floor,center}=structuralFight(s,e);
  const target={kind:'player' as const,x:center+160,y:floor-40,bottomY:floor,dist:160};
  const measured=[];
  for(const phase of [1,2,3]) {
    s.bridgeAssist.phase=phase;
    s.bridgeAssist.bridgeIntegrity=100;
    beginAtakhanAttack(s,e,'rupture',target);
    assert.equal(e.atakhanAction.zones.length,phase);
    updateAtakhanCombat(s,e,1.06);
    measured.push(100-s.bridgeAssist.bridgeIntegrity);
    s.player.hp=1000;
  }
  const actual=measured.map(x=>Math.round(x*100)/100);
  assert.deepEqual(actual,[1.35,2.7,3.5]);
  s.bridgeAssist.bridgeIntegrity=100;
  beginAtakhanAttack(s,e,'dive',target);
  updateAtakhanCombat(s,e,1.18);
  assert.ok(Math.abs(s.bridgeAssist.bridgeIntegrity-96.9)<1e-8);
}));

test('no structural strike damage from airborne volleys, missed deck, cancelled attack or Dev mode',()=>withFight((s,e)=>{
  const {floor}=structuralFight(s,e);
  beginAtakhanAttack(s,e,'volley');
  updateAtakhanCombat(s,e,.86);
  assert.equal(s.bridgeAssist.bridgeIntegrity,100);
  e.x=0;
  beginAtakhanAttack(s,e,'cleave',{kind:'player',x:0,y:floor-40,bottomY:floor,dist:0});
  updateAtakhanCombat(s,e,.71);
  assert.equal(s.bridgeAssist.bridgeIntegrity,100,'strike outside deck cannot damage it');
  structuralFight(s,e);
  beginAtakhanAttack(s,e,'cleave');
  e.suspendedTimer=1;
  updateEnemies(s,.05);
  assert.equal(s.bridgeAssist.bridgeIntegrity,100);
  assert.equal(e.atakhanAction,undefined);
  e.suspendedTimer=0;
  s.dev.isDevMode=true;
  beginAtakhanAttack(s,e,'cleave');
  updateAtakhanCombat(s,e,.71);
  assert.equal(s.bridgeAssist.bridgeIntegrity,100);
}));

test('a structural strike can collapse the bridge and preserves the existing defeat cutscene',()=>withFight((s,e)=>{
  const {center}=structuralFight(s,e);
  s.bridgeAssist.bridgeIntegrity=1;
  beginAtakhanAttack(s,e,'cleave');
  s.player.x=center-200;
  updateAtakhanCombat(s,e,.71);
  assert.equal(s.bridgeAssist.bridgeIntegrity,0);
  assert.ok(s.bridgeAssist.collapse);
  assert.equal(e.atakhanAction,undefined);
  assert.equal(s.player.hp,1000);
  s.time+=1.3;
  updateBridgeEncounter(s,1.3);
  assert.equal(s.gameState,'GAME_OVER');
  assert.notEqual(s.save.bridgeAtakhanCleared,true);
}));

test('bridge attack damage does not alter Atakhan damage to combatants, and phase scenes block structural damage',()=>withFight((s,e)=>{
  const {floor,center}=structuralFight(s,e);
  const allies=createBridgeAllies(center,floor,s.time);
  allies.irelia.x=center+54;
  allies.shen.x=center-250;
  allies.karma.x=center-300;
  s.bridgeAssist.allies=allies;
  const target={kind:'player' as const,x:center+90,y:floor-40,bottomY:floor,dist:90};
  const playerHp=s.player.hp, allyHp=allies.irelia.hp;
  // A bridge encounter with no integrity tracking represents the old attack-only path.
  s.bridgeAssist.bridgeIntegrity=undefined;
  beginAtakhanAttack(s,e,'cleave',target);
  updateAtakhanCombat(s,e,.71);
  const damage=[playerHp-s.player.hp,allyHp-allies.irelia.hp];
  assert.ok(damage.every(x=>x>0));
  s.player.hp=playerHp;
  s.player.invulnTimer=0;
  allies.irelia.hp=allyHp;
  s.bridgeAssist.bridgeIntegrity=100;
  beginAtakhanAttack(s,e,'cleave',target);
  updateAtakhanCombat(s,e,.71);
  assert.deepEqual([playerHp-s.player.hp,allyHp-allies.irelia.hp],damage);
  assert.ok(s.bridgeAssist.bridgeIntegrity<100);
  s.bridgeAssist.bridgeIntegrity=100;
  beginAtakhanAttack(s,e,'cleave',target);
  s.bridgeAssist.phaseScene={phase:2,startAt:s.time,cameraX:center};
  updateAtakhanCombat(s,e,.71);
  assert.equal(s.bridgeAssist.bridgeIntegrity,100);
}));

test('bridge Karma normal Q, Mantra Q and basic attack launch from the extended hand',()=>withFight((s,e)=>{
  const {floor,center}=structuralFight(s,e);
  const allies=createBridgeAllies(center,floor,s.time-10);
  s.bridgeAssist.allies=allies;
  allies.irelia.defeated=allies.shen.defeated=true;
  const a=allies.karma;
  a.x=center-265;
  s.player.x=center+300;
  updateBridgeEncounter(s,.01);
  const b=a.brain!;
  for(const [move,mantra] of [['basic',false],['q',false],['q',true]] as const){
    s.projectiles=[];
    b.visual.karmaMantra=mantra;
    b.visual.karmaMantraTimer=mantra?5:0;
    b.cast={move,facing:1,impactAt:.2,resolved:false,mantra};
    b.visual.actionKind=move;
    b.visual.actionTimer=b.visual.actionDuration=.4;
    s.time+=.21;
    updateBridgeEncounter(s,.21);
    const shot=s.projectiles[0];
    assert.ok(shot);
    assert.equal(shot.x,a.x+31);
    assert.equal(shot.y,floor-53);
    assert.equal(shot.karmaFlight.source.onGround,true);
    assert.equal(shot.karmaQVisual,move==='basic'?'basic':mantra?'mantra':'normal');
  }
}));
