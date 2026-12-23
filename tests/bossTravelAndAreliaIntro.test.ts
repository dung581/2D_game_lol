import assert from 'node:assert/strict';
import { test } from 'node:test';
import { YasuoGameEngine } from '../src/game/engine';
import { soundFX } from '../src/game/audio';
import { damageEnemy } from '../src/game/systems/combat';
import { spawnEnemyFromTemplate, updateEnemies } from '../src/game/systems/enemies';
import { getBossTravelLockReason, getNearbyInteraction, grantExp, handleEnemyDeath } from '../src/game/systems/quests';
import { buildHudSnapshot } from '../src/game/systems/hudSnapshot';
import { REGIONS } from '../src/game/worldData';
import { setDevConfig } from '../src/game/systems/devSandbox';

function withEngine(run: (engine: YasuoGameEngine, state: any, opens: Array<[string, boolean]>) => void) {
  const oldWindow = globalThis.window, oldImage = globalThis.Image;
  const muted = soundFX.isMuted();
  const noop = () => {};
  Object.assign(globalThis, { window: { innerWidth: 1280, innerHeight: 720, addEventListener: noop, removeEventListener: noop }, Image: class {} });
  soundFX.setMuted(true);
  const canvas = { clientWidth: 1280, clientHeight: 720, getContext: () => ({ setTransform: noop }) };
  const opens: Array<[string, boolean]> = [];
  const engine = new YasuoGameEngine(canvas as any, {
    onHudUpdate: noop, onGameStateChange: noop, onOpenNpc: (id, intro) => opens.push([id, intro]),
    onToggleMap: noop, onToggleBag: noop,
  });
  try {
    engine.startNewGame();
    run(engine, (engine as any).state, opens);
  } finally {
    engine.destroy();
    soundFX.setMuted(muted);
    Object.assign(globalThis, { window: oldWindow, Image: oldImage });
  }
}

test('engaged boss locks world-map travel and portal, even when the player retreats; death unlocks both', () => {
  withEngine((engine, state) => {
    state.save.level = 10;
    state.save.firstPotionGranted = true;
    engine.loadRegion('ionia_village');
    engine.loadRegion('ionia_forest');
    const boss = state.enemies.find((e: any) => e.kind === 'boss_yone');
    const portal = REGIONS.ionia_forest.portals.find((p) => p.targetRegion === 'ionia_village')!;
    const player = state.player;
    assert.equal(getBossTravelLockReason(state), undefined);
    assert.equal(engine.travelToRegion('ionia_village'), true, 'boss existing alone does not lock map');
    engine.loadRegion('ionia_forest');
    const liveBoss = state.enemies.find((e: any) => e.kind === boss.kind);
    player.x = liveBoss.x;
    player.y = liveBoss.y;
    updateEnemies(state, 1 / 60);
    player.x = portal.x - player.w / 2;
    player.y = portal.y - player.h;
    assert.match(getNearbyInteraction(state).prompt!, /Đang giao chiến/);
    assert.match(buildHudSnapshot(state).bossTravelLockReason!, /Yone/);
    engine.triggerSkillFromUi('INTERACT');
    assert.equal(state.save.currentRegion, 'ionia_forest');
    assert.equal(engine.travelToRegion('ionia_village'), false);
    handleEnemyDeath(state, liveBoss);
    assert.equal(getBossTravelLockReason(state), undefined);
    engine.triggerSkillFromUi('INTERACT');
    assert.equal(state.save.currentRegion, 'ionia_village');
  });
});

test('ranged damage engages a boss immediately; Dev without active AI is exempt', () => {
  withEngine((engine, state) => {
    engine.loadRegion('noxus_bastion');
    const boss = state.enemies.find((e: any) => e.isBoss);
    damageEnemy(state, boss, 30, false, false, 'Q3');
    assert.ok(getBossTravelLockReason(state));
    state.dev.isDevMode = true;
    assert.equal(getBossTravelLockReason(state), undefined);
  });
});

