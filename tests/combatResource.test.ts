import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { YasuoGameEngine } from '../src/game/engine';
import { soundFX } from '../src/game/audio';
import { damagePlayer } from "../src/game/systems/combat";
import { resourceStyle } from "../src/game/systems/combatResource";
import { GameHud } from '../src/components/GameHud';
import { updateIonianBot } from '../src/game/champions/ionianBot';
import { spawnEnemyFromTemplate } from '../src/game/systems/enemies';
import { startDevMode, resetDevPlayerState } from '../src/game/systems/devSandbox';
import { buildHudSnapshot } from '../src/game/systems/hudSnapshot';
import { changeResource, newCombatResource, spendResource, updateResource } from '../src/game/systems/combatResource';
import { getNextManaPotionUpgrade,sanitizeManaPotionPercent } from '../src/game/systems/bagItems';
import { ENEMY_TEMPLATES, REGIONS } from '../src/game/worldData';

function withEngine(run: (engine: any, state: any) => void) {
  const before = { window: globalThis.window, Image: globalThis.Image };
  const muted = soundFX.isMuted(), noop = () => {};
  Object.assign(globalThis, {
    window: { innerWidth: 1280, innerHeight: 720, addEventListener: noop, removeEventListener: noop, matchMedia: () => ({ matches: false }) },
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
    Object.assign(globalThis, before);
  }
}

test('Resource primitives support none, mana, energy and initially empty rage', () => {
  assert.equal(newCombatResource({ kind: 'none' }), undefined);
  const mana = newCombatResource({ kind: 'mana', max: 350, perLevel: 30, perSecond: 10 }, 2)!;
  assert.equal(mana.max, 380);
  assert.equal(spendResource(mana, 381), false);
  assert.equal(mana.current, 380);
  assert.equal(spendResource(mana, 20), true);
  updateResource(mana, .5);
  assert.equal(mana.current, 365);
  const energy = newCombatResource({ kind: 'energy', max: 100, perSecond: 8 })!;
  assert.equal(spendResource(energy, 10), true);
  updateResource(energy, 2);
  assert.equal(energy.current, 100);
  const rage = newCombatResource({ kind: 'rage', max: 100, perSecond: -5 })!;
  assert.equal(rage.current, 0);
  changeResource(rage, 30);
  updateResource(rage, 2);
  assert.equal(rage.current, 20);
});

test('Karma charges valid UI casts only, no-mana does not consume Mantra, and restores mana via play/reset', () => withEngine((engine, s) => {
  assert.deepEqual(buildHudSnapshot(s).resource,{kind:'rage',current:0,max:100});
  engine.selectDevUnit('karma');
  const p = s.player, pool = p.resource, enemy = s.enemies[0];
  assert.equal(pool.max, 420 + 35 * (s.save.level - 1));
  s.enemies = [];
  engine.triggerSkillFromUi('Q');
  assert.equal(pool.current, pool.max - 45, 'untargeted Q pays the usual mana');
  assert.ok(p.cdQ > 0);
  p.cdQ = 0;
  pool.current = 70;
  engine.triggerSkillFromUi('R');
  assert.equal(pool.current, 45);
  assert.ok(s.allyChampion.karmaMantra);
  engine.triggerSkillFromUi('E');
  assert.equal(p.cdE, 0);
  assert.equal(pool.current, 45);
  assert.ok(s.allyChampion.karmaMantra);
  s.enemies = [enemy];
  Object.assign(enemy, { x: p.x + 130, y: p.y });
  engine.triggerSkillFromUi('Q');
  assert.equal(pool.current, 0);
  assert.ok(p.cdQ > 0);
  assert.equal(s.allyChampion.karmaMantra, false);
  s.hitstopTimer = 0;
  s.enemies = [];
  for (let i = 0; i < 60; i++) engine.update(1/60);
  assert.equal(pool.current, 0, 'Karma does not regenerate mana in Ionia Village');
  assert.ok(engine.travelToRegion('ionia_forest'));
  s.enemies = [];
  for (let i = 0; i < 60; i++) engine.update(1/60);
  assert.ok(Math.abs(pool.current - 12) < 1e-6, `mana after play outside village = ${pool.current}`);
  resetDevPlayerState(s);
  assert.equal(p.resource.current, pool.max);
  engine.selectDevUnit('shen');
  assert.deepEqual(p.resource, {kind:'energy',current:100,max:100,perSecond:5});
  p.resource.current = 60;
  for (let i = 0; i < 60; i++) engine.update(1/60);
  assert.ok(Math.abs(p.resource.current - 65) < 1e-6);
}));

test('Irelia E2 and W release cost nothing after paying on E1 and W start', () => withEngine((engine, s) => {
  engine.selectDevUnit('irelia');
  const p = s.player, pool = p.resource;
  pool.current = 100;
  engine.triggerSkillFromUi('E');
  assert.equal(pool.current, 55);
  engine.triggerSkillFromUi('E');
  assert.equal(pool.current, 55);
  assert.ok(s.allyChampion.ireliaECutDelay > 0);
  engine.triggerSkillFromUi('W', true);
  assert.equal(pool.current, 0);
  assert.equal(s.allyChampion.ireliaWHold, 0);
  engine.update(1/60); // No hold key: the engine releases; doesn't pay again.
  assert.equal(s.allyChampion.ireliaWHold, undefined);
  assert.ok(p.cdW > 0);
  assert.equal(pool.current, 0, 'releasing does not cost mana a second time, and Ionia adds none');
}));

test('A Dev Karma bot uses the shared cost and falls back to basic attacks at zero MP', () => withEngine((engine, s) => {
  engine.selectDevUnit('karma_bot');
  s.dev.panelOpen = false;
  const p = s.player, e = s.enemies[0], bot = e.bot, pool = e.resource;
  Object.assign(e, {x:p.x+120, y:p.y+p.h-e.h, onGround:true});
  p.invulnTimer = 0;
  bot.thinkDelay = 0;
  Object.assign(bot.cooldowns, { q: 0, w: 30, e: 30, r: 30, basic: 0 });
  pool.current = 0;
  updateIonianBot(s, e, bot, 'karma', .016);
  assert.equal(bot.ionian.cast.move, 'basic');
  bot.ionian.cast = undefined;
  bot.thinkDelay = 0;
  pool.current = 45;
  updateIonianBot(s, e, bot, 'karma', .016);
  assert.equal(bot.ionian.cast.move, 'q');
  assert.equal(pool.current, 0);
}));

test('HUD shows optional player and target resource with independent types, supports boss and monster templates', () => withEngine((engine, s) => {
  engine.selectDevUnit('irelia');
  const p = s.player;
  s.enemies = [];
  const oldBoss = ENEMY_TEMPLATES.boss_darius.resource, oldMonster = ENEMY_TEMPLATES.wasteland_stalker.resource;
  try {
    ENEMY_TEMPLATES.boss_darius.resource = { kind: 'rage', max: 100 };
    ENEMY_TEMPLATES.wasteland_stalker.resource = { kind: 'energy', max: 80 };
    spawnEnemyFromTemplate(s,-1,'boss_darius',p.x+170,p.y+p.h,p.x,p.x+220);
    spawnEnemyFromTemplate(s,-1,'wasteland_stalker',p.x+160,p.y+p.h,p.x,p.x+220);
    assert.equal(s.enemies[0].resource.current, 0);
    assert.equal(s.enemies[1].resource.kind, 'energy');
    const hud = buildHudSnapshot(s);
    assert.equal(hud.activeBoss?.resource?.kind, 'rage');
    const markup = renderToStaticMarkup(createElement(GameHud, { hud } as ComponentProps<typeof GameHud>));
    assert.match(markup, /data-combat-resource="mana"/);
    assert.match(markup, /data-combat-resource="rage"/);
    assert.match(markup, /aria-label="Nộ"[^>]+aria-valuenow="0"/);
  } finally {
    ENEMY_TEMPLATES.boss_darius.resource = oldBoss;
    ENEMY_TEMPLATES.wasteland_stalker.resource = oldMonster;
  }
}));

test('MP and HP use the same framed HUD meter; skill slots keep labels accessible but not printed', () => withEngine((engine, s) => {
  engine.selectDevUnit('karma');
  const render = () => renderToStaticMarkup(createElement(GameHud, {
    hud: buildHudSnapshot(s),
  } as ComponentProps<typeof GameHud>));
  const markup = render();
  const meterClass = (label: string) => markup.match(new RegExp(`role="meter" aria-label="${label}"[^>]*class="([^"]+)"`))?.[1];
  assert.ok(meterClass('Máu'));
  assert.equal(meterClass('MP'), meterClass('Máu'));
  assert.match(markup, /background-color:#38bdf8/);
  for (const champ of ['yasuo', 'yone', 'karma', 'shen', 'irelia']) {
    engine.selectDevUnit(champ);
    const page = render();
    const buttons = page.match(/<button[^>]+aria-label="[^"]+ \([QWER]\)"[^>]*>[\s\S]*?<\/button>/g) ?? [];
    assert.equal(buttons.length, 4, champ);
    for (const button of buttons) {
      assert.match(button, /<img[^>]+alt=""/);
      assert.doesNotMatch(button, /w-full truncate bg-/);
      assert.match(button, /[QWER]<\/span>/);
    }
  }
}));

test('entering Ionia through a portal does not refill HP or mana; Poro, Mantra E and Dev refill still work', () => withEngine((engine, s) => {
  engine.selectDevUnit('karma');
  assert.ok(engine.travelToRegion('ionia_forest'));
  s.enemies = [];
  const p = s.player, hp = p.maxHp / 2;
  p.hp = hp;
  p.resource.current = 180;
  const portal = REGIONS.ionia_forest.portals.find(exit => exit.targetRegion === 'ionia_village')!;
  p.x = portal.x - p.w / 2;
  p.y = portal.y - p.h;
  engine.triggerSkillFromUi('INTERACT');
  assert.equal(s.save.currentRegion, 'ionia_village');
  assert.equal(p.hp, hp);
  assert.equal(p.resource.current, 180);

  for (let i = 0; i < 60; i++) engine.update(1/60);
  assert.equal(p.hp, hp);
  assert.equal(p.resource.current, 180);
  engine.triggerSkillFromUi('R');
  engine.triggerSkillFromUi('E');
  assert.equal(p.hp, hp + Math.round(p.maxHp * .06));
  assert.equal(p.resource.current, 100);
  const potions = s.save.hpPotions;
  const beforePotion = p.hp;
  engine.triggerSkillFromUi('HP');
  for (let i = 0; i < 62; i++) engine.update(1/60);
  assert.equal(s.save.hpPotions, potions - 1);
  assert.ok(p.hp > beforePotion);
  assert.equal(p.resource.current, 100);
  resetDevPlayerState(s);
  assert.equal(p.hp, p.maxHp);
  assert.equal(p.resource.current, p.resource.max);
}));

test('Ionia Village does not automatically heal the Story player; respawn still restores HP', () => withEngine((engine, s) => {
  engine.startNewGame();
  s.save.unlockedRegions.push('ionia_village');
  engine.loadRegion('ionia_village');
  const p = s.player;
  p.hp = 40;
  for (let i = 0; i < 62; i++) engine.update(1 / 60);
  assert.equal(p.hp, 40);
  engine.respawnInVillage();
  assert.equal(s.save.currentRegion, 'ionia_village');
  assert.equal(p.hp, p.maxHp);
}));

test('Karma shop sells mana potions only to mana champions, and slot 2 spends an owned potion',()=>withEngine((engine,s)=>{
  engine.selectDevUnit('karma');
  const npc=REGIONS.ionia_village.npcs.find(x=>x.id==='merchant_arelia')!;
  s.player.x=npc.x-s.player.w/2;
  s.player.y=npc.y-s.player.h;
  s.player.onGround=true;
  s.enemies=[];
  s.save.gold=100;
  s.save.firstPotionGranted=true;
  s.save.manaPotions=0;
  assert.equal(engine.buyPotion('mp').ok,true);
  assert.equal(s.save.gold,60);
  assert.equal(s.save.manaPotions,1);
  const mana=s.player.resource;
  mana.current=0;
  engine.triggerSkillFromUi('MP');
  assert.equal(s.save.manaPotions,0);
  for(let i=0;i<6*60;i++)engine.update(1/60);
  assert.ok(Math.abs(mana.current-mana.max*.1)<.001);
  for(const champ of ['shen','yasuo']) {
    engine.selectDevUnit(champ);
    s.player.x=npc.x-s.player.w/2;s.player.y=npc.y-s.player.h;
    s.save.manaPotions=1;
    const before=s.save.gold;
    assert.equal(engine.buyPotion('mp').ok,false);
    assert.equal(s.save.gold,before);
    engine.triggerSkillFromUi('MP');
    assert.equal(s.save.manaPotions,1);
    const html=renderToStaticMarkup(createElement(GameHud,{hud:buildHudSnapshot(s)} as ComponentProps<typeof GameHud>));
    assert.doesNotMatch(html,/mana-potion\.png/,'non-mana fighter never receives the quick slot');
  }
}));

test('avatar inventory can unequip, drop a gear item on safe floor and pick it back up once',()=>withEngine((engine,s)=>{
  engine.selectDevUnit('karma');
  s.enemies=[];
  s.player.y=REGIONS.ionia_village.groundY-s.player.h;
  s.player.onGround=true;
  s.save.ioniaGear={doranBlade:true};
  assert.equal(engine.actOnBag('doranBlade','drop').ok,false);
  assert.equal(engine.actOnBag('doranBlade','unequip').ok,true);
  assert.equal(s.save.ioniaGear.doranBlade,false);
  assert.equal(s.save.ioniaGearStored.doranBlade,true);
  assert.equal(engine.actOnBag('doranBlade','drop').ok,true);
  assert.equal(s.save.bagDrops[0].item,'doranBlade');
  assert.equal(s.save.ioniaGearStored.doranBlade,false);
  engine.triggerSkillFromUi('INTERACT');
  assert.equal(s.save.bagDrops.length,0);
  assert.equal(s.save.ioniaGearStored.doranBlade,true);
  assert.equal(engine.actOnBag('doranBlade','equip').ok,true);
  assert.equal(s.save.ioniaGear.doranBlade,true);
}));

test('Hayun sells a trial card; campaign Yasuo may stock MP, and only a seen playable form can use the card',()=>withEngine((engine,s)=>{
  s.dev.isDevMode=false;
  engine.loadRegion('ionia_village');
  s.save.firstPotionGranted=true;
  s.save.gold=1000;
  s.save.manaPotions=0;
  s.save.trialCards=0;
  s.enemies=[];
  const approach=(id:string)=>{
    const n=REGIONS.ionia_village.npcs.find(n=>n.id===id)!;
    Object.assign(s.player,{x:n.x-s.player.w/2,y:n.y-s.player.h,onGround:true});
  };
  approach('merchant_hayun');
  assert.equal(engine.buyTrialCard().ok,true);
  assert.equal(s.save.gold,400);
  assert.equal(s.save.trialCards,1);
  approach('merchant_arelia');
  assert.equal(engine.buyPotion('mp').ok,true);
  assert.equal(engine.buyPotion('mp').ok,true);
  engine.triggerSkillFromUi('MP');
  assert.equal(s.save.manaPotions,2,'Yasuo does not consume MP potion');
  assert.equal(engine.startChampionTrial('yone').ok,false,'unseen champion remains locked');
  assert.equal(engine.startChampionTrial('boss_yone').ok,false,'boss version is not playable');
  assert.equal(engine.startChampionTrial('boss_azakana').ok,false,'boss is never selectable');
  assert.equal(s.save.trialCards,1);
  s.player.hp=Math.round(s.player.maxHp*.5);
  s.player.cdQ=1;
  assert.equal(engine.startChampionTrial('karma').ok,true);
  assert.equal(s.getChampion(),'karma');
  assert.equal(s.save.trialCards,0);
  assert.equal(s.trialRemaining,90);
  assert.ok(Math.abs(s.player.hp/s.player.maxHp-.5)<.01);
  assert.equal(s.player.cdQ,1);
  const html=renderToStaticMarkup(createElement(GameHud,{hud:buildHudSnapshot(s)} as ComponentProps<typeof GameHud>));
  assert.match(html,/mana-potion\.png/);
  assert.match(html,/1:30/);
  s.player.resource.current=0;
  engine.triggerSkillFromUi('MP');
  assert.equal(s.save.manaPotions,1);
  engine.update(1/60);
  assert.equal(s.player.resource.current,0,'first tick is after 1 second');
  for(let i=0;i<59;i++)engine.update(1/60);
  assert.ok(s.player.resource.current>0);
  s.trialRemaining=.01;
  engine.update(1/60);
  assert.equal(s.getChampion(),'yasuo');
  assert.equal(s.trialRemaining,undefined);
  assert.equal(s.player.resource.kind,'rage');
  assert.equal(s.save.manaPotions,1,'the second bottle is still stored after returning to Yasuo');
}));

test('champion meetings unlock on campaign interaction, never on Dev selection',()=>withEngine((engine,s)=>{
  engine.selectDevUnit('shen');
  assert.equal(s.save.metChampions,undefined);
  s.dev.isDevMode=false;
  engine.loadRegion('ionia_village');
  for(const [id,champion] of [['merchant_irelia','irelia'],['merchant_shen','shen']] as const) {
    const n=REGIONS.ionia_village.npcs.find(n=>n.id===id)!;
    Object.assign(s.player,{x:n.x-s.player.w/2,y:n.y-s.player.h,onGround:true});
    engine.triggerSkillFromUi('INTERACT');
    assert.ok(s.save.metChampions.includes(champion));
  }
  assert.ok(!s.save.metChampions.includes('yone'));
}));

test('Yasuo gains cyan rage only from real movement; E fills it and immediately prepares the shield',()=>withEngine((engine,s)=>{
  s.dev.isDevMode=false;
  engine.loadRegion('ionia_village');
  s.enemies=[];
  Object.assign(s.player,{x:200,y:700-s.player.h,vx:0,vy:0,onGround:true});
  const p=s.player;
  assert.equal(p.resource.kind,'rage');
  assert.equal(resourceStyle('rage','yasuo').color,resourceStyle('mana').color);
  s.save.manaPotions=1;
  engine.triggerSkillFromUi('MP');
  assert.equal(s.save.manaPotions,1);
  for(let i=0;i<120;i++) engine.update(1/60);
  assert.equal(p.resource.current,0);
  assert.equal(s.yone.shield,0,'standing cannot activate shield');
  engine.triggerSkillFromUi('Q');
  for(let i=0;i<30;i++) engine.update(1/60);
  assert.equal(p.resource.current,0,'a stationary attack cannot charge');
  p.resource.current=90;
  p.facing=1;
  engine.triggerSkillFromUi('E');
  for(let i=0;i<28;i++) engine.update(1/60);
  assert.ok(p.x>320,'E caused real movement');
  assert.equal(p.resource.current,100,'Flow is held until damage is absorbed');
  assert.equal(s.yone.shield,Math.round(p.maxHp*.03));
  assert.equal(s.yone.shieldTimer,0,'shield is ready without an incoming hit');
  for(let i=0;i<90;i++)engine.update(1/60);
  assert.ok(s.yone.shield>0,'a shield that has not yet taken a hit is retained');
  p.invulnTimer=0;
  assert.ok((damagePlayer(s,100,'basic')??0)>0);
  assert.equal(s.yone.shield,0);
  assert.equal(s.yone.shieldTimer,1.25);
  for(let i=0;i<720;i++)engine.update(1/60);
  assert.equal(p.resource.current,0);
  assert.equal(p.passiveCd,0);
  assert.equal(s.yone.shield,0,'there is no time-based refill after taking damage');
}));

test('Yasuo accrues rage while attacking and walking, but not when blocked at the map edge',()=>withEngine((engine,s)=>{
  s.dev.isDevMode=false;
  engine.loadRegion('ionia_village');
  s.enemies=[];
  const p=s.player;
  Object.assign(p,{x:200,y:700-p.h,vx:0,vy:0,onGround:true});
  engine.setTouchKey('ArrowRight',true);
  for(let i=0;i<24;i++){
    if(i===12) engine.setTouchKey('KeyA',true);
    engine.update(1/60);
    if(i===12) {
      assert.ok(p.attackAnimTimer>0);
      engine.setTouchKey('KeyA',false);
    }
  }
  engine.setTouchKey('ArrowRight',false);
  assert.ok(p.resource.current>2);
  p.x=REGIONS.ionia_village.width-p.w-20;
  engine.setTouchKey('ArrowRight',true);
  for(let i=0;i<24;i++)engine.update(1/60);
  const edgeFlow=p.resource.current;
  for(let i=0;i<55;i++)engine.update(1/60);
  engine.setTouchKey('ArrowRight',false);
  assert.equal(p.resource.current,edgeFlow);
}));

test('Dev gives mana champions 99 MP potions, non-mana forms have no MP stock',()=>withEngine((engine,s)=>{
 for(const champ of ['karma','irelia']) {
  engine.selectDevUnit(champ);assert.equal(s.save.manaPotions,99);
  s.player.resource.current=0;engine.triggerSkillFromUi('MP');
  assert.equal(s.save.manaPotions,98);
 }
 for(const champ of ['shen','yone','yasuo']){
  engine.selectDevUnit(champ);assert.equal(s.save.manaPotions,0);
 }
}));

test('Yasuo HUD shows actual full cyan Flow before a hit and empty Flow after it',()=>withEngine((engine,s)=>{
 engine.selectDevUnit('yasuo');
 const p=s.player;p.resource.current=100;
 s.yone.shield=67;
 const render=()=>renderToStaticMarkup(createElement(GameHud,{hud:buildHudSnapshot(s)} as ComponentProps<typeof GameHud>));
 const full=render();
 assert.match(full,/data-combat-resource="rage"[\s\S]*?100\/100[\s\S]*?aria-label="Nộ"[^>]*aria-valuenow="100"[\s\S]*?width:100%;background-color:#38bdf8/);
 assert.equal(p.resource.current,100,'display matches the stored resource');
 p.resource.current=0;
 // Partial shield may still exist, but Flow was consumed by the first hit.
 assert.match(render(),/aria-label="Nộ"[^>]*aria-valuenow="0"/);
 p.resource.current=45;
 assert.match(render(),/aria-label="Nộ"[^>]*aria-valuenow="45"/);
 engine.selectDevUnit('yasuo_bot');
 const e=s.enemies.find((x:any)=>x.bot?.champion==='yasuo');e.bot.shield=67;e.resource.current=100;
 const both=render();
 assert.match(both,/Trạng thái kẻ địch/);
 assert.match(both,/aria-label="Nộ"[^>]*aria-valuenow="100"/);
}));

test('Karma MP potions have independent upgrade tiers, six one-second ticks and stack duration after 1 second',()=>withEngine((engine,s)=>{
 engine.selectDevUnit('karma');s.enemies=[];s.dev.panelOpen=false;s.dev.enemyAiActive=false;
 const npc=REGIONS.ionia_village.npcs.find(n=>n.id==='merchant_arelia')!;
 Object.assign(s.player,{x:npc.x-s.player.w/2,y:npc.y-s.player.h,onGround:true});
 s.save.gold=10000;s.save.manaPotions=2;s.save.hpPotionHealPercent=8;s.save.manaPotionHealPercent=10;
 assert.equal(engine.upgradeManaPotion().ok,true);
 assert.equal(s.save.manaPotionHealPercent,11);assert.equal(s.save.hpPotionHealPercent,8);
 assert.equal(s.save.gold,9000);
 assert.equal(engine.upgradeHpPotion().ok,true);assert.equal(s.save.hpPotionHealPercent,9);
 assert.equal(s.save.manaPotionHealPercent,11);assert.equal(s.save.gold,8000);
 assert.equal(engine.upgradeManaPotion().ok,true);assert.equal(s.save.manaPotionHealPercent,12);
 assert.equal(s.save.manaPotions,2);assert.equal(s.save.gold,6000);
 s.player.resource.current=0;
 const mana=s.player.resource;
 engine.triggerSkillFromUi('MP');assert.equal(s.player.manaPotionRegen,6);
 for(let i=0;i<30;i++)engine.update(1/60);
 assert.equal(mana.current,0);
 for(let i=0;i<30;i++)engine.update(1/60);
 assert.ok(Math.abs(mana.current-mana.max*.12/6)<1e-5);
 engine.triggerSkillFromUi('MP');assert.ok(Math.abs(s.player.manaPotionRegen-11)<1e-5);assert.equal(s.save.manaPotions,0);
 for(let i=0;i<660;i++)engine.update(1/60);
 assert.ok(Math.abs(mana.current-mana.max*.24)<1e-4);
 assert.equal(s.player.manaPotionRegen,0);
 const markup=renderToStaticMarkup(createElement(GameHud,{hud:buildHudSnapshot(s)} as ComponentProps<typeof GameHud>));
 assert.match(markup,/data-combat-resource="mana"/);
}));

test('Karma can stock over 99 MP potions with gold and upgrades never add stock',()=>withEngine((engine,s)=>{
 engine.selectDevUnit('karma');s.enemies=[];s.dev.panelOpen=false;s.dev.enemyAiActive=false;
 const npc=REGIONS.ionia_village.npcs.find(n=>n.id==='merchant_arelia')!;
 Object.assign(s.player,{x:npc.x-s.player.w/2,y:npc.y-s.player.h,onGround:true});
 s.save.gold=30000;s.save.manaPotions=99;s.save.manaPotionHealPercent=19;
 for(let i=0;i<12;i++)assert.equal(engine.buyPotion('mp').ok,true);
 assert.equal(s.save.manaPotions,111);assert.equal(s.save.gold,30000-12*130);
 assert.equal(engine.upgradeManaPotion().ok,true);
 assert.equal(s.save.manaPotionHealPercent,20);
 assert.equal(s.save.manaPotions,111);
 assert.equal(s.save.gold,30000-12*130-10000);
 s.save.gold=39;assert.equal(engine.buyPotion('mp').ok,false);assert.equal(s.save.manaPotions,111);
}));

test('unlimited HP and MP stocks can be dropped and recovered above former capacity',()=>withEngine((engine,s)=>{
 engine.selectDevUnit('karma');s.enemies=[];s.dev.panelOpen=false;s.dev.enemyAiActive=false;
 Object.assign(s.player,{x:930,y:700-s.player.h,onGround:true});
 s.save.hpPotions=140;s.save.manaPotions=180;
 for(const [item,key,count] of [['hp','hpPotions',140],['mp','manaPotions',180]] as const){
   assert.equal(engine.actOnBag(item,'drop').ok,true);
   assert.equal(s.save[key],count-1);
   engine.triggerSkillFromUi('INTERACT');
   assert.equal(s.save[key],count);
   assert.equal(s.save.bagDrops?.length??0,0);
 }
}));

test('MP potion max is 22% after 12 paid 1-point upgrades',()=>{
 let percent=10,total=0;
 for(let i=1;i<=12;i++){const tier=getNextManaPotionUpgrade(percent)!;assert.equal(tier.cost,i*1000);assert.equal(tier.healPercent,10+i);total+=tier.cost;percent=tier.healPercent;}
 assert.equal(percent,22);assert.equal(total,78000);assert.equal(getNextManaPotionUpgrade(22),null);assert.equal(sanitizeManaPotionPercent(99),22);
});
