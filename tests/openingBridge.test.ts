import assert from 'node:assert/strict';
import { test } from 'node:test';
import { YasuoGameEngine } from '../src/game/engine';
import { soundFX } from '../src/game/audio';
import { getNearbyInteraction, handleEnemyDeath } from '../src/game/systems/quests';
import { updateRespawns } from '../src/game/systems/enemies';
import { buildHudSnapshot, getOpeningHint } from '../src/game/systems/hudSnapshot';
import { REGIONS } from '../src/game/worldData';

test('new game starts at level 1, climbs the ravine with single jumps, then crosses the separate bridge into Ionia', () => {
  const w = globalThis.window, img = globalThis.Image;
  const muted = soundFX.isMuted(), noop = () => {};
  Object.assign(globalThis, { window: { innerWidth: 1280, innerHeight: 720, addEventListener: noop, removeEventListener: noop }, Image: class {} });
  soundFX.setMuted(true);
  const canvas = { clientWidth: 1280, clientHeight: 720, getContext: () => ({ setTransform: noop }) };
  const engine: any = new YasuoGameEngine(canvas as any, {
    onHudUpdate: noop, onGameStateChange: noop, onOpenNpc: noop, onToggleMap: noop, onToggleBag: noop,
  });
  try {
    engine.startNewGame();
    const state = engine.state;
    const p = state.player;
    const dt = 1 / 120;
    assert.equal(state.save.level, 1);
    assert.equal(p.y + p.h, 1120);
    assert.match(getOpeningHint(state)!, /mũi tên/);
    assert.equal(engine.travelToRegion('ionia_village'), false);

    p.y = REGIONS.wasteland_prologue.height + 32;
    engine.update(dt);
    assert.equal(p.y + p.h, 1120);
    assert.equal(p.hp, p.maxHp);

    // This test isolates input and terrain from enemy AI, then uses the
    // actual quest completion path on the three original summit enemies.
    const enemies = state.enemies;
    assert.equal(enemies.length, 3);
    state.enemies = [];
    const walkUntil = (x: number) => {
      engine.setTouchKey('ArrowRight', true);
      for (let i = 0; i < 1300 && p.x < x; i++) engine.update(dt);
      engine.setTouchKey('ArrowRight', false);
      assert.ok(p.x >= x, `walk to ${x}, actual ${p.x}`);
    };
    for (const ledge of REGIONS.wasteland_prologue.platforms.slice(1)) {
      walkUntil(ledge.x - 95);
      engine.setTouchKey('ArrowRight', true);
      engine.setTouchKey('Space', true);
      engine.update(dt);
      engine.setTouchKey('Space', false);
      for (let i = 0; i < 130 && !(p.onGround && p.y + p.h === ledge.y); i++) engine.update(dt);
      engine.setTouchKey('ArrowRight', false);
      assert.equal(p.y + p.h, ledge.y, `land on ledge at ${ledge.x}`);
    }
    assert.match(getOpeningHint(state)!, /Q/);

    walkUntil(REGIONS.wasteland_prologue.portals[0].x - p.w / 2 - 25);
    engine.triggerSkillFromUi('INTERACT');
    assert.equal(state.save.currentRegion, 'wasteland_prologue', 'bridge is locked before tutorial combat');
    for (const enemy of enemies) handleEnemyDeath(state, enemy);
    assert.equal(state.save.questIndex, 1);
    assert.equal(state.save.level, 2);
    assert.equal(state.save.unlockedRegions.includes('ionia_village'), false);
    engine.triggerSkillFromUi('INTERACT');
    assert.equal(state.save.currentRegion, 'ionia_bridge');
    assert.equal(state.enemies.length, 6);
    const bridgeSpawns = REGIONS.ionia_bridge.spawns;
    assert.equal(bridgeSpawns.filter((spawn) => spawn.kind === 'wasteland_stalker').length, 4);
    assert.equal(bridgeSpawns.filter((spawn) => spawn.kind === 'wasteland_scout').length, 2);
    const [first, second, third, fourth, fifth, sixth] = bridgeSpawns.map((spawn) => spawn.x);
    assert.ok(first > 300 && sixth < 1500, 'leave room near both ends');
    assert.ok(third - second >= 200 && fifth - fourth >= 200, 'three spaced pairs');
    assert.match(getOpeningHint(state)!, /vàng và EXP/);
    const target = state.enemies[0];
    const scout = state.enemies[3];
    const questIndex = state.save.questIndex;
    const kills = state.save.totalKills;
    handleEnemyDeath(state, target);
    assert.equal(state.save.totalKills, kills + 1);
    assert.ok(state.drops.some((drop: { kind: string }) => drop.kind === 'gold'));
    assert.equal(state.save.questIndex, questIndex, 'farming does not add a story gate');
    handleEnemyDeath(state, scout);
    updateRespawns(state, 10);
    assert.equal(state.enemies.filter((enemy: typeof target) => !enemy.dead).length, 4, 'old timer is too early');
    updateRespawns(state, 20.1);
    assert.equal(state.enemies.filter((enemy: typeof target) => !enemy.dead).length, 5, 'only the melee enemy has respawned');
    updateRespawns(state, 6);
    const bridgeEnemies = state.enemies.filter((enemy: typeof target) => !enemy.dead);
    assert.equal(bridgeEnemies.length, 6);
    assert.ok(bridgeEnemies.some((enemy: typeof target) => enemy.spawnIndex === target.spawnIndex && enemy !== target));
    assert.ok(bridgeEnemies.some((enemy: typeof target) => enemy.spawnIndex === scout.spawnIndex && enemy !== scout));
    assert.equal(state.save.level, 2, 'two bridge kills are not enough');
    // Isolate walking from combat, then restore all six enemies alive at the exit.
    state.enemies = [];
    engine.triggerSkillFromUi('INTERACT');
    assert.equal(state.save.currentRegion, 'ionia_bridge', 'cannot use village gate from bridge spawn');

    const exit = REGIONS.ionia_bridge.portals.find((gate) => gate.targetRegion === 'ionia_village')!;
    walkUntil(exit.x - p.w / 2 - 25);
    state.enemies = bridgeEnemies;
    assert.match(getNearbyInteraction(state).prompt!, /Cần cấp 3.*hiện cấp 2/);
    engine.triggerSkillFromUi('INTERACT');
    assert.equal(state.save.currentRegion, 'ionia_bridge', 'level 2 cannot enter the village');
    const thirdEnemy = bridgeEnemies.find((enemy: typeof target) => enemy.spawnIndex === 1);
    handleEnemyDeath(state, thirdEnemy);
    assert.equal(state.save.level, 3, 'the tutorial plus three bridge kills is enough, no wave repeats needed');
    assert.match(getNearbyInteraction(state).prompt!, /Vào cổng/);
    engine.triggerSkillFromUi('INTERACT');
    assert.equal(state.save.currentRegion, 'ionia_village');
    assert.ok(state.save.unlockedRegions.includes('ionia_village'));
    assert.equal(REGIONS.ionia_village.isSafeZone, true, 'the village remains safe');
    assert.equal(getOpeningHint(state), undefined);
    // The third bridge kill was recent: a quick round trip via the actual portal
    // must not refill its spawn. Time spent in the village counts toward the timer.
    const returnGate = REGIONS.ionia_village.portals.find((gate) => gate.targetRegion === 'ionia_bridge')!;
    p.x = returnGate.x - p.w / 2;
    p.y = returnGate.y - p.h;
    engine.triggerSkillFromUi('INTERACT');
    assert.equal(state.save.currentRegion, 'ionia_bridge');
    assert.equal(state.enemies.length, 5, 'trip to the village cannot refill a spawn');
    engine.loadRegion('ionia_village');
    for (let i = 0; i < 31 * 60; i++) engine.update(1 / 60);
    p.x = returnGate.x - p.w / 2;
    p.y = returnGate.y - p.h;
    engine.triggerSkillFromUi('INTERACT');
    assert.equal(state.enemies.length, 6, 'time in another map counts');
    engine.loadRegion('ionia_village');

    const atPortal = (region: keyof typeof REGIONS, destination: keyof typeof REGIONS) => {
      const gate = REGIONS[region].portals.find((candidate) => candidate.targetRegion === destination)!;
      p.x = gate.x - p.w / 2;
      p.y = gate.y - p.h;
    };

    atPortal('ionia_village', 'ionia_forest');
    engine.triggerSkillFromUi('INTERACT');
    assert.equal(state.save.currentRegion, 'ionia_village', 'the forest still requires the first potion');
    state.save.firstPotionGranted = true;
    engine.triggerSkillFromUi('INTERACT');
    assert.equal(state.save.currentRegion, 'ionia_forest');

    atPortal('ionia_forest', 'noxus_bastion');
    assert.match(getNearbyInteraction(state).prompt!, /Cần cấp 10/);
    engine.triggerSkillFromUi('INTERACT');
    assert.equal(state.save.currentRegion, 'ionia_forest');
    for (const enemy of state.enemies.filter((e: typeof target) => e.kind === 'spirit_wisp')) handleEnemyDeath(state, enemy);
    handleEnemyDeath(state, state.enemies.find((e: typeof target) => e.kind === 'boss_azakana'));
    assert.equal(state.save.questIndex, 3, 'forest story finished');
    assert.ok(state.save.level < 10, 'a quest win alone is not a level bypass');
    engine.triggerSkillFromUi('INTERACT');
    assert.equal(state.save.currentRegion, 'ionia_forest');
    for (const enemy of state.enemies.filter((e: typeof target) => e.kind === 'shadow_archer')) handleEnemyDeath(state, enemy);
    assert.ok(state.save.level >= 10, 'one forest clear including quest rewards is enough');
    engine.triggerSkillFromUi('INTERACT');
    assert.equal(state.save.currentRegion, 'noxus_bastion');
    const startingNoxusLevel = state.save.level;
    const firstTrooper = state.enemies.find((e: typeof target) => e.kind === 'noxus_trooper');
    assert.equal(firstTrooper.level, startingNoxusLevel);
    const darius = state.enemies.find((e: typeof target) => e.kind === 'boss_darius');
    atPortal('noxus_bastion', 'shurima_ruins');
    assert.equal(buildHudSnapshot(state).activeBoss?.level, startingNoxusLevel + 2);
    assert.match(getNearbyInteraction(state).prompt!, /Cần cấp 20/);
    engine.triggerSkillFromUi('INTERACT');
    assert.equal(state.save.currentRegion, 'noxus_bastion');
    for (const enemy of state.enemies.filter((e: typeof target) => e.kind === 'noxus_trooper')) handleEnemyDeath(state, enemy);
    assert.equal(state.save.questIndex, 4, 'six troopers exist on the first pass; no waiting for the quest');
    handleEnemyDeath(state, darius);
    assert.equal(state.save.questIndex, 5, 'Noxus story finished');
    assert.ok(state.save.level < 20);
    engine.triggerSkillFromUi('INTERACT');
    assert.equal(state.save.currentRegion, 'noxus_bastion', 'Darius quest alone does not open Shurima');
    for (let sweep = 0; sweep < 8 && state.save.level < 20; sweep++) {
      updateRespawns(state, 55.1);
      const ordinaryEnemies = state.enemies.filter((e: typeof target) => !e.dead && !e.isBoss);
      for (const enemy of ordinaryEnemies) handleEnemyDeath(state, enemy);
    }
    assert.ok(state.save.level >= 20, 'normal mobs and quest EXP suffice without repeatedly killing Darius');
    const currentLevel = state.save.level;
    updateRespawns(state, 55.1);
    const respawnedTrooper = state.enemies.find((e: typeof target) => !e.dead && e.spawnIndex === firstTrooper.spawnIndex);
    assert.equal(respawnedTrooper.level, currentLevel);
    assert.ok(respawnedTrooper.maxHp > firstTrooper.maxHp && respawnedTrooper.atk > firstTrooper.atk);
    assert.equal(firstTrooper.level, startingNoxusLevel, 'existing enemies never change level');
    state.save.questIndex = 4;
    assert.match(getNearbyInteraction(state).prompt!, /Chưa hoàn thành nhiệm vụ/);
    engine.triggerSkillFromUi('INTERACT');
    assert.equal(state.save.currentRegion, 'noxus_bastion', 'level 20 alone does not open Shurima');
    state.save.questIndex = 5;
    engine.triggerSkillFromUi('INTERACT');
    assert.equal(state.save.currentRegion, 'shurima_ruins');

    // Old saves in the village below Lv.3 can go back to farm instead of getting stuck.
    state.loadRegion('ionia_village');
    state.save.level = 2;
    assert.equal(engine.travelToRegion('shurima_ruins'), false, 'fast travel does not bypass a forward level gate');
    atPortal('ionia_village', 'ionia_bridge');
    engine.triggerSkillFromUi('INTERACT');
    assert.equal(state.save.currentRegion, 'ionia_bridge');
  } finally {
    engine.destroy();
    soundFX.setMuted(muted);
    Object.assign(globalThis, { window: w, Image: img });
  }
});
