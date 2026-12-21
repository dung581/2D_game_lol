import assert from 'node:assert/strict';
import test from 'node:test';
import { ireliaBladePoses } from '../src/game/systems/ireliaBlades';
import {
  ireliaBasicBladeFormation, recordIreliaBasicVisual, sampleIreliaBasicVisual,
  type IreliaBasicSwing, type IreliaBasicVisual,
} from '../src/game/systems/ireliaBasicVisual';

test('Irelia alternates down, up, down per fighter', () => {
  const fighter: {ireliaNextBasic?: IreliaBasicSwing; ireliaBasicVisual?: IreliaBasicVisual} = {};
  const npc: typeof fighter = {};
  const pattern = [0,1,2].map(time => {
    recordIreliaBasicVisual(fighter, time, 1, { x: 210, y: 75 }, true);
    return fighter.ireliaBasicVisual?.swing;
  });
  assert.deepEqual(pattern, ['down','up','down']);
  recordIreliaBasicVisual(npc, 0, -1, { x: 30, y: 75 }, false);
  assert.equal(npc.ireliaBasicVisual?.swing, 'down');
});

test('arm and all four sword paths reverse together; misses do not spark', () => {
  const a = { startedAt: 0, swing: 'down' as const, aim: {x: 70, y: 30}, facing: 1 as const, hit: true };
  const b = { ...a, swing: 'up' as const, hit: false };
  const downStart = sampleIreliaBasicVisual(a,.09)!, downEnd = sampleIreliaBasicVisual(a,.192)!;
  const upStart = sampleIreliaBasicVisual(b,.09)!, upEnd = sampleIreliaBasicVisual(b,.192)!;
  assert.ok(downStart.arm < 0 && downEnd.arm > 0);
  assert.ok(upStart.arm > 0 && upEnd.arm < 0);
  const orbit = ireliaBladePoses(0);
  const positions = (p: typeof downStart) => ireliaBasicBladeFormation(orbit,p,.9,-.5);
  const down = positions(downEnd), up = positions(upEnd);
  assert.equal(new Set(down.map(s => s.id)).size,4);
  assert.ok(down.every((s,i) => s.y > positions(downStart)[i].y && s.y > up[i].y));
  assert.ok(up.every((s,i) => s.y < positions(upStart)[i].y));
  assert.ok(downEnd.hitFlash > 0);
  assert.equal(upEnd.hitFlash,0);
  assert.equal(sampleIreliaBasicVisual(a,.30),undefined);
});
