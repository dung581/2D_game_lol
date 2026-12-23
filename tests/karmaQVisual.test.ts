import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { drawKarmaQFireball, KARMA_Q_FIREBALL_SRC, sampleKarmaQFireball, sampleKarmaQTailWave } from '../src/game/systems/karmaQVisual';

test('Karma Q art selects distinct source regions and points the fireball core along flight', () => {
  const asset = readFileSync(new URL('../public' + KARMA_Q_FIREBALL_SRC, import.meta.url));
  assert.equal(asset.toString('ascii', 8, 12), 'WEBP');
  const regular = sampleKarmaQFireball('normal', 13, 8, 6);
  const empowered = sampleKarmaQFireball('mantra', 20, -8, 6);
  assert.ok(regular.crop.sx + regular.crop.sw < empowered.crop.sx);
  assert.ok(empowered.crop.sw * empowered.scale > regular.crop.sw * regular.scale);
  assert.equal(regular.facing, 1);
  assert.equal(empowered.facing, -1);
  assert.ok(Math.abs(regular.tilt + empowered.tilt) < 1e-9);
  for (const { crop, scale } of [regular, empowered]) {
    assert.ok(crop.coreX >= crop.sx && crop.coreX < crop.sx + crop.sw);
    assert.ok(crop.coreY >= crop.sy && crop.coreY < crop.sy + crop.sh && scale > 0);
  }
});

test('Karma Q tail flutter is animated, stronger for Mantra, and leaves the head anchor unchanged', () => {
  for (const form of ['normal', 'mantra'] as const) {
    assert.equal(Math.abs(sampleKarmaQTailWave(form, 1, .12, 18)), 0);
    const values = Array.from({length:24}, (_, i) => sampleKarmaQTailWave(form, 0, i / 60, 18));
    assert.ok(Math.max(...values) - Math.min(...values) > 8);
    assert.ok(values.every(value => Number.isFinite(value) && Math.abs(value) < 8));
  }
});

test('Karma basic draws a small round core and flickering upright flame without any sprite', () => {
  const paint = (vx: number, time: number) => {
    const calls: unknown[][] = [];
    const ctx = new Proxy({}, { get: (_, key) => (...args: unknown[]) => {
      calls.push([key, ...args]);
      return {addColorStop() {}};
    } }) as CanvasRenderingContext2D;
    assert.equal(drawKarmaQFireball(ctx, {x: 30, y: 80, vx, vy: -40, radius: 8, karmaQVisual: 'basic'}, time), true);
    assert.ok(!calls.some(([key]) => key === 'rotate' || key === 'drawImage'));
    const core = calls.filter(([key]) => key === 'arc').at(-1);
    assert.deepEqual(core?.slice(1, 4), [0, 0, 8 * .79]);
    assert.ok(calls.some(([key, ...points]) => key === 'bezierCurveTo' && Number(points.at(-1)) < -8));
    return calls;
  };
  assert.deepEqual(paint(620, .1), paint(-620, .1));
  assert.notDeepEqual(paint(620, .1), paint(620, .2));
});
