import assert from 'node:assert/strict';
import test from 'node:test';
import { IRELIA_BLADE_AXES } from '../src/game/systems/ireliaBlades';
import { IRELIA_W_HELD_ORBIT_SCALE as HELD, IRELIA_W_ORBIT_CENTER_Y as CY, IRELIA_W_ORBIT_DEPTH as DEPTH, IRELIA_W_ORBIT_SECONDS as PERIOD, IRELIA_W_ORBIT_RADIUS as R, ireliaWBladeOrbit, ireliaWBladeAfterimage, ireliaWShadowSegments, ireliaWOrbitProgress } from '../src/game/systems/ireliaWOrbit';
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test('W orbit consists of four equally spaced, upright blades throughout a complete rotation', () => {
  for (const p of [0, .13, .25, .47, .75, .93, 1]) {
    const blades = ireliaWBladeOrbit(p);
    assert.deepEqual(blades.map(b => b.id), [0,1,2,3]);
    assert.equal(blades.filter(b => b.front).length, 2);
    blades.forEach((b,i) => {
      const c = blades[(i + 1) % 4];
      close(Math.hypot(b.x / R, (b.y - CY) / DEPTH), 1);
      close(Math.hypot((b.x-c.x) / R, (b.y-c.y) / DEPTH), Math.SQRT2);
      close(IRELIA_BLADE_AXES[i] + b.turn, -Math.PI / 2);
    });
  }
  close(ireliaWBladeOrbit(.25)[0].x, ireliaWBladeOrbit(0)[1].x);
  close(ireliaWBladeOrbit(1)[0].y, ireliaWBladeOrbit(0)[0].y);
});

test('orbit follows the live W action on player and bot, not the shield or other moves', () => {
  for (const time of [.42,.43]) {
    assert.equal(ireliaWOrbitProgress('w',time,time,false),0);
    close(ireliaWOrbitProgress('w',time/2,time,false)!, time/2/PERIOD);
    assert.equal(ireliaWOrbitProgress('w',0,time,false),undefined);
    assert.equal(ireliaWOrbitProgress('w',time,time,true),undefined);
    for (const name of ['none','basic','q','e','r']) assert.equal(ireliaWOrbitProgress(name,time,time,false),undefined);
  }
});

test('charge uses a slow constant period and no orbit after release', () => {
  close(ireliaWOrbitProgress('w',1,2.75,false,PERIOD / 2)!, .5);
  assert.equal(ireliaWOrbitProgress('w',.42,.42,false,undefined,true), undefined);
});

test('W afterimage repeats all four upright blades a fixed 20 degrees behind', () => {
  for (const phase of [0, .2, .55, .9, 1.2]) {
    const blades = ireliaWBladeOrbit(phase);
    const ghosts = ireliaWBladeAfterimage(phase);
    assert.equal(ghosts.length, 4);
    ghosts.forEach((ghost, i) => {
      const blade = blades[i];
      assert.equal(ghost.id, blade.id);
      close(ghost.turn, blade.turn);
      close(ghost.scale, blade.scale);
      close(blade.heading - ghost.heading, Math.PI / 9);
      close(Math.hypot(ghost.x / R, (ghost.y - CY) / DEPTH), 1);
    });
  }
});

test('W dark trails taper behind all four blades, on both sides of the torso', () => {
  for (const phase of [.01,.125,.42,.8,1.05]) {
    const trail = ireliaWShadowSegments(phase);
    assert.ok(trail.some(s => s.front) && trail.some(s => !s.front));
    for (let id = 0; id < 4; id++) {
      const segments = trail.filter(s => s.head.id === id);
      assert.equal(segments.length,9);
      close(segments[0].head.heading, ireliaWBladeOrbit(phase)[id].heading);
      assert.ok(segments.every((s,i) => s.head.heading > s.tail.heading && (!i || s.strength < segments[i-1].strength)));
    }
  }
  close(ireliaWOrbitProgress('w', 2, 2.75, false, .5)!, 1);
});

test('held W brings blades, ghosts and dark trail 12% closer without affecting E template', () => {
  const phase = .37;
  function compare(original: ReturnType<typeof ireliaWBladeOrbit>[number], tight: typeof original) {
    close(tight.x, original.x * .88);
    close(tight.y - CY, (original.y - CY) * .88);
    assert.equal(tight.heading, original.heading);
    assert.equal(tight.turn, original.turn);
    assert.equal(tight.scale, original.scale);
    assert.equal(tight.front, original.front);
  }
  for (const sample of [ireliaWBladeOrbit, ireliaWBladeAfterimage]) {
    sample(phase).forEach((blade, id) => compare(blade, sample(phase, HELD)[id]));
  }
  ireliaWShadowSegments(phase).forEach(({ head, tail }, id) => {
    const tight = ireliaWShadowSegments(phase, HELD)[id];
    compare(head, tight.head);
    compare(tail, tight.tail);
  });
});
