import assert from 'node:assert/strict';
import { test } from 'node:test';
import { soundFX } from '../src/game/audio';
import { YasuoGameEngine } from '../src/game/engine';
import { updateAtakhanCombat } from '../src/game/systems/atakhanCombat';
import { executeEnemyAttack, spawnEnemyFromTemplate, updateEnemies } from '../src/game/systems/enemies';
import { getSafeLeapSpeed, getWalkableSpanAt } from '../src/game/systems/terrainAwareness';
import { REGIONS } from '../src/game/worldData';

function withRegion(regionId: keyof typeof REGIONS, run: (state: any) => void) {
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
    { onHudUpdate: noop, onGameStateChange: noop, onOpenNpc: noop, onToggleMap: noop, onToggleBag: noop }
  );
  try {
    engine.startDevMode();
    const s = engine.state;
    s.dev.panelOpen = false;
    s.dev.enemyAiActive = true;
    s.save.currentRegion = regionId;
    s.enemies = [];
    s.projectiles = [];
    s.tornadoes = [];
    run(s);
  } finally {
    engine.destroy();
    soundFX.setMuted(muted);
    Object.assign(globalThis, { window: windowBefore, Image: imageBefore });
  }
}

test('getWalkableSpanAt merges abutting bridge platforms into one continuous span', () => {
  const bridge = REGIONS.ionia_bridge;
  const span = getWalkableSpanAt(bridge, 600, bridge.groundY, 52);
  assert.ok(span);
  assert.equal(span.minX, 0);
  assert.equal(span.maxX, bridge.width);
  assert.equal(span.isFullWidth, true);
});

test('enemies on elevated campaign platforms never walk off edges when chasing the player', () =>
  withRegion('ionia_forest', (s) => {
    const plat = REGIONS.ionia_forest.platforms.find((p) => p.oneWay)!;
    spawnEnemyFromTemplate(s, -1, 'spirit_wisp', plat.x + plat.w - 30, plat.y, plat.x + 20, plat.x + plat.w - 20);
    const mob = s.enemies[0];
    s.player.x = plat.x + plat.w + 180;
    s.player.y = plat.y - s.player.h;
    s.player.onGround = true;

    for (let i = 0; i < 60; i++) {
      updateEnemies(s, 1 / 60);
      assert.equal(mob.onGround, true, 'enemy remains supported on platform');
      assert.equal(mob.y + mob.h, plat.y, 'enemy does not drop off platform');
      assert.ok(mob.x + mob.w / 2 < plat.x + plat.w, 'enemy stays inside platform right edge');
    }
  }));

test('wasteland cliff enemy and grounded leap attacks stop at the platform brink', () =>
  withRegion('wasteland_prologue', (s) => {
    const topCliff = REGIONS.wasteland_prologue.platforms.find((p) => p.y === 520)!;
    spawnEnemyFromTemplate(s, -1, 'wasteland_stalker', topCliff.x + 28, topCliff.y, topCliff.x + 20, topCliff.x + 200);
    const mob = s.enemies[0];
    mob.facing = -1;
    const safeSpeed = getSafeLeapSpeed(REGIONS.wasteland_prologue, mob, 320);
    assert.ok(safeSpeed < 100, `expected reduced leap speed near cliff edge, got ${safeSpeed}`);

    s.player.x = topCliff.x - 160;
    s.player.y = topCliff.y - s.player.h;
    executeEnemyAttack(s, mob);
    assert.ok(Math.abs(mob.vx) <= safeSpeed + 1e-6);

    mob.aiState = 'chase';
    for (let i = 0; i < 60; i++) {
      updateEnemies(s, 1 / 60);
      assert.ok(mob.x + mob.w / 2 >= topCliff.x, 'enemy never chases off the cliff edge');
    }
  }));

test('Atakhan stops at the cliff edge instead of chasing off a platform', () =>
  withRegion('wasteland_prologue', (s) => {
    const topCliff = REGIONS.wasteland_prologue.platforms.find((p) => p.y === 520)!;
    spawnEnemyFromTemplate(s, -1, 'boss_azakana', topCliff.x + 36, topCliff.y, topCliff.x + 20, topCliff.x + 400);
    const boss = s.enemies[0];
    boss.attackCooldown = 10;
    s.player.x = topCliff.x - 240;
    s.player.y = topCliff.y - s.player.h;

    for (let i = 0; i < 40; i++) {
      updateAtakhanCombat(s, boss, 1 / 60);
      updateEnemies(s, 1 / 60);
      assert.equal(boss.onGround, true);
      assert.equal(boss.y + boss.h, topCliff.y);
      assert.ok(boss.x + boss.w / 2 >= topCliff.x);
    }
  }));

test('champion bot Yone stays inside its platform when chasing and dashing', () =>
  withRegion('noxus_bastion', (s) => {
    const plat = REGIONS.noxus_bastion.platforms.find((p) => p.oneWay)!;
    spawnEnemyFromTemplate(s, -1, 'boss_yone', plat.x + plat.w - 36, plat.y, plat.x + 20, plat.x + plat.w - 20);
    const bot = s.enemies[0];
    bot.bot!.cooldowns.q = 10;
    bot.bot!.cooldowns.w = 10;
    bot.bot!.cooldowns.e = 10;
    bot.bot!.cooldowns.r = 10;
    s.player.x = plat.x + plat.w + 220;
    s.player.y = plat.y - s.player.h;
    s.player.onGround = true;

    for (let i = 0; i < 60; i++) {
      updateEnemies(s, 1 / 60);
      assert.equal(bot.onGround, true);
      assert.equal(bot.y + bot.h, plat.y);
      assert.ok(bot.x + bot.w / 2 < plat.x + plat.w);
    }
  }));

test('abyss recovery restores a knocked-off living enemy back onto a valid platform', () =>
  withRegion('wasteland_prologue', (s) => {
    const sp = REGIONS.wasteland_prologue.spawns[0];
    spawnEnemyFromTemplate(s, 0, sp.kind, sp.x, sp.y, sp.patrolMinX, sp.patrolMaxX);
    const mob = s.enemies[0];
    mob.y = REGIONS.wasteland_prologue.height + 200;
    mob.vy = 400;
    mob.onGround = false;

    updateEnemies(s, 1 / 60);
    assert.equal(mob.onGround, true);
    assert.equal(mob.vy, 0);
    assert.equal(mob.y + mob.h, sp.y);
  }));


for (const kind of ['yasuo_bot', 'yone_bot', 'boss_yone', 'boss_azakana', 'boss_darius', 'boss_azir'] as const) {
  test(`Dev ${kind} leaves a high platform to resume chasing Karma on safe ground`, () =>
    withRegion('ionia_village', (s) => {
      const region = REGIONS.ionia_village;
      const high = region.platforms.find(p => p.oneWay && p.y <= region.groundY - 60)!;
      const center = high.x + high.w / 2;
      spawnEnemyFromTemplate(s, -1, kind, center, high.y, high.x, high.x + high.w);
      const boss = s.enemies[0];
      s.getChampion = () => 'karma';
      s.player.x = center - s.player.w / 2;
      s.player.y = region.groundY - s.player.h;
      s.player.onGround = true;
      if (boss.bot) for (const key of Object.keys(boss.bot.cooldowns)) boss.bot.cooldowns[key] = 10;
      let landed = false;
      for (let i = 0; i < 240; i++) {
        updateEnemies(s, 1 / 60);
        if (boss.onGround && boss.y + boss.h === region.groundY) {
          landed = true;
          break;
        }
      }
      assert.ok(landed, `${kind} should descend when Karma is underneath`);
    }));
}