test('the independent shop action unlocks only after the intro reward and only near Arelia', () => {
  withEngine((engine, state, opens) => {
    engine.loadRegion('ionia_village');
    const npc = REGIONS.ionia_village.npcs.find((n) => n.id === 'merchant_arelia')!;
    state.player.x = npc.x - state.player.w / 2;
    state.player.y = npc.y - state.player.h;
    assert.equal(engine.canOpenAreliaShop(), false);
    engine.triggerSkillFromUi('INTERACT');
    engine.triggerSkillFromUi('INTERACT');
    assert.deepEqual(opens, [['merchant_arelia', true], ['merchant_arelia', true]]);
    assert.equal(state.save.hpPotions, 0);
    assert.equal(state.save.firstPotionGranted, false);
    assert.equal(engine.finishAreliaIntro(), true);
    assert.equal(engine.finishAreliaIntro(), false);
    assert.equal(state.save.firstPotionGranted, true);
    assert.equal(state.save.hpPotions, 2);
    engine.triggerSkillFromUi('INTERACT');
    assert.deepEqual(opens.at(-1), ['merchant_arelia', false]);
    assert.equal(engine.canOpenAreliaShop(), true, 'shop no longer requires replaying dialogue');
    engine.setInputPaused(true);
    assert.equal(engine.canOpenAreliaShop(), false, 'do not open shop under another modal');
    engine.setInputPaused(false);
    state.player.x += 200;
    assert.equal(engine.canOpenAreliaShop(), false, 'stale UI click cannot open shop remotely');
  });
});

test('player defeat and village respawn clear the temporary boss travel lock', () => {
  withEngine((engine, state) => {
    engine.loadRegion('ionia_village');
    engine.loadRegion('shurima_ruins');
    const boss = state.enemies.find((e: any) => e.isBoss);
    damageEnemy(state, boss, 30, false, false);
    assert.ok(getBossTravelLockReason(state));
    state.setGameState('GAME_OVER');
    engine.respawnInVillage();
    assert.equal(state.save.currentRegion, 'ionia_village');
    assert.equal(state.gameState, 'PLAYING');
    assert.equal(getBossTravelLockReason(state), undefined);
  });
});

test('all village NPCs provide their own in-world dialogue and an anchor', () => {
  withEngine((engine, state, opens) => {
    engine.loadRegion('ionia_village');
    for (const npc of REGIONS.ionia_village.npcs) {
      state.player.x = npc.x - state.player.w / 2;
      state.player.y = npc.y - state.player.h;
      engine.triggerSkillFromUi('INTERACT');
      const bubble = engine.getNpcDialogue(npc.id);
      assert.equal(bubble?.name, npc.name);
      assert.match(bubble?.line??'', /Mở cửa hàng và mua/);
      assert.ok(Number.isFinite(bubble?.x) && Number.isFinite(bubble?.y));
    }
    assert.deepEqual(opens, [['merchant_hayun', false], ['merchant_arelia', true], ['merchant_shen', false], ['merchant_irelia', false]]);
    assert.equal(state.save.hpPotions, 0);
  });
});


test('Irelia and Shen sell different gear, while Karma keeps the first Poro gift', () => {
  withEngine((engine, state, opens) => {
    engine.loadRegion('ionia_village');
    state.save.gold = 1000;
    state.save.level = 3;
    const player = state.player;
    const approach = (id: string) => {
      const npc = REGIONS.ionia_village.npcs.find((n) => n.id === id)!;
      player.x = npc.x - player.w / 2;
      player.y = npc.y - player.h;
    };
    approach('merchant_arelia');
    engine.triggerSkillFromUi('INTERACT');
    assert.deepEqual(opens.at(-1), ['merchant_arelia', true]);
    assert.equal(engine.buyIoniaGear('doranBlade').ok, false);
    approach('merchant_irelia');
    const attack = buildHudSnapshot(state).attackDamage;
    assert.equal(engine.buyIoniaGear('doranBlade').ok, true);
    assert.equal(buildHudSnapshot(state).attackDamage, attack + 10);
    assert.equal(engine.buyIoniaGear('doranBlade').ok, false);
    assert.equal(engine.buyIoniaGear('doran').ok, false);
    approach('merchant_shen');
    const armor = buildHudSnapshot(state).armor;
    const resistance = buildHudSnapshot(state).magicResist;
    assert.equal(engine.buyIoniaGear('doran').ok, true);
    assert.equal(buildHudSnapshot(state).armor, armor);
    assert.equal(buildHudSnapshot(state).magicResist, resistance);
    assert.equal(state.save.gold, 100);
  });
});

