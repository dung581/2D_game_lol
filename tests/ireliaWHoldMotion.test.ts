import test from 'node:test';
import assert from 'node:assert/strict';
import { ireliaWHoldMotionPhase, ireliaWHoldOffset } from '../src/game/systems/ireliaWHoldMotion';

test('Irelia W motion cycles eight phases and pins body landmarks', () => {
  const phases = Array.from({length: 8}, (_, i) => ireliaWHoldMotionPhase((i+.5)/12));
  assert.deepEqual(phases, [0,1,2,3,4,5,6,7]);
  assert.equal(ireliaWHoldMotionPhase(8/12), 0);
  for (const phase of phases) for (const [x,y] of [[.68,.34],[.61,.51],[.33,.58],[.40,.87],[.83,.90],[.87,.42]]) {
    assert.ok(ireliaWHoldOffset(x,y,phase).every(v => v === 0), `changed landmark ${x} ${y}`);
  }
  for (const [x,y] of [[.28,.50],[.22,.69],[.92,.65]]) {
    assert.equal(new Set(phases.map(p => ireliaWHoldOffset(x,y,p).join(','))).size, 8);
  }
});
