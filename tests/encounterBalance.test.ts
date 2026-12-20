import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getCampaignEnemyStats, getEnemyOffense } from '../src/game/systems/encounterBalance';
import { ENEMY_TEMPLATES } from '../src/game/worldData';

test('normal enemies respect both the map floor and player level, with gentle tutorial growth', () => {
  const atStart = getCampaignEnemyStats('wasteland_prologue', 'wasteland_stalker', 1);
  assert.deepEqual(atStart, { level: 1, hp: 340, atk: 46 });
  const onBridge = getCampaignEnemyStats('ionia_bridge', 'wasteland_stalker', 1);
  assert.deepEqual(onBridge, { level: 2, hp: 358, atk: 37 });

  const noxusFloor = getCampaignEnemyStats('noxus_bastion', 'noxus_trooper', 5);
  assert.equal(noxusFloor.level, 10);
  const noxusAfterLevelUp = getCampaignEnemyStats('noxus_bastion', 'noxus_trooper', 12);
  assert.equal(noxusAfterLevelUp.level, 12);
  assert.ok(noxusAfterLevelUp.hp > noxusFloor.hp && noxusAfterLevelUp.atk > noxusFloor.atk);
});

test('elite and boss levels are higher and their offense grows without replacing their template roles', () => {
  const mob = getCampaignEnemyStats('noxus_bastion', 'noxus_trooper', 12);
  const elite = getCampaignEnemyStats('noxus_bastion', 'noxus_cannoneer', 12);
  const boss = getCampaignEnemyStats('noxus_bastion', 'boss_darius', 12);
  assert.equal(elite.level, 13);
  assert.equal(boss.level, 14);
  assert.ok(elite.atk > mob.atk && elite.hp < mob.hp);
  assert.ok(boss.hp > mob.hp && boss.atk > elite.atk);
  assert.equal(getCampaignEnemyStats('shurima_ruins', 'boss_azir', 16).level, 22);
});

test('bridge Atakhan HP grows with the player level', () => {
  const firstVisit = getCampaignEnemyStats('ionia_bridge', 'boss_azakana', 3);
  const laterVisit = getCampaignEnemyStats('ionia_bridge', 'boss_azakana', 10);
  assert.ok(firstVisit.hp > 1200);
  assert.ok(laterVisit.hp > firstVisit.hp);
});

test('dummy and champion bot templates do not use campaign scaling', () => {
  for (const kind of ['dummy', 'yasuo_bot', 'yone_bot'] as const) {
    const base = ENEMY_TEMPLATES[kind];
    assert.deepEqual(getCampaignEnemyStats('shurima_ruins', kind, 30), {
      hp: base.hp, atk: base.atk, level: undefined,
    });
  }
});


test('quái phép và boss phép scale sức phép và có thể dùng giá trị khác công kích', () => {
  const azir = getCampaignEnemyStats('shurima_ruins', 'boss_azir', 20);
  const mage = getCampaignEnemyStats('shurima_ruins', 'sun_mage', 30);
  assert.ok('magicPower' in azir && typeof azir.magicPower === 'number');
  assert.ok('magicPower' in mage && typeof mage.magicPower === 'number' && mage.magicPower > 130);
  assert.equal(getEnemyOffense({ atk: 60, magicPower: 88 }, 'physical'), 60);
  assert.equal(getEnemyOffense({ atk: 60, magicPower: 88 }, 'magic'), 88);
  assert.equal(getEnemyOffense({ atk: 60 }, 'magic'), 60);
});
