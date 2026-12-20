import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tetherOrbit, tetherPetals } from '../src/game/champions/yoneTetherMotion';

test('spirit coils rotate over time but stay attached at both ends', () => {
  assert.equal(tetherOrbit(0, 210, .2, 9).y, 0);
  assert.ok(Math.abs(tetherOrbit(210, 210, .8, 9).y) < 1e-7);
  assert.notEqual(tetherOrbit(105, 210, .2, 9).y, tetherOrbit(105, 210, .5, 9).y);
  const strand = tetherOrbit(103, 210, .3, 9);
  const other = tetherOrbit(103, 210, .3, 9, Math.PI);
  assert.ok(Math.abs(strand.y + other.y) < 1e-9);
  assert.ok(Math.abs(strand.depth + other.depth) < 1e-9);
});

test('a few petals drift and orbit inside the visible cable length', () => {
  assert.deepEqual(tetherPetals(0, 0, 12), []);
  const a = tetherPetals(275, .2, 10);
  const b = tetherPetals(275, .7, 10);
  assert.equal(a.length, 5);
  assert.notEqual(a[0].x, b[0].x);
  assert.notEqual(a[0].angle, b[0].angle);
  for (const petal of tetherPetals(275, 1200, 10)) assert.ok(petal.x >= 0 && petal.x < 275);
});
