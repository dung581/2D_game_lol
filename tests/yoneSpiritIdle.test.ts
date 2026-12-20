import assert from 'node:assert/strict';
import { test } from 'node:test';
import { yoneSpiritWindOffset } from '../src/game/champions/yoneSpiritIdle';

test('Yone spirit wind cycles on the loose hair and sash, never on either sword, face, or feet', () => {
  for (const phase of [0, .8, 1.7, 4.2]) {
    for (const [x, y] of [[30, 32], [44, 56], [101, 30], [96, 48], [94, 55], [74, 52], [62, 102], [31, 152], [86, 152]]) {
      assert.ok(yoneSpiritWindOffset(x, y, phase).every(n => n === 0), `fixed sprite point ${x},${y}`);
    }
  }
  for (const [x, y] of [[14, 64], [22, 117], [99, 119]]) {
    const still = yoneSpiritWindOffset(x, y, 0);
    const gust = yoneSpiritWindOffset(x, y, 1.7);
    assert.notDeepEqual(gust, still);
    const cycle = yoneSpiritWindOffset(x, y, 2 * Math.PI);
    assert.ok(cycle.every((n, i) => Math.abs(n - still[i]) < 1e-8));
  }
});
