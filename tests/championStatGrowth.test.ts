import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeChampionStats, computeOutgoingDamage, computePlayerDefense } from '../src/game/systems/combat';

test('both champions gain 3 attack and 1 of each defense per level, including beyond the Dev test level', () => {
  for (const champion of ['yasuo', 'yone'] as const) {
    for (const [level, attack, defense] of [[1, 60, 20], [2, 63, 21], [30, 147, 49], [31, 150, 50]]) {
      const stats = computeChampionStats(level, champion);
      assert.deepEqual([stats.attack, stats.armor, stats.magicResist], [attack, defense, defense]);
      assert.equal(computePlayerDefense(level), defense);
      assert.equal(computePlayerDefense(level, 'magic'), defense);
    }
  }
});

test('ranged Karma trades resistance for range without changing other stats', () => {
  for (const [level, mageDefense, meleeDefense] of [[1, 16, 20], [2, 17, 21], [30, 38, 49]]) {
    const karma = computeChampionStats(level, 'karma');
    assert.deepEqual([karma.armor, karma.magicResist], [mageDefense, mageDefense]);
    assert.equal(computePlayerDefense(level, 'physical', 'karma'), mageDefense);
    assert.equal(computePlayerDefense(level, 'magic', 'karma'), mageDefense);
    for (const melee of ['yasuo', 'yone', 'shen', 'irelia'] as const) {
      const stats = computeChampionStats(level, melee);
      assert.deepEqual([stats.armor, stats.magicResist], [meleeDefense, meleeDefense]);
      assert.deepEqual([karma.maxHp, karma.attack, karma.magicPower], [stats.maxHp, stats.attack, stats.magicPower]);
    }
  }
});

test('bot Karma takes more physical and magic damage from the same hit than melee bots', () => {
  for (const kind of ['physical', 'magic'] as const) {
    const hit = {
      rawDamage: 100, forceCrit: false, allowRandomCrit: false,
      hitType: 'skill' as const, kind, armorPenActive: false,
    };
    const bot = { level: 30, passiveCd: 1, shield: 0 };
    const mage = computeOutgoingDamage({ ...hit, bot: { ...bot, champion: 'karma' } });
    const melee = computeOutgoingDamage({ ...hit, bot: { ...bot, champion: 'irelia' } });
    assert.equal(mage.finalDamage, 79);
    assert.equal(melee.finalDamage, 73);
  }
});
