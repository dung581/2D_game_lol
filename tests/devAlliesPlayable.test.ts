import { TrialChampionDialog as TRIAL_TEST_DIALOG } from '../src/components/PlayerInventory';
import type { EnemyEntity } from '../src/game/types';
import type { GameEngineContext } from '../src/game/systems/context';
import { findShenSoloLandingFor } from '../src/game/systems/shenSoloRecall';
import { shenEDamage, shenRShield } from '../src/game/champions/shenKit';
import { playerSkillChannel } from '../src/game/systems/skillChannel';
import { getLastBreathTargets } from "../src/game/champions/yasuo";
import { tryCastYoneSkill, updateYoneCombat } from "../src/game/champions/yoneCombat";
import { updatePlayerPhysics } from '../src/game/systems/physics';
import { ENEMY_TEMPLATES, REGIONS, getChampionBasicAttackTime } from '../src/game/worldData';
import { DevPanel } from '../src/components/DevPanel';
import { GameModals } from '../src/components/GameModals';
import { TitleScreen } from '../src/components/TitleScreen';
import { readFileSync } from 'node:fs';
import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { GameHud } from '../src/components/GameHud';
import { CHAMPION_PASSIVES, KARMA_ICONS, SHEN_ICONS, CHAMPION_STAT_ICONS } from '../src/game/worldData';
import { createBridgeAllies, damageBridgeAlly } from '../src/game/systems/bridgeEncounter';
import { KARMA_ATTACK_FRAMES, resolveKarmaPose } from '../src/game/systems/ioniaAlliesRenderer';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { YasuoGameEngine } from '../src/game/engine';
import { soundFX } from '../src/game/audio';
import { computeChampionStats, damageEnemy, damagePlayer, knockupEnemy } from '../src/game/systems/combat';
import { updateProjectiles, updateTornadoes } from '../src/game/systems/projectiles';
import { selectDevUnit, startDevMode } from '../src/game/systems/devSandbox';
import { ALLY_CHAMPION_SKILLS, createInitialAllyChampionState, tryBasicAttackAllyChampion, tryCastAllyChampionSkill, updateAllyChampionCombat } from '../src/game/champions/ioniaAlliesCombat';
import { executeEnemyAttack, spawnEnemyFromTemplate, updateEnemies, updateRespawns } from '../src/game/systems/enemies';
import { selectRangedBasicTarget } from '../src/game/systems/rangedBasicTarget';
import { handleEnemyDeath } from '../src/game/systems/quests';
import { buildHudSnapshot } from '../src/game/systems/hudSnapshot';
import { updateChampionBot,canSpendYoneEForThreat } from '../src/game/champions/championBotRunner';
import { updateIonianBot,getIonianBotPolicy,CHALLENGE_IONIAN_BOT_POLICIES,IRELIA_VS_YONE_POLICY } from '../src/game/champions/ionianBot';

function withDevEngine(run: (engine: any, state: any) => void) {
  const windowBefore = globalThis.window;
  const imageBefore = globalThis.Image;
  const muted = soundFX.isMuted();
  const noop = () => {};
  Object.assign(globalThis, {
    window: { innerWidth: 1280, innerHeight: 720, addEventListener: noop, removeEventListener: noop },
    Image: class {},
  });
  soundFX.setMuted(true);
  const engine: any = new YasuoGameEngine(
    { clientWidth: 1280, clientHeight: 720, getContext: () => ({ setTransform: noop }) } as any,
    { onHudUpdate: noop, onGameStateChange: noop, onOpenNpc: noop, onToggleMap: noop, onToggleBag: noop },
  );
  try {
    startDevMode(engine.state);
    engine.state.dev.noCooldown = false;
    run(engine, engine.state);
  } finally {
    engine.destroy();
    soundFX.setMuted(muted);
    Object.assign(globalThis, { window: windowBefore, Image: imageBefore });
  }
}

test('Dev spawns Yasuo with his trained policy without changing base damage or other champions', () => {
  withDevEngine((engine, state) => {
    engine.selectDevUnit('yasuo_bot');
    const bot = state.enemies.find((enemy: any) => enemy.kind === 'yasuo_bot');
    assert.equal(bot.bot.yasuoPolicy.pursuitSpacing, 66);
    assert.equal(bot.bot.yasuoPolicy.thinkPeriod, 0.06);
    assert.equal(bot.atk, Math.round(computeChampionStats(state.save.level, 'yasuo').attack * 0.84));
    state.dev.panelOpen = false;
    state.player.x = bot.x + bot.w / 2 - state.player.w / 2 + 80;
    bot.y = REGIONS[state.save.currentRegion as keyof typeof REGIONS].groundY - bot.h;
    state.player.y = REGIONS[state.save.currentRegion as keyof typeof REGIONS].groundY - state.player.h;
    bot.onGround = true;
    state.player.onGround = true;
    bot.bot.cooldowns.q = bot.bot.cooldowns.basic = 1;
    updateChampionBot(state, bot, bot.bot, 1 / 60);
    assert.ok(bot.vx > 0, 'trained bot walks into basic range');
    bot.bot.yasuoPolicy = undefined;
    updateChampionBot(state, bot, bot.bot, 1 / 60);
    assert.equal(bot.vx, 0, 'baseline stopped short');

    engine.selectDevUnit('yone_bot');
    const yone = state.enemies.find((enemy: any) => enemy.kind === 'yone_bot').bot;
    assert.equal(yone.yasuoPolicy, undefined);
    assert.equal(yone.yonePolicy.pursuitSpacing, 50);
  });
});

test('Dev opponents spawn at challenge difficulty without a URL flag or a Normal option', () => {
  withDevEngine((engine, state) => {
    engine.selectDevUnit('yasuo_bot');
    const yasuo = state.enemies.find((unit: any) => unit.kind === 'yasuo_bot');
    assert.equal(yasuo.bot.yasuoPolicy.thinkPeriod, 0.06);
    const html = renderToStaticMarkup(createElement(DevPanel, { hud: buildHudSnapshot(state) } as ComponentProps<typeof DevPanel>));
    assert.match(html, /Bot Thử thách/);
    assert.doesNotMatch(html, /Độ khó bot/);
    engine.selectDevUnit('yone_bot');
    assert.equal(state.enemies.find((unit: any) => unit.kind === 'yone_bot').bot.yonePolicy.thinkPeriod, 0.07);
  });
});

test('Dev Mode switches cleanly between Karma, Shen, and Irelia with proper HUD state', () => {
  withDevEngine((_engine, state) => {
    for (const champ of ['karma', 'shen', 'irelia'] as const) {
      selectDevUnit(state, champ);
      const hud = buildHudSnapshot(state);
      assert.equal(state.getChampion(), champ);
      assert.equal(hud.champion, champ);
      assert.equal(hud.devSelectedUnit, champ);
      assert.ok(state.enemies.filter((e: any) => !e.dead).length >= 1);
      assert.ok(hud.maxCdQ > 0 && hud.maxCdW > 0 && hud.maxCdE > 0 && hud.maxCdR > 0);
    }

    // Switching back to Yasuo resets ally champion state
    selectDevUnit(state, 'karma');
    tryCastAllyChampionSkill(state, 'R');
    assert.equal(state.allyChampion.karmaMantra, true);
    selectDevUnit(state, 'yasuo');
    assert.equal(state.allyChampion.karmaMantra, false);
    assert.equal(state.getChampion(), 'yasuo');
  });
});

test('Karma moves at 295 with the existing E multiplier and the same proportional bot nerf', () => {
  withDevEngine((engine, state) => {
    selectDevUnit(state, 'karma');
    engine.setTouchKey('ArrowRight', true);
    engine.handleInputs(1 / 60);
    assert.equal(state.player.vx, 295);
    assert.equal(buildHudSnapshot(state).moveSpeed, 295);
    state.allyChampion.moveBoostTimer = 1;
    engine.handleInputs(1 / 60);
    assert.equal(state.player.vx, 295 * 1.28);
    selectDevUnit(state, 'yasuo');
    engine.setTouchKey('ArrowRight', true);
    engine.handleInputs(1 / 60);
    assert.equal(state.player.vx, 320);
    assert.equal(buildHudSnapshot(state).moveSpeed, 320);
    assert.equal(ENEMY_TEMPLATES.karma_bot.speed / ENEMY_TEMPLATES.yasuo_bot.speed, 295 / 320);
  });
});

test('Karma and her Dev bot share the slower basic attack interval', () => {
  withDevEngine((engine, state) => {
    selectDevUnit(state, 'karma');
    state.save.level = 1;
    const dummy = state.enemies[0];
    dummy.x = state.player.x + 150;
    dummy.y = state.player.y;
    tryBasicAttackAllyChampion(state);
    assert.equal(state.player.basicAttackCooldown, 1.05);
    assert.equal(buildHudSnapshot(state).attackSpeed, 1 / 1.05);
    assert.equal(getChampionBasicAttackTime('karma', 30), 0.963);
    assert.equal(getChampionBasicAttackTime('yasuo', 1), 0.9);

    engine.selectDevUnit('karma_bot');
    state.dev.panelOpen = false;
    state.dev.enemyAiActive = true;
    state.player.invulnTimer = 0;
    const e = state.enemies[0];
    e.x = state.player.x + 150;
    e.y = state.player.y;
    e.onGround = true;
    e.bot.thinkDelay = 0;
    e.bot.level = 1;
    Object.assign(e.bot.cooldowns, { q: 8, w: 8, e: 8, r: 8, basic: 0 });
    updateIonianBot(state, e, e.bot, 'karma', 0.01);
    assert.equal(e.bot.cooldowns.basic, 1.05);
  });
});

test('Karma kit: ranged basic bolt, R Mantra empowers Q splash, W delayed stuns, and E self-shield', () => {
  withDevEngine((_engine, state) => {
    selectDevUnit(state, 'karma');
    state.enemies = [];
    selectDevUnit(state, 'karma');
    const dummy = state.enemies[0];
    dummy.x = state.player.x + 150;
    dummy.y = state.player.y;
    state.player.facing = 1;

    // Basic bolt hits dummy
    const beforeDealt = state.dev.totalDamageDealt;
    tryBasicAttackAllyChampion(state);
    assert.equal(state.projectiles.filter((p: any) => p.fromPlayer).length, 1);
    for (let i = 0; i < 30; i++) updateProjectiles(state, 1 / 60);
    assert.ok(state.dev.totalDamageDealt > beforeDealt);

    // R -> Q Mantra explosion
    tryCastAllyChampionSkill(state, 'R');
    assert.equal(state.allyChampion.karmaMantra, true);
    const beforeQ = state.dev.totalDamageDealt;
    tryCastAllyChampionSkill(state, 'Q');
    assert.equal(state.allyChampion.karmaMantra, false);
    const orb = state.projectiles.find((p: any) => p.fromPlayer);
    assert.ok(orb && orb.splashRadius >= 120);
    for (let i = 0; i < 30; i++) updateProjectiles(state, 1 / 60);
    assert.ok(state.dev.totalDamageDealt > beforeQ);

    // R -> W delayed root
    state.player.hp = Math.floor(state.player.maxHp * 0.5);
    const hpBeforeW = state.player.hp;
    state.player.cdR = 0;
    tryCastAllyChampionSkill(state, 'R');
    tryCastAllyChampionSkill(state, 'W');
    assert.equal(state.player.hp, hpBeforeW);
    assert.equal(dummy.stunTimer ?? 0, 0, 'Mantra W does not stun instantly');
    updateAllyChampionCombat(state, 1.75);
    assert.equal(dummy.stunTimer, 1.5, 'Targets still tethered are stunned');

    // Normal E is strictly a self shield.
    tryCastAllyChampionSkill(state, 'E');
    assert.equal(state.yone.shield, Math.round(state.player.maxHp * .10));
    assert.equal(state.yone.shieldTimer, 2.25);
    assert.equal(state.allyChampion.moveBoostTimer, 0);
    assert.equal(state.player.hp, hpBeforeW);
  });
});

test('Shen Q crosses only targets on the blade path, and bonus damage is per target', () => withDevEngine((engine,s) => {
  selectDevUnit(s,'shen');
  const p=s.player, dummy=s.enemies[0];
  const bladeY = p.y + p.h / 2;
  const a={...dummy,uid:20,isDummy:false,bot:undefined,x:p.x+48,y:p.y,hp:1000,maxHp:1000};
  const b={...a,uid:21,x:p.x+55,y:p.y-120};
  s.enemies=[a,b];
  p.facing=1;
  s.allyChampion.shenBlade={x:p.x+155,y:bladeY,hits:new Set()};
  const hp=a.hp;
  engine.triggerSkillFromUi('Q');
  assert.equal(p.resource.current,65);
  assert.equal(s.allyChampion.shenEmpowerStacks,3);
  assert.equal(s.yone.shieldTimer,2);
  assert.equal(s.allyChampion.shenPassiveCd,10);
  assert.equal(a.hp,hp,'pull itself does not make the old area damage');
  s.time += .23;
  updateAllyChampionCombat(s,.23);
  assert.equal(a.shenQSlowUntil,s.time+.25);
  assert.equal(b.shenQSlowUntil,undefined);
  const ap = computeChampionStats(s.save.level,'shen',s.save.ioniaGear).magicPower;
  s.enemies=[a];
  tryBasicAttackAllyChampion(s);
  assert.equal(s.allyChampion.shenEmpowerStacks,2);
  const lastHit = () => s.dev.damageLogs.find((x:any)=>x.sourceName.includes('Q Kiếm Hồn'));
  assert.equal(lastHit().rawDamage, Math.round(65 + ap*.30));
  assert.equal(p.resource.current,75);
  b.y=p.y;
  p.basicAttackCooldown=0;
  s.enemies=[b];
  tryBasicAttackAllyChampion(s);
  assert.equal(lastHit().rawDamage, Math.round(40 + ap*.20));
}));

test('Shen W only blocks basic attacks in the blade zone, and E taunts without knocking up', () => withDevEngine((_engine,s) => {
  selectDevUnit(s,'shen');
  const p=s.player,e=s.enemies[0];
  Object.assign(e,{isDummy:false,x:p.x+22,y:p.y,hp:1000});
  tryCastAllyChampionSkill(s,'W');
  assert.equal(s.allyChampion.shenDomeTimer,1.75);
  assert.equal(damagePlayer(s,150,'basic','Thử'),0);
  assert.ok((damagePlayer(s,300,'skill','Thử') ?? 0) > 0);
  p.invulnTimer=0;
  const before = p.resource.current;
  tryCastAllyChampionSkill(s,'E');
  assert.ok(p.dashingTimer > 0);
  updateAllyChampionCombat(s,1/60);
  assert.equal(e.shenTauntedUntil,s.time+1.5);
  assert.equal(e.airborneTimer,0);
  assert.equal(p.resource.current,before-40+10);
  const ap = computeChampionStats(s.save.level,'shen',s.save.ioniaGear).magicPower;
  const hit = s.dev.damageLogs.find((x:any)=>x.sourceName.includes('E Vô Ảnh Bộ'));
  assert.equal(hit.rawDamage,Math.round(shenEDamage(p.maxHp,ap)));
  assert.ok(s.floatingTexts.some((x:any)=>x.color === '#5ab9ff'), 'player E displays magic damage');
}));

test('Shen E real dash only applies Shen damage and taunt, never Yasuo mark or cooldown', () => withDevEngine((engine,s) => {
  engine.selectDevUnit('shen');
  const p=s.player,e=s.enemies[0];
  s.dev.panelOpen=false;s.dev.enemyAiActive=false;s.dev.noCooldown=false;
  p.facing=1;
  Object.assign(e,{kind:'wasteland_stalker',isDummy:false,bot:undefined,x:p.x+65,y:p.y,hp:1000,maxHp:1000,onGround:true,markedByETimer:0});
  s.enemies=[e];s.dev.damageLogs=[];
  const random=Math.random;Math.random=()=>.99;
  try {
    engine.triggerSkillFromUi('E');
    const cooldown=p.cdE;
    assert.ok(p.dashingTimer>0);
    for(let i=0;i<12;i++)engine.update(1/60);
    assert.equal(e.markedByETimer,0,'Shen does not create Yasuo E mark');
    assert.ok(e.shenTauntedUntil>s.time,'Shen still taunts');
    assert.equal(s.dev.damageLogs.filter((x:any)=>x.sourceName.includes('E Vô Ảnh Bộ')).length,1);
    assert.equal(s.dev.damageLogs.filter((x:any)=>x.sourceName.includes('E Lướt')).length,0,'no bonus Yasuo hit');
    assert.ok(p.cdE>=cooldown-.25,'no Yasuo cooldown reduction');
  }finally{Math.random=random;}
}));

test('Shen E magic scales by 15% AP for player and bot', () => withDevEngine((engine,s) => {
  assert.equal(Math.round(shenEDamage(2240,100)),189);
  assert.equal(shenEDamage(1000,100)-shenEDamage(1000,0),15);
  engine.selectDevUnit('shen_bot');
  s.dev.panelOpen=false;
  const e=s.enemies[0],p=s.player;
  Object.assign(e,{x:p.x-90,y:p.y,onGround:true,maxHp:2240,magicPower:100});
  p.invulnTimer=0;
  const visual=createInitialAllyChampionState();
  visual.actionKind='e';
  visual.actionTimer=.1;
  visual.actionDuration=1;
  e.bot.ionian={visual,cast:{move:'e',spent:false,facing:1,mantra:false},marked:0,tether:0};
  updateIonianBot(s,e,e.bot,'shen',.01);
  const log=s.dev.damageLogs.find((x:any)=>x.sourceName.includes('· E'));
  assert.equal(log.rawDamage,189);
  assert.match(log.note,/Sau kháng phép/);
  assert.equal(s.shenTaunt.uid,e.uid);
}));

test('Shen taunt forces an ordinary monster to turn and basic attack', () => withDevEngine((_engine,s) => {
  selectDevUnit(s,'shen');
  const p=s.player;
  const e=s.enemies[0];
  Object.assign(e,{kind:'wasteland_stalker',isDummy:false,bot:undefined,x:p.x+28,y:p.y,hp:1000,
    onGround:true,facing:1,aiState:'patrol',attackCooldown:0});
  Object.assign(s.dev,{enemyAiActive:true,panelOpen:false});
  tryCastAllyChampionSkill(s,'E');
  updateAllyChampionCombat(s,1/60);
  assert.equal(e.shenTauntedUntil,s.time+1.5);
  updateEnemies(s,1/60);
  assert.equal(e.facing,-1);
  assert.equal(e.aiState,'recover');
  assert.ok(e.attackCooldown>0);
}));

test('Shen R prefers allied support and teleports after a real channel', () => withDevEngine((_engine,s) => {
  selectDevUnit(s,'shen');
  const p=s.player;
  s.dev.noCooldown = false;
  const x = p.x;
  const enemy=s.enemies[0];
  const allies=createBridgeAllies(x,p.y+p.h,s.time);
  allies.karma.hp=Math.round(allies.karma.maxHp*.25);
  allies.karma.x=x+325;
  allies.karma.y=p.y;
  s.bridgeAssist={opened:true,allies,enemy};
  const hp=enemy.hp;
  tryCastAllyChampionSkill(s,'R');
  assert.ok(p.cdR>0);
  assert.equal(p.x,x);
  const ap = computeChampionStats(s.save.level,'shen',s.save.ioniaGear).magicPower;
  assert.equal(allies.karma.barrier?.amount,shenRShield(allies.karma,ap));
  assert.equal(shenRShield({hp:500,maxHp:2000},100),735);
  assert.equal(playerSkillChannel(s)?.skill,'R Shen');
  s.time+=2.99;
  updateAllyChampionCombat(s,2.99);
  assert.equal(p.x,x);
  s.time+=.01;
  updateAllyChampionCombat(s,.01);
  assert.ok(Math.abs(p.x-allies.karma.x)<65);
  assert.equal(enemy.hp,hp);
  assert.equal(s.allyChampion.shenR,undefined);
}));

test('Shen solo R rechecks a safe landing and heals only on successful arrival', () => withDevEngine((_engine,s)=>{
  selectDevUnit(s,'shen');
  const p=s.player;
  s.dev.noCooldown=false;
  const floor=REGIONS.ionia_village.groundY;
  s.save.currentRegion='ionia_village';
  Object.assign(p,{x:390,y:floor-p.h,vx:0,vy:0,onGround:true,hp:1000,maxHp:2000});
  const threat={...s.enemies[0],isDummy:false,dead:false,hp:1000,x:p.x+60,y:p.y};
  s.enemies=[threat];
  const from=p.x;
  assert.ok(findShenSoloLandingFor(s,p,0));
  tryCastAllyChampionSkill(s,'R');
  assert.ok(s.allyChampion.shenR?.soloRoll !== undefined);
  assert.equal(p.hp,1000);
  assert.equal(s.yone.shield,0);
  assert.equal(p.x,from);
  s.time+=3;
  p.vy=560;
  updateAllyChampionCombat(s,3);
  assert.ok(Math.abs(p.x-from)>660,'whole-map self R exceeds its old range');
  assert.equal(p.hp,1150);
  assert.equal(s.yone.shield,100);
  assert.equal(p.vy,0);
  assert.equal(p.onGround,true);
  assert.ok(Math.abs(p.x-threat.x)>250);
  assert.ok(p.cdR>0);
}));

test('Shen solo R aborts without a free heal or cooldown when enemies occupy every landing', () => withDevEngine((_engine,s)=>{
  selectDevUnit(s,'shen');
  const p=s.player,seed=s.enemies[0];
  s.dev.noCooldown=false;
  const floor=REGIONS.ionia_village.groundY;
  s.save.currentRegion='ionia_village';
  Object.assign(p,{x:640,y:floor-p.h,hp:1000,maxHp:2000});
  s.enemies=[];
  tryCastAllyChampionSkill(s,'R');
  assert.ok(p.cdR>0);
  s.enemies=REGIONS.ionia_village.platforms.flatMap(platform=>Array.from({length:Math.ceil(platform.w/60)+1},(_,i)=>({...seed,isDummy:false,dead:false,hp:100,x:platform.x+i*60,y:platform.y-p.h})));
  s.time+=3;
  updateAllyChampionCombat(s,3);
  assert.equal(p.hp,1000);
  assert.equal(p.x,640);
  assert.equal(s.yone.shield,0);
  assert.equal(p.cdR,0);
  tryCastAllyChampionSkill(s,'R');
  assert.equal(s.allyChampion.shenR,undefined);
  assert.equal(p.cdR,0);
}));

test('Irelia kit: E marks target, Q resets CD on marked enemy, R fires four grouped marking blades', () => {
  withDevEngine((_engine, state) => {
    state.enemies = [];
    selectDevUnit(state, 'irelia');
    const dummy = state.enemies[0];
    assert.equal(dummy.isDummy, true);
    dummy.x = state.player.x + 150;
    dummy.y = state.player.y;
    state.player.facing = 1;

    tryCastAllyChampionSkill(state, 'E');
    assert.equal(dummy.ireliaMarkTimer ?? 0, 0);
    state.player.facing = -1;
    tryCastAllyChampionSkill(state, 'E');
    state.player.facing = 1;
    updateAllyChampionCombat(state, .10);
    assert.ok(dummy.ireliaMarkTimer > 0, 'Irelia E should mark enemy');
    assert.equal(dummy.stunTimer, 1, 'Irelia E should stun enemy');

    state.player.hp = Math.floor(state.player.maxHp * 0.6);
    const hpBeforeQ = state.player.hp;
    tryCastAllyChampionSkill(state, 'Q');
    assert.equal(state.player.cdQ, 0, 'Irelia Q should reset CD when hitting marked target');
    assert.equal(state.player.hp, hpBeforeQ, 'A marked dummy never grants a kill heal');

    assert.equal(state.player.facing, -1, 'Irelia turns back toward the Q target');

    // Place the dummy ahead of the new facing direction before checking R.
    state.projectiles = [];
    dummy.ireliaMarkTimer = 0;
    dummy.x = state.player.x + 120 * state.player.facing;
    tryCastAllyChampionSkill(state, 'R');
    assert.equal(state.projectiles.length, 0);
    updateAllyChampionCombat(state, .119);
    assert.equal(state.projectiles.length, 0);
    updateAllyChampionCombat(state, .001);
    assert.deepEqual(state.projectiles.map((blade:any)=>blade.ireliaRBladeId),[0,1,2,3]);
    assert.equal(new Set(state.projectiles.map((blade:any)=>blade.vx)).size,1);
    assert.ok(state.projectiles.every((blade:any)=>blade.vy===0 && !blade.piercing && blade.markOnHit));
    for (let i = 0; i < 20; i++) updateProjectiles(state, 1 / 60);
    assert.ok(dummy.ireliaMarkTimer > 0, 'Irelia R blades should mark enemy on hit');
  });
});

