import assert from 'node:assert/strict';
import { test } from 'node:test';
import { YasuoGameEngine } from '../src/game/engine';
import { soundFX } from '../src/game/audio';
import { getNearbyInteraction, handleEnemyDeath } from '../src/game/systems/quests';
import { updateRespawns } from '../src/game/systems/enemies';
import { buildHudSnapshot, getOpeningHint } from '../src/game/systems/hudSnapshot';
import { REGIONS } from '../src/game/worldData';
import { ATAKHAN_OUTRO_SEC } from '../src/game/systems/atakhanStory';
import { BRIDGE_ATTACK_AT, BRIDGE_FIGHT_X } from '../src/game/systems/bridgeEncounter';
import { damageEnemy } from '../src/game/systems/combat';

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
    assert.equal(state.gameState, 'GAME_OVER');
    engine.respawnInVillage();
    assert.equal(p.y + p.h, 1120);
    assert.equal(p.hp, p.maxHp);

    // This test isolates input and terrain from enemy AI, then uses the
    // actual quest completion path on the three original summit enemies.
    const enemies = state.enemies;
    assert.equal(enemies.length, 6);
    assert.deepEqual(enemies.filter((enemy: { attackType: string }) => enemy.attackType === 'melee')
      .map((enemy: { y: number; h: number; onGround: boolean }) => [enemy.y + enemy.h, enemy.onGround]),
      [[1042, true], [928, true], [844, true], [634, true]]);
    assert.equal(enemies.filter((enemy: { kind: string }) => enemy.kind === 'shadow_archer').length, 2);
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
    for (const enemy of enemies.slice(0, 3)) handleEnemyDeath(state, enemy);
    assert.equal(state.save.questIndex, 1);
    assert.equal(state.save.level, 2);
    assert.equal(state.save.unlockedRegions.includes('ionia_village'), false);
    engine.triggerSkillFromUi('INTERACT');
    assert.equal(state.save.currentRegion, 'ionia_bridge');
    assert.equal(state.enemies.length, 6);
    const bridgeSpawns = REGIONS.ionia_bridge.spawns;
    assert.equal(bridgeSpawns.filter((spawn) => spawn.kind === 'wasteland_stalker').length, 4);
    assert.equal(bridgeSpawns.filter((spawn) => spawn.kind === 'wasteland_scout').length, 2);
    const ordered = bridgeSpawns.map((spawn) => spawn.x);
    const bridge = REGIONS.ionia_bridge;
    const deck = bridge.platforms.find((platform) => platform.style === 'bridge')!;
    const eastBank = bridge.platforms.find((platform) => platform.x > deck.x)!;
    assert.equal(deck.w, 1814);
    assert.equal(deck.x + deck.w - eastBank.x, 16, 'walk straight onto the bank without a gap');
    assert.ok(ordered[0] > deck.x + 100 && ordered[5] < BRIDGE_FIGHT_X - 100, 'leave room at the landing and before Atakhan');
    for (let i = 1; i < ordered.length; i++) assert.equal(ordered[i] - ordered[i-1], 270);
    assert.match(getOpeningHint(state)!, /Còn 6 con/);
    const target = state.enemies[0];
    const kills = state.save.totalKills;
    handleEnemyDeath(state, target);
    handleEnemyDeath(state, state.enemies[1]);
    assert.equal(state.save.totalKills, kills + 2);
    assert.ok(state.drops.some((drop: { kind: string }) => drop.kind === 'gold'));
    updateRespawns(state, 80);
    assert.equal(state.enemies.filter((enemy: typeof target) => !enemy.dead).length, 4, 'first-wave mobs never respawn');
    assert.equal(state.save.level, 2, 'two bridge kills are not enough');
    engine.loadRegion('wasteland_prologue');
    engine.loadRegion('ionia_bridge');
    const bridgeEnemies = state.enemies;
    assert.equal(bridgeEnemies.length, 4, 'leaving does not reset the first wave');
    assert.match(getOpeningHint(state)!, /Còn 4 con/);
    const exit = REGIONS.ionia_bridge.portals.find((gate) => gate.targetRegion === 'ionia_village')!;
    state.enemies = [];
    walkUntil(exit.x - p.w / 2 - 25);
    state.enemies = bridgeEnemies;
    assert.match(getNearbyInteraction(state).prompt!, /Cần cấp 3.*hiện cấp 2/);
    handleEnemyDeath(state, bridgeEnemies[0]);
    assert.equal(state.save.level, 3);
    assert.match(getNearbyInteraction(state).prompt!, /còn 3/);
    p.x = BRIDGE_FIGHT_X - p.w / 2 + 1;
    p.y = REGIONS.ionia_bridge.groundY - p.h;
    engine.update(dt);
    assert.equal(state.bridgeAssist, undefined, 'no Atakhan while first-wave enemies are alive');
    for (const enemy of bridgeEnemies.slice(1)) handleEnemyDeath(state, enemy);
    updateRespawns(state, 80);
    assert.equal(state.enemies.filter((enemy: typeof target) => !enemy.dead).length, 0);
    engine.update(dt);
    const encounter = state.bridgeAssist;
    assert.ok(encounter);
    assert.equal(encounter.opened, false);
    const atakhan = encounter.enemy;
    assert.ok(atakhan.maxHp > 1200, 'bridge Atakhan must retain boss HP instead of the old 340 HP override');
    assert.equal(atakhan.hp, atakhan.maxHp);
    damageEnemy(state, atakhan, 999, false, false);
    assert.equal(atakhan.hp, atakhan.maxHp, 'Atakhan cannot take damage during the intro');
    for (let tick = 0; tick < Math.ceil((BRIDGE_ATTACK_AT + .04) / dt); tick++) engine.update(dt);
    assert.equal(encounter.opened, true);
    assert.equal(atakhan.onGround, true, 'bridge opening strike is a grounded lunge');
    assert.equal(atakhan.y + atakhan.h, REGIONS.ionia_bridge.groundY);
    assert.ok(state.projectiles.some((proj: { sourceName?: string }) => proj.sourceName === atakhan.name), 'Atakhan casts first');
    assert.ok(encounter.guardUntil > state.time, 'Shen guards the opening strike');
    for (let tick = 0; tick < 25; tick++) engine.update(dt);
    assert.ok(atakhan.hp < atakhan.maxHp, 'Irelia assists after the opening strike');
    damageEnemy(state, atakhan, 340, false, false, 'Test', 'skill', 'physical', (m) => handleEnemyDeath(state, m));
    assert.equal(atakhan.dead, false, 'a burst that ended the old encounter must not finish the boss after allied assistance');
    damageEnemy(state, atakhan, atakhan.maxHp * 2, false, false, 'Test', 'skill', 'physical', (m) => handleEnemyDeath(state, m));
    assert.ok(atakhan.dead);
    assert.equal(state.save.bossesDefeated.includes('boss_azakana'), false);
    for (let tick = 0; tick < Math.ceil((ATAKHAN_OUTRO_SEC + .1) / dt); tick++) engine.update(dt);
    assert.equal(state.save.bridgeAtakhanCleared, true);
    p.x = exit.x - p.w / 2 - 25;
    p.y = exit.y - p.h;
    assert.match(getNearbyInteraction(state).prompt!, /Vào cổng/);
    engine.triggerSkillFromUi('INTERACT');
    assert.equal(state.save.currentRegion, 'ionia_village');
    assert.ok(state.save.unlockedRegions.includes('ionia_village'));
    assert.equal(REGIONS.ionia_village.isSafeZone, true, 'the village remains safe');
    assert.equal(getOpeningHint(state), undefined);
    const returnGate = REGIONS.ionia_village.portals.find((gate) => gate.targetRegion === 'ionia_bridge')!;
    p.x = returnGate.x - p.w / 2;
    p.y = returnGate.y - p.h;
    engine.triggerSkillFromUi('INTERACT');
    assert.equal(state.save.currentRegion, 'ionia_bridge');
    assert.equal(state.enemies.length, 6, 'after the story the bridge has the normal farm wave');
    handleEnemyDeath(state, state.enemies[0]);
    updateRespawns(state, 10);
    assert.equal(state.enemies.filter((enemy: typeof target) => !enemy.dead).length, 5);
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
    const yone = state.enemies.find((e: typeof target) => e.kind === 'boss_yone');
    assert.equal(yone.bot.champion, 'yone');
    assert.ok(!state.enemies.some((e: typeof target) => e.kind === 'boss_azakana'));
    handleEnemyDeath(state, yone);
    assert.equal(state.save.questIndex, 3);
    assert.equal(state.save.unlockedRegions.includes('noxus_bastion'), true);
    assert.equal(engine.travelToRegion('noxus_bastion'), false, 'Yone win does not bypass the level gate');
    assert.ok(state.save.level < 10, 'a quest win alone is not a level bypass');
    engine.triggerSkillFromUi('INTERACT');
    assert.equal(state.save.currentRegion, 'ionia_forest');
    for (const enemy of state.enemies.filter((e: typeof target) => e.kind === 'shadow_archer')) handleEnemyDeath(state, enemy);
    assert.ok(state.save.level >= 10, 'one forest clear including quest rewards is enough');
    engine.loadRegion('ionia_village');
    engine.loadRegion('ionia_forest');
    assert.equal(state.enemies.some((e: typeof target) => e.kind === 'boss_yone'), false);
    atPortal('ionia_forest', 'noxus_bastion');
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
