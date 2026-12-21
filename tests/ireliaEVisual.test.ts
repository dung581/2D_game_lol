import { ireliaBladeVerticalSpan } from '../src/game/systems/ireliaBlades';
import test from 'node:test';
import assert from 'node:assert/strict';
import { ireliaEBladeOrbit, ireliaEParallelTraces } from '../src/game/systems/ireliaE';
import { IRELIA_W_BLADE_LENGTH, IRELIA_W_ORBIT_CENTER_Y, IRELIA_W_ORBIT_SECONDS, ireliaWBladeOrbit } from '../src/game/systems/ireliaWOrbit';

test('Irelia E tightens the four W blade paths by 51%, retaining orientation, layering and cadence', () => {
  for (const phase of [0, .125, .25, .375, .5, .625, .75, .875]) {
    const {center, small}=ireliaEBladeOrbit(phase * IRELIA_W_ORBIT_SECONDS);
    assert.deepEqual(small, ireliaWBladeOrbit(phase).map(pose => ({
      ...pose, x: pose.x * .49, y: IRELIA_W_ORBIT_CENTER_Y + (pose.y - IRELIA_W_ORBIT_CENTER_Y) * .49,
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


test('parallel E traces attach to large blade tips and travel in opposite directions', () => {
  const size = 88;
  const { center } = ireliaEBladeOrbit(0);
  const span = ireliaBladeVerticalSpan(center.id, size, center.scale, center.turn, IRELIA_W_BLADE_LENGTH);
  assert.ok(span.top < 0 && span.bottom > 0);
  const almostEqual = (a: number,b: number) => assert.ok(Math.abs(a-b)<1e-8);
  const straight = {x1:10,y1:100,x2:230,y2:100,at:1};
  const [topTrace,bottomTrace] = ireliaEParallelTraces(straight, size);
  assert.deepEqual(topTrace,{...straight,y1:100+span.top,y2:100+span.top});
  assert.deepEqual(bottomTrace,{x1:230,y1:100+span.bottom,x2:10,y2:100+span.bottom,at:1});
  for (const cut of [straight,{x1:300,y1:90,x2:20,y2:-20,at:2},{x1:200,y1:20,x2:200,y2:210,at:3}]) {
    const [upper, lower] = ireliaEParallelTraces(cut, size);
    almostEqual(upper.x2-upper.x1, cut.x2-cut.x1);
    almostEqual(upper.y2-upper.y1, cut.y2-cut.y1);
    almostEqual(lower.x2-lower.x1, cut.x1-cut.x2);
    almostEqual(lower.y2-lower.y1, cut.y1-cut.y2);
    const ox = lower.x2-upper.x1, oy = lower.y2-upper.y1;
    almostEqual(ox*(cut.x2-cut.x1)+oy*(cut.y2-cut.y1),0);
    almostEqual(Math.hypot(ox,oy),span.bottom-span.top);
  }
});