test('Karma exposes all 6 transparent spritesheets with valid non-empty crop frames', async () => {
  const { KARMA_FRAMES, KARMA_SHEETS, getKarmaFrameIndex, getKarmaJumpProgressFromVy } = await import('../src/game/systems/ioniaAlliesRenderer');
  const expectedCounts = { idle: 6, move: 6, jump: 6, attack: 6, skill: 6, hit: 6 } as const;
  assert.equal(KARMA_SHEETS.idle.src, '/assets/aistudio/karma_idle_spritesheet_transparent_00ab8da4.webp');
  assert.equal(KARMA_SHEETS.attack.src, '/assets/aistudio/karma_attack_spritesheet_transparent_4bb017da.webp');
  assert.equal(KARMA_SHEETS.skill.src, '/assets/aistudio/karma_skill_spritesheet_transparent_5ab1dbeb.webp');
  assert.equal(KARMA_SHEETS.hit.src, '/assets/aistudio/karma_hit_spritesheet_transparent_cabf2e9b.webp');
  for (const kind of ['idle', 'move', 'jump', 'attack', 'skill', 'hit'] as const) {
    assert.ok(KARMA_SHEETS[kind].src.startsWith('/assets/aistudio/karma_'));
    const frames = KARMA_FRAMES[kind];
    assert.equal(frames.length, expectedCounts[kind], `expected ${expectedCounts[kind]} frames for karma ${kind}`);
    for (const f of frames) {
      assert.ok(f.sw > 180 && f.footY > 360 && f.anchorX > 60 && f.anchorX < f.sw);
    }
    assert.equal(getKarmaFrameIndex(kind, 0, 0), 0);
    assert.equal(getKarmaFrameIndex(kind, 0, 0.99), expectedCounts[kind] - 1);
    assert.ok(getKarmaFrameIndex(kind, 0.5) >= 0 && getKarmaFrameIndex(kind, 0.5) < expectedCounts[kind]);
  }
  assert.equal(getKarmaFrameIndex('jump', 0, getKarmaJumpProgressFromVy(-500)), 1);
  assert.equal(getKarmaFrameIndex('jump', 0, getKarmaJumpProgressFromVy(0)), 2);
  assert.equal(getKarmaFrameIndex('jump', 0, getKarmaJumpProgressFromVy(240)), 3);
  assert.equal(getKarmaFrameIndex('jump', 0, getKarmaJumpProgressFromVy(500)), 4);
});

test('Karma preview and basic use the same target; moving target is hit without swapping to a blocker', () => {
  withDevEngine((_engine, state) => {
    selectDevUnit(state, 'karma');
    const target = state.enemies[0];
    target.x = state.player.x + 210;
    target.y = state.player.y;
    state.player.facing = 1;
    const other = { ...target, uid: target.uid + 1, x: state.player.x + 510 };
    state.enemies = [other, target];
    assert.equal(selectRangedBasicTarget('karma', state.player, state.enemies), target);
    tryBasicAttackAllyChampion(state);
    assert.deepEqual(state.projectiles[0].homing.target, { kind: 'enemy', uid: target.uid });
    other.x = state.player.x + 60;
    target.y -= 58;
    const initialVy = state.projectiles[0].vy;
    updateProjectiles(state, 1 / 60);
    assert.ok(state.projectiles[0].vy < initialVy);
    const hp = other.hp;
    const dummyHp = other.dummyHealth?.hp;
    // Copies of the test dummy must not share damage state.
    if (other.dummyHealth) other.dummyHealth = { ...other.dummyHealth };
    for (let i = 0; i < 36; i++) updateProjectiles(state, 1 / 60);
    assert.ok(state.dev.totalDamageDealt > 0);
    assert.equal(other.hp, hp);
    assert.equal(other.dummyHealth?.hp, dummyHp);

    state.player.basicAttackCooldown = 0;
    tryBasicAttackAllyChampion(state);
    assert.equal(state.projectiles[0].homing.target.uid, other.uid);
    other.dead = true;
    updateProjectiles(state, 1 / 60);
    assert.equal(state.projectiles.length, 0, 'A locked shot disappears if its target dies');
  });
});

test('Karma automatically targets behind her, but does not fire with no target in range', () => {
  withDevEngine((_engine, state) => {
    selectDevUnit(state, 'karma');
    state.player.facing = 1;
    const target = state.enemies[0];
    target.x = state.player.x - 180;
    target.y = state.player.y;
    assert.equal(selectRangedBasicTarget('karma', state.player, state.enemies), target);
    tryBasicAttackAllyChampion(state);
    assert.equal(state.projectiles[0].homing.target.uid, target.uid);
    assert.ok(state.projectiles[0].vx < 0);
    state.projectiles = [];
    state.player.basicAttackCooldown = 0;
    target.x = state.player.x + 800;
    tryBasicAttackAllyChampion(state);
    assert.equal(state.projectiles.length, 0);
  });
});

test('Azir default volley tracks the player and is still blocked by Wind Wall', () => {
  withDevEngine((_engine, state) => {
    selectDevUnit(state, 'yasuo');
    state.projectiles.length = 0;
    spawnEnemyFromTemplate(state, -1, 'boss_azir', state.player.x + 190, state.player.y + state.player.h, 58, 1000);
    const azir = state.enemies.find((enemy: any) => enemy.kind === 'boss_azir');
    azir.facing = -1;
    executeEnemyAttack(state, azir);
    assert.equal(state.projectiles.length, 3);
    assert.ok(state.projectiles.every((shot: any) => shot.homing?.target.kind === 'player'));
    const x = state.projectiles[0].x;
    state.windWalls.push({ x: x - 32, y: state.player.y - 150, w: 36, h: 350, life: 2 });
    updateProjectiles(state, 1 / 60);
    assert.equal(state.projectiles.length, 0);
  });
});

test('Backquote cycles Karma targets, ignores repeat, and the selected target wins over distance', () => {
  withDevEngine((engine, state) => {
    selectDevUnit(state, 'karma');
    state.dev.panelOpen = false;
    const a = state.enemies[0];
    a.x = state.player.x + 110;
    a.y = state.player.y;
    const b = { ...a, uid: a.uid + 1, x: state.player.x - 190 };
    const c = { ...a, uid: a.uid + 2, x: state.player.x + 280 };
    state.enemies = [c, b, a];
    const tab = (repeat = false) => {
      let prevented = false;
      engine.handleKeyDown({ code: 'Backquote', repeat, preventDefault: () => { prevented = true; } });
      assert.equal(prevented, true);
    };
    tab();
    assert.equal(state.rangedBasicTargetUid, b.uid);
    tab(true);
    assert.equal(state.rangedBasicTargetUid, b.uid);
    tryBasicAttackAllyChampion(state);
    const shot = state.projectiles[0];
    assert.equal(shot.homing.target.uid, b.uid);
    assert.equal(engine.cycleBasicTarget(), c.uid, 'mobile action runs the same cycle');
    assert.equal(state.rangedBasicTargetUid, c.uid);
    tab();
    assert.equal(state.rangedBasicTargetUid, a.uid);
    assert.equal(shot.homing.target.uid, b.uid, 'Changing the target must not redirect a shot already fired');
    a.dead = true;
    assert.equal(selectRangedBasicTarget('karma', state.player, state.enemies, a.uid), b);
  });
});

test('Karma Q aims once and W tethers then stuns the locked target; empty W keeps Mantra', () => {
  withDevEngine((_engine, state) => {
    selectDevUnit(state, 'karma');
    const a = state.enemies[0];
    a.x = state.player.x + 100;
    a.y = state.player.y;
    const b = { ...a, uid: a.uid + 1, x: state.player.x - 210 };
    state.enemies = [a, b];
    state.rangedBasicTargetUid = b.uid;
    state.player.facing = 1;
    tryCastAllyChampionSkill(state, 'Q');
    const q = state.projectiles[0];
    assert.equal(q.homing, undefined);
    assert.equal(q.lockedTargetOnly, false);
    assert.ok(q.vx < 0);
    const {vx, vy} = q;
    const originalY = b.y;
    b.y -= 180;
    updateProjectiles(state, 1 / 60);
    assert.deepEqual([q.vx, q.vy], [vx, vy], 'moving the aim target cannot steer Q');
    b.y = originalY;
    assert.ok(state.projectiles[0].splashRadius > 0);
    state.player.facing = 1;
    tryCastAllyChampionSkill(state, 'W');
    assert.equal(state.allyChampion.karmaWTether.uid, b.uid);
    assert.equal(b.stunTimer ?? 0, 0);
    updateAllyChampionCombat(state, 1.74);
    assert.equal(b.stunTimer ?? 0, 0, 'stun does not trigger before the full link duration');
    updateAllyChampionCombat(state, 0.01);
    assert.equal(b.stunTimer, .75);
    assert.equal(a.stunTimer ?? 0, 0);
    assert.equal(state.allyChampion.karmaWTether, null);

    state.enemies = [];
    state.player.cdQ = state.player.cdW = 0;
    tryCastAllyChampionSkill(state, 'R');
    tryCastAllyChampionSkill(state, 'W');
    assert.equal(state.allyChampion.karmaMantra, true);
    assert.equal(state.player.cdQ, 0);
    assert.equal(state.player.cdW, 0);
  });
});


test('Karma casts render clean poses rather than the blast embedded in the skill sheet', () => {
  assert.equal(resolveKarmaPose('skill', 0), 'skill');
  assert.equal(resolveKarmaPose('skill', 5), 'skill');
  for (let i = 1; i <= 4; i++) assert.equal(resolveKarmaPose('skill', i), 'attack');
  assert.equal(resolveKarmaPose('attack', 3), 'attack');
  assert.ok(KARMA_ATTACK_FRAMES[2].sw < 320 && KARMA_ATTACK_FRAMES[3].sw < 320);
});

test('Karma Tụ Hỏa refunds 0.75s once for normal Q splash and once for normal W', () => {
  withDevEngine((_engine, state) => {
    selectDevUnit(state, 'karma');
    const target = state.enemies[0];
    target.x = state.player.x + 160;
    target.y = state.player.y;
    const nearby = {
      ...target, uid: target.uid + 1, x: target.x + 12, dummyHealth: { ...target.dummyHealth },
    };
    state.enemies = [target, nearby];
    state.player.cdR = 10;
    const before = state.dev.totalDamageDealt;
    tryCastAllyChampionSkill(state, 'Q');
    assert.equal(state.player.cdR, 10, 'Q does not refund on cast');
    for (let i = 0; i < 40; i++) updateProjectiles(state, 1 / 60);
    assert.ok(state.dev.totalDamageDealt > before);
    assert.ok(nearby.hitFlashTimer > 0, 'Q also hit the splash victim');
    assert.equal(state.player.cdR, 9.25, 'Two hits still give only one refund');
    tryCastAllyChampionSkill(state, 'W');
    assert.equal(state.player.cdR, 9.25, 'W does not refund on link start');
    updateAllyChampionCombat(state, .45);
    assert.equal(state.player.cdR, 8.5, 'first W tick refunds once');
    updateAllyChampionCombat(state, 1.30);
    assert.equal(state.player.cdR, 8.5, 'later ticks and burst do not refund again');

    state.player.cdR = 0.25;
    state.player.cdW = 0;
    tryCastAllyChampionSkill(state, 'W');
    updateAllyChampionCombat(state, .45);
    assert.equal(state.player.cdR, 0, 'Refund cannot make the cooldown negative');
  });
});

test('Karma Tụ Hỏa excludes Mantra Q/W, basic attacks, E and missed projectiles', () => {
  withDevEngine((_engine, state) => {
    selectDevUnit(state, 'karma');
    const target = state.enemies[0];
    target.hp = target.maxHp = 10_000;
    target.x = state.player.x + 145;
    target.y = state.player.y;
    const stepShots = () => { for (let i = 0; i < 45; i++) updateProjectiles(state, 1 / 60); };

    tryCastAllyChampionSkill(state, 'R');
    tryCastAllyChampionSkill(state, 'Q');
    stepShots();
    assert.equal(state.player.cdR, 10, 'Mantra Q does not refund');
    state.player.cdR = 0;
    tryCastAllyChampionSkill(state, 'R');
    tryCastAllyChampionSkill(state, 'W');
    assert.equal(state.player.cdR, 10, 'Mantra W does not refund');
    tryBasicAttackAllyChampion(state);
    stepShots();
    tryCastAllyChampionSkill(state, 'E');
    assert.equal(state.player.cdR, 10, 'Basic attacks and E do not refund');
    state.player.cdQ = 0;
    tryCastAllyChampionSkill(state, 'Q');
    target.dead = true;
    stepShots();
    assert.equal(state.player.cdR, 10, 'A shot lost before impact does not refund');
  });
});

test('Karma Mantra Q leaves a fixed blast that resolves at 0.75s, not on the moving target', () => {
  withDevEngine((_engine, state) => {
    selectDevUnit(state, 'karma');
    const target = state.enemies[0];
    target.x = state.player.x + 165;
    target.y = state.player.y;
    tryCastAllyChampionSkill(state, 'R');
    tryCastAllyChampionSkill(state, 'Q');
    assert.ok(!state.karmaBlasts?.length, 'No blast until impact');
    for (let i = 0; i < 40 && !state.karmaBlasts?.length; i++) updateProjectiles(state, 1 / 60);
    const blast = state.karmaBlasts?.[0];
    assert.ok(blast);
    assert.equal(blast.remaining, 0.75);
    const inside = {
      ...target, uid: target.uid + 1, x: blast.x - target.w / 2, hitFlashTimer: 0,
      dead: false, hp: target.maxHp, bot: undefined,
    };
    state.enemies.push(inside);
    target.x = blast.x + blast.radius + 50;
    target.hitFlashTimer = 0;
    const before = state.dev.totalDamageDealt;
    updateProjectiles(state, 0.74);
    assert.equal(state.dev.totalDamageDealt, before);
    updateProjectiles(state, 0.01);
    assert.ok(state.dev.totalDamageDealt > before);
    assert.ok(inside.hitFlashTimer > 0);
    assert.equal(target.hitFlashTimer, 0, 'The original target dodges by walking out');
    const after = state.dev.totalDamageDealt;
    updateProjectiles(state, 1);
    assert.equal(state.dev.totalDamageDealt, after, 'The ground blast only hits once');
    assert.equal(state.player.cdR, 10, 'Mantra damage never refunds R');
  });
});

test('Karma W uses three small damage ticks and then a larger, conditional burst', () => {
  withDevEngine((_engine, state) => {
    selectDevUnit(state, 'karma');
    const target = state.enemies[0];
    target.x = state.player.x + 150;
    target.y = state.player.y;
    const before = state.dev.totalDamageDealt;
    tryCastAllyChampionSkill(state, 'W');
    const power = state.allyChampion.karmaWTether.magicPower;
    assert.equal(state.dev.totalDamageDealt, before, 'no damage on cast');
    updateAllyChampionCombat(state, .44);
    assert.equal(state.dev.totalDamageDealt, before);
    updateAllyChampionCombat(state, .01);
    const first = state.dev.totalDamageDealt - before;
    assert.ok(first > 0);
    updateAllyChampionCombat(state, .90);
    assert.equal(state.dev.totalDamageDealt - before, 3 * first);
    updateAllyChampionCombat(state, .399);
    assert.equal(target.stunTimer ?? 0, 0);
    updateAllyChampionCombat(state, .001);
    assert.equal(target.stunTimer, .75);
    assert.ok(state.dev.totalDamageDealt - before - 3 * first > first);
    const damage = state.dev.damageLogs.filter((entry: any) => entry.sourceName.includes('W Chuyên Tâm'));
    assert.equal(damage.length, 4);
    assert.ok(damage.some((entry: any) => entry.sourceName.includes('· Nổ') && entry.rawDamage === Math.round(power * .55)));
    assert.ok(damage.filter((entry: any) => entry.sourceName.includes('· Dây')).every((entry: any) => entry.rawDamage === Math.round(power * .10)));
  });
});

test('Karma W follows within range and a broken link cannot reattach or stun', () => {
  withDevEngine((_engine, state) => {
    selectDevUnit(state, 'karma');
    const target = state.enemies[0];
    target.x = state.player.x + 150;
    target.y = state.player.y;
    tryCastAllyChampionSkill(state, 'W');
    assert.ok(state.allyChampion.karmaWTether);
    target.x += 150;
    state.player.x += 70;
    updateAllyChampionCombat(state, .5);
    assert.equal(state.allyChampion.beamEffect.x1, state.player.x + state.player.w / 2);
    assert.equal(state.allyChampion.beamEffect.x2, target.x + target.w / 2);
    assert.equal(target.stunTimer ?? 0, 0);
    const beforeBreak = state.dev.totalDamageDealt;
    target.x = state.player.x + 550;
    updateAllyChampionCombat(state, .01);
    assert.equal(state.allyChampion.karmaWTether, null);
    assert.equal(state.allyChampion.beamEffect, null);
    target.x = state.player.x + 120;
    updateAllyChampionCombat(state, 2);
    assert.equal(target.stunTimer ?? 0, 0);
    assert.equal(state.dev.totalDamageDealt, beforeBreak, 'no more ticks or burst once the tether has broken');
    assert.equal(state.allyChampion.karmaWTether, null);
    assert.ok(state.player.cdW > 0);
  });
});

test('Karma Q/W/E explain both base and Mantra behavior', () => {
  const [q, w, e, r] = ALLY_CHAMPION_SKILLS.karma.skills;
  for (const skill of [q, w, e]) {
    assert.ok(skill.detail && skill.mantraDetail);
    assert.notEqual(skill.detail, skill.mantraDetail);
  }
  assert.match(q.mantraDetail!, /0,75 giây/);
  assert.match(w.mantraDetail!, /1,75 giây/);
  assert.match(e.mantraDetail!, /15% máu tối đa/);
  assert.equal(r.mantraDetail, undefined);
});

test('an enemy stun shows the League icon and a digits-only tenths countdown until expiry', () => {
  withDevEngine((_engine, state) => {
    window.matchMedia = () => ({ matches: false }) as MediaQueryList;
    const target = state.enemies[0];
    target.x = state.player.x + 140;
    target.y = state.player.y;
    const render = () => renderToStaticMarkup(createElement(GameHud, {
      hud: buildHudSnapshot(state),
    } as ComponentProps<typeof GameHud>));
    target.stunTimer = 1.5; target.stunMaxDuration=1.5;
    assert.match(render(),/lol-stun\.png[\s\S]*?data-status-clock=""/);
    assert.equal(buildHudSnapshot(state).activeBoss?.stunRemaining, 1.5);
    assert.match(render(), /lol-stun\.png[\s\S]*?data-status-countdown=""[^>]*>1,5<\/span>/);
    target.stunTimer = 1.28;
    assert.match(render(), /lol-stun\.png[\s\S]*?data-status-countdown=""[^>]*>1,3<\/span>/);
    target.stunTimer = .003;
    assert.match(render(), /lol-stun\.png[\s\S]*?data-status-countdown=""[^>]*>0,1<\/span>/);
    target.stunTimer = 0;
    target.airborneTimer = .3;
    assert.doesNotMatch(render(), /lol-stun\.png/);
  });
});

test('Karma R+W pulses three times on each linked target then bursts, without heal or reattachment', () => {
  withDevEngine((_engine, state) => {
    selectDevUnit(state, 'karma');
    const a = state.enemies[0];
    a.x = state.player.x + 110;
    a.y = state.player.y;
    const b = { ...a, uid: a.uid + 1, x: state.player.x - 145 };
    const escaped = { ...a, uid: a.uid + 2, x: state.player.x + 225 };
    const outside = { ...a, uid: a.uid + 3, x: state.player.x + 600 };
    state.enemies = [a, b, escaped, outside];
    state.player.hp = 300;
    const damageBefore = state.dev.totalDamageDealt;
    tryCastAllyChampionSkill(state, 'R');
    tryCastAllyChampionSkill(state, 'W');
    assert.deepEqual(state.allyChampion.karmaMantraTether.uids, [a.uid, b.uid, escaped.uid]);
    const power = state.allyChampion.karmaMantraTether.magicPower;
    escaped.x = state.player.x + 410;
    const logs = () => state.dev.damageLogs.filter((entry: {sourceName: string}) => entry.sourceName.includes('W Chuyên Tâm (Mantra)'));
    updateAllyChampionCombat(state, .449);
    assert.equal(state.dev.totalDamageDealt, damageBefore, 'no front-loaded damage');
    for (const [dt, count] of [[.001, 2], [.45, 4], [.45, 6]]) {
      updateAllyChampionCombat(state, dt);
      assert.equal(logs().length, count);
    }
    updateAllyChampionCombat(state, .399);
    assert.equal(a.stunTimer ?? 0, 0);
    assert.equal(b.stunTimer ?? 0, 0);
    assert.equal(logs().length, 6, 'only pulses before expiry');
    assert.ok(state.dev.totalDamageDealt > damageBefore);
    escaped.x = state.player.x + 220;
    outside.x = state.player.x + 110;
    updateAllyChampionCombat(state, .001);
    assert.equal(a.stunTimer ?? 0, 1.5);
    assert.equal(b.stunTimer ?? 0, 1.5);
    assert.equal(escaped.stunTimer ?? 0, 0);
    assert.equal(outside.stunTimer ?? 0, 0);
    assert.equal(state.player.hp, 300);
    assert.ok(state.dev.totalDamageDealt > damageBefore);
    const pulses = logs().filter((entry: {sourceName: string}) => entry.sourceName.endsWith('· Dây)'));
    const bursts = logs().filter((entry: {sourceName: string}) => entry.sourceName.endsWith('· Nổ)'));
    assert.equal(pulses.length, 6);
    assert.equal(bursts.length, 2);
    for (const entry of pulses) assert.equal(entry.rawDamage, Math.round(power * .12));
    for (const entry of bursts) assert.equal(entry.rawDamage, Math.round(power * .69));
    assert.equal(state.player.cdR, 10);
  });
});

test('Karma R+E shields and heals living allies up to max HP without damaging opponents', () => {
  withDevEngine((_engine, state) => {
    selectDevUnit(state, 'karma');
    const p = state.player;
    const allies = createBridgeAllies(p.x, p.y + p.h, state.time);
    allies.irelia.x = p.x + 70;
    allies.shen.x = p.x - 130;
    allies.karma.x = p.x + 450;
    allies.irelia.hp = 515;
    allies.shen.hp = 600;
    allies.karma.hp = 500;
    p.hp = p.maxHp - 200;
    state.bridgeAssist = { opened: true, allies };
    state.enemies[0].x = p.x + 65;
    state.enemies[0].y = p.y;
    const damageBefore = state.dev.totalDamageDealt;
    tryCastAllyChampionSkill(state, 'R');
    tryCastAllyChampionSkill(state, 'E');
    assert.equal(state.allyChampion.moveBoostTimer, 0, 'Mantra E does not speed up player Karma');
    assert.equal(state.yone.shield, Math.round(p.maxHp * 0.15));
    assert.equal(p.hp, p.maxHp - 200 + Math.round(p.maxHp * .06));
    assert.equal(allies.irelia.hp, 520);
    assert.equal(allies.shen.hp, 641);
    assert.equal(allies.karma.hp, 500);
    assert.equal(allies.irelia.barrier?.amount, 78);
    assert.equal(allies.shen.barrier?.amount, 102);
    assert.equal(allies.karma.barrier, undefined);
    assert.equal(state.dev.totalDamageDealt, damageBefore);
    assert.equal(state.yone.shieldTimer, 2.25);
    assert.equal(allies.irelia.barrier?.expiresAt, state.time + 2.25);
    assert.equal(damageBridgeAlly(state, 'irelia', 100), 22);
    assert.equal(allies.irelia.hp, 498);
    state.time += 2.26;
    assert.equal(damageBridgeAlly(state, 'shen', 100), 100);
    assert.equal(allies.shen.hp, 541);

    p.cdE = p.cdR = 0;
    allies.irelia.hp = 0;
    allies.irelia.defeated = true;
    tryCastAllyChampionSkill(state, 'R');
    tryCastAllyChampionSkill(state, 'E');
    assert.equal(allies.irelia.hp, 0);
  });
});

