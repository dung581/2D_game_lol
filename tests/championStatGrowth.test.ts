import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeChampionStats, computePlayerDefense } from '../src/game/systems/combat';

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
