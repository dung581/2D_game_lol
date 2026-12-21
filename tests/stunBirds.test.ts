import assert from 'node:assert/strict';
import test from 'node:test';
import { drawEnemyControl, enemyControlStatus, stunBirdFrame } from '../src/game/systems/stunBirds';

const normal = { dead: false, stunTimer: 0, stunnedUntilLanding: false, airborneTimer: 0 };

test('birds orbit with eight cells and restart the cycle seamlessly', () => {
  assert.deepEqual(Array.from({ length: 9 }, (_, i) => stunBirdFrame(.02 + i * .1)), [0, 1, 2, 3, 4, 5, 6, 7, 0]);
});

test('control labels reflect the current state, including an actual stun during suspension', () => {
  assert.equal(enemyControlStatus(normal), undefined);
  assert.equal(enemyControlStatus({ ...normal, stunTimer: .01 }), 'stun');
  assert.equal(enemyControlStatus({ ...normal, stunnedUntilLanding: true, airborneTimer: .01 }), 'stun');
  assert.equal(enemyControlStatus({ ...normal, airborneTimer: .01 }), 'airborne');
  assert.equal(enemyControlStatus({ ...normal, dead: true, stunTimer: 1 }), undefined);
});

test('birds stay centered and each label appears beside its own icon only while controlled', () => {
  const draws: unknown[][] = [];
  const labels: unknown[][] = [];
  const ctx = {
    drawImage(...args: unknown[]) { draws.push(args); },
    save() {}, restore() {}, strokeText() {}, measureText() { return { width: 46 }; },
    fillText(...args: unknown[]) { labels.push(args); },
  } as unknown as CanvasRenderingContext2D;
  const [birds, stun, airborne] = [{}, {}, {}] as CanvasImageSource[];
  const target = { ...normal, x: 100, y: 100, w: 50, h: 72 };
  const images = { birds, stun, airborne };
  drawEnemyControl(ctx, { ...target, stunTimer: .4 }, .42, images);
  assert.deepEqual(draws[0], [birds, 0, 256, 256, 256, 102.5, 52, 45, 45]);
  assert.equal(draws[1][0], stun);
  drawEnemyControl(ctx, { ...target, airborneTimer: .4 }, .42, images);
  assert.equal(draws[3][0], airborne);
  drawEnemyControl(ctx, target, .42, images);
  assert.equal(draws.length, 4);
  assert.deepEqual(labels.map(([label]) => label), ['CHOÁNG', 'HẤT TUNG']);
});