test('Karma stores one Mantra without running R cooldown until a valid empowered cast or expiry', () => {
  withDevEngine((engine, state) => {
    selectDevUnit(state, 'karma');
    state.enemies = [];
    engine.triggerSkillFromUi('R');
    assert.equal(buildHudSnapshot(state).allyChampion?.karmaMantra, true);
    assert.equal(state.player.cdR, 0);
    updateAllyChampionCombat(state, 6);
    assert.equal(state.allyChampion.actionKind, 'none');

    engine.triggerSkillFromUi('R');
    engine.triggerSkillFromUi('W');
    assert.equal(state.allyChampion.actionKind, 'none', 'No second R cast or empty W cast');
    assert.equal(state.allyChampion.karmaMantra, true);
    assert.equal(state.allyChampion.karmaMantraTimer, 1);
    assert.equal(state.player.cdR, 0);

    engine.triggerSkillFromUi('E');
    assert.equal(buildHudSnapshot(state).allyChampion?.karmaMantra, false);
    assert.equal(state.player.cdR, 10);
    engine.triggerSkillFromUi('R');
    assert.equal(state.allyChampion.karmaMantra, false, 'R is cooling down normally');
  });
});

test('Karma loses Mantra after seven seconds and starts the normal cooldown without a cast', () => {
  withDevEngine((engine, state) => {
    selectDevUnit(state, 'karma');
    engine.triggerSkillFromUi('R');
    assert.equal(buildHudSnapshot(state).allyChampion?.karmaMantraTimer, 7);
    updateAllyChampionCombat(state, 6.5);
    assert.equal(state.allyChampion.karmaMantraTimer, .5);
    assert.equal(state.player.cdR, 0);
    updateAllyChampionCombat(state, .5);
    assert.equal(buildHudSnapshot(state).allyChampion?.karmaMantraTimer, 0);
    assert.equal(state.allyChampion.karmaMantra, false);
    assert.equal(state.player.cdR, 10);
    engine.triggerSkillFromUi('E');
    assert.equal(state.allyChampion.moveBoostTimer, 0, 'post-expiry E is not empowered');
    engine.triggerSkillFromUi('R');
    assert.equal(state.allyChampion.karmaMantra, false, 'cannot recast during normal cooldown');
  });
});

test('Dev no-cooldown cannot stack Mantra; consuming the charge opens R again', () => {
  withDevEngine((engine, state) => {
    selectDevUnit(state, 'karma');
    state.dev.noCooldown = true;
    engine.triggerSkillFromUi('R');
    updateAllyChampionCombat(state, 1);
    engine.triggerSkillFromUi('R');
    assert.equal(state.allyChampion.actionKind, 'none');
    assert.equal(state.allyChampion.karmaMantra, true);
    engine.triggerSkillFromUi('E');
    assert.equal(state.player.cdR, 0);
    engine.triggerSkillFromUi('R');
    assert.equal(state.allyChampion.actionKind, 'r');
    assert.equal(state.allyChampion.karmaMantra, true);
  });
});


test('Karma uses five official local icons and shows a disabled R on both HUD layouts', () => {
  const icons = [CHAMPION_PASSIVES.karma.icon, ...ALLY_CHAMPION_SKILLS.karma.skills.map(skill => skill.icon)];
  assert.deepEqual(icons, Object.values(KARMA_ICONS));
  for (const src of icons) {
    const png = readFileSync(new URL('../public' + src, import.meta.url));
    assert.equal(png.readUInt32BE(16), 64);
    assert.equal(png.readUInt32BE(20), 64);
  }

  withDevEngine((engine, state) => {
    selectDevUnit(state, 'karma');
    const renderHud = (touch: boolean) => {
      window.matchMedia = () => ({ matches: touch }) as MediaQueryList;
      return renderToStaticMarkup(createElement(GameHud, {
        hud: buildHudSnapshot(state),
      } as ComponentProps<typeof GameHud>));
    };
    const lock = /<button[^>]+disabled=""[^>]+(?:aria-label|title)="R đang khóa/;
    engine.triggerSkillFromUi('R');
    for (const touch of [false, true]) {
      const visible = renderHud(touch);
      assert.match(visible, /role="img" aria-label="Cường hóa sẵn sàng[^"]*"[^>]*>[\s\S]*?data-status-countdown=""[^>]*>7<\/span>/);
      assert.match(visible, lock);
      for (const path of icons) assert.ok(visible.includes(path));
    }
    engine.triggerSkillFromUi('E');
    for (const touch of [false, true]) {
      const visible = renderHud(touch);
      assert.doesNotMatch(visible, /Cường hóa sẵn sàng/);
      assert.doesNotMatch(visible, lock);
    }
  });
});

test('Shen uses five distinct icons and Dev renders portraits with a text fallback', () => {
  assert.deepEqual([CHAMPION_PASSIVES.shen.icon, ...ALLY_CHAMPION_SKILLS.shen.skills.map(s => s.icon)], Object.values(SHEN_ICONS));
  for (const src of Object.values(SHEN_ICONS)) {
    const png = readFileSync(new URL('../public' + src, import.meta.url));
    assert.equal(png.readUInt32BE(16), 64);
    assert.equal(png.readUInt32BE(20), 64);
  }
  withDevEngine((_engine, state) => {
    selectDevUnit(state, 'shen');
    const hud = buildHudSnapshot(state);
    const dev = renderToStaticMarkup(createElement(DevPanel, { hud } as ComponentProps<typeof DevPanel>));
    assert.match(dev, /aria-label="Tướng của bạn"/);
    assert.match(dev, /aria-label="Shen" aria-pressed="true"[^>]*><img/);
    assert.match(dev, /aria-label="Đối thủ"/);
    assert.match(dev, /aria-label="Bot Yasuo"[^>]*><img/);
    assert.match(dev, /aria-label="[^"]*Atakhan[^"]*"[^>]*>[^<]*Atakhan/);
    const stats = renderToStaticMarkup(createElement(GameModals, {
      hud, gameState: 'PLAYING', activeModal: 'PLAYER_STATS',
    } as ComponentProps<typeof GameModals>));
    for (const path of Object.values(CHAMPION_STAT_ICONS)) {
      assert.ok(readFileSync(new URL('../public' + path, import.meta.url)).length > 100);
    }
    assert.match(stats, /id="champion-stats-tab"[^>]*aria-pressed="true"/);
    assert.match(stats, /aria-label="Máu tối đa"/);
    assert.match(stats, /aria-label="Tỉ lệ chí mạng"/);
    assert.match(stats, /role="tooltip"[^>]*>[^<]*<strong[^>]*>Tỉ lệ chí mạng<\/strong>Sát thương chí mạng:/);
    assert.doesNotMatch(stats, /aria-label="Sát thương chí mạng"/);
  });
});

test('Karma magic skills use spell power while attack gear still only boosts basic attacks', () => {
  withDevEngine((_engine, state) => {
    selectDevUnit(state, 'karma');
    const target = state.enemies[0];
    target.x = state.player.x + 180;
    target.y = state.player.y;
    const before = buildHudSnapshot(state);
    tryCastAllyChampionSkill(state, 'Q');
    tryBasicAttackAllyChampion(state);
    const [q, basic] = state.projectiles;
    assert.equal(q.damageKind, 'magic');
    assert.equal(basic.damageKind, 'physical');
    state.save.ioniaGear = { doranBlade: true };
    const after = buildHudSnapshot(state);
    assert.ok(after.attackDamage > before.attackDamage);
    assert.equal(after.magicPower, before.magicPower);
    state.player.cdQ = 0;
    state.player.basicAttackCooldown = 0;
    tryCastAllyChampionSkill(state, 'Q');
    tryBasicAttackAllyChampion(state);
    assert.equal(state.projectiles[2].damage, q.damage);
    assert.ok(state.projectiles[3].damage > basic.damage);
  });
});


test('a tapped A walks a melee champion into range of the selected target and attacks only that target', () => {
  withDevEngine((engine, state) => {
    engine.setMeleeTargetingEnabled(true);
    selectDevUnit(state, 'shen');
    state.dev.panelOpen = false;
    const p = state.player, target = state.enemies[0];
    p.y = REGIONS.ionia_village.groundY - p.h;
    p.onGround = true;
    target.x = p.x + 240;
    target.y = p.y;
    const close = { ...target, x: p.x + 65, uid: target.uid + 1, hitFlashTimer: 0 };
    state.enemies = [close, target];
    engine.handleKeyDown({ code: 'Backquote', preventDefault() {} });
    assert.equal(state.rangedBasicTargetUid, target.uid);
    const beforeX = p.x;
    engine.handleKeyDown({ code: 'KeyA', preventDefault() {} });
    engine.handleInputs(1 / 60);
    assert.ok(p.vx > 0);
    engine.justPressedKeys.clear();
    engine.handleKeyUp({ code: 'KeyA' });
    for (let i = 0; i < 70 && !p.basicAttackCooldown; i++) {
      updatePlayerPhysics(state, 1 / 60);
      engine.handleInputs(1 / 60);
    }
    assert.ok(p.x > beforeX + 70);
    assert.ok(target.hitFlashTimer > 0);
    assert.equal(close.hitFlashTimer, 0);
    assert.equal(engine.meleeAttackOrder, undefined);
  });
});

test('manual movement and skill activation cancel a melee attack order without resuming it', () => {
  withDevEngine((engine, state) => {
    engine.setMeleeTargetingEnabled(true);
    selectDevUnit(state, 'shen');
    state.dev.panelOpen = false;
    const p = state.player, target = state.enemies[0];
    p.y = REGIONS.ionia_village.groundY - p.h;
    p.onGround = true;
    target.x = p.x + 250; target.y = p.y;
    state.rangedBasicTargetUid = target.uid;
    const queue = () => {
      engine.handleKeyDown({ code: 'KeyA', preventDefault() {} });
      engine.handleInputs(1 / 60);
      engine.justPressedKeys.clear();
      assert.ok(engine.meleeAttackOrder);
    };
    queue();
    engine.triggerSkillFromUi('W');
    assert.equal(engine.meleeAttackOrder, undefined);
    assert.equal(p.vx, 0);
    engine.handleInputs(1 / 60);
    assert.equal(engine.meleeAttackOrder, undefined, 'holding A must not restart a canceled order');
    engine.handleKeyUp({ code: 'KeyA' });
    p.attackAnimTimer = 0;
    queue();
    engine.handleKeyDown({ code: 'ArrowLeft', preventDefault() {} });
    engine.handleInputs(1 / 60);
    assert.equal(engine.meleeAttackOrder, undefined);
    assert.ok(p.vx < 0);
  });
});

test('melee pursuit jumps a reachable gap and refuses a gap without a safe landing', () => {
  withDevEngine((engine, state) => {
    engine.setMeleeTargetingEnabled(true);
    selectDevUnit(state, 'shen');
    state.dev.panelOpen = false;
    const region = REGIONS.ionia_village, previous = region.platforms;
    const p = state.player, target = state.enemies[0];
    const setUp = (to: number) => {
      region.platforms = [
        { x: 40, y: 700, w: 211, h: 32, oneWay: true },
        { x: to, y: 650, w: 170, h: 32, oneWay: true },
      ];
      Object.assign(p, { x: 205, y: 700 - p.h, vx: 0, vy: 0, onGround: true, basicAttackCooldown: 0, attackAnimTimer: 0 });
      Object.assign(target, { x: to + 40, y: 650 - target.h, dead: false, hitFlashTimer: 0 });
      state.rangedBasicTargetUid = target.uid;
      engine.handleKeyDown({ code: 'KeyA', preventDefault() {} });
      engine.handleInputs(1 / 60);
      engine.justPressedKeys.clear();
      engine.handleKeyUp({ code: 'KeyA' });
    };
    try {
      setUp(340);
      let jumped = false;
      for (let i = 0; i < 160 && !p.basicAttackCooldown; i++) {
        updatePlayerPhysics(state, 1 / 60);
        jumped ||= !p.onGround;
        assert.ok(p.y + p.h < 720, 'auto approach must never drop into the abyss');
        engine.handleInputs(1 / 60);
      }
      assert.ok(jumped);
      assert.equal(p.y + p.h, 650);
      assert.ok(target.hitFlashTimer > 0);
      setUp(610);
      assert.equal(p.vx, 0);
      assert.equal(engine.meleeAttackOrder, undefined);
    } finally {
      region.platforms = previous;
    }
  });
});

test('Backquote uses both axes of the camera viewport and A pursues a visible enemy beyond the old 480 limit', () => {
  withDevEngine((engine, s) => {
    engine.setMeleeTargetingEnabled(true);
    selectDevUnit(s, 'shen');
    s.dev.panelOpen = false;
    s.player.y = REGIONS.ionia_village.groundY - s.player.h;
    s.player.onGround = true;
    s.cameraX = s.player.x - 40;
    s.cameraY = s.player.y - 100;
    const valid = s.enemies[0];
    Object.assign(valid, { x: s.player.x + 580, y: s.player.y });
    const above = { ...valid, uid: valid.uid + 1, x: s.player.x + 180, y: s.cameraY - valid.h - 1 };
    const toRight = { ...valid, uid: valid.uid + 2, x: s.cameraX + 1281 };
    s.enemies = [above, toRight, valid];
    engine.handleKeyDown({ code: 'Backquote', preventDefault() {} });
    assert.equal(s.rangedBasicTargetUid, valid.uid);
    engine.handleKeyDown({ code: 'KeyA', preventDefault() {} });
    engine.handleInputs(1 / 60);
    assert.ok(s.player.vx > 0);
    s.cameraX += 640;
    engine.handleKeyDown({ code: 'Backquote', preventDefault() {} });
    assert.equal(s.rangedBasicTargetUid, toRight.uid);
  });
});

test('Karma keeps a distant lock for basics and W but Q can be aimed freely', () => {
  withDevEngine((engine, s) => {
    selectDevUnit(s, 'karma');
    s.dev.panelOpen = false;
    s.cameraX = s.player.x - 30;
    s.cameraY = s.player.y - 20;
    const near = s.enemies[0];
    Object.assign(near, { x: s.player.x + 100, y: s.player.y });
    const far = { ...near, uid: near.uid + 1, x: s.player.x + 600 };
    s.enemies = [near, far];
    engine.handleKeyDown({ code: 'Backquote', preventDefault() {} });
    assert.equal(s.rangedBasicTargetUid, far.uid);
    tryBasicAttackAllyChampion(s);
    tryCastAllyChampionSkill(s, 'Q');
    tryCastAllyChampionSkill(s, 'W');
    assert.equal(s.projectiles.length, 1);
    assert.equal(s.projectiles[0].homing, undefined);
    assert.equal(s.projectiles[0].vy, 0);
    assert.equal(s.rangedBasicTargetUid, far.uid);
    assert.equal(s.player.cdW, 0);
    assert.equal(s.player.basicAttackCooldown, 0);
  });
});

test('A drops through a high one-way ledge to attack the enemy below, but does not drop into a void', () => {
  withDevEngine((engine, s) => {
    engine.setMeleeTargetingEnabled(true);
    selectDevUnit(s, 'shen');
    s.dev.panelOpen = false;
    const region = REGIONS.ionia_village;
    const platforms = region.platforms;
    const p = s.player, e = s.enemies[0];
    const setUp = (withFloor: boolean) => {
      region.platforms = [
        { x: 260, y: 525, w: 675, h: 25, oneWay: true },
        ...(withFloor ? [{ x: 310, y: 665, w: 510, h: 35, oneWay: true }] : []),
      ];
      Object.assign(p, { x: 480, y: 525 - p.h, vx: 0, vy: 0, onGround: true, basicAttackCooldown: 0, attackAnimTimer: 0, dropThroughTimer: 0 });
      Object.assign(e, { x: 495, y: 665 - e.h, hitFlashTimer: 0 });
      s.cameraX = 0;
      s.cameraY = 0;
      s.rangedBasicTargetUid = e.uid;
      engine.handleKeyDown({ code: 'KeyA' });
      engine.handleInputs(1 / 60);
      engine.justPressedKeys.clear();
      engine.handleKeyUp({ code: 'KeyA' });
    };
    try {
      setUp(true);
      assert.ok(p.dropThroughTimer > 0);
      assert.equal(p.vy, 0);
      for (let i = 0; i < 80 && !p.basicAttackCooldown; i++) {
        updatePlayerPhysics(s, 1 / 60);
        engine.updateCooldowns(1 / 60);
        engine.handleInputs(1 / 60);
      }
      assert.equal(p.y + p.h, 665);
      assert.ok(e.hitFlashTimer > 0);
      setUp(false);
      assert.equal(p.dropThroughTimer, 0);
      assert.equal(p.onGround, true);
      assert.equal(engine.meleeAttackOrder, undefined);
    } finally { region.platforms = platforms; }
  });
});

test('Dev can select the full playable roster for both sides', () => {
  withDevEngine((engine, s) => {
    const champs = ['yasuo', 'yone', 'karma', 'shen', 'irelia'] as const;
    const html = renderToStaticMarkup(createElement(DevPanel, { hud: buildHudSnapshot(s) } as ComponentProps<typeof DevPanel>));
    for (const champ of champs) {
      engine.selectDevUnit(champ);
      engine.selectDevUnit(champ + '_bot');
      assert.equal(s.getChampion(), champ);
      assert.equal(s.enemies.length, 1);
      assert.equal(s.enemies[0].bot.champion, champ);
      assert.equal(s.dev.enemyAiActive, true);
      assert.match(html, new RegExp(`aria-label="Bot ${champ}"[^>]*><img`, 'i'));
    }
  });
});

test('Karma bot charges R, fires straight Q and leaves a hostile delayed blast', () => {
  withDevEngine((engine, s) => {
    engine.selectDevUnit('karma_bot');
    s.dev.panelOpen = false;
    const e = s.enemies[0], p = s.player;
    Object.assign(e, { x: p.x + 360, y: p.y, onGround: true });
    let burst = false, tracking = false, queued = false;
    for (let i = 0; i < 150 && !queued; i++) {
      updateEnemies(s, 1 / 60);
      burst ||= e.bot.ionian?.visual.karmaMantra ?? false;
      tracking ||= s.projectiles.some((b: any) => b.owner === e && b.karmaQVisual === 'mantra' && !b.homing);
      updateProjectiles(s, 1 / 60);
      queued ||= s.karmaBlasts.some((b: any) => b.hostile);
    }
    assert.ok(burst && tracking && queued);
    assert.ok(e.bot.cooldowns.r > 0);
  });
});

test('Shen bot casts its blade-centered refuge and blocks basic damage', () => {
  withDevEngine((engine, s) => {
    engine.selectDevUnit('shen_bot');
    s.dev.panelOpen = false;
    const e = s.enemies[0], p = s.player;
    Object.assign(e, { x: p.x + 120, y: p.y, onGround: true });
    const visual=createInitialAllyChampionState();
    visual.actionKind='w';
    visual.actionDuration=1;
    visual.actionTimer=.1;
    e.bot.ionian={visual,cast:{move:'w',spent:false,facing:-1,mantra:false},marked:0,tether:0};
    updateIonianBot(s,e,e.bot,'shen',.01);
    assert.ok(visual.shenDomeTimer > 0);
    const shield = e.bot.shield;
    const hp = e.hp;
    damageEnemy(s, e, 100, false, false, 'Thử', 'basic');
    assert.equal(e.bot.shield, shield);
    assert.equal(e.hp, hp);
  });
});

test('Irelia A keeps its existing hit and cooldown, then alternates even on a whiff', () => {
  withDevEngine((_engine, s) => {
    selectDevUnit(s, 'irelia');
    const p = s.player, enemy = s.enemies[0];
    p.facing = 1;
    p.basicAttackCooldown = 0;
    Object.assign(enemy, { x: p.x + 64, y: p.y });
    const hp = enemy.hp;
    tryBasicAttackAllyChampion(s);
    assert.ok(enemy.hp < hp && p.basicAttackCooldown > 0);
    assert.equal(s.allyChampion.ireliaBasicVisual.swing, 'down');
    assert.equal(s.allyChampion.ireliaBasicVisual.hit, true);
    tryBasicAttackAllyChampion(s);
    assert.equal(s.allyChampion.ireliaBasicVisual.swing, 'down');
    p.basicAttackCooldown = 0;
    s.enemies.length = 0;
    tryBasicAttackAllyChampion(s);
    assert.equal(s.allyChampion.ireliaBasicVisual.swing, 'up');
    assert.equal(s.allyChampion.ireliaBasicVisual.hit, false);
  });
});

test('Irelia player Q keeps instant gameplay and records the old position for rendering', () => {
  withDevEngine((_engine, s) => {
    selectDevUnit(s, 'irelia');
    const p = s.player, e = s.enemies[0];
    Object.assign(e, { x: p.x + 170, y: p.y, ireliaMarkTimer: 2 });
    Object.assign(p, { facing: 1, hp: p.maxHp - 250, cdQ: 0 });
    const before = p.x + p.w / 2, hp = p.hp, enemyHp = e.hp;
    tryCastAllyChampionSkill(s, 'Q');
    assert.ok(p.x + p.w / 2 > before + 75);
    assert.equal(p.x, e.x + e.w + 5);
    assert.equal(p.facing, -1);
    assert.ok(e.hp < enemyHp);
    assert.equal(p.hp, hp, 'A marked survivor does not heal Irelia');
    assert.equal(p.cdQ, 0);
    assert.equal(e.ireliaMarkTimer, 0);
    const renderDash = s.allyChampion.ireliaQVisual;
    assert.equal(renderDash.fromX, before);
    assert.equal(renderDash.toX, p.x + p.w / 2);
    assert.equal(renderDash.startedAt, s.time);
  });
});

test('Irelia Q crosses left and faces the unmarked survivor without resetting', () => {
  withDevEngine((_engine, s) => {
    selectDevUnit(s, 'irelia');
    s.dev.noCooldown = false;
    const p = s.player, e = s.enemies[0];
    p.facing = -1;
    p.cdQ = 0;
    Object.assign(e, { x: p.x - 170, y: p.y, hp: 1e6, maxHp: 1e6 });
    tryCastAllyChampionSkill(s, 'Q');
    assert.equal(p.x + p.w + 5, e.x);
    assert.ok(p.cdQ > 0);
    assert.equal(p.facing, 1);
    assert.equal(s.allyChampion.ireliaQVisual.direction, -1);
    assert.equal(s.allyChampion.ireliaQVisual.landingFacing, 1);
  });
});

test('Irelia Q without a target dashes ahead and starts cooldown without a hit', () => {
  withDevEngine((_engine, s) => {
    selectDevUnit(s, 'irelia');
    s.dev.noCooldown = false;
    s.enemies.length = 0;
    const p = s.player;
    p.cdQ = 0;
    p.facing = 1;
    p.hp -= 150;
    const { x, y, hp } = p;
    tryCastAllyChampionSkill(s, 'Q');
    assert.ok(p.cdQ > 0);
    assert.deepEqual([p.x, p.y, p.hp, p.facing], [x + 180, y, hp, 1]);
    assert.equal(s.allyChampion.ireliaQVisual.impact, undefined);
    assert.equal(s.allyChampion.actionKind, 'q');
  });
});

test('Irelia bot marks with E and resets Q after consuming the mark', () => {
  withDevEngine((engine, s) => {
    engine.selectDevUnit('irelia_bot');
    s.dev.panelOpen = false;
    const e = s.enemies[0], p = s.player;
    Object.assign(e, { x: p.x + 190, y: p.y, onGround: true });
    let marked = false, dashed = false;
    for (let i = 0; i < 160 && !dashed; i++) {
      updateEnemies(s, 1 / 60);
      const bot = e.bot;
      marked ||= bot.ionian?.marked > 0;
      dashed ||= marked && bot.ionian?.cast?.move === 'q' && bot.ionian.cast.spent && bot.cooldowns.q === 0;
      p.invulnTimer = Math.max(0, p.invulnTimer - 1 / 60);
    }
    assert.ok(marked && dashed);
    assert.equal(e.x + e.w + 5, p.x);
    assert.equal(e.facing, 1);
    assert.equal(e.bot.ionian.visual.ireliaQVisual.toX, e.x + e.w / 2);
  });
});

