import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { makeKarmaEShieldVisual } from '../src/game/champions/karmaShield';
import { drawKarmaEShield, KARMA_E_SHIELD_SRC, sampleKarmaEShield } from '../src/game/systems/karmaEShieldVisual';

test('Karma E shield uses frames 0–2 to assemble, holds 3–4, then fades through 5–7', () => {
  const frames = [0, .06, .12, .20, .35, 2.24].map(age => sampleKarmaEShield(age, undefined)?.frame);
  assert.deepEqual(frames, [0, 1, 2, 3, 4, 4]);
  assert.deepEqual([0, .08, .16, .23].map(t => sampleKarmaEShield(1, t)?.frame), [5, 6, 7, undefined]);
  const png = readFileSync(new URL(`../public${KARMA_E_SHIELD_SRC}`, import.meta.url));
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[25]], [2048, 682, 6]);
});

test('Karma E shield stays centered on the recipient and disappears after break or expiry', () => {
  const old = globalThis.Image;
  class LoadedImage {
    complete = true;
    naturalWidth = 2048;
  }
  globalThis.Image = LoadedImage as unknown as typeof Image;
  try {
    const changes: number[][] = [];
    const ctx = { globalAlpha: 1, save() {}, restore() {},
      drawImage(_image: unknown, ...coords: number[]) { changes.push(coords); },
    } as unknown as CanvasRenderingContext2D;
    const broken = makeKarmaEShieldVisual(10, 2.25);
    assert.equal(drawKarmaEShield(ctx, broken, 50, 10.21, 90, 200, 91), true);
    assert.equal(drawKarmaEShield(ctx, broken, 0, 10.30, 150, 210, 91), true);
    assert.equal(changes[0][0], 3 * 256);
    assert.equal(changes[1][0], 5 * 256);
    assert.equal(changes[1][4] - changes[0][4], 60);
    assert.equal(drawKarmaEShield(ctx, broken, 0, 10.49, 150, 210, 91), true);
    assert.equal(changes[2][0], 7 * 256);
    assert.equal(drawKarmaEShield(ctx, broken, 0, 10.60, 150, 210, 91), false);
    const refreshed = makeKarmaEShieldVisual(11, 2.25);
    assert.equal(drawKarmaEShield(ctx, refreshed, 50, 11.01, 150, 210, 91), true);
    assert.equal(changes[3][0], 0);
    assert.equal(drawKarmaEShield(ctx, refreshed, 0, 13.40, 150, 210, 91), true);
    assert.equal(changes[4][0], 7 * 256);
    assert.equal(drawKarmaEShield(ctx, refreshed, 0, 13.50, 150, 210, 91), false);
    assert.equal(drawKarmaEShield(ctx, undefined, 80, 13.50, 150, 210, 91), false);
  } finally { globalThis.Image = old; }
});
