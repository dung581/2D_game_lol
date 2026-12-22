import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync } from 'node:fs';
import { IRELIA_BLADES_SRC, IRELIA_BLADE_AXES, IRELIA_BLADE_CYCLE, IRELIA_BLADE_FLIGHT_START, IRELIA_BLADE_FLIGHT_SECONDS, ireliaBladeAge, ireliaBladePoses } from '../src/game/systems/ireliaBlades';

test('Irelia keeps four blades throughout a complete smooth loop', () => {
  const rest = ireliaBladePoses(0);
  assert.ok(existsSync('public' + IRELIA_BLADES_SRC));
  assert.deepEqual(rest.map(b => b.id), [0,1,2,3]);
  assert.ok(rest.every(b => b.x < 0 && !b.front));
  assert.deepEqual(ireliaBladePoses(IRELIA_BLADE_CYCLE), rest);
  const samples = Array.from({ length: 421 }, (_, i) => ireliaBladePoses(i / 100));
  assert.ok(samples.some(f => f.every(b => b.x > 0)));
  assert.ok(samples.some(f => f.every(b => b.front)));
  assert.ok(samples.some(f => f.every(b => b.x > 0 && !b.front)));
  for (let i = 1; i < samples.length; i++) for (const b of samples[i]) {
    const prev = samples[i - 1][b.id];
    assert.ok(Math.hypot(b.x - prev.x, b.y - prev.y) < .08);
  }
});

test('every Irelia instance first enters with blades resting behind her', () => {
  const player = {}, npc = {};
  assert.equal(ireliaBladeAge(player, 10), 0);
  assert.equal(ireliaBladeAge(player, 10.25), .25);
  assert.equal(ireliaBladeAge(npc, 10.25), 0);
  assert.equal(ireliaBladeAge(player, 11), 0);
});

test('the high resting fan sweeps down first and returns above the outgoing path', () => {
  const centerY = (sample: ReturnType<typeof ireliaBladePoses>) =>
    sample.reduce((sum, blade) => sum + blade.y, 0) / sample.length;
  const rest = ireliaBladePoses(0);
  const out = ireliaBladePoses(IRELIA_BLADE_FLIGHT_START + IRELIA_BLADE_FLIGHT_SECONDS * .36);
  const back = ireliaBladePoses(IRELIA_BLADE_FLIGHT_START + IRELIA_BLADE_FLIGHT_SECONDS * .64);
  assert.ok(centerY(rest) < -.88);
  assert.ok(rest.every(blade => blade.x < -.17));
  assert.ok(centerY(out) > centerY(back) + .3);
  assert.ok(out.every(blade => blade.front) && back.every(blade => !blade.front));
});

test('the fan curls up in front after passing low and then settles behind again', () => {
  const center = (age: number) => {
    const ids = ireliaBladePoses(age);
    return ids.reduce(([x,y], b) => [x + b.x / 4, y + b.y / 4], [0,0]);
  };
  const [startX,startY] = center(0);
  const [lowX,lowY] = center(IRELIA_BLADE_FLIGHT_START + IRELIA_BLADE_FLIGHT_SECONDS * .44);
  const [frontX,frontY] = center(IRELIA_BLADE_FLIGHT_START + IRELIA_BLADE_FLIGHT_SECONDS * .5);
  const [doneX,doneY] = center(IRELIA_BLADE_CYCLE);
  assert.ok(startX < -.38 && startY < -.88);
  assert.ok(lowX > 0 && lowY > -.35);
  assert.ok(frontX > lowX && frontY < lowY - .1);
  assert.deepEqual([doneX,doneY], [startX,startY]);
});

test('during travel each blade crosses its own tangent and follows the blade ahead', () => {
  for (const frame of [.36, .44, .56, .64]) {
    const flight = ireliaBladePoses(IRELIA_BLADE_FLIGHT_START + IRELIA_BLADE_FLIGHT_SECONDS * frame);
    for (const blade of flight) {
      const axis = blade.turn + IRELIA_BLADE_AXES[blade.id];
      assert.ok(Math.abs(Math.cos(axis - blade.heading)) < 1e-9);
    }
    for (let i = 1; i < flight.length; i++) {
      const lead = flight[i - 1], tail = flight[i];
      const gap = Math.hypot(lead.x - tail.x, lead.y - tail.y);
      assert.ok(gap > .10 && gap < .14);
    }
    assert.ok(Math.abs(flight[0].heading - flight[3].heading) > .04);
  }
});