test('melee lock is off by default, with normal directional attacks and a working pause toggle', () => {
  withDevEngine((engine, s) => {
    selectDevUnit(s, 'shen');
    s.dev.panelOpen = false;
    const p = s.player, e = s.enemies[0];
    Object.assign(e, { x: p.x - 74, y: p.y });
    p.facing = 1;
    engine.handleKeyDown({ code: 'Tab', preventDefault() { assert.fail('Tab stays free when disabled'); } });
    assert.equal(s.rangedBasicTargetUid, undefined);
    engine.handleKeyDown({ code: 'KeyA' });
    engine.handleInputs(1 / 60);
    assert.equal(p.facing, 1);
    assert.equal(e.hitFlashTimer, 0);
    assert.equal(engine.meleeAttackOrder, undefined);
    const settings = renderToStaticMarkup(createElement(GameModals, {
      hud: buildHudSnapshot(s), gameState: 'PAUSED', activeModal: 'AUDIO',
    } as ComponentProps<typeof GameModals>));
    assert.match(settings, /role="switch" aria-label="Khóa mục tiêu cận chiến"/);
    assert.doesNotMatch(settings, /role="switch"[^>]*checked/);
    engine.setMeleeTargetingEnabled(true);
    s.rangedBasicTargetUid = e.uid;
    engine.setMeleeTargetingEnabled(false);
    assert.equal(s.rangedBasicTargetUid, undefined);
  });
});

test('Shen E keeps the player facing, even with a target locked behind', () => {
  withDevEngine((engine, s) => {
    selectDevUnit(s, 'shen');
    engine.setMeleeTargetingEnabled(true);
    s.dev.panelOpen = false;
    const p = s.player, e = s.enemies[0];
    Object.assign(e, { x: p.x - 130, y: p.y });
    s.enemies = [e];
    p.facing = 1;
    engine.handleKeyDown({ code: 'Backquote', preventDefault() {} });
    assert.equal(s.rangedBasicTargetUid, e.uid);
    p.facing = 1; // Turn away after acquiring the lock.
    engine.triggerSkillFromUi('E');
    assert.equal(p.facing, 1);
    assert.ok(p.dashVx > 0);
    assert.equal(engine.meleeAttackOrder, undefined);
    p.facing = -1;
    p.cdE = 0;
    p.resource.current = 100;
    engine.triggerSkillFromUi('E');
    assert.ok(p.dashVx < 0);
  });
});

test('all champion bots drink below 80% only in Dev and do not stack active potions', () => {
  withDevEngine((engine, state) => {
    for (const kind of ['yasuo_bot', 'yone_bot', 'karma_bot', 'shen_bot', 'irelia_bot'] as const) {
      engine.selectDevUnit(kind);
      state.dev.panelOpen = false;
      // Eliminate incidental attacks while checking the health threshold.
      const enemy = state.enemies[0], bot = enemy.bot;
      // Keep attack/heal mechanics (for example Irelia Q) out of this timer test.
      const tick = () => {
        state.player.x = enemy.x - 1000;
        updateEnemies(state, 1 / 60);
      };
      enemy.hp = enemy.maxHp * .8;
      tick();
      assert.equal(bot.hpPotions, 99, kind + ' at exactly 80%');
      enemy.hp -= 1;
      state.dev.isDevMode = false;
      tick();
      assert.equal(bot.hpPotions, 99, kind + ' outside Dev');
      state.dev.isDevMode = true;
      tick();
      assert.equal(bot.hpPotions, 98, kind + ' below 80%');
      assert.equal(bot.hpPotionRegenTimer, 6);
      enemy.hp = enemy.maxHp * .6;
      for (let i = 0; i < 359; i++) tick();
      assert.equal(bot.hpPotions, 98, kind + ' must not stack another potion');
      assert.ok(bot.hpPotionRegenTimer > 0);
      bot.hpPotions=1; // simulate near-empty stock without waiting for 98 potions
      for (let i = 0; i < 3; i++) tick();
      assert.ok(enemy.hp < enemy.maxHp * .8);
      assert.equal(bot.hpPotions, 0, kind + ' starts the next potion only after the first expires');
      assert.ok(bot.hpPotionRegenTimer > 5.9);
      for (let i = 0; i < 365; i++) tick();
      assert.equal(bot.hpPotions, 0, kind + ' cannot drink with no stock');
      assert.equal(bot.hpPotionRegenTimer, 0);
      assert.ok(enemy.hp < enemy.maxHp * .8);
    }
  });
});

test('Yone R cues are charge, cut, then impact only on a successful hit', () => {
  const play = soundFX.playYoneR;
  const voice = soundFX.playYoneRVoice;
  const generic = soundFX.playHit;
  const heard: string[] = [];
  soundFX.playYoneR = cue => { heard.push(cue); };
  soundFX.playYoneRVoice = () => { heard.push('voice'); };
  soundFX.playHit = () => { heard.push('genericHit'); };
  try {
    for (const hit of [false, true]) withDevEngine((_engine, s) => {
      selectDevUnit(s, 'yone');
      s.dev.panelOpen = false;
      const p = s.player, e = s.enemies[0];
      e.x = p.x + (hit ? 95 : 605);
      e.y = p.y;
      p.facing = 1;
      heard.length = 0;
      tryCastYoneSkill(s, 'R');
      assert.deepEqual(heard, ['charge']);
      updateYoneCombat(s, .54);
      assert.deepEqual(heard, ['charge']);
      updateYoneCombat(s, .02);
      assert.deepEqual(heard, hit ? ['charge', 'dash', 'voice', 'hit'] : ['charge', 'dash', 'voice']);
      updateYoneCombat(s, .12);
      assert.equal(heard.length, hit ? 4 : 3, 'strike cues are emitted once');
      updateYoneCombat(s, .22);
      assert.deepEqual(heard, hit ? ['charge', 'dash', 'voice', 'hit', 'gust'] : ['charge', 'dash', 'voice']);
      updateYoneCombat(s, .12);
      assert.equal(heard.length, hit ? 5 : 3, 'the delayed gust plays once, and only on hit');
    });
  } finally {
    soundFX.playYoneR = play;
    soundFX.playYoneRVoice = voice;
    soundFX.playHit = generic;
  }
});

test('Atakhan stays on his platform through damage, knock-up and a stun; Yasuo can still follow up', () => {
  withDevEngine((engine, s) => {
    engine.selectDevUnit('boss_azakana');
    s.dev.panelOpen = false;
    s.dev.enemyAiActive = false;
    const e = s.enemies[0], p = s.player;
    Object.assign(e, { x: p.x + 130, y: REGIONS.ionia_village.groundY - e.h, onGround: true });
    s.cameraX = 0; s.cameraY = 0;
    const y = e.y, hp = e.hp;
    damageEnemy(s, e, 42, false, false, 'Đánh thường', 'basic');
    damageEnemy(s, e, 65, false, false, 'Kỹ năng', 'skill');
    assert.ok(e.hp < hp && e.hitFlashTimer > 0);
    knockupEnemy(s, e);
    assert.ok(e.onGround && e.airborneTimer > 0);
    updateEnemies(s, 1 / 60);
    assert.equal(e.y, y);
    assert.deepEqual(getLastBreathTargets(s), [e]);
    e.suspendedTimer = .3;
    for (let i = 0; i < 31; i++) {
      updateEnemies(s, 1 / 60);
      assert.equal(e.y, y);
    }
  });
});

test('Yone R still damages Atakhan but cannot haul him off an elevated ledge', () => {
  withDevEngine((engine, s) => {
    engine.selectDevUnit('yone');
    engine.selectDevUnit('boss_azakana');
    s.dev.panelOpen = false;
    s.dev.enemyAiActive = false;
    const e = s.enemies[0], p = s.player;
    const region = REGIONS.ionia_village, before = region.platforms;
    region.platforms = [{ x: 440, y: 510, w: 285, h: 20 }, { x: 0, y: 700, w: region.width, h: 32 }];
    Object.assign(p, { x: 505, y: 510 - p.h, facing: 1, onGround: true });
    Object.assign(e, { x: 645, y: 510 - e.h, onGround: true });
    const y = e.y, hp = e.hp;
    try {
      tryCastYoneSkill(s, 'R');
      for (let i = 0; i < 100; i++) {
        updateYoneCombat(s, 1 / 60);
        updateEnemies(s, 1 / 60);
        assert.equal(e.y, y);
        assert.ok(e.x + e.w / 2 <= 725);
      }
      assert.ok(e.hp < hp);
    } finally { region.platforms = before; }
  });
});

test('Yone E requests a voice only once on cast and once on manual or automatic recall', () => {
  const original = soundFX.playYoneEVoice;
  const heard: string[] = [];
  soundFX.playYoneEVoice = phase => { heard.push(phase); };
  try {
    for (const manual of [true, false]) withDevEngine((_engine, s) => {
      selectDevUnit(s, 'yone');
      s.dev.panelOpen = false;
      heard.length = 0;
      tryCastYoneSkill(s, 'E');
      assert.deepEqual(heard, ['cast']);
      updateYoneCombat(s, .8);
      assert.deepEqual(heard, ['cast']);
      if (manual) tryCastYoneSkill(s, 'E');
      else updateYoneCombat(s, 4);
      assert.deepEqual(heard, ['cast', 'recall']);
      updateYoneCombat(s, 1);
      assert.deepEqual(heard, ['cast', 'recall']);
    });
  } finally { soundFX.playYoneEVoice = original; }
});

test('P requests the nearby shop once without taking the F interaction key', () => {
  withDevEngine((engine, s) => {
    let opens = 0;
    s.callbacks.onOpenNearbyShop = () => { opens++; };
    s.dev.panelOpen = false;
    engine.handleKeyDown({ code: 'KeyP', repeat: false, preventDefault() {} });
    engine.handleKeyDown({ code: 'KeyP', repeat: true, preventDefault() {} });
    engine.handleKeyDown({ code: 'KeyF', repeat: false, preventDefault() {} });
    assert.equal(opens, 1);
    assert.ok(engine.justPressedKeys.has('KeyF'));
    s.dev.panelOpen = true;
    engine.handleKeyDown({ code: 'KeyP', repeat: false, preventDefault() {} });
    assert.equal(opens, 2, 'Dev panel does not block gameplay P');
    engine.handleKeyDown({ code: 'KeyP', repeat: false, preventDefault() {}, target: {closest:()=>({})} });
    assert.equal(opens, 2, 'typing in Dev controls never opens the shop');
    engine.setInputPaused(true);
    engine.handleKeyDown({ code: 'KeyP', repeat: false, preventDefault() {} });
    assert.equal(opens, 2, 'modal keeps input blocked');
  });
});

test('Dev Mode preserves Ionia village’s fixed bù nhìn when resetting spawned practice targets', () => {
  withDevEngine((engine, state) => {
    const villageDummy = () => state.enemies.filter((enemy: any) => enemy.kind === 'dummy' && enemy.spawnIndex >= 0);
    const [fixed] = villageDummy();
    assert.ok(fixed);
    const authored = REGIONS.ionia_village.spawns.find(spawn => spawn.kind === 'dummy')!;
    assert.equal(fixed.x + fixed.w / 2, authored.x);
    assert.equal(fixed.y + fixed.h, authored.y);
    assert.equal(fixed.onGround, true);
    assert.ok(fixed.dummyHealth);
    assert.equal(villageDummy().length, 1);
    assert.equal(state.enemies.filter((enemy: any) => !enemy.isDummy).length, 1);
    engine.selectDevUnit('wasteland_scout');
    assert.deepEqual(villageDummy(), [fixed]);
    engine.clearDevEnemies();
    assert.deepEqual(state.enemies, [fixed]);
    engine.setDevConfig({ regionId: 'wasteland_prologue' });
    assert.equal(villageDummy().length, 0);
    engine.setDevConfig({ regionId: 'ionia_village' });
    assert.equal(villageDummy().length, 1);
    engine.selectDevUnit('yone_bot');
    assert.equal(state.enemies.length, 1);
    assert.equal(state.enemies[0].bot.champion, 'yone');
    engine.clearDevEnemies();
    assert.equal(villageDummy().length, 1);
  });
});

test('Shen Q shows 3/3 on desktop and touch while Yasuo keeps the 2/2 stack label', () => {
  withDevEngine((engine, state) => {
    const renderHud = (touch: boolean) => {
      window.matchMedia = () => ({ matches: touch }) as MediaQueryList;
      return renderToStaticMarkup(createElement(GameHud, {
        hud: buildHudSnapshot(state),
      } as ComponentProps<typeof GameHud>));
    };
    selectDevUnit(state, 'shen');
    engine.triggerSkillFromUi('Q');
    for (const touch of [false, true]) {
      const html = renderHud(touch);
      assert.match(html, />3\/3<\/span>/);
      assert.doesNotMatch(html, />3\/2<\/span>/);
    }
    selectDevUnit(state, 'yasuo');
    state.player.qStacks = 2;
    for (const touch of [false, true]) assert.match(renderHud(touch), />2\/2<\/span>/);
  });
});

test('menu advertises only potion key 1, Karma owns the potion quest, and Đèo Gió sits beside Cầu Gió', () => {
  const title = renderToStaticMarkup(createElement(TitleScreen, {
    existingSave: null, muted: true,
  } as ComponentProps<typeof TitleScreen>));
  assert.match(title, /1 Bình máu Poro/);
  assert.doesNotMatch(title, /1\/2\/3 Vật phẩm/);
  withDevEngine((_engine, state) => {
    window.matchMedia = () => ({ matches: false }) as MediaQueryList;
    const hud: ReturnType<typeof buildHudSnapshot> = {
      ...buildHudSnapshot(state), firstPotionGranted: false, isDevMode: false,
      questIndex:1, questKills:0, questAcceptedIds:['q_karma_first_potions'],regionId:'ionia_village',
      unlockedRegions: ['wasteland_prologue', 'ionia_bridge', 'ionia_village'],
    };
    const gameHud = renderToStaticMarkup(createElement(GameHud, { hud } as ComponentProps<typeof GameHud>));
    assert.match(gameHud, /data-quest-badge/);
    assert.doesNotMatch(gameHud, /Nói chuyện với Karma ở Làng Cổ Ionia/);
    const renderModal = (activeModal: ComponentProps<typeof GameModals>['activeModal']) =>
      renderToStaticMarkup(createElement(GameModals, {
        hud, gameState: 'PLAYING', activeModal,
      } as ComponentProps<typeof GameModals>));
    assert.match(renderModal('QUEST_LOG'), /Nói chuyện với Karma tại Làng Cổ Ionia/);
    assert.doesNotMatch(renderModal('QUEST_LOG'), /Quyết Đấu Tướng Quân Darius|Chinh Phục Đĩa Mặt Trời|Giải Phong Ấn Đền Ba Chuông Gió/);
    assert.match(gameHud,/aria-label="Nhiệm vụ, còn 1"/);
    const map = renderModal('WORLD_MAP');
    const position = (region: string) => {
      const point = map.match(new RegExp('style="left:([\\d.]+)%;top:([\\d.]+)%"[^>]*><button[^>]+aria-label="' + region));
      assert.ok(point, region);
      return [Number(point[1]), Number(point[2])];
    };
    const [passX, passY] = position('Đèo Gió Hoang Vắng');
    const [bridgeX, bridgeY] = position('Cầu Gió');
    assert.ok(passX < bridgeX && bridgeX - passX <= 10);
    assert.ok(Math.abs(passY - bridgeY) <= 10);
  });
});

