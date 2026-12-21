import test from 'node:test';
import assert from 'node:assert/strict';
import { ireliaEBladeOrbit } from '../src/game/systems/ireliaE';
import { IRELIA_W_ORBIT_CENTER_Y, IRELIA_W_ORBIT_SECONDS, ireliaWBladeOrbit } from '../src/game/systems/ireliaWOrbit';

test('Irelia E tightens the four W blade paths by 46%, retaining orientation, layering and cadence', () => {
  for (const phase of [0, .125, .25, .375, .5, .625, .75, .875]) {
    const {center, small}=ireliaEBladeOrbit(phase * IRELIA_W_ORBIT_SECONDS);
    assert.deepEqual(small, ireliaWBladeOrbit(phase).map(pose => ({
      ...pose, x: pose.x * .54, y: IRELIA_W_ORBIT_CENTER_Y + (pose.y - IRELIA_W_ORBIT_CENTER_Y) * .54,
    })));
    assert.deepEqual([center.x,center.y],[0,IRELIA_W_ORBIT_CENTER_Y]);
    assert.equal(small.length,4);
    assert.equal(center.turn, small[center.id].turn);
    assert.ok(small.every(blade => blade.scale < center.scale));
  }
});

test('the center E blade stays in place and completes an upright spin in .8 seconds in the W orbit direction', () => {
  const start=ireliaEBladeOrbit(0), next=ireliaEBladeOrbit(IRELIA_W_ORBIT_SECONDS/4);
  assert.deepEqual([next.center.x,next.center.y],[start.center.x,start.center.y]);
  assert.ok(Math.abs(next.center.heading-start.center.heading-Math.PI*5/16)<1e-9);
  assert.equal(next.center.turn,start.center.turn);
  const edge=ireliaEBladeOrbit(0.2).center;
  assert.ok(Math.abs(edge.yawProfileX)<1e-9);
  assert.equal(ireliaEBladeOrbit(.4).center.yawProfileX,-1);
  assert.equal(ireliaEBladeOrbit(.4).center.heading, Math.PI);
  assert.deepEqual(ireliaEBladeOrbit(.8).center,start.center);
  for(const [index, blade] of next.small.entries()) {
    assert.equal(blade.turn,start.small[index].turn);
    assert.ok(Math.abs(blade.heading-start.small[index].heading-Math.PI/2)<1e-9);
  }
});
