import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shouldDodgeLine, shouldDodgeTornado, shouldSpaceReadyTornado, tornadoEscapeDashDirection } from '../src/game/champions/botDodge';

const body = { x: 280, y: 100, w: 40, h: 68 };
const lốc = { x: 62, y: 134, vx: 576, radius: 48, life: 0.60 };

test('waits for a visible tornado and uses its actual speed, direction and lifetime', () => {
  assert.equal(shouldDodgeTornado(body, { ...lốc, x: 0 }), false);
  assert.equal(shouldDodgeTornado(body, { ...lốc, vx: -576 }), false);
  assert.equal(shouldDodgeTornado(body, { ...lốc, life: 0.1 }), false);
  assert.equal(shouldDodgeTornado(body, lốc), true);
  assert.equal(shouldDodgeTornado(body, { ...lốc, x: 197 }), false);
});

test('jumps only when it can clear the line by the strike', () => {
  const strike = { x: 100, y: 134, facing: 1, reach: 390, height: 86, at: 0.40, bodyHit: true };
  assert.equal(shouldDodgeLine(body, strike), true);
  assert.equal(shouldDodgeLine(body, { ...strike, at: 0.10 }), false);
  assert.equal(shouldDodgeLine(body, { ...strike, facing: -1 }), false);
});

test('respects the visible Q3-ready cue only at spacing distance', () => {
  assert.equal(shouldSpaceReadyTornado(200, 0, true), true);
  assert.equal(shouldSpaceReadyTornado(200, 0, false), false);
  assert.equal(shouldSpaceReadyTornado(90, 0, true), false);
});

test('Yone spends Q3 to escape only if the full dash stays outside the tornado', () => {
  const dash = { distance: 182, start: 0.06, end: 0.32 };
  assert.equal(tornadoEscapeDashDirection(body, lốc, dash, 20, 900), 1);
  assert.equal(tornadoEscapeDashDirection(body, lốc, dash, 20, 320), 0);
  assert.equal(tornadoEscapeDashDirection(body, { ...lốc, x: 202 }, dash, 20, 900), 0);
  assert.equal(tornadoEscapeDashDirection(body, { ...lốc, x: 0, life: 0.1 }, dash, 20, 900), 0);
  assert.equal(tornadoEscapeDashDirection(body, { ...lốc, x: 538, vx: -576 }, dash, 20, 900), -1);
});
