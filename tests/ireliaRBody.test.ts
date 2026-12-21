import assert from 'node:assert/strict';
import test from 'node:test';
import { ireliaRBodyPose } from '../src/game/systems/ireliaRBody';

test('Irelia R leans back, snaps forward at launch and settles for player and bot', () => {
  for (const [snap, duration] of [[.12,.50], [.34,.54]]) {
    assert.equal(ireliaRBodyPose(0,duration).shear,0);
    assert.ok(ireliaRBodyPose(snap-.001,duration).shear > .20);
    assert.deepEqual(ireliaRBodyPose(snap,duration),{ launched: true, shear: -.105, frame: 3 });
    assert.equal(ireliaRBodyPose(duration,duration).frame,7);
  }
});
