import assert from 'node:assert/strict';
import { test } from 'node:test';
import { YasuoGameEngine } from '../src/game/engine';
import { soundFX } from '../src/game/audio';
import { damageEnemy } from '../src/game/systems/combat';
import { updateEnemies } from '../src/game/systems/enemies';
import { getBossTravelLockReason, getNearbyInteraction, handleEnemyDeath } from '../src/game/systems/quests';
import { buildHudSnapshot } from '../src/game/systems/hudSnapshot';
import { REGIONS } from '../src/game/worldData';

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

test('ranged damage engages a boss immediately and Dev travel is exempt', () => {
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
      assert.equal(bubble?.line, npc.dialog);
      assert.ok(Number.isFinite(bubble?.x) && Number.isFinite(bubble?.y));
    }
    assert.deepEqual(opens, [['elder_souma', false], ['merchant_arelia', true], ['merchant_shen', false], ['merchant_irelia', false]]);
    assert.equal(state.save.hpPotions, 0);
  });
});


test('Irelia and Shen sell different gear, while Karma keeps the first Poro gift', () => {
  withEngine((engine, state, opens) => {
    engine.loadRegion('ionia_village');
    state.save.gold = 400;
    const player = state.player;
    const approach = (id: string) => {
      const npc = REGIONS.ionia_village.npcs.find((n) => n.id === id)!;
      player.x = npc.x - player.w / 2;
      player.y = npc.y - player.h;
    };
    approach('merchant_arelia');
    engine.triggerSkillFromUi('INTERACT');
    assert.deepEqual(opens.at(-1), ['merchant_arelia', true]);
    assert.equal(engine.buyIoniaGear('blade').ok, false);
    approach('merchant_irelia');
    const attack = buildHudSnapshot(state).attackDamage;
    assert.equal(engine.buyIoniaGear('blade').ok, true);
    assert.equal(buildHudSnapshot(state).attackDamage, attack + 12);
    assert.equal(engine.buyIoniaGear('blade').ok, false);
    assert.equal(engine.buyIoniaGear('guard').ok, false);
    approach('merchant_shen');
    const armor = buildHudSnapshot(state).armor;
    const resistance = buildHudSnapshot(state).magicResist;
    assert.equal(engine.buyIoniaGear('guard').ok, true);
    assert.equal(buildHudSnapshot(state).armor, armor + 10);
    assert.equal(buildHudSnapshot(state).magicResist, resistance + 10);
    assert.equal(state.save.gold, 40);
  });
});