test('player status shows the live Q3 window for Yasuo and Yone only', () => {
  withDevEngine((_engine, state) => {
    const renderHud = (touch: boolean) => {
      window.matchMedia = () => ({ matches: touch }) as MediaQueryList;
      return renderToStaticMarkup(createElement(GameHud, {
        hud: buildHudSnapshot(state),
      } as ComponentProps<typeof GameHud>));
    };
    for (const [champion, label, icon] of [
      ['yasuo', 'Yasuo', '/assets/aistudio/image_748dc827.png'],
      ['yone', 'Yone', '/assets/yone/q3.png'],
    ] as const) {
      selectDevUnit(state, champion);
      for (const touch of [false, true]) {
        state.player.qStacks = 2;
        state.player.qStackTimer = 5.1;
        let html = renderHud(touch);
        const status = html.match(new RegExp(`aria-label="Q3 ${label}\\. Còn 6 giây để dùng\\."[^>]*>(.*?)</span></span>`));
        assert.ok(status, label);
        assert.ok(status[1].includes(icon));
        assert.match(status[1], />6$/);

        state.player.qStackTimer = 0.1;
        html = renderHud(touch);
        assert.match(html, new RegExp(`aria-label="Q3 ${label}\\. Còn 1 giây để dùng\\."`));
        state.player.qStackTimer = 0;
        assert.doesNotMatch(renderHud(touch), /aria-label="Q3 /);
        state.player.qStacks = 1;
        state.player.qStackTimer = 6;
        assert.doesNotMatch(renderHud(touch), /aria-label="Q3 /);
        state.player.qStacks = 0;
        assert.doesNotMatch(renderHud(touch), /aria-label="Q3 /);
      }
    }

    selectDevUnit(state, 'shen');
    state.allyChampion.shenEmpowerStacks = 3;
    state.player.qStacks = 2;
    state.player.qStackTimer = 6;
    for (const touch of [false, true]) assert.doesNotMatch(renderHud(touch), /aria-label="Q3 /);
  });
});

test('all timed status badges share digits-only rendering without hiding tooltip units', () => {
  withDevEngine((_engine, state) => {
    window.matchMedia = () => ({ matches: false }) as MediaQueryList;
    selectDevUnit(state, 'yasuo');
    state.player.qStacks = 2;
    state.player.qStackTimer = 5.1;
    const hud = {
      ...buildHudSnapshot(state),
      yasuoShieldWindow: .3,
      hpPotionRegenTimer: 4.3,
      hpPotionRegenMaxDuration: 6,
      yoneSpiritTimer: 2.1,
      activeBoss: null,
    };
    const html = renderToStaticMarkup(createElement(GameHud, { hud } as ComponentProps<typeof GameHud>));
    const allBadges = [...html.matchAll(/data-status-countdown=""[^>]*>([^<]*)<\/span>/g)].map(match => match[1]);
    assert.deepEqual(allBadges, ['1', '6', '5', '3']);
    assert.equal((html.match(/data-status-clock=""/g)??[]).length,4);
    assert.match(html, /Còn 6 giây để dùng/);
    assert.doesNotMatch(html, />[1-9]\d*s<\/span>/);
  });
});

test('Yasuo bot faces and blocks real Karma and Irelia skill shots before taking damage', () => {
  withDevEngine((engine, state) => {
    for (const [champion, skill, side] of [['karma', 'Q', -1], ['irelia', 'R', 1]] as const) {
      engine.selectDevUnit(champion);
      engine.selectDevUnit('yasuo_bot');
      state.dev.panelOpen = false;
      const e = state.enemies[0], p = state.player;
      Object.assign(e, { x: 1220, y: p.y + p.h - e.h, onGround: true, vx: 0 });
      Object.assign(p, { x: 1220 + side * 230, facing: -side, onGround: true });
      const hp = e.hp;
      engine.triggerSkillFromUi(skill);
      if (champion === 'irelia') updateAllyChampionCombat(state,.12);
      assert.ok(state.projectiles.some((proj: any) => proj.fromPlayer && proj.isSkill));
      let blocked = false;
      for (let i = 0; i < 42; i++) {
        updateEnemies(state, 1 / 120);
        updateProjectiles(state, 1 / 120);
        blocked ||= state.dev.damageLogs.some((entry: any) => entry.targetName === 'Tường Gió (W)');
      }
      assert.ok(blocked, champion + ' must actually collide with Wind Wall');
      assert.equal(state.windWalls[0]?.facing, side);
      assert.ok(e.bot.cooldowns.w > 0);
      assert.equal(e.hp, hp);
    }
  });
});

test('Yasuo bot does not waste W on distant, outbound, off-height, wrong target, or cooldown shots', () => {
  withDevEngine((engine, state) => {
    engine.selectDevUnit('karma');
    engine.selectDevUnit('yasuo_bot');
    state.dev.panelOpen = false;
    const e = state.enemies[0], p = state.player;
    Object.assign(e, { x: 1220, y: p.y + p.h - e.h, onGround: true, vx: 0 });
    p.x = e.x - 350;
    for (const which of ['distant', 'outbound', 'high', 'wrong-target', 'too-late', 'cooldown']) {
      const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
      e.bot.action = null;
      e.bot.thinkDelay = 1;
      e.bot.cooldowns.w = which === 'cooldown' ? 2 : 0;
      state.projectiles = [{
        x: cx - (which === 'distant' ? 600 : which === 'too-late' ? 42 : 240),
        y: cy - (which === 'high' ? 200 : 0), vx: which === 'outbound' ? -630 : 630, vy: 0,
        fromPlayer: true, isSkill: true, life: 1, radius: 10, damage: 100,
        color: 'green', glowColor: 'green', style: 'orb',
        ...(which === 'wrong-target' ? { lockedTargetOnly: true, homing: { target: { kind: 'enemy', uid: 999 }, turnRate: 4 } } : {}),
      }];
      updateEnemies(state, 1 / 120);
      assert.notEqual(e.bot.action?.move, 'w', which);
    }
  });
});


test('Yasuo bot still blocks an incoming tornado and does not recast behind its existing wall', () => {
  withDevEngine((engine, state) => {
    engine.selectDevUnit('yasuo_bot');
    state.dev.panelOpen = false;
    const e = state.enemies[0], p = state.player;
    Object.assign(e, { x: 1220, y: p.y + p.h - e.h, onGround: true, vx: 0 });
    p.x = e.x - 260;
    const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
    const pushTornado = () => state.tornadoes.push({
      x: cx - 215, y: cy, vx: 576, radius: 24, life: .7, damage: 100,
      rotation: 0, hitIds: new Set(),
    });
    pushTornado();
    updateEnemies(state, 1 / 120);
    assert.equal(e.bot.action?.move, 'w', 'Wind Wall takes priority over generic jump');
    const hp = e.hp;
    for (let i = 1; i < 55; i++) {
      updateEnemies(state, 1 / 120);
      updateTornadoes(state, 1 / 120);
    }
    assert.equal(state.windWalls.length, 1);
    assert.equal(state.tornadoes.length, 0);
    assert.equal(e.hp, hp);
    e.bot.action = null;
    e.bot.cooldowns.w = 0;
    pushTornado();
    updateEnemies(state, 1 / 120);
    assert.notEqual(e.bot.action?.move, 'w', 'existing wall already covers the threat');
  });
});

test('Karma bot E only shields itself; Mantra E heals living allied bots, never the player', () => {
  withDevEngine((engine, state) => {
    engine.selectDevUnit('karma_bot');
    state.dev.panelOpen = false;
    const e = state.enemies[0];
    const nearby = structuredClone(e);
    const far = structuredClone(e);
    const defeated = structuredClone(e);
    nearby.x += 65;
    defeated.x -= 50;
    far.x += 350;
    nearby.uid += 1;
    defeated.uid += 2;
    far.uid += 3;
    e.hp = e.maxHp - 200;
    nearby.hp = nearby.maxHp - 10;
    far.hp = far.maxHp - 100;
    defeated.hp = 0;
    defeated.dead = true;
    state.enemies = [e, nearby, far, defeated];
    const p = state.player;
    p.hp = p.maxHp - 100;
    const humanHp = p.hp;
    const cast = (mantra: boolean) => {
      const visual = createInitialAllyChampionState();
      visual.karmaMantra = mantra;
      visual.karmaMantraTimer = mantra ? 6 : 0;
      e.bot.ionian = { visual, cast: { move: 'e', spent: false, facing: 1, mantra }, marked: 0, tether: 0 };
      updateIonianBot(state, e, e.bot, 'karma', 0.01);
      return visual;
    };
    const normal = cast(false);
    assert.equal(normal.moveBoostTimer, 0);
    assert.equal(e.hp, e.maxHp - 200);
    assert.equal(e.bot.shield, Math.round(e.maxHp * .10));
    assert.equal(nearby.hp, nearby.maxHp - 10);
    assert.equal(nearby.bot.shield, 0);

    assert.equal(cast(true).moveBoostTimer, 0, 'Mantra E does not speed up bot Karma');
    assert.equal(e.hp, e.maxHp - 200 + Math.round(e.maxHp * .06));
    assert.equal(e.bot.shield, Math.round(e.maxHp * .15));
    assert.equal(nearby.hp, nearby.maxHp);
    assert.equal(nearby.bot.shield, Math.round(nearby.maxHp * .15));
    assert.equal(far.hp, far.maxHp - 100);
    assert.equal(far.bot.shield, 0);
    assert.equal(defeated.hp, 0);
    assert.equal(defeated.bot.shield, 0);
    assert.equal(p.hp, humanHp);
    assert.equal(state.yone.shield, 0);
  });
});

test('Irelia W is held by keyboard or touch, releases early once, and auto-releases at 2.75s', () => {
  withDevEngine((engine, s) => {
    selectDevUnit(s, 'irelia');
    s.dev.panelOpen = false;
    const p = s.player, enemy = s.enemies[0];
    p.facing = 1;
    Object.assign(enemy, { x: p.x + 70, y: p.y });
    const oldHp = enemy.hp;
    // The touch HUD feeds the same held-key path as keyboard.
    engine.setTouchKey('KeyW', true);
    engine.handleInputs(.01);
    assert.equal(s.allyChampion.ireliaWHold, 0);
    assert.equal(s.yone.shield, 0);
    assert.equal(p.cdW, 0);
    assert.equal(enemy.hp, oldHp);
    updateAllyChampionCombat(s,.8,true);
    assert.equal(enemy.hp, oldHp);
    engine.setTouchKey('KeyW', false);
    updateAllyChampionCombat(s,.01,engine.isIreliaWHeld());
    assert.equal(s.allyChampion.ireliaWHold, undefined);
    assert.ok(enemy.hp < oldHp);
    const hpAfterFirst = enemy.hp;
    updateAllyChampionCombat(s,.3,false);
    assert.equal(enemy.hp, hpAfterFirst);

    p.cdW = 0;
    tryCastAllyChampionSkill(s,'W',true);
    updateAllyChampionCombat(s,2.74,true);
    assert.equal(enemy.hp, hpAfterFirst);
    assert.ok(s.allyChampion.actionTimer > 0);
    updateAllyChampionCombat(s,.01,true);
    assert.equal(s.allyChampion.ireliaWHold, undefined);
    assert.ok(enemy.hp < hpAfterFirst);
    const hpAfterSecond = enemy.hp;
    updateAllyChampionCombat(s,.5,true);
    assert.equal(enemy.hp, hpAfterSecond);
  });
});

test('Irelia W tap still hits immediately and a cancelled hold does not fire on resume', () => {
  withDevEngine((engine, s) => {
    selectDevUnit(s,'irelia');
    const p = s.player, enemy = s.enemies[0];
    p.facing = 1;
    Object.assign(enemy, {x:p.x+70,y:p.y});
    const hp = enemy.hp;
    engine.triggerSkillFromUi('W');
    assert.ok(enemy.hp < hp);
    const after = enemy.hp;
    p.cdW = 0;
    tryCastAllyChampionSkill(s,'W',true);
    engine.setInputPaused(true);
    assert.equal(s.allyChampion.ireliaWHold, undefined);
    engine.setInputPaused(false);
    updateAllyChampionCombat(s,3,false);
    assert.equal(enemy.hp, after);
  });
});

test('Irelia HUD W and physical W can overlap without a premature or duplicated release', () => {
  withDevEngine((engine, s) => {
    selectDevUnit(s, 'irelia');
    s.dev.panelOpen = false;
    const p = s.player, enemy = s.enemies[0];
    p.facing = 1;
    Object.assign(enemy, {x:p.x+70,y:p.y});
    const hp = enemy.hp;
    engine.handleKeyDown({code:'KeyW', key:'w', target:null, repeat:false, preventDefault(){}});
    engine.handleInputs(.01);
    assert.equal(s.allyChampion.ireliaWHold, 0);
    engine.setTouchKey('KeyW', true);
    engine.handleKeyUp({code:'KeyW'});
    updateAllyChampionCombat(s,.25,engine.isIreliaWHeld());
    assert.equal(s.allyChampion.ireliaWHold, .25);
    assert.equal(enemy.hp, hp);
    engine.setTouchKey('KeyW', false);
    assert.equal(engine.isIreliaWHeld(), false);
    updateAllyChampionCombat(s,.01,engine.isIreliaWHeld());
    assert.equal(s.allyChampion.ireliaWHold, undefined);
    assert.ok(enemy.hp < hp);
    const remaining = enemy.hp;
    updateAllyChampionCombat(s,2.75,engine.isIreliaWHeld());
    assert.equal(enemy.hp, remaining);
  });
});

test('Irelia W finish plays once on early release, full hold, stun, root, or knockup and clears status', () => {
  for (const ending of ['release','timeout','stun','root','knockup'] as const) withDevEngine((_engine,s) => {
    selectDevUnit(s, 'irelia');
    const p = s.player, enemy = s.enemies[0];
    p.facing = 1;
    Object.assign(enemy,{x:p.x+70,y:p.y});
    const hp = enemy.hp;
    Object.assign(window, {matchMedia: () => ({matches:false})});
    const render = () => renderToStaticMarkup(createElement(GameHud, {hud:buildHudSnapshot(s)} as ComponentProps<typeof GameHud>));
    tryCastAllyChampionSkill(s,'W',true);
    updateAllyChampionCombat(s,1.25,true);
    assert.equal(buildHudSnapshot(s).allyChampion?.ireliaWHoldRemaining,1.5);
    assert.match(render(), /Đang gồng W Irelia[\s\S]*?data-status-countdown=""[^>]*>1,5<\/span>/);
    assert.doesNotMatch(render(), /channeling\.png|Đang vận/);
    assert.equal(playerSkillChannel(s)?.skill,'W Irelia');
    if (ending === 'stun') s.duelStunTimer = .8;
    if (ending === 'root') s.duelRoot = .8;
    if (ending === 'knockup') s.duelKnockup = .8;
    updateAllyChampionCombat(s,ending === 'timeout' ? 1.5 : .01,ending !== 'release');
    const fx = s.allyChampion.ireliaWFinish;
    assert.ok(fx, ending);
    assert.equal(fx.aim.x,enemy.x + enemy.w / 2,ending);
    assert.equal(buildHudSnapshot(s).allyChampion?.ireliaWHoldRemaining,undefined);
    assert.doesNotMatch(render(), /Đang gồng W Irelia/);
    assert.equal(playerSkillChannel(s),undefined);
    assert.equal(enemy.hp < hp, ending === 'release' || ending === 'timeout', ending);
    assert.equal((enemy.ireliaMarkTimer ?? 0) > 0, ending === 'release' || ending === 'timeout', ending);
    const after = enemy.hp;
    updateAllyChampionCombat(s,.1,true);
    assert.equal(enemy.hp,after);
    assert.equal(s.allyChampion.ireliaWFinish,fx);
  });
});

test('Irelia W marks targets it actually reaches and Q consumes each target’s mark independently', () => {
  withDevEngine((_engine,s) => {
    selectDevUnit(s,'irelia');
    const p=s.player, first=s.enemies[0], origin=p.x;
    p.facing=1;
    Object.assign(first,{x:origin+65,y:p.y,hp:10000,dummyHealth:undefined,ireliaMarkTimer:0});
    const second={...first,uid:first.uid+590,x:origin+112};
    const miss={...first,uid:first.uid+591,x:origin+320};
    s.enemies=[first,second,miss];
    tryCastAllyChampionSkill(s,'W',true);
    assert.ok(s.enemies.every((enemy:any)=>!enemy.ireliaMarkTimer));
    updateAllyChampionCombat(s,.7,true);
    assert.ok(s.enemies.every((enemy:any)=>!enemy.ireliaMarkTimer));
    updateAllyChampionCombat(s,.01,false);
    assert.ok(first.ireliaMarkTimer > 0);
    assert.ok(second.ireliaMarkTimer > 0);
    assert.equal(miss.ireliaMarkTimer,0);
    tryCastAllyChampionSkill(s,'Q');
    assert.equal(first.ireliaMarkTimer,0);
    assert.ok(second.ireliaMarkTimer > 0);
    assert.equal(p.cdQ,0);
  });
});

test('Irelia W guards only during its hold with no shield and starts a ten second cooldown at either end', () => {
  withDevEngine((_engine, s) => {
    selectDevUnit(s,'irelia');
    const p=s.player;
    const sample=(kind:'physical'|'magic'|'true')=>{
      p.hp=p.maxHp;p.invulnTimer=0;
      return damagePlayer(s,100,'skill','Thử W','normal',kind)!;
    };
    const normal = (['physical','magic','true'] as const).map(sample);
    assert.equal(normal[2],100,'true damage bypasses normal resistance');
    tryCastAllyChampionSkill(s,'W',true);
    assert.equal(s.yone.shield,0);
    assert.equal(s.yone.shieldTimer,0);
    updateAllyChampionCombat(s,1,true);
    assert.equal(p.cdW,0);
    assert.deepEqual((['physical','magic','true'] as const).map(sample),
      [Math.round(normal[0]*.2),Math.round(normal[1]*.2),60]);
    updateAllyChampionCombat(s,.01,false);
    assert.equal(p.cdW,10);
    assert.deepEqual((['physical','magic','true'] as const).map(sample),normal);
    p.cdW=0;
    tryCastAllyChampionSkill(s,'W',true);
    s.duelStunTimer=.5;
    updateAllyChampionCombat(s,.01,true);
    assert.equal(p.cdW,10);
    assert.equal(sample('true'),100);
  });
});

test('Irelia W short to full charge scales from .55 to 1.35 Attack even with offensive bonuses', () => {
  const dealt:number[] = [];
  for (const charge of [0,1.375,2.75]) withDevEngine((_engine,s)=>{
    selectDevUnit(s,'irelia');
    const p=s.player,enemy=s.enemies[0];
    const attack=computeChampionStats(s.save.level,'irelia',s.save.ioniaGear).attack;
    p.facing=1;
    p.armorPenTimer=1;
    Object.assign(enemy,{x:p.x+80,y:p.y});
    tryCastAllyChampionSkill(s,'W',true);
    if (charge>0) updateAllyChampionCombat(s,charge,true);
    if (charge<2.75) updateAllyChampionCombat(s,0,false);
    const expected=Math.floor(attack*(.55+.8*charge/2.75));
    assert.equal(s.dev.lastDamageDealt,expected);
    assert.ok(s.dev.lastDamageDealt<=attack*1.35);
    assert.equal(p.cdW,10);
    dealt.push(s.dev.lastDamageDealt);
  });
  assert.ok(dealt[0]<dealt[1]&&dealt[1]<dealt[2]);
});

test('Irelia bot guards without a shield during windup and starts cooldown when the attack resolves', () => {
  withDevEngine((engine,s)=>{
    engine.selectDevUnit('yasuo');
    engine.selectDevUnit('irelia_bot');
    const e=s.enemies[0],p=s.player,bot=e.bot;
    s.dev.panelOpen=false;
    s.dev.enemyAiActive=true;
    p.invulnTimer=0; e.x=p.x+90;e.y=p.y;e.onGround=true;
    Object.assign(bot.cooldowns,{q:3,w:0,e:3,r:3,basic:3});
    bot.thinkDelay=0;
    const hit=()=>{damageEnemy(s,e,100,false,false,'Thử khiên','skill','true',undefined,false,{allowRandomCrit:false});return s.dev.lastDamageDealt;};
    assert.equal(hit(),100);
    updateIonianBot(s,e,bot,'irelia',.01);
    assert.equal(bot.ionian.cast, undefined, 'challenge bot holds W with no threat');
    bot.thinkDelay=0; p.attackAnimTimer=.20; p.facing=1;
    updateIonianBot(s,e,bot,'irelia',.01);
    assert.equal(bot.ionian.cast?.move,'w');
    assert.equal(bot.cooldowns.w,0);
    assert.equal(hit(),60);
    updateIonianBot(s,e,bot,'irelia',.24);
    assert.equal(bot.cooldowns.w,0,'still guarding an ongoing threat');
    assert.equal(hit(),60);
    p.attackAnimTimer=0;
    updateIonianBot(s,e,bot,'irelia',.01);
    assert.equal(bot.cooldowns.w,10);
    assert.equal(bot.shield,0);
    assert.equal(hit(),100);
  });
});

test('the bot applies the same Irelia W mark only when the release hits', () => {
  for (const evade of [false,true]) withDevEngine((engine,s) => {
    engine.selectDevUnit('irelia_bot');
    const e=s.enemies[0], p=s.player, bot=e.bot;
    s.dev.panelOpen=false;
    s.dev.enemyAiActive=true;
    p.invulnTimer=0; p.attackAnimTimer=.2;
    e.x=p.x+90; e.y=p.y+p.h-e.h; e.onGround=true;
    Object.assign(bot.cooldowns,{q:3,w:0,e:3,r:3,basic:3});
    bot.thinkDelay=0;
    updateIonianBot(s,e,bot,'irelia',.01);
    assert.equal(bot.ionian.cast?.move,'w');
    assert.equal(bot.ionian.marked,0);
    if (evade) p.x=e.x-500;
    p.attackAnimTimer=0;
    updateIonianBot(s,e,bot,'irelia',.24);
    assert.equal(bot.ionian.marked > 0,!evade);
  });
});

test('Irelia passive counts one W cast across targets, caps at four, refreshes on elite hit and expires', () => {
  withDevEngine((_engine, s) => {
    selectDevUnit(s,'irelia');
    const p=s.player, first=s.enemies[0], v=s.allyChampion;
    p.facing=1;
    Object.assign(first,{x:p.x+67,y:p.y,isBoss:false,isDummy:false,hp:10000});
    const second={...first,uid:first.uid+743,x:p.x+103};
    s.enemies.push(second);
    const base=buildHudSnapshot(s);
    tryCastAllyChampionSkill(s,'W');
    assert.equal(v.ireliaPassiveStacks,1);
    assert.equal(v.ireliaPassiveRemaining,6);
    assert.ok(first.hp<10000&&second.hp<10000);
    updateAllyChampionCombat(s,2);
    assert.equal(v.ireliaPassiveRemaining,4);
    p.basicAttackCooldown=0;
    tryBasicAttackAllyChampion(s);
    assert.equal(v.ireliaPassiveRemaining,4,'small enemies do not refresh on basic attack');
    assert.equal(v.ireliaPassiveStacks,1);
    first.isBoss=true;
    p.basicAttackCooldown=0;
    tryBasicAttackAllyChampion(s);
    assert.equal(v.ireliaPassiveRemaining,6);
    assert.equal(v.ireliaPassiveStacks,1,'boss basic refreshes; does not add a stack');
    for(let i=0;i<5;i++){p.cdW=0;tryCastAllyChampionSkill(s,'W');}
    assert.equal(v.ireliaPassiveStacks,4);
    assert.equal(v.ireliaPassiveRemaining,6);
    const hud=buildHudSnapshot(s);
    assert.equal(hud.attackDamage,base.attackDamage+24);
    assert.ok(Math.abs(hud.attackSpeed-base.attackSpeed*1.2)<1e-8);
    p.basicAttackCooldown=0;
    tryBasicAttackAllyChampion(s);
    assert.ok(Math.abs(p.basicAttackCooldown-1/hud.attackSpeed)<1e-8);
    updateAllyChampionCombat(s,6);
    assert.equal(v.ireliaPassiveStacks,0);
    assert.equal(buildHudSnapshot(s).attackDamage,base.attackDamage);
  });
});

test('Irelia R shares a single stack token across all four blades and a missed W adds none', () => {
  withDevEngine((_engine,s)=>{
    selectDevUnit(s,'irelia');
    const p=s.player, v=s.allyChampion, enemy=s.enemies[0];
    p.facing=1;
    Object.assign(enemy,{x:p.x+350,y:p.y,hp:10000});
    tryCastAllyChampionSkill(s,'W');
    assert.equal(v.ireliaPassiveStacks,0);
    tryCastAllyChampionSkill(s,'R');
    assert.equal(v.ireliaPassiveStacks,0);
    updateAllyChampionCombat(s,.12);
    assert.equal(s.projectiles.length,4);
    assert.equal(new Set(s.projectiles.map((d:any)=>d.ireliaPassiveCast)).size,1);
    for(const d of s.projectiles){d.x=enemy.x+enemy.w/2;d.y=enemy.y+enemy.h/2;}
    updateProjectiles(s,0);
    assert.equal(v.ireliaPassiveStacks,1);
    assert.equal(v.ireliaPassiveRemaining,6);
    assert.ok(enemy.hp<10000);
  });
});

test('Irelia E keeps the first knife fixed, places E2 at the new facing and gives only one stack', () => {
  withDevEngine((_engine,s)=>{
    selectDevUnit(s,'irelia');
    const p=s.player, front=s.enemies[0], v=s.allyChampion;
    p.facing=1;
    const originalX=p.x+p.w/2;
    Object.assign(front,{x:originalX+90,y:p.y,hp:10000,stunTimer:0,ireliaMarkTimer:0});
    const rear={...front,uid:front.uid+1001,x:originalX-120};
    const above={...front,uid:front.uid+1002,x:originalX+70,y:p.y-200};
    const beyond={...front,uid:front.uid+1003,x:originalX+240};
    const outOfNewReach={...front,uid:front.uid+1004,x:originalX-165,w:20};
    s.enemies=[front,rear,above,beyond,outOfNewReach];
    tryCastAllyChampionSkill(s,'E');
    assert.equal(p.cdE,0);
    assert.equal(v.ireliaEPlacement.x1,originalX+200);
    assert.equal(buildHudSnapshot(s).allyChampion?.ireliaERecastRemaining,2);
    assert.ok(s.enemies.every((e:any)=>e.hp===10000&&e.stunTimer===0));
    p.x+=55;p.facing=-1;
    tryCastAllyChampionSkill(s,'E');
    assert.equal(p.cdE,7.5);
    assert.equal(v.ireliaECut.x1,originalX+200);
    assert.equal(v.ireliaECut.x2,originalX+55-170);
    assert.equal(buildHudSnapshot(s).allyChampion?.ireliaERecastRemaining,undefined);
    assert.ok(s.enemies.every((e:any)=>e.hp===10000&&e.stunTimer===0), 'no hit on E2 placement');
    updateAllyChampionCombat(s, .099);
    assert.ok(s.enemies.every((e:any)=>e.hp===10000&&e.stunTimer===0), 'no hit before 100ms');
    p.x += 300;
    updateAllyChampionCombat(s, .001);
    assert.equal(v.ireliaECut.x2,originalX+55-170, 'the second blade does not follow the player');
    for(const e of [front,rear]){
      assert.ok(e.hp<10000);
      assert.equal(e.stunTimer,1);
      assert.equal(e.suspendedTimer,0);
      assert.equal(e.ireliaMarkTimer,3);
    }
    assert.equal(v.ireliaPassiveStacks,1);
    for(const e of [above,beyond,outOfNewReach]){assert.equal(e.hp,10000);assert.equal(e.stunTimer,0);}
  });
});

test('Irelia E plays placement once and a separate cut once, for both manual and automatic E2', () => {
  const saved = soundFX.playIonianCue;
  const cues: string[] = [];
  soundFX.playIonianCue = (champion, cue) => { if (champion === 'irelia') cues.push(cue); };
  try {
    for (const auto of [false, true]) withDevEngine((_engine,s) => {
      cues.length = 0;
      selectDevUnit(s, 'irelia');
      s.enemies = [];
      tryCastAllyChampionSkill(s, 'E');
      assert.deepEqual(cues, ['eplace']);
      if (auto) updateAllyChampionCombat(s, 2);
      else tryCastAllyChampionSkill(s, 'E');
      updateAllyChampionCombat(s, .2);
      assert.deepEqual(cues, ['eplace', 'e']);
    });
  } finally { soundFX.playIonianCue = saved; }
});

test('E auto-places E2 at 2s and cuts 100ms later, including while Irelia holds W', () => {
  withDevEngine((_engine,s)=>{
    selectDevUnit(s,'irelia');
    const p=s.player,e=s.enemies[0],v=s.allyChampion;
    p.facing=1;
    Object.assign(e,{x:p.x+85,y:p.y,hp:10000});
    tryCastAllyChampionSkill(s,'E');
    updateAllyChampionCombat(s,1.99);
    assert.equal(v.ireliaECut,undefined);
    assert.equal(e.hp,10000);
    p.facing=-1;
    tryCastAllyChampionSkill(s,'W',true);
    updateAllyChampionCombat(s,.011,true);
    assert.equal(v.ireliaECut?.x2,p.x+p.w/2-170);
    assert.ok(v.ireliaECut);
    assert.equal(v.ireliaEPlacement,undefined);
    assert.equal(v.actionKind,'w');
    assert.ok(v.ireliaWHold > 0);
    assert.equal(e.hp,10000);
    updateAllyChampionCombat(s,.099,true);
    assert.equal(v.ireliaPassiveStacks,1);
    assert.equal(p.cdE,7.5);
    assert.equal(e.stunTimer,1);
    const hp=e.hp;
    assert.ok(hp<10000);
    updateAllyChampionCombat(s,.12,true);
    assert.equal(e.hp,hp);
  });
});

test('Irelia bot uses R at melee range and counts every colliding blade as one volley', () => {
  withDevEngine((engine,s)=>{
    engine.selectDevUnit('karma');engine.selectDevUnit('irelia_bot');
    s.dev.panelOpen=false;s.dev.enemyAiActive=true;
    const p=s.player,e=s.enemies[0],bot=e.bot;
    e.x=p.x-70;e.y=p.y+p.h-e.h;e.onGround=true;p.invulnTimer=0;
    Object.assign(bot.cooldowns,{q:4,w:4,e:4,r:0,basic:4});bot.thinkDelay=0;
    updateIonianBot(s,e,bot,'irelia',.01);
    assert.equal(bot.ionian.cast?.move,'r');
    updateIonianBot(s,e,bot,'irelia',.34);
    assert.equal(s.projectiles.length,4);
    const raw=s.projectiles[0].damage;
    for(const blade of s.projectiles){blade.x=p.x+p.w/2;blade.y=p.y+p.h/2;}
    updateProjectiles(s,0);
    assert.equal(s.projectiles.length,0);
    assert.equal(s.dev.damageLogs[0].rawDamage,Math.round(raw*4));
    assert.equal(bot.ionian.visual.ireliaPassiveStacks,1);
    assert.ok(bot.ionian.marked>0);
  });
});

test('Irelia bot puts down both E blades before applying the cut or stun', () => {
  withDevEngine((engine,s)=>{
    engine.selectDevUnit('irelia_bot');
    s.dev.panelOpen=false;
    s.dev.enemyAiActive=true;
    const p=s.player, e=s.enemies[0], bot=e.bot;
    e.x=p.x-95; e.y=p.y+p.h-e.h; e.onGround=true;
    p.invulnTimer=0; s.duelStunTimer=0;
    const hp=p.hp;
    Object.assign(bot.cooldowns,{q:3,w:3,e:0,r:3,basic:3});
    bot.thinkDelay=0;
    updateIonianBot(s,e,bot,'irelia',.01);
    assert.ok(bot.ionian.visual.ireliaEPlacement);
    updateIonianBot(s,e,bot,'irelia',.32);
    assert.ok(bot.ionian.visual.ireliaECut);
    assert.equal(p.hp,hp);
    updateIonianBot(s,e,bot,'irelia',.099);
    assert.equal(s.duelStunTimer,0);
    assert.equal(p.hp,hp);
    updateIonianBot(s,e,bot,'irelia',.001);
    assert.equal(s.duelStunTimer,1);
    assert.ok(p.hp<hp);
  });
});

test('Yone shows the shared channel during R preparation only', () => {
  withDevEngine((_engine,s)=>{
    selectDevUnit(s,'yone');
    s.yone.action={kind:'r',elapsed:.10};
    assert.equal(playerSkillChannel(s)?.skill,'R Yone');
    s.yone.action.elapsed=1;
    assert.equal(playerSkillChannel(s),undefined);
    s.yone.action={kind:'q3',elapsed:.1};
    assert.equal(playerSkillChannel(s),undefined);
  });
});

test('Irelia passive badge shows the current stack number without /4', () => {
  withDevEngine((_engine,s)=>{
    selectDevUnit(s,'irelia');
    Object.assign(window,{matchMedia:()=>({matches:false})});
    s.allyChampion.ireliaPassiveStacks=4;
    s.allyChampion.ireliaPassiveRemaining=4.5;
    const html=renderToStaticMarkup(createElement(GameHud,{hud:buildHudSnapshot(s)} as ComponentProps<typeof GameHud>));
    assert.match(html,/text-amber-200">4<\/span>/);
    assert.doesNotMatch(html,/>4\/4<\/span>/);
  });
});

test('Irelia E1 follows her current facing even when an enemy behind her is locked', () => {
  for (const facing of [-1, 1] as const) withDevEngine((engine, s) => {
    selectDevUnit(s, 'irelia');
    s.dev.panelOpen = false;
    engine.setMeleeTargetingEnabled(true);
    const p = s.player, e = s.enemies[0];
    Object.assign(e, { x: p.x - facing * 130, y: p.y });
    p.facing = facing;
    s.rangedBasicTargetUid = e.uid;
    const center = p.x + p.w / 2;
    engine.triggerSkillFromUi('E');
    assert.equal(p.facing, facing);
    assert.equal(s.allyChampion.ireliaEPlacement.x1, center + facing * 200);
    assert.equal(s.rangedBasicTargetUid, e.uid);
  });
});

test('Irelia E2 can face the same way at a new height; the diagonal cut misses an enemy inside its broad box but off its actual line', () => {
  withDevEngine((engine, s) => {
    selectDevUnit(s, 'irelia');
    const p = s.player, dummy = s.enemies[0], v = s.allyChampion;
    p.facing = 1;
    engine.triggerSkillFromUi('E');
    const first = { ...v.ireliaEPlacement };
    p.x += 250;
    p.y -= 180;
    Object.assign(dummy, { x: first.x1 + 110, y: first.y1 - 114, w: 22, h: 32, hp: 10000, stunTimer: 0 });
    const offLine = { ...dummy, uid: dummy.uid + 710, x: first.x1 + 28, y: first.y1 - 177 };
    s.enemies.push(offLine);
    engine.triggerSkillFromUi('E');
    updateAllyChampionCombat(s,.1);
    assert.deepEqual(v.ireliaECut, { x1:first.x1, y1:first.y1, x2:first.x1+220, y2:p.y+p.h*.44, at:s.time });
    assert.equal(dummy.stunTimer, 1);
    assert.equal(offLine.stunTimer, 0);
    assert.equal(offLine.hp, 10000);
  });
});

test('Irelia E travels from an airborne first knife down to a grounded second knife', () => {
  withDevEngine((engine, s) => {
    selectDevUnit(s, 'irelia');
    const p = s.player, target = s.enemies[0], v = s.allyChampion;
    const groundY = p.y;
    p.facing = 1;
    p.y -= 190;
    p.onGround = false;
    engine.triggerSkillFromUi('E');
    const first = { ...v.ireliaEPlacement };
    p.y = groundY;
    p.x += 30; // E2 is 30 px shorter; step forward to align both knives.
    p.onGround = true;
    Object.assign(target, { x: first.x1 - 12, y: first.y1 + 60, w: 24, h: 32, hp: 10000, stunTimer: 0 });
    engine.triggerSkillFromUi('E');
    assert.equal(v.ireliaECut.x1, v.ireliaECut.x2);
    assert.ok(v.ireliaECut.y2 > v.ireliaECut.y1);
    assert.equal(v.ireliaECut.y2, p.y + p.h * .44);
    updateAllyChampionCombat(s,.1);
    assert.equal(target.stunTimer, 1);
  });
});

test('Dev training dummy counts as a champion for Irelia passive refresh on an actual basic hit', () => {
  withDevEngine((_engine, s) => {
    s.enemies = [];
    selectDevUnit(s, 'irelia');
    const dummy = s.enemies[0], p = s.player, v = s.allyChampion;
    assert.equal(dummy.isDummy, true);
    assert.equal(dummy.isBoss, false);
    assert.equal(dummy.bot, undefined);
    Object.assign(dummy, { x:p.x+65, y:p.y, hp:10000 });
    p.facing = 1;
    v.ireliaPassiveStacks = 2;
    v.ireliaPassiveRemaining = 0.7;
    tryBasicAttackAllyChampion(s);
    assert.equal(v.ireliaPassiveRemaining, 6);
    assert.equal(v.ireliaPassiveStacks, 2);
    assert.equal(dummy.isDummy, true);
    assert.equal(dummy.bot, undefined);
  });
});

test('Irelia can chain Q through ten marked targets without hitstop, even with an unmarked target locked', () => {
  withDevEngine((engine, s) => {
    selectDevUnit(s, 'irelia');
    const p = s.player, base = s.enemies[0];
    p.x = 350;
    p.facing = 1;
    const marked = Array.from({ length: 10 }, (_, i) => ({
      ...base, uid: base.uid + i + 100, isDummy: false, isBoss: false,
      x: p.x + 100 + 78 * i, y: p.y, w: 38, hp: 10000, ireliaMarkTimer: 3,
    }));
    const notMarked = { ...marked[0], uid: base.uid + 500, x:p.x + 70, ireliaMarkTimer: 0 };
    s.enemies = [notMarked,...marked];
    s.rangedBasicTargetUid = notMarked.uid;
    for (let i = 0; i < marked.length; i++) {
      engine.triggerSkillFromUi('Q');
      assert.equal(marked[i].ireliaMarkTimer, 0, `hit nearest remaining mark #${i}`);
      assert.ok(marked[i].hp < 10000);
      assert.equal(p.cdQ, 0);
      assert.equal(s.hitstopTimer, 0);
      assert.equal(notMarked.hp, 10000);
      if (i === 1) {
        assert.equal(s.allyChampion.ireliaQVisual.chained, true);
        assert.ok(s.allyChampion.ireliaQVisual.fromX < marked[0].x,
          'an immediate second Q starts at the currently displayed position, not the previous physics endpoint');
      }
      s.time += .055;
    }
  });
});

test('Irelia Q resets on unmarked kills, but not on an unmarked survivor or in empty space', () => {
  for (const kind of ['kill', 'near-full-kill', 'survivor', 'empty']) withDevEngine((engine,s)=>{
    selectDevUnit(s,'irelia');
    const p=s.player, target=s.enemies[0];
    p.facing=1;
    const killed = kind.endsWith('kill');
    const startingHp = p.hp = p.maxHp - (kind === 'near-full-kill' ? 3 : 100);
    Object.assign(target,{ x:p.x+110, y:p.y, hp:killed?1:10000, isDummy:false, ireliaMarkTimer:0 });
    if(kind==='empty') s.enemies=[];
    engine.triggerSkillFromUi('Q');
    if (killed) {
      assert.equal(target.dead, true);
      assert.equal(p.cdQ, 0);
      assert.equal(p.hp, Math.min(p.maxHp, startingHp + Math.min(35, Math.round(s.dev.lastDamageDealt * .1))));
    } else {
      assert.ok(p.cdQ > 0);
      assert.equal(p.hp, startingHp);
    }
  });
});

test('Irelia R stops the whole volley at its first hit and unfolds from its contact point', () => {
  for (const facing of [-1,1] as const) withDevEngine((engine,s)=>{
    selectDevUnit(s,'irelia');
    const p=s.player, base=s.enemies[0];
    p.facing=facing;
    const a={...base, uid:base.uid+20, x:p.x+145*facing, y:p.y, hp:10000};
    const b={...a, uid:base.uid+21, x:a.x+90*facing};
    s.enemies=[b,a]; // deliberately farther first in the array
    engine.triggerSkillFromUi('R');
    updateAllyChampionCombat(s,.12);
    assert.equal(s.projectiles.length,4);
    const shot=s.projectiles[0];
    const attack=computeChampionStats(s.save.level,'irelia',s.save.ioniaGear).attack;
    assert.ok(s.projectiles.every((blade: {vx: number; damage: number}) =>
      blade.vx === 720 * facing && blade.damage === .85 * attack));
    assert.ok(s.projectiles.every((blade:any)=>blade.ireliaRVolleyVisual===shot.ireliaRVolleyVisual));
    assert.equal(s.slashArcs.filter((arc:any)=>arc.kind==='irelia_r_wall').length,0);
    for(let i=0;i<35;i++) updateProjectiles(s,1/60);
    const walls = s.slashArcs.filter((arc:any)=>arc.kind==='irelia_r_wall');
    assert.equal(walls.length,1);
    assert.equal(s.projectiles.length,0);
    assert.equal(walls[0].life, 2);
    assert.equal(walls[0].ireliaRSlow.hitTarget, a);
    assert.equal(walls[0].x, facing===1?a.x:a.x+a.w);
    assert.equal(walls[0].y,a.y+a.h);
    assert.ok(walls[0].ireliaRImpactY >= a.y && walls[0].ireliaRImpactY <= a.y+a.h);
    assert.equal(a.ireliaMarkTimer,3);
    assert.equal(b.ireliaMarkTimer,undefined);
    assert.equal(b.hp,10000);
  });
});

test('interrupting Irelia before the R hand snap emits no volley', () => {
  withDevEngine((engine,s)=>{
    selectDevUnit(s,'irelia');
    engine.triggerSkillFromUi('R');
    updateAllyChampionCombat(s,.07);
    s.duelStunTimer=.1;
    updateAllyChampionCombat(s,.1);
    assert.equal(s.projectiles.length,0);
    assert.equal(s.allyChampion.actionKind,'none');
    assert.equal(s.allyChampion.ireliaRLaunch,undefined);
  });
});

test('Dev practice row supports 10 or 15 one-HP stationary minions, and a real Q kill chain, with the village dummy in the middle', () => {
  withDevEngine((engine,s)=>{
    selectDevUnit(s,'irelia');
    for (const count of [10,15] as const) {
      engine.spawnDevPracticeLine(count);
      const village = REGIONS.ionia_village, p = s.player;
      const row = s.enemies.filter((e:any) => e.devPracticeMinion);
      const dummy = s.enemies.find((e:any) => e.isDummy && e.spawnIndex >= 0);
      assert.equal(dummy.x+dummy.w/2, Math.floor(village.width/2));
      assert.equal(row.length,count);
      assert.ok(row.every((e:any) => e.onGround && e.hp===1 && e.maxHp===1 && !e.isDummy));
      assert.ok(row.every((e:any,i:number) => i===0 || e.x-row[i-1].x===72));
      assert.ok(row[count-1].x+row[count-1].w < village.width-20);
      assert.equal(s.dev.noCooldown,false);
      s.dev.enemyAiActive=true;
      s.dev.panelOpen=false;
      const before = row.map((e:any)=>e.x);
      for(let i=0;i<85;i++)updateEnemies(s,1/60);
      assert.deepEqual(row.map((e:any)=>e.x),before);
      assert.ok(row.every((e:any)=>e.aiState==='patrol'));
      for(let i=0;i<count;i++){
        engine.triggerSkillFromUi('Q');
        assert.equal(row[i].dead,true,`Q killed minion ${i+1} of ${count}`);
        assert.equal(p.cdQ,0);
        s.time += .12;
      }
      assert.equal(dummy.dead,false);
    }
  });
});

test('a marked target outside Irelia Q range does not pull her or consume its mark', () => {
  withDevEngine((engine,s)=>{
    selectDevUnit(s,'irelia');
    const p=s.player, target=s.enemies[0];
    p.facing=1;
    p.x=800;
    s.enemies=[target];
    Object.assign(target,{x:p.x-600, y:p.y, ireliaMarkTimer:3});
    const hp=target.hp, before=p.x;
    engine.triggerSkillFromUi('Q');
    assert.equal(p.x,before-180,'dashes toward the distant mark despite initially facing right');
    assert.equal(p.facing,-1);
    assert.equal(target.hp,hp);
    assert.equal(target.ireliaMarkTimer,3);
    assert.ok(p.cdQ>0);
  });
});

test('Irelia Q obeys focus when all marked targets are out of range, and never swaps an out-of-range focus for a closer unmarked enemy', () => {
  for (const farFocus of [false,true]) withDevEngine((engine,s)=>{
    selectDevUnit(s,'irelia');
    const p=s.player, base=s.enemies[0];
    p.x=520; p.facing=1;
    s.cameraX=0; s.cameraY=0;
    const close={...base,uid:base.uid+10,x:p.x+86,y:p.y,hp:10000,isDummy:false,ireliaMarkTimer:0};
    const focus={...close,uid:base.uid+11,x:p.x+(farFocus?420:200)};
    const remote={...close,uid:base.uid+12,x:p.x-471,ireliaMarkTimer:3};
    s.enemies=[close,focus,remote];
    s.rangedBasicTargetUid=focus.uid;
    const start=p.x;
    engine.triggerSkillFromUi('Q');
    assert.equal(close.hp,10000);
    assert.equal(remote.hp,10000);
    assert.equal(remote.ireliaMarkTimer,3);
    if(farFocus){assert.equal(p.x,start+180);assert.equal(focus.hp,10000);}
    else assert.ok(focus.hp<10000);
    assert.ok(p.cdQ>0);
  });
});

test('backtick immediately turns the player toward each new focus without auto-pursuit', () => {
  for (const champion of ['yasuo','yone','irelia','shen','karma'] as const) withDevEngine((engine,s)=>{
    selectDevUnit(s,champion);
    s.dev.panelOpen=false;
    engine.setMeleeTargetingEnabled(false);
    s.cameraX=0; s.cameraY=0;
    const p=s.player, e=s.enemies[0], start=p.x;
    Object.assign(e,{ x:start-96, y:p.y });
    const right={...e,uid:e.uid+99,x:start+174};
    s.enemies=[e,right]; s.rangedBasicTargetUid=right.uid; p.facing=1;
    const press=()=>engine.handleKeyDown({code:'Backquote',preventDefault(){}});
    press();
    assert.equal(s.rangedBasicTargetUid,e.uid,champion);
    assert.equal(p.facing,-1,champion);
    assert.equal(p.x,start,champion);
    assert.equal(engine.meleeAttackOrder,undefined);
    press();
    assert.equal(s.rangedBasicTargetUid,right.uid,champion);
    assert.equal(p.facing,1,champion);
    assert.equal(p.x,start,champion);
  });
});

test('focusing an elevated target turns only by its horizontal offset and never moves the player', () => {
  for (const offset of [-120,0,120]) withDevEngine((engine,s)=>{
    selectDevUnit(s,'irelia');
    s.dev.panelOpen=false; s.cameraX=0; s.cameraY=0;
    const p=s.player, target=s.enemies[0], startY=p.y;
    p.facing=1;
    Object.assign(target,{ x:p.x+(p.w-target.w)/2+offset, y: p.y-220 });
    s.enemies=[target];
    engine.handleKeyDown({code:'Backquote',preventDefault(){}});
    assert.equal(s.rangedBasicTargetUid,target.uid);
    assert.equal(p.facing,offset<0?-1:1);
    assert.equal(p.y,startY);
    assert.equal(engine.meleeAttackOrder,undefined);
  });
});

test('backtick then one tap of A pursues the selected upper ledge target and attacks', () => {
  withDevEngine((engine,s)=>{
    selectDevUnit(s,'irelia');
    s.dev.panelOpen=false;
    engine.setMeleeTargetingEnabled(false);
    s.cameraX=0; s.cameraY=0;
    const region=REGIONS.ionia_village, saved=region.platforms;
    const p=s.player, target=s.enemies[0];
    try {
      region.platforms=[
        { x:55, y:700, w:200, h:45, oneWay:true },
        { x:335, y:620, w:235, h:45, oneWay:true },
      ];
      Object.assign(p,{x:186,y:700-p.h,onGround:true,vx:0,vy:0,facing:-1});
      Object.assign(target,{x:391,y:620-target.h,onGround:true,hp:10000});
      s.enemies=[target];
      const down=(code:string)=>engine.handleKeyDown({code,preventDefault(){}});
      down('Backquote');
      assert.equal(s.rangedBasicTargetUid,target.uid);
      assert.equal(p.facing,1);
      down('KeyA');
      engine.handleKeyUp({code:'KeyA'});
      let jumped=false;
      for(let i=0;i<190&&!p.basicAttackCooldown;i++){
        engine.handleInputs(1/60);
        updatePlayerPhysics(s,1/60);
        engine.justPressedKeys.clear();
        jumped ||= !p.onGround;
      }
      assert.ok(jumped);
      assert.equal(p.y+p.h,620);
      assert.ok(target.hp<10000);
      assert.equal(engine.meleeAttackOrder,undefined);
    } finally {
      region.platforms=saved;
    }
  });
});

test('optional auto-attack on focus is off by default and a new key-selected target keeps getting hit until canceled', () => {
  withDevEngine((engine,s)=>{
    selectDevUnit(s,'irelia');
    s.dev.panelOpen=false;
    s.cameraX=0; s.cameraY=0;
    const p=s.player, target=s.enemies[0];
    Object.assign(p,{x:400,y:REGIONS.ionia_village.groundY-p.h,onGround:true});
    Object.assign(target,{x:680,y:p.y,hp:10000,isDummy:false});
    s.enemies=[target];
    const press=()=>engine.handleKeyDown({code:'Backquote',preventDefault(){}});
    assert.equal(s.autoAttackOnFocus,false);
    press();
    assert.equal(engine.meleeAttackOrder,undefined);
    engine.setAutoAttackOnFocus(true);
    s.rangedBasicTargetUid=undefined;
    press();
    assert.equal(engine.meleeAttackOrder.uid,target.uid);
    for(let i=0;i<150&&!p.basicAttackCooldown;i++){
      engine.handleInputs(1/60); updatePlayerPhysics(s,1/60);
      engine.justPressedKeys.clear();
    }
    assert.ok(target.hp<10000);
    const firstHP = target.hp;
    assert.equal(engine.meleeAttackOrder.uid,target.uid);
    press();
    assert.equal(engine.meleeAttackOrder.uid,target.uid);
    const dt = 1/60;
    for (let i = 0; i < 150 && target.hp === firstHP; i++) {
      p.basicAttackCooldown = Math.max(0, p.basicAttackCooldown - dt);
      p.attackAnimTimer = Math.max(0, p.attackAnimTimer - dt);
      engine.handleInputs(dt);
      updatePlayerPhysics(s, dt);
      engine.justPressedKeys.clear();
    }
    assert.ok(target.hp < firstHP, 'another hit lands without pressing A');
    engine.handleKeyDown({code:'ArrowLeft',preventDefault(){}});
    assert.equal(engine.meleeAttackOrder,undefined,'manual movement cancels auto-attack');
    engine.handleKeyUp({code:'ArrowLeft'});
    press();
    assert.equal(engine.meleeAttackOrder.uid,target.uid,'deliberate refocus can restart the attack');
    const menu=renderToStaticMarkup(createElement(GameModals,{
      gameState:'PAUSED',activeModal:'AUDIO',hud:buildHudSnapshot(s),autoAttackOnFocus:true,
    } as ComponentProps<typeof GameModals>));
    assert.match(menu,/aria-label="Tự đánh khi đổi mục tiêu"[^>]*checked/);
  });
});

test('mobile attack tap acquires a visible target and keeps attacking with auto-focus on', () => {
  for(const champ of ['yasuo','yone','shen','irelia','karma'] as const) withDevEngine((engine,s)=>{
    selectDevUnit(s,champ);
    s.dev.panelOpen=false; s.dev.enemyAiActive=false; s.cameraX=300; s.cameraY=180;
    s.getViewportSize=()=>({viewW:390,viewH:844});
    const p=s.player,target=s.enemies[0],floor=REGIONS.ionia_village.groundY;
    Object.assign(p,{x:350,y:floor-p.h,onGround:true,vx:0,vy:0});
    Object.assign(target,{x:530,y:floor-target.h,onGround:true,hp:10000,maxHp:10000,isDummy:false});
    s.enemies=[target,{...target,uid:target.uid+1,x:800}];
    engine.setMeleeTargetingEnabled(false);
    engine.setAutoAttackOnFocus(true);
    // A very short tap during hitstop must survive the clearing of justPressedKeys.
    s.hitstopTimer=.03;
    engine.setTouchKey('MobileAttack',true);
    engine.setTouchKey('MobileAttack',false);
    assert.equal(s.rangedBasicTargetUid,target.uid);
    assert.equal(engine.meleeAttackOrder.repeat,true);
    engine.update(1/60);
    const dt=1/60;
    for(let i=0;i<240&&target.hp===10000;i++){
      engine.update(dt);
    }
    assert.ok(target.hp<10000,champ+' lands a hit');
    const hp=target.hp;
    for(let i=0;i<240&&target.hp===hp;i++)engine.update(dt);
    assert.ok(target.hp<hp,champ+' continues without holding attack');
    engine.setTouchKey('ArrowLeft',true);
    assert.equal(engine.meleeAttackOrder,undefined);
    engine.setTouchKey('ArrowLeft',false);
  });
});

test('mobile cycle, direct attack restart and tap when auto-focus is off preserve manual controls', ()=>withDevEngine((engine,s)=>{
  selectDevUnit(s,'irelia');s.dev.panelOpen=false;s.dev.enemyAiActive=false;
  s.cameraX=300;s.cameraY=180;s.getViewportSize=()=>({viewW:390,viewH:844});
  const p=s.player,a=s.enemies[0],floor=REGIONS.ionia_village.groundY;
  Object.assign(p,{x:400,y:floor-p.h,onGround:true,vx:0,vy:0});
  Object.assign(a,{x:470,y:floor-a.h,hp:10000,maxHp:10000,isDummy:false});
  const b={...a,uid:a.uid+1,x:580};s.enemies=[a,b];
  engine.setAutoAttackOnFocus(true);
  engine.cycleBasicTarget();
  assert.equal(engine.meleeAttackOrder.uid,b.uid);
  engine.cycleBasicTarget();
  assert.equal(engine.meleeAttackOrder.uid,a.uid);
  engine.setTouchKey('KeyQ',true);engine.setTouchKey('KeyQ',false);
  assert.equal(engine.meleeAttackOrder,undefined);
  engine.justPressedKeys.clear();
  engine.setTouchKey('MobileAttack',true);engine.setTouchKey('MobileAttack',false);
  assert.equal(engine.meleeAttackOrder.uid,a.uid);
  assert.equal(engine.meleeAttackOrder.repeat,true);
  engine.setAutoAttackOnFocus(false);
  engine.setTouchKey('MobileAttack',true);engine.setTouchKey('MobileAttack',false);
  assert.equal(engine.meleeAttackOrder.repeat,false);
  engine.handleInputs(1/60);
  assert.equal(engine.meleeAttackOrder,undefined,'one tap with auto off performs one hit');
  assert.ok(a.hp<10000);
}));

test('auto-focus attack uses Karma ranged reach without changing ordinary manual attack behavior', () => {
  withDevEngine((engine,s)=>{
    selectDevUnit(s,'karma');
    s.dev.panelOpen=false; s.cameraX=0;s.cameraY=0;
    const p=s.player,target=s.enemies[0];
    Object.assign(p,{x:380,y:REGIONS.ionia_village.groundY-p.h,onGround:true});
    Object.assign(target,{x:p.x+590,y:p.y,hp:10000});
    s.enemies=[target];
    engine.setAutoAttackOnFocus(true);
    engine.handleKeyDown({code:'Backquote',preventDefault(){}});
    assert.equal(engine.meleeAttackOrder.uid,target.uid);
    const oldX=p.x;
    for(let i=0;i<150&&!p.basicAttackCooldown;i++){
      engine.handleInputs(1/60); updatePlayerPhysics(s,1/60);
      engine.justPressedKeys.clear();
    }
    assert.ok(p.x>oldX && p.x<oldX+280,'Karma approaches, then shoots from range');
    assert.ok(s.projectiles.length>0);
    assert.equal(engine.meleeAttackOrder.uid,target.uid);
    target.dead = true;
    p.attackAnimTimer = 0;
    engine.handleInputs(1/60);
    assert.equal(engine.meleeAttackOrder,undefined,'a dead target cancels the order');
  });
});

test('Yasuo Wind Wall blocks Karma bot W pulses and stun only while crossing the still-active wire', () => {
  for (const empowered of [false,true]) for (const clearsEarly of [false,true]) withDevEngine((engine,s)=>{
    engine.selectDevUnit('karma_bot');
    s.dev.panelOpen=false;
    const p=s.player,e=s.enemies[0], bot=e.bot;
    Object.assign(e,{x:p.x+120,y:p.y+p.h-e.h,onGround:true});
    p.facing=1;
    p.passiveCd=99;
    bot.thinkDelay=5;
    updateIonianBot(s,e,bot,'karma',.016);
    const brain=bot.ionian;
    brain.visual.karmaMantra=empowered;
    brain.visual.karmaMantraTimer=10;
    Object.assign(bot.cooldowns,{q:30,w:0,e:30,r:30,basic:30});
    bot.thinkDelay=0;
    updateIonianBot(s,e,bot,'karma',.016);
    updateIonianBot(s,e,bot,'karma',.33);
    assert.ok(brain.tether>0);
    const mantraPower = brain.wTimeline.magicPower;
    engine.triggerSkillFromUi('W');
    assert.equal(s.windWalls.length,1);
    const before = s.dev.totalDamageTaken;
    updateIonianBot(s,e,bot,'karma',.46);
    assert.ok(brain.tether>0,'a blocked wire remains live');
    assert.ok(brain.visual.beamEffect,'the link is still visible');
    assert.equal(s.dev.totalDamageTaken,before);
    assert.equal(s.duelStunTimer,0);
    if(clearsEarly) s.windWalls=[];
    if (empowered && clearsEarly) {
      const rBefore = bot.cooldowns.r;
      updateIonianBot(s,e,bot,'karma',.45);
      const pulses = s.dev.damageLogs.filter((entry: {sourceName: string}) => entry.sourceName.includes('W Cường hóa Dây'));
      assert.equal(pulses.length,1,'the blocked pulse is not replayed');
      assert.equal(pulses[0].rawDamage, Math.round(mantraPower * .12));
      assert.equal(bot.cooldowns.r, rBefore, 'Mantra W pulses never refund R');
      assert.equal(s.duelStunTimer,0);
    }
    if(!empowered && clearsEarly){
      updateIonianBot(s,e,bot,'karma',.45);
      const ticks=s.dev.damageLogs.filter((entry:any)=>entry.sourceName.includes('W Dây'));
      assert.equal(ticks.length,1,'do not replay the pulse that the wall had blocked');
    }
    updateIonianBot(s,e,bot,'karma',2);
    assert.equal(brain.tether,0);
    assert.equal(s.duelStunTimer,clearsEarly?(empowered?1.5:.75):0);
    if(!clearsEarly) assert.equal(s.dev.totalDamageTaken,before);
    if (empowered && clearsEarly) {
      assert.ok(s.dev.totalDamageTaken > before);
      const log = s.dev.damageLogs.find((entry: {sourceName: string}) => entry.sourceName.includes('W Cường hóa Nổ'));
      assert.equal(log?.rawDamage, Math.round(mantraPower * .69));
    }
  });
});

test('Wind Wall can protect just one target from Karma empowered W', () => {
  withDevEngine((_engine,s)=>{
    s.enemies=[];
    selectDevUnit(s,'karma');
    const p=s.player,guarded=s.enemies[0],other={...guarded,uid:guarded.uid+900};
    Object.assign(guarded,{x:p.x+170,y:p.y,stunTimer:0});
    Object.assign(other,{x:p.x-155,y:p.y,stunTimer:0});
    s.enemies.push(other);
    s.windWalls=[{x:p.x+p.w+30,y:p.y-20,w:26,h:p.h+40,life:2,maxLife:2,facing:-1,owner:guarded}];
    tryCastAllyChampionSkill(s,'R');
    tryCastAllyChampionSkill(s,'W');
    assert.equal(s.allyChampion.karmaMantraTether.uids.length,2);
    const guardedHp = guarded.hp;
    updateAllyChampionCombat(s,1.76);
    assert.equal(guarded.hp,guardedHp);
    assert.equal(guarded.stunTimer,0);
    assert.equal(other.stunTimer,1.5);
    assert.equal(s.dev.damageLogs.filter((entry: {sourceName: string}) => entry.sourceName.includes('W Chuyên Tâm (Mantra)')).length,4);
  });
});

test('A immediately faces the locked target behind the player even before it can attack', () => {
  withDevEngine((engine,s)=>{
    selectDevUnit(s,'irelia');
    s.dev.panelOpen=false;
    s.cameraX=0; s.cameraY=0;
    const p=s.player, target=s.enemies[0];
    p.x=631; p.facing=1; p.onGround=true; p.basicAttackCooldown=1;
    Object.assign(target,{x:350,y:p.y-205});
    s.enemies=[target]; s.rangedBasicTargetUid=target.uid;
    engine.handleKeyDown({code:'KeyA',preventDefault(){}});
    engine.handleInputs(1/60);
    assert.equal(p.facing,-1);
    assert.equal(p.basicAttackCooldown,1);
    assert.equal(s.rangedBasicTargetUid,target.uid);
  });
});

test('locked melee auto-attack descends onto the selected enemy ledge in the real ravine', () => {
  for (const [high, startX, low] of [[844, 850, 928], [520, 1580, 634]] as const) withDevEngine((engine, s) => {
    engine.startNewGame();
    const p = s.player;
    const target = s.enemies.find((e: any) => e.y + e.h === low)!;
    const region = REGIONS.wasteland_prologue;
    target.hp = target.maxHp = 10000;
    target.attackCooldown = 999;
    target.stunTimer = 60; // Isolate the route to a stationary lower target.
    s.enemies = [target];
    Object.assign(p, {x:startX, y:high-p.h, onGround:true, vx:0, vy:0});
    s.cameraX = Math.max(0, startX-420);
    s.cameraY = Math.max(0, high-410);
    assert.equal(s.save.currentRegion, region.id);
    engine.setAutoAttackOnFocus(true);
    engine.handleKeyDown({code:'Backquote',preventDefault(){}});
    assert.equal(s.rangedBasicTargetUid,target.uid);
    const landings: number[] = [];
    for (let i=0; i<270 && target.hp===10000; i++) {
      engine.update(1/60);
      if (p.onGround && landings.at(-1)!==p.y+p.h) landings.push(p.y+p.h);
    }
    assert.ok(target.hp < 10000, `failed to attack from ${high} to ${low}; landings: ${landings.join(',')}`);
    assert.equal(p.y+p.h, target.y+target.h);
    assert.equal(s.gameState,'PLAYING');
  });
});

test('auto-attack does not settle on the upper ledge just because melee reach overlaps the lower target', () => {
  withDevEngine((engine, s) => {
    selectDevUnit(s,'irelia');
    s.dev.panelOpen = false;
    const p = s.player, target = s.enemies[0], region = REGIONS.ionia_village;
    const saved = region.platforms;
    try {
      region.platforms = [{x:100,y:700,w:440,h:70},{x:360,y:650,w:250,h:35}];
      Object.assign(p,{x:425,y:650-p.h,onGround:true,vx:0,vy:0});
      Object.assign(target,{x:382,y:700-target.h,onGround:true,hp:10000,maxHp:10000,isDummy:false});
      s.enemies = [target];
      s.cameraX = s.cameraY = 0;
      engine.setAutoAttackOnFocus(true);
      engine.handleKeyDown({code:'Backquote',preventDefault(){}});
      for (let i=0;i<210 && target.hp===10000;i++) engine.update(1/60);
      assert.ok(target.hp < 10000);
      assert.equal(p.y+p.h,700,'the first damaging hit must be delivered on the lower ledge');
    } finally { region.platforms=saved; }
  });
});

test('Đèo Gió: switching from an already attacked enemy to a lower target closes in and lands real hits on B', () => {
  withDevEngine((engine,s) => {
    engine.startNewGame();
    const p=s.player;
    const a=s.enemies.find((e:any)=>e.y+e.h===844)!;
    const b=s.enemies.find((e:any)=>e.y+e.h===928)!;
    for (const e of [a,b]) Object.assign(e,{hp:10000,maxHp:10000,stunTimer:60});
    Object.assign(p,{x:902,y:844-p.h,onGround:true});
    s.enemies=[a,b]; s.cameraX=420;s.cameraY=430;
    engine.setAutoAttackOnFocus(true);
    s.rangedBasicTargetUid=b.uid;
    const press=()=>engine.handleKeyDown({code:'Backquote',preventDefault(){}});
    press();
    assert.equal(s.rangedBasicTargetUid,a.uid);
    for(let i=0;i<120&&a.hp===10000;i++)engine.update(1/60);
    assert.ok(a.hp<10000);
    press();
    assert.equal(s.rangedBasicTargetUid,b.uid);
    for(let i=0;i<280&&b.hp===10000;i++)engine.update(1/60);
    assert.ok(b.hp<10000);
    assert.equal(p.y+p.h,b.y+b.h);
    const bHp=b.hp;
    for(let i=0;i<100;i++)engine.update(1/60);
    assert.ok(b.hp<bHp,'second target continues taking damage after the first hit');
  });
});

test('Irelia W plays the charge once and the slash once for release, timeout or interruption', () => {
  const charge = soundFX.playIreliaWCharge, cue = soundFX.playIonianCue;
  const played: string[] = [];
  soundFX.playIreliaWCharge = () => { played.push('charge'); };
  soundFX.playIonianCue = (champ, name) => { if (champ === 'irelia' && name === 'w') played.push('slash'); };
  try {
    for (const reason of ['release','timeout','stun','tap','cancel'] as const) withDevEngine((engine,s)=>{
      selectDevUnit(s,'irelia');
      played.length = 0;
      tryCastAllyChampionSkill(s,'W',reason !== 'tap');
      if (reason !== 'tap') assert.deepEqual([...played], ['charge']);
      if (reason === 'release') {
        for (let i=0; i<6; i++) updateAllyChampionCombat(s,.1,true);
        assert.deepEqual([...played],['charge']);
        updateAllyChampionCombat(s,.01,false);
      }
      if (reason === 'timeout') updateAllyChampionCombat(s,3,true);
      if (reason === 'stun') { s.duelStunTimer = 1; updateAllyChampionCombat(s,.01,true); }
      if (reason === 'cancel') engine.setGameState('PAUSED');
      updateAllyChampionCombat(s,.1,false);
      assert.deepEqual([...played],reason === 'tap' ? ['slash'] : reason === 'cancel' ? ['charge'] : ['charge','slash']);
    });
  } finally { soundFX.playIreliaWCharge = charge; soundFX.playIonianCue = cue; }
});

test('Irelia basic hits at 80 px but misses at 85 px; auto-approach recognizes the same reach', () => {
  withDevEngine((engine,s) => {
    selectDevUnit(s,'irelia');
    s.dev.panelOpen=false; s.dev.enemyAiActive=false;
    const p=s.player, e=s.enemies[0], floor=REGIONS.ionia_village.groundY;
    Object.assign(p,{x:360,y:floor-p.h,onGround:true,facing:1});
    Object.assign(e,{x:p.x+p.w/2+85,y:floor-e.h,onGround:true,isDummy:false,hp:10000,maxHp:10000});
    s.enemies=[e];
    tryBasicAttackAllyChampion(s);
    assert.equal(e.hp,10000,'old range no longer hits');
    p.basicAttackCooldown=p.attackAnimTimer=0;
    e.x=p.x+p.w/2+80;
    tryBasicAttackAllyChampion(s);
    assert.ok(e.hp<10000,'exact new edge still hits');
    p.basicAttackCooldown=p.attackAnimTimer=0;
    e.hp=10000;
    e.x=p.x+p.w/2+86;
    s.cameraX=s.cameraY=0;
    engine.setAutoAttackOnFocus(true);
    engine.handleKeyDown({code:'Backquote',preventDefault(){}});
    const startX=p.x;
    for(let i=0;i<90 && e.hp===10000;i++)engine.update(1/60);
    assert.ok(p.x>startX,'auto attack steps into the shorter range');
    assert.ok(e.hp<10000);
  });
});

test('Irelia bot steps in past the old movement threshold before starting her shorter basic attack', () => {
  withDevEngine((engine,s) => {
    engine.selectDevUnit('irelia_bot');
    s.dev.panelOpen=false;
    s.dev.enemyAiActive=true;
    const p=s.player,e=s.enemies[0],floor=REGIONS.ionia_village.groundY;
    p.invulnTimer=0;
    Object.assign(p,{x:950,y:floor-p.h,onGround:true});
    Object.assign(e,{x:p.x+p.w/2-75-e.w/2,y:floor-e.h,onGround:true});
    const startX=e.x;
    Object.assign(e.bot.cooldowns,{q:99,w:99,e:99,r:99,basic:0});
    e.bot.thinkDelay=0;
    updateEnemies(s,1/60);
    assert.ok(e.x>startX,'near but outside the new reach, so keep approaching');
    assert.equal(e.bot.ionian?.cast,undefined);
    for (let i=0;i<60 && !e.bot.ionian?.cast;i++) updateEnemies(s,1/60);
    assert.equal(e.bot.ionian?.cast?.move,'basic');
  });
});

test('Irelia R expires short of an enemy that was in range before the nerf', () => {
  withDevEngine((engine, s) => {
    selectDevUnit(s, 'irelia');
    const p = s.player, e = s.enemies[0];
    p.facing = 1;
    e.x = p.x + p.w / 2 + 495;
    e.y = p.y;
    s.enemies = [e];
    engine.triggerSkillFromUi('R');
    updateAllyChampionCombat(s, .12);
    assert.equal(s.projectiles.length, 4);
    for (let i = 0; i < 46; i++) updateProjectiles(s, 1 / 60);
    assert.equal(s.projectiles.length, 0);
    assert.equal(s.slashArcs.some((arc: {kind: string}) => arc.kind === 'irelia_r_wall'), false);
    assert.equal(e.ireliaMarkTimer, undefined);
  });
});

test('Irelia Q locks a marked target at 300 px but misses beyond the new limit', () => {
  for (const distance of [300, 301]) withDevEngine((engine, s) => {
    selectDevUnit(s, 'irelia');
    const p = s.player, target = s.enemies[0];
    p.facing = 1;
    Object.assign(target, { x: p.x + (p.w - target.w) / 2 + distance, y: p.y,
      ireliaMarkTimer: 3, hp: 10000 });
    engine.triggerSkillFromUi('Q');
    assert.equal(target.ireliaMarkTimer, distance === 300 ? 0 : 3);
  });
});

for (const [kind, hz] of [['irelia_bot', 60], ['irelia_bot', 25], ['yasuo_bot', 60], ['yone_bot', 60], ['shen_bot', 60], ['karma_bot', 60]] as const) {
  test(`Dev ${kind} pursues Karma up adjacent bậc, follows her down, and resumes combat at ${hz} Hz`, () => {
    withDevEngine((engine, s) => {
      engine.selectDevUnit('karma');
      engine.selectDevUnit(kind);
      engine.setDevPanelOpen(false);
      const e = s.enemies.find((enemy: {kind: string}) => enemy.kind === kind);
      const p = s.player;
      const map = REGIONS.ionia_village;
      const low = map.platforms[3], high = map.platforms[4];
      assert.ok(low.oneWay && high.oneWay && low.y > high.y);
      const place = (body: typeof e, x: number, y: number) =>
        Object.assign(body, { x: x - body.w / 2, y: y - body.h, vx: 0, vy: 0, onGround: true });
      place(e, low.x + low.w - 30, low.y);
      place(p, high.x + 55, high.y);
      const tick = () => engine.update(1 / hz);
      const arrived = (y: number) => {
        for (let n = 0; n < 6 * hz; n++) {
          tick();
          if (e.onGround && Math.abs(e.y + e.h - y) < .01) return true;
        }
        return false;
      };
      assert.ok(arrived(high.y), 'bot must land on the higher platform');
      place(p, high.x + 100, map.groundY);
      assert.ok(arrived(map.groundY), 'bot must descend to ground beneath the upper platform');
      p.invulnTimer = 0;
      const hp = p.hp;
      for (let n = 0; n < 8 * hz && p.hp === hp; n++) tick();
      assert.ok(p.hp < hp || s.dev.totalDamageTaken > 0, 'bot must resume attacking after landing');
    });
  });
}

test('Dev Irelia routes from ground to the highest distant platform via intermediate ledges', () => {
  withDevEngine((engine, s) => {
    engine.selectDevUnit('karma');
    engine.selectDevUnit('irelia_bot');
    engine.setDevPanelOpen(false);
    const e = s.enemies.find((enemy: {kind: string}) => enemy.kind === 'irelia_bot');
    const p = s.player, map = REGIONS.ionia_village, high = map.platforms[4];
    Object.assign(p,{x: high.x + 55 - p.w / 2, y: high.y - p.h, vx: 0, vy: 0, onGround: true});
    Object.assign(e,{x: 1100 - e.w / 2, y: map.groundY - e.h, vx: 0, vy: 0, onGround: true});
    const feet = new Set<number>();
    for (let i = 0; i < 8 * 60; i++) {
      engine.update(1 / 60);
      if (e.onGround) feet.add(e.y + e.h);
      if (feet.has(high.y)) break;
    }
    assert.ok(feet.has(map.platforms[3].y));
    assert.ok(feet.has(high.y));
  });
});

test('Yone cannot use stale no-cooldown outside Dev for W or the E return', () => {
  withDevEngine((engine, s) => {
    engine.selectDevUnit('yone');
    s.dev.isDevMode = false;
    s.dev.noCooldown = true;
    s.getChampion = () => 'yone';
    s.player.cdW = 3;
    tryCastYoneSkill(s,'W');
    assert.equal(s.player.cdW,3);
    assert.equal(s.yone.action,null);
    tryCastYoneSkill(s,'E');
    updateYoneCombat(s,.7);
    assert.ok(s.yone.spirit);
    tryCastYoneSkill(s,'E');
    for(let i=0;i<60 && s.yone.spirit;i++) updateYoneCombat(s,1/60);
    assert.equal(s.yone.spirit,null);
    assert.equal(s.player.cdE,s.player.maxCdE);
    assert.ok(s.player.cdE>0);
  });
});

test('Dev Hồi đầy clears Yone E and CC, heals the live bot, and bot swaps preserve duel settings', () => {
  withDevEngine((engine,s)=>{
    engine.selectDevUnit('yone');
    engine.selectDevUnit('irelia_bot');
    engine.setDevConfig({godMode:true,noCooldown:true,enemyAiActive:false});
    engine.setDevPanelOpen(false);
    let bot=s.enemies.find((enemy: {kind: string})=>enemy.kind==='irelia_bot');
    tryCastYoneSkill(s,'E');
    assert.ok(s.yone.spirit);
    s.duelStunTimer=1; s.duelKnockup=1; s.duelStunnedUntilLanding=true;
    bot.hp=100; bot.stunTimer=1; bot.bot.cooldowns.q=6;
    engine.resetDevPlayerState();
    assert.equal(s.yone.spirit,null);
    assert.equal(s.yone.action,null);
    assert.equal(s.duelStunTimer,0);
    assert.equal(s.duelKnockup,0);
    assert.equal(s.duelStunnedUntilLanding,false);
    assert.equal(bot.hp,bot.maxHp);
    assert.equal(bot.stunTimer,0);
    assert.equal(bot.bot.cooldowns.q,0);
    engine.selectDevUnit('shen_bot');
    bot=s.enemies.find((enemy: {kind: string})=>enemy.kind==='shen_bot');
    assert.ok(bot);
    assert.equal(s.dev.godMode,true);
    assert.equal(s.dev.noCooldown,true);
    assert.equal(s.dev.enemyAiActive,false);
    engine.setGameState('TITLE_MENU');
    assert.equal(s.dev.isDevMode,false);
    assert.equal(s.dev.godMode,false);
    assert.equal(s.dev.noCooldown,false);
    assert.equal(s.dev.enemyAiActive,false);
  });
});

test('Karma can free-aim normal Q and Mantra Q, but not basic attacks', () => {
  withDevEngine((_engine, s) => {
    selectDevUnit(s, 'karma');
    const target = s.enemies[0];
    s.enemies = [];
    s.dev.noCooldown = false;
    s.player.facing = -1;
    tryBasicAttackAllyChampion(s);
    assert.equal(s.projectiles.length, 0);
    tryCastAllyChampionSkill(s, 'Q');
    const regular = s.projectiles[0];
    assert.equal(regular.vx, -620);
    assert.equal(regular.vy, 0);
    assert.equal(regular.homing, undefined);
    assert.equal(regular.lockedTargetOnly, false);
    assert.ok(s.player.cdQ > 0);
    assert.ok(Math.abs(Math.abs(regular.x-s.player.x-s.player.w/2) + regular.life * Math.abs(regular.vx) - 520) < 1e-6);
    target.x = regular.x - target.w / 2 - 10;
    target.y = regular.y - target.h / 2;
    s.enemies = [target];
    updateProjectiles(s, 1 / 60);
    assert.equal(s.projectiles.length, 0, 'an untargeted shot still hits an enemy in its path');
    s.enemies = [];
    s.player.cdQ = 0;
    s.player.facing = 1;
    tryCastAllyChampionSkill(s, 'R');
    tryCastAllyChampionSkill(s, 'Q');
    const empowered = s.projectiles[0];
    assert.equal(empowered.vx, 580);
    assert.equal(empowered.vy, 0);
    assert.equal(empowered.homing, undefined);
    assert.equal(empowered.lockedTargetOnly, false);
    assert.ok(empowered.karmaMantraBlastDamage > 0);
    assert.equal(s.allyChampion.karmaMantra, false);
  });
});

test('Karma bot tracks with physical basic attacks but has straight magic Q', () => {
  withDevEngine((engine, s) => {
    engine.selectDevUnit('karma_bot');
    s.dev.panelOpen = false;
    const e = s.enemies[0], p = s.player;
    Object.assign(e, { x: p.x + 180, y: p.y, onGround: true });
    for (const move of ['basic', 'q'] as const) {
      const visual = createInitialAllyChampionState();
      visual.actionDuration = 1;
      e.bot.ionian = { visual, cast: { move, spent: false, facing: -1, mantra: false }, marked: 0, tether: 0 };
      s.projectiles = [];
      updateIonianBot(s, e, e.bot, 'karma', .01);
      assert.equal(s.projectiles.length, 1);
      assert.equal(s.projectiles[0].karmaQVisual, move === 'basic' ? 'basic' : 'normal');
      assert.equal(s.projectiles[0].x,e.x+e.w/2-31);
      assert.equal(s.projectiles[0].y,e.y+e.h-53);
      assert.equal(s.projectiles[0].damageKind, move === 'basic' ? 'physical' : 'magic');
      assert.equal(s.projectiles[0].homing?.target.kind, move === 'basic' ? 'player' : undefined);
      assert.equal(s.projectiles[0].lockedTargetOnly, move === 'basic');
      assert.ok(Math.abs(Math.hypot(s.projectiles[0].vx,s.projectiles[0].vy)-(move==='basic'?625:620))<1e-6);
      if(move==='basic')assert.ok(s.projectiles[0].life*625>=680);
    }
  });
});

test('portrait HUD puts the equipped enemy card after player vitals and avatar includes inventory',()=>withDevEngine((engine,s)=>{
  engine.selectDevUnit('karma');
  engine.selectDevUnit('shen_bot');
  s.save.manaPotions=1;
  s.save.ioniaGear={doranBlade:true};
  const hud=buildHudSnapshot(s);
  const world=renderToStaticMarkup(createElement(GameHud,{hud} as ComponentProps<typeof GameHud>));
  assert.match(world,/data-player-hud-stack[\s\S]*data-enemy-card="mobile"/);
  assert.match(world,/aria-label="Trạng thái kẻ địch"/);
  assert.match(world,/mana-potion\.png/);
  assert.doesNotMatch(world,/Túi đồ &amp; Vật phẩm/);
  const avatar=renderToStaticMarkup(createElement(GameModals,{gameState:'PLAYING',activeModal:'PLAYER_STATS',hud} as ComponentProps<typeof GameModals>));
  assert.match(avatar,/Chỉ số[\s\S]*Trang bị đang mang[\s\S]*aria-label="Ba lô"/);
  assert.match(avatar,/Kiếm Doran, đang trang bị/);
  assert.match(avatar,/Bình hồi năng lượng/);
}));

for (const hz of [25,60]) {
  test(`Forest Yone keeps pursuing above and below after combat lock at ${hz} Hz`, () => {
    withDevEngine((engine: YasuoGameEngine, raw) => {
      const s = raw as GameEngineContext;
      s.dev.isDevMode = false;
      s.save.firstPotionGranted = true;
      engine.loadRegion('ionia_forest');
      const p = s.player, e = s.enemies.find(enemy => enemy.kind === 'boss_yone');
      assert.ok(e);
      s.enemies = [e];
      const map = REGIONS.ionia_forest, mid = map.platforms[5], top = map.platforms[6];
      const put = (body: Pick<EnemyEntity,'x'|'y'|'w'|'h'|'vx'|'vy'|'onGround'>, x: number, y: number) => Object.assign(body,{x:x-body.w/2,y:y-body.h,vx:0,vy:0,onGround:true});
      const go = (condition: () => boolean) => {
        for(let i=0;i<hz*9;i++){
          updateEnemies(s,1/hz);
          if(condition()) return true;
        }
        return false;
      };
      assert.ok(!e.bossEngaged);
      put(e,mid.x+mid.w-30,mid.y);
      put(p,top.x+60,top.y);
      assert.ok(go(()=>e.onGround && e.y+e.h===top.y), 'reaches the platform above');
      assert.equal(e.bossEngaged,true);
      assert.equal(engine.travelToRegion('ionia_village'),false);
      put(p,950,map.groundY);
      assert.ok(go(()=>e.onGround && e.y+e.h===map.groundY), 'descends even when the player leaves detection range');
      assert.ok(go(()=>Math.abs(e.x-p.x)<240), 'keeps pursuing across the ground');
      e.dead = true;
      assert.equal(engine.travelToRegion('ionia_village'),true);
    });
  });
}

test('Forest Yone pauses dead mob respawns, leaves living mobs, and clears the hold on victory or reset', () => {
  withDevEngine((engine: YasuoGameEngine, raw) => {
    const s = raw as GameEngineContext;
    s.dev.isDevMode = false;
    s.save.firstPotionGranted = true;
    engine.loadRegion('ionia_forest');
    const before = s.enemies[0], during = s.enemies[1], alive = s.enemies[2];
    const kill = (e: EnemyEntity) => damageEnemy(s,e,1e6,false,true,'Đánh','basic','physical',()=>handleEnemyDeath(s,e));
    kill(before);
    const boss = s.enemies.find(e=>e.kind==='boss_yone');
    assert.ok(boss);
    boss.bossEngaged = true;
    kill(during);
    s.respawnTimers.forEach(t => t.timer=.2);
    updateRespawns(s,10);
    assert.ok(before.dead && during.dead && !alive.dead);
    assert.equal(s.enemies.filter(e=>!e.dead && [before.spawnIndex,during.spawnIndex].includes(e.spawnIndex)).length,0);
    assert.deepEqual(s.respawnTimers.map(t=>t.timer),[.2,.2]);
    boss.dead = true;
    updateRespawns(s,.3);
    assert.equal(s.enemies.filter(e=>!e.dead && [before.spawnIndex,during.spawnIndex].includes(e.spawnIndex)).length,2);
    boss.dead = false;
    kill(alive);
    engine.respawnInVillage();
    engine.loadRegion('ionia_forest');
    assert.ok(s.enemies.some(e=>!e.dead && e.spawnIndex===alive.spawnIndex));
    assert.ok(s.enemies.some(e=>e.kind==='boss_yone' && !e.bossEngaged));
  });
});

for(const kind of ['yasuo_bot','yone_bot','karma_bot','shen_bot','irelia_bot'] as const) {
  test(`Common route: ${kind} follows Karma through raised courtyard and low temple valley`,()=>withDevEngine((engine,s)=>{
    engine.selectDevUnit('karma');
    engine.loadRegion('ionia_wind_temple');
    s.enemies=[];
    spawnEnemyFromTemplate(s,-1,kind,640,700,0,2180);
    const e=s.enemies[0],p=s.player;
    s.dev.panelOpen=false;s.dev.enemyAiActive=true;
    const place=(b:any,x:number,foot:number)=>Object.assign(b,{x:x-b.w/2,y:foot-b.h,vx:0,vy:0,onGround:true});
    place(e,640,700);place(p,1000,645);p.onGround=false;p.y-=65;p.vy=240; // descending above the target tier
    const arrive=(y:number)=>{
      for(let i=0;i<60*9;i++){
        engine.update(1/60);
        if(e.onGround&&Math.abs(e.y+e.h-y)<.01)return true;
      }
      return false;
    };
    assert.ok(arrive(645),'shared policy predicts the changing footing');
    place(p,1660,750);
    assert.ok(arrive(750),'shared policy descends to the lower courtyard');
    assert.ok(e.x>1200);
  }));
}

for(const kind of ['yasuo_bot','yone_bot','karma_bot','shen_bot','irelia_bot'] as const) {
  test(`Common route: ${kind} follows between upper waterfall and deep pool`,()=>withDevEngine((engine,s)=>{
    engine.selectDevUnit('karma');
    engine.loadRegion('ionia_spirit_falls');
    s.enemies=[];
    spawnEnemyFromTemplate(s,-1,kind,690,700,0,2360);
    const e=s.enemies[0],p=s.player;
    s.dev.panelOpen=false;s.dev.enemyAiActive=true;
    const place=(b:any,x:number,foot:number)=>Object.assign(b,{x:x-b.w/2,y:foot-b.h,vx:0,vy:0,onGround:true});
    place(e,690,700);place(p,1000,465);
    const arrive=(y:number)=>{
      for(let i=0;i<60*12;i++){
        engine.update(1/60);
        if(e.onGround&&Math.abs(e.y+e.h-y)<.01)return true;
      }
      return false;
    };
    assert.ok(arrive(465),`reaches upper waterfall (bot ended at ${e.x}, ${e.y+e.h})`);
    place(p,1470,765);
    assert.ok(arrive(765),`descends from overhang to lake (bot ended at ${e.x}, ${e.y+e.h})`);
  }));
}

for(const stacks of [0,1,2])test('Yasuo bot real E+Q'+(stacks+1)+' spends both cooldowns and resolves correct stack/CC',()=>withDevEngine((engine,s)=>{
 engine.selectDevUnit('yasuo_bot');
 const e=s.enemies.find((x:any)=>x.bot?.champion==='yasuo'),b=e.bot,p=s.player;
 s.enemies=[e];s.dev.panelOpen=false;s.dev.enemyAiActive=true;s.dev.godMode=false;
 Object.assign(p,{x:1110,y:700-p.h,vx:0,vy:0,onGround:true,invulnTimer:0});
 Object.assign(e,{x:950,y:700-e.h,vx:0,vy:0,onGround:true,facing:1});
 b.qStacks=stacks;b.qTimer=8;b.thinkDelay=0;b.targetLock=0;
 const hp=p.hp;
 updateChampionBot(s,e,b,1/60);
 assert.equal(b.action?.move,'eq'+(stacks+1));
 assert.ok(b.cooldowns.e>0&&b.cooldowns.q>0);
 for(let i=0;i<30&&b.action;i++)updateChampionBot(s,e,b,1/60);
 assert.ok(p.hp<hp||s.yone.shield>0,'combo hits target');
 assert.equal(b.qStacks,stacks===2?0:stacks+1);
 assert.equal(s.duelKnockup>0,stacks===2);
}));
test('Yasuo bot missed EQ1 does not earn Q stack or short E hit cooldown',()=>withDevEngine((engine,s)=>{
 engine.selectDevUnit('yasuo_bot');
 const e=s.enemies.find((x:any)=>x.bot?.champion==='yasuo'),b=e.bot,p=s.player;
 s.enemies=[e];s.dev.panelOpen=false;s.dev.enemyAiActive=true;s.dev.godMode=false;
 Object.assign(p,{x:1110,y:700-p.h,vx:0,vy:0,onGround:true,invulnTimer:0});
 Object.assign(e,{x:950,y:700-e.h,vx:0,vy:0,onGround:true,facing:1});
 b.qStacks=0;b.thinkDelay=0;b.targetLock=0;
 updateChampionBot(s,e,b,1/60);assert.equal(b.action?.move,'eq1');p.x=1600;
 for(let i=0;i<30&&b.action;i++)updateChampionBot(s,e,b,1/60);
 assert.equal(b.qStacks,0);assert.ok(b.cooldowns.e>2);assert.equal(s.duelKnockup,0);
}));

test('Shen Q uses the finite displayed training HP, leaves dummy immortal and logs finite damage',()=>withDevEngine((engine,s)=>{
 selectDevUnit(s,'shen');
 engine.selectDevUnit('dummy');
 const p=s.player, e=s.enemies.find((x:any)=>x.isDummy);
 assert.ok(e?.dummyHealth);assert.equal(e.maxHp,Infinity);
 s.enemies=[e];Object.assign(e,{x:p.x+45,y:p.y});
 p.facing=1;
 const ap=computeChampionStats(s.save.level,'shen',s.save.ioniaGear).magicPower;
 engine.triggerSkillFromUi('Q');
 s.allyChampion.shenBlade.hits.add(e);
 p.basicAttackCooldown=0;
 tryBasicAttackAllyChampion(s);
 const hit=s.dev.damageLogs.find((x:any)=>x.sourceName.includes('Q Kiếm Hồn'));
 assert.equal(hit.rawDamage,Math.round(e.dummyHealth.maxHp*.065+ap*.3));
 assert.ok(Number.isFinite(hit.finalDamage));
 assert.ok(Number.isFinite(s.dev.totalDamageDealt));
 assert.equal(e.hp,Infinity);assert.ok(!e.dead);
 assert.equal(damageEnemy(s,e,Infinity,false,false),0);
 assert.ok(Number.isFinite(s.dev.totalDamageDealt));
}));
test('Shen R status bar counts down from 3 seconds and clears immediately when interrupted',()=>withDevEngine((engine,s)=>{
 selectDevUnit(s,'shen');s.enemies=[];
 Object.assign(window,{matchMedia:()=>({matches:false})});
 engine.triggerSkillFromUi('R');
 assert.ok(s.allyChampion.shenR);
 const render=()=>renderToStaticMarkup(createElement(GameHud,{hud:buildHudSnapshot(s)} as ComponentProps<typeof GameHud>));
 assert.equal(buildHudSnapshot(s).allyChampion?.shenRRemaining,3);
 assert.match(render(),/Shen đang vận R[\s\S]*?data-status-countdown=""[^>]*>3,0<\/span>/);
 s.time+=1.4;
 assert.match(render(),/Shen đang vận R[\s\S]*?data-status-countdown=""[^>]*>1,6<\/span>/);
 s.duelStunTimer=.5;updateAllyChampionCombat(s,.01);
 assert.equal(buildHudSnapshot(s).allyChampion?.shenRRemaining,undefined);
 assert.doesNotMatch(render(),/Shen đang vận R/);
}));
test('Hayun opens shop from P in Dev and allows test purchase without campaign save',()=>withDevEngine((engine,s)=>{
 s.dev.panelOpen=false;s.dev.enemyAiActive=false;s.enemies=[];
 const n=REGIONS.ionia_village.npcs.find(x=>x.id==='merchant_hayun')!;
 Object.assign(s.player,{x:n.x-s.player.w/2,y:n.y-s.player.h,onGround:true});
 assert.equal(engine.canOpenHayunShop(),true);
 let opens=0;s.callbacks.onOpenNearbyShop=()=>{if(engine.canOpenHayunShop())opens++;};
 engine.handleKeyDown({code:'KeyP',repeat:false,preventDefault(){}});
 assert.equal(opens,1);
 const gold=s.save.gold;
 assert.equal(engine.buyTrialCard().ok,false);assert.equal(s.save.gold,gold);
 s.player.x+=200;assert.equal(engine.canOpenHayunShop(),false);
}));

test('Yasuo bot R grants the same 4% Flow shield and preserves unused Flow after the cast',()=>withDevEngine((engine,s)=>{
 engine.selectDevUnit('yasuo_bot');
 const e=s.enemies[0],b=e.bot,p=s.player;
 s.enemies=[e];s.dev.panelOpen=false;s.dev.enemyAiActive=true;s.dev.godMode=false;
 s.duelKnockup=.75;
 Object.assign(p,{x:1100,y:650-p.h,vx:0,vy:0,onGround:false,invulnTimer:0});
 Object.assign(e,{x:950,y:700-e.h,vx:0,vy:0,onGround:true,facing:1});
 b.thinkDelay=0;
 updateChampionBot(s,e,b,1/60);
 assert.equal(b.action?.move,'r');assert.equal(b.shield,Math.round(e.maxHp*.04));
 for(let i=0;i<120&&b.action;i++)updateChampionBot(s,e,b,1/60);
 assert.equal(b.action,null);assert.ok(b.shieldTimer>.96&&b.shieldTimer<=1);
 s.duelKnockup=0;s.duelStunnedUntilLanding=false;b.cooldowns.r=99;
 for(let i=0;i<70;i++)updateChampionBot(s,e,b,1/60);
 assert.equal(b.shield,Math.round(e.maxHp*.03));assert.equal(e.resource.current,100);assert.equal(b.shieldTimer,0);
 const shield=b.shield;
 assert.equal(damageEnemy(s,e,5,false,false,'Test','skill','true',undefined,false,{allowRandomCrit:false}),0);
 assert.equal(e.resource.current,0);assert.equal(b.shield,shield-5);assert.equal(b.shieldTimer,1.25);
 for(let i=0;i<90;i++)updateChampionBot(s,e,b,1/60);
 assert.equal(b.shield,0);assert.equal(e.resource.current,0);
}));
test('Trial champion picker is a separate native dialog with confirmed choice only',async()=>withDevEngine((_engine,s)=>{
 const hud=buildHudSnapshot(s);Object.assign(hud,{isDevMode:false,trialCards:1,metChampions:['karma','shen']});
 const mod=TRIAL_TEST_DIALOG;
 const html=renderToStaticMarkup(createElement(mod,{hud,onCancel(){},onConfirm(){return {ok:true,message:''};}}));
 assert.match(html,/<dialog[^>]+aria-modal="true"[^>]+aria-label="Chọn tướng thử"/);
 assert.match(html,/Karma/);assert.match(html,/Shen/);assert.doesNotMatch(html,/>Yone<\/button>/);
 assert.match(html,/disabled="">Xác nhận thử tướng/);
 const source=readFileSync('src/components/PlayerInventory.tsx','utf8');
 assert.match(source,/dialog.showModal\(\)/);
 assert.match(source,/SLOT_SIZE = 'size-\[54px\] sm:size-\[42px\] shrink-0'/);
 assert.match(source,/grid w-fit max-w-full grid-cols-4 gap-1 sm:grid-cols-5/);
}));

test('Yasuo player E dash damage uses magic color and does not receive armor penetration bonus; Q remains physical',()=>withDevEngine((engine,s)=>{
 engine.selectDevUnit('dummy');
 const p=s.player,e=s.enemies.find((x:any)=>x.isDummy);
 s.enemies=[e];p.facing=1;p.armorPenTimer=4;
 Object.assign(e,{x:p.x+60,y:p.y,markedByETimer:0});
 const random=Math.random;Math.random=()=>.99;
 try{
  engine.triggerSkillFromUi('E');
  for(let i=0;i<15;i++)updatePlayerPhysics(s,1/60);
  const entry=s.dev.damageLogs.find((x:any)=>x.sourceName.includes('E Lướt'));
  assert.ok(entry);
  assert.equal(entry.finalDamage,Math.round(computeChampionStats(s.save.level,'yasuo',s.save.ioniaGear).attack*.9));
  assert.ok(s.floatingTexts.some((x:any)=>x.color==='#5ab9ff'&&x.category==='damage'));
  p.dashingTimer=0;Object.assign(e,{x:p.x+48,y:p.y});p.cdQ=0;
  engine.triggerSkillFromUi('Q');
  assert.ok(s.floatingTexts.some((x:any)=>x.color==='#f8fafc'&&x.category==='damage') || s.dev.damageLogs.some((x:any)=>x.sourceName.includes('Q')));
 }finally{Math.random=random;}
}));
test('Yasuo bot simple E is magic damage, with unchanged base power',()=>withDevEngine((engine,s)=>{
 engine.selectDevUnit('yasuo_bot');
 const e=s.enemies[0],b=e.bot,p=s.player;
 s.enemies=[e];s.dev.panelOpen=false;s.dev.enemyAiActive=true;s.dev.godMode=false;
 Object.assign(p,{x:1100,y:700-p.h,vx:0,vy:0,onGround:true,invulnTimer:0});
 Object.assign(e,{x:950,y:700-e.h,vx:0,vy:0,onGround:true,facing:1});
 b.cooldowns.q=3;b.thinkDelay=0;
 const random=Math.random;Math.random=()=>.99;
 try{
  updateChampionBot(s,e,b,1/60);assert.equal(b.action?.move,'e');
  for(let i=0;i<30&&b.action;i++)updateChampionBot(s,e,b,1/60);
  const hit=s.dev.damageLogs.find((x:any)=>x.sourceName.includes('(E)'));
  assert.ok(hit);assert.equal(hit.rawDamage,Math.round(e.atk*.85));
  assert.match(hit.note,/kháng phép/);
 }finally{Math.random=random;}
}));

test('NPC interaction and shop buttons reuse identical border, background and text styling',()=>{
 const src=readFileSync('src/components/GameHud.tsx','utf8');
 assert.equal([...src.matchAll(/className=\{NPC_PROMPT_BUTTON\}/g)].length,2);
});

test('Irelia W remains charging when a real Yasuo bot hits and uses light guarded hit feedback',()=>withDevEngine((engine,s)=>{
 engine.selectDevUnit('irelia');engine.selectDevUnit('yasuo_bot');
 const p=s.player,e=s.enemies[0],b=e.bot;
 s.dev.panelOpen=false;s.dev.enemyAiActive=true;s.dev.godMode=false;s.enemies=[e];
 Object.assign(p,{x:1000,y:700-p.h,onGround:true,invulnTimer:0});
 Object.assign(e,{x:930,y:700-e.h,onGround:true,vx:0,facing:1});
 b.thinkDelay=0;b.cooldowns.q=b.cooldowns.e=b.cooldowns.w=b.cooldowns.r=5;b.cooldowns.basic=0;
 engine.setTouchKey('KeyW',true);
 for(let i=0;i<40;i++)engine.update(1/60);
 assert.ok(s.dev.totalDamageTaken>0,'bot hit W');
 assert.ok(s.allyChampion.ireliaWHold>.5,'W continues to charge through incoming hit');
 assert.equal(s.hitstopTimer,0);
 assert.ok(s.shakeIntensity<=1.5);
 assert.match(readFileSync('src/game/systems/ioniaAlliesRenderer.ts','utf8'),/player.hitFlashTimer > 0 && wOrbit === undefined/);
 engine.setTouchKey('KeyW',false);engine.update(1/60);
 assert.equal(s.allyChampion.ireliaWHold,undefined);
}));

test('Yone E recall echoes 40% of marked damage and executes at 7%, not 8%, for player and bot',()=>{
 for(const hp of [70,71,500]){
  withDevEngine((engine,s)=>{
   selectDevUnit(s,'yone');
   engine.selectDevUnit('wasteland_stalker');
   s.dev.panelOpen=false;s.dev.enemyAiActive=false;
   const p=s.player,e=s.enemies[0];
   Object.assign(e,{hp,maxHp:1000,defense:0});
   tryCastYoneSkill(s,'E');updateYoneCombat(s,.3);
   s.yone.spirit.damage.set(e,100);
   tryCastYoneSkill(s,'E');updateYoneCombat(s,1);
   assert.equal(e.hp,hp===70?0:hp-40);
  });
  withDevEngine((engine,s)=>{
   engine.selectDevUnit('yone_bot');
   const p=s.player,e=s.enemies[0],bot=e.bot;
   s.dev.panelOpen=false;s.dev.enemyAiActive=true;s.dev.godMode=false;
   Object.assign(p,{hp,maxHp:1000,invulnTimer:0});
   s.yone.shield=0;
   bot.spirit={x:e.x,y:e.y,facing:1,remaining:.1,damage:100};
   bot.action={move:'recall',spec:{duration:1,at:1,reach:0,power:0},elapsed:.98,x:e.x,y:e.y,endX:e.x,endY:e.y,facing:1,impacts:[]};
   updateChampionBot(s,e,bot,.05);
   assert.equal(p.hp,hp===70?0:hp-40);
  });
 }
});

test('Dev selects animation on the current champion and resets to auto when switching or attacking',()=>{
  withDevEngine((engine,s)=>{
    for(const champion of ['yasuo','yone','karma','shen','irelia']){
      engine.selectDevUnit(champion);
      engine.setDevAnimation('idle');
      assert.equal(s.dev.animationOverride,'idle');
      assert.equal(s.getChampion(),champion);
      engine.setDevAnimation('not-a-clip');
      assert.equal(s.dev.animationOverride,'idle');
      engine.setDevAnimation('auto');
      assert.equal(s.dev.animationOverride,'auto');
      engine.setDevAnimation('run');
      engine.triggerSkillFromUi('Q');
      assert.equal(s.dev.animationOverride,'auto');
    }
    engine.setDevAnimation('idle');engine.selectDevUnit('yasuo');
    assert.equal(s.dev.animationOverride,'auto');
    s.dev.isDevMode=false;engine.setDevAnimation('idle');
    assert.equal(s.dev.animationOverride,'auto');
  });
});

test('Irelia uses validated counter policy only in Dev against Yone',()=>{
 assert.equal(getIonianBotPolicy('irelia','yone',true),IRELIA_VS_YONE_POLICY);
 assert.equal(getIonianBotPolicy('irelia','yasuo',true),CHALLENGE_IONIAN_BOT_POLICIES.irelia);
 assert.notEqual(getIonianBotPolicy('irelia','yone',false),IRELIA_VS_YONE_POLICY);
});
test('Yone bot spends E on a committed imminent R, not its early windup or an attack facing away',()=>{
 withDevEngine((engine,s)=>{
  engine.selectDevUnit('yone');engine.selectDevUnit('yone_bot');
  s.dev.panelOpen=false;s.dev.enemyAiActive=true;s.dev.godMode=false;
  const p=s.player,e=s.enemies[0],b=e.bot; e.x=p.x+100;e.y=p.y+p.h-e.h;e.onGround=true;p.facing=1;
  tryCastYoneSkill(s,'R');s.yone.action.elapsed=.4;
  assert.equal(canSpendYoneEForThreat(s,e,-1,1/60),false);
  s.yone.action.elapsed=.49;s.yone.action.facing=-1;
  assert.equal(canSpendYoneEForThreat(s,e,-1,1/60),false);
  s.yone.action.facing=1;
  assert.equal(canSpendYoneEForThreat(s,e,-1,1/60),true);
  Object.assign(b.cooldowns,{q:5,w:5,e:0,r:5,basic:5});b.thinkDelay=10;
  const hp=e.hp;
  updateChampionBot(s,e,b,1/60);assert.equal(b.action?.move,'e');
  updateYoneCombat(s,.061);assert.equal(e.hp,hp);assert.equal(e.airborneTimer,0);
 });
});

test('Yone E initial 0.1s makes player and bot untargetable and immune, ending at 0.1s',()=>{
 withDevEngine((engine,s)=>{
  engine.selectDevUnit('yone');s.dev.panelOpen=false;s.dev.godMode=false;
  tryCastYoneSkill(s,'E');
  assert.equal(s.player.invulnTimer,.1);const hp=s.player.hp;
  assert.equal(damagePlayer(s,100,'skill','test','normal','physical',false,true),null);
  assert.equal(s.player.hp,hp);
  s.yone.action.elapsed=.1;s.player.invulnTimer=0;
  assert.ok(damagePlayer(s,100,'skill','test','normal','physical',false,true)!>0);
 });
 withDevEngine((engine,s)=>{
  engine.selectDevUnit('yone_bot');s.dev.panelOpen=false;
  const e=s.enemies.find((a:EnemyEntity)=>a.bot?.champion==='yone');
  e.bot.action={move:'e',elapsed:0};
  const hp=e.hp;
  assert.equal(damageEnemy(s,e,100,false,false),0);
  assert.equal(e.hp,hp);
  assert.equal(selectRangedBasicTarget('karma',s.player,[e]),undefined);
  knockupEnemy(s,e);assert.equal(e.airborneTimer,0);
  e.bot.action.elapsed=.1;
  assert.ok(damageEnemy(s,e,100,false,false)>0);
 });
});

test('Irelia E and R use the shared 7.5s and 14s cooldowns',()=>{withDevEngine((engine,s)=>{engine.selectDevUnit('irelia');assert.equal(s.player.maxCdE,7.5);assert.equal(s.player.maxCdR,14);});});

test('Dev supports custom levels above 30 and keeps the level when changing champions or bots',()=>{
 withDevEngine((engine,s)=>{
  assert.equal(s.save.level,30);
  engine.setDevConfig({level:65});assert.equal(s.save.level,65);
  engine.selectDevUnit('irelia');assert.equal(s.save.level,65);
  engine.selectDevUnit('yone_bot');assert.equal(s.enemies.find((e:EnemyEntity)=>e.bot)?.bot.level,65);
  engine.setDevConfig({level:12});assert.equal(s.save.level,12);assert.equal(s.enemies.find((e:EnemyEntity)=>e.bot)?.bot.level,12);
  engine.setDevConfig({level:NaN});assert.equal(s.save.level,12);
 });
});

test('Yone Q3 turns toward the locked target only after hitting it and finishing the dash',()=>{
 for(const locked of [true,false])withDevEngine((engine,s)=>{
   engine.selectDevUnit('yone');engine.selectDevUnit('dummy');
   s.dev.panelOpen=false;s.dev.enemyAiActive=false;
   const p=s.player,e=s.enemies[0];
   p.facing=1;p.qStacks=2;p.qStackTimer=8;
   e.x=p.x+88;e.y=p.y;
   s.cameraX=0;s.cameraY=0;
   s.rangedBasicTargetUid=locked?e.uid:undefined;
   tryCastYoneSkill(s,'Q');
   assert.equal(s.yone.action?.q3TargetUid,locked?e.uid:undefined);
   updateYoneCombat(s,.20);
   assert.equal(p.facing,1);
   assert.equal(Boolean(s.yone.action?.q3TargetHit),locked);
   updateYoneCombat(s,1);
   assert.equal(s.yone.action,null);
   assert.equal(p.facing,locked?-1:1);
   assert.ok(p.x>e.x);
 });
});
