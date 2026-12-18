import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createInitialSave, grantFirstPoroPotions } from '../src/game/save';
import { getNextPoroPotionUpgrade, getPoroPotionCapacity } from '../src/game/worldData';

test('new story starts with no health potions and an 8% potion tier', () => {
  const save = createInitialSave();
  assert.equal(save.hpPotions, 0);
  assert.equal(save.firstPotionGranted, false);
  assert.equal(save.hpPotionHealPercent, 8);
  assert.equal(getPoroPotionCapacity(save.hpPotionHealPercent), 2);
});

test('Arelia grants exactly two starter potions once', () => {
  const save = createInitialSave();
  assert.equal(grantFirstPoroPotions(save), true);
  assert.equal(save.hpPotions, 2);
  assert.equal(save.firstPotionGranted, true);
  assert.equal(grantFirstPoroPotions(save), false);
  assert.equal(save.hpPotions, 2);
});

test('potion upgrades follow the listed prices and capacity milestones', () => {
  assert.deepEqual(getNextPoroPotionUpgrade(8), { healPercent: 9, cost: 1000, addsPotion: false });
  assert.deepEqual(getNextPoroPotionUpgrade(9), { healPercent: 10, cost: 2000, addsPotion: true });
  assert.deepEqual(getNextPoroPotionUpgrade(14), { healPercent: 15, cost: 9000, addsPotion: true });
  assert.deepEqual(getNextPoroPotionUpgrade(15), { healPercent: 16, cost: 10000, addsPotion: false });
  assert.deepEqual(getNextPoroPotionUpgrade(19), { healPercent: 20, cost: 16000, addsPotion: true });
  assert.equal(getNextPoroPotionUpgrade(20), null);
  assert.deepEqual([8, 10, 15, 20].map(getPoroPotionCapacity), [2, 3, 4, 5]);
});
