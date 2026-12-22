import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { KARMA_R_GROUND_SRC, sampleKarmaRGroundEffect } from '../src/game/systems/karmaRGroundVisual';

test('Karma R ground ring loops all 24 frames without fading after the first cycle', () => {
  const png = readFileSync(new URL('../public' + KARMA_R_GROUND_SRC, import.meta.url));
  assert.equal(png.readUInt32BE(16), 1536);
  assert.equal(png.readUInt32BE(20), 576);
  for (let i = 0; i < 48; i++) {
    const pose = sampleKarmaRGroundEffect(i / 30);
    const frame = i % 24;
    assert.equal(pose.sx, (frame % 6) * 256);
    assert.equal(pose.sy, Math.floor(frame / 6) * 144);
  }
});