test('champion duel blocks dialogue, shop shortcuts and every travel route until the bot dies', () => {
  withEngine((engine, state, opens) => {
    state.dev.isDevMode = true;
    state.dev.enemyAiActive = true;
    state.dev.panelOpen = false;
    state.save.firstPotionGranted = true;
    state.save.gold = 500;
    engine.loadRegion('ionia_forest');
    engine.loadRegion('ionia_village');
    state.enemies = [];
    const village = REGIONS.ionia_village;
    const npc = village.npcs.find(n => n.id === 'merchant_arelia')!;
    const p = state.player;
    p.x = npc.x - p.w / 2;
    p.y = npc.y - p.h;
    spawnEnemyFromTemplate(state, -1, 'karma_bot', npc.x + 160, npc.y, 0, village.width);
    const bot = state.enemies[0];
    assert.equal(engine.canOpenAreliaShop(), true, 'a nearby idle bot does not lock the shop');
    assert.equal(getBossTravelLockReason(state), undefined);
    damageEnemy(state, bot, 10, false, false);
    assert.deepEqual(getNearbyInteraction(state), {prompt:null,npcId:null});
    assert.equal(buildHudSnapshot(state).nearbyPrompt, null);
    assert.equal(buildHudSnapshot(state).nearbyNpcId, null);
    assert.equal(engine.canOpenAreliaShop(), false);
    const banners:string[]=[];const originalBanner=state.showBanner;state.showBanner=(message:string)=>banners.push(message);
    engine.triggerSkillFromUi('INTERACT');
    state.showBanner=originalBanner;
    assert.deepEqual(banners,[]);
    assert.equal(opens.length, 0);
    assert.match(engine.buyPotion('hp').message, /Đang giao chiến/);
    assert.match(engine.upgradeHpPotion().message, /Đang giao chiến/);
    const portal = village.portals.find(p => p.targetRegion === 'ionia_forest')!;
    p.x = portal.x - p.w / 2;
    p.y = portal.y - p.h;
    assert.match(buildHudSnapshot(state).bossTravelLockReason!, /Karma/);
    engine.triggerSkillFromUi('INTERACT');
    assert.equal(state.save.currentRegion, 'ionia_village');
    assert.equal(engine.travelToRegion('ionia_forest'), false);
    setDevConfig(state, { regionId: 'ionia_forest' });
    assert.equal(state.save.currentRegion, 'ionia_village');
    handleEnemyDeath(state, bot);
    assert.equal(getBossTravelLockReason(state), undefined);
    engine.triggerSkillFromUi('INTERACT');
    assert.equal(state.save.currentRegion, 'ionia_forest');
  });
});

test('hitting a normal enemy or a training dummy does not block NPCs or travel', () => {
  withEngine((engine, state, opens) => {
    engine.loadRegion('ionia_village');
    const village = REGIONS.ionia_village;
    const npc = village.npcs.find(n => n.id === 'merchant_arelia')!;
    state.player.x = npc.x - state.player.w / 2;
    state.player.y = npc.y - state.player.h;
    for (const kind of ['wasteland_stalker', 'dummy'] as const) {
      spawnEnemyFromTemplate(state, -1, kind, npc.x + 170, npc.y, 0, village.width);
      damageEnemy(state, state.enemies.at(-1), 10, false, false);
      assert.equal(getBossTravelLockReason(state), undefined);
      assert.equal(getNearbyInteraction(state).npcId, npc.id);
    }
    engine.triggerSkillFromUi('INTERACT');
    assert.deepEqual(opens, [[npc.id, true]]);
  });
});

test('a champion bot can start the lock before its opening attack lands', () => {
  withEngine((engine, state) => {
    state.dev.isDevMode = true;
    state.dev.enemyAiActive = true;
    state.dev.panelOpen = false;
    engine.loadRegion('ionia_village');
    const p = state.player;
    spawnEnemyFromTemplate(state, -1, 'karma_bot', p.x + 140, p.y + p.h, 0, REGIONS.ionia_village.width);
    const bot = state.enemies.at(-1);
    bot.onGround = true;
    bot.bot.thinkDelay = 0;
    p.invulnTimer = 0;
    Object.assign(bot.bot.cooldowns, { q: 10, w: 10, e: 10, r: 10, basic: 0 });
    const hp = p.hp;
    updateEnemies(state, 1 / 60);
    assert.equal(p.hp, hp);
    assert.match(getBossTravelLockReason(state)!, /Karma/);
  });
});

test('leveling up raises max HP without changing current HP, even across multiple levels', () => {
  withEngine((_engine, state) => {
    const p = state.player;
    const oldMax = p.maxHp;
    p.hp = 123;
    const oldLevel = state.save.level;
    grantExp(state, state.save.expToNext * 5);
    assert.ok(state.save.level >= oldLevel + 2);
    assert.ok(p.maxHp > oldMax);
    assert.equal(p.hp, 123);
  });
});
