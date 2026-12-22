import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { YasuoGameEngine } from '../src/game/engine';
import { soundFX } from '../src/game/audio';
import { GameHud } from '../src/components/GameHud';
import { updateIonianBot } from '../src/game/champions/ionianBot';
import { spawnEnemyFromTemplate } from '../src/game/systems/enemies';
import { startDevMode, resetDevPlayerState } from '../src/game/systems/devSandbox';
import { buildHudSnapshot } from '../src/game/systems/hudSnapshot';
import { changeResource, newCombatResource, spendResource, updateResource } from '../src/game/systems/combatResource';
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
  assert.equal(buildHudSnapshot(s).resource, undefined);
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
  assert.equal(p.resource, undefined);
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
    const markup = renderToStaticMarkup(createElement(GameHud, { hud, muted:true } as ComponentProps<typeof GameHud>));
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
    hud: buildHudSnapshot(s), muted: true,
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
