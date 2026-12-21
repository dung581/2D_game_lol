import assert from 'node:assert/strict';
import test from 'node:test';
import { targetReticleAngle, targetReticleFrame } from '../src/game/systems/targetReticle';

test('lock flash uses the opening frames and holds a single graphic while rotating', () => {
  assert.deepEqual([0, .065, .125, .185, .245, .385, .525, .805, 7]
    .map(targetReticleFrame), [0, 1, 2, 3, 5, 5, 5, 5, 5]);
  assert.equal(targetReticleFrame(-.5), 0);
});

test('four corners make one even 360-degree turn about every five seconds', () => {
  const lockFlash = .24;
  const angles = Array.from({length: 8}, (_, i) => Math.round(targetReticleAngle(lockFlash + i * .6) * 180 / Math.PI));
  assert.deepEqual(angles, [0, 45, 90, 135, 180, 225, 270, 315]);
  assert.ok(targetReticleAngle(lockFlash + 4.799) > Math.PI * 1.99);
  assert.ok(targetReticleAngle(lockFlash + 4.801) < .01);
});
