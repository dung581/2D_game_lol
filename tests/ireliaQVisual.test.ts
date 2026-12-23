import assert from 'node:assert/strict';
import test from 'node:test';
import { ireliaBladePoses, IRELIA_BLADE_AXES } from '../src/game/systems/ireliaBlades';
import { beginIreliaQVisual, drawIreliaQPetals, ireliaQBladeFormation, ireliaQTravelTime, sampleIreliaQPetals, sampleIreliaQVisual } from '../src/game/systems/ireliaQVisual';

test('Irelia Q visual travels from original to actual position, and works mirrored', () => {
  for (const [a,b,sign] of [[40,240,1],[240,40,-1]] as const) {
    const dash = beginIreliaQVisual(5,a,b,300,1);
    assert.equal(sampleIreliaQVisual(dash,5)?.x,a);
    assert.equal(sampleIreliaQVisual(dash,5)?.offsetX,a-b);
    const moving=sampleIreliaQVisual(dash,5.074)!;
    assert.ok(moving.lean>.95 && (moving.x-a)*sign>0 && (b-moving.x)*sign>0);
    assert.equal(moving.direction,sign);
    assert.notEqual(sampleIreliaQVisual(dash,5.16)?.x,b);
    assert.equal(sampleIreliaQVisual(dash,5.21)?.x,b);
    assert.equal(sampleIreliaQVisual(dash,5.21)?.offsetX,0);
    assert.equal(sampleIreliaQVisual(dash,5.35),undefined);
  }
});

test('Irelia contact spark only appears after the visual reaches a hit', () => {
  const hit=beginIreliaQVisual(0,0,195,100,1,{x:180,y:65});
  const miss=beginIreliaQVisual(0,0,195,100,1);
  assert.equal(sampleIreliaQVisual(hit,.06)?.impactAlpha,0);
  assert.equal(sampleIreliaQVisual(hit,.16)?.impactAlpha,0);
  assert.ok(sampleIreliaQVisual(hit,.21)!.impactAlpha>0);
  assert.equal(sampleIreliaQVisual(miss,.21)?.impactAlpha,0);
});

test('Irelia uses four forward-pointed blades during the dash and the original orbit at rest', () => {
  const idle=ireliaBladePoses(0);
  const dash=ireliaQBladeFormation(idle,1);
  assert.equal(dash.length,4);
  assert.ok(dash.every(blade=>blade.x>.8 && Math.cos(blade.turn+IRELIA_BLADE_AXES[blade.id])>.98));
  assert.deepEqual(ireliaQBladeFormation(idle,0),idle);
});

test('Irelia starts sending both pairs of blades ahead of her lean', () => {
  const event = beginIreliaQVisual(0, 30, 250, 100, 1);
  const prep = sampleIreliaQVisual(event, .025)!;
  const orbit = ireliaBladePoses(0);
  assert.ok(prep.bladeLead > prep.lean);
  const blades = ireliaQBladeFormation(orbit, sampleIreliaQVisual(event, .070)!.bladeLead);
  assert.ok(blades[0].y < blades[1].y && blades[1].y < blades[2].y && blades[2].y < blades[3].y);
  assert.ok(blades[1].x > blades[0].x && blades[2].x > blades[3].x);
});

test('Q draw timing grows by 10 percent and petals stay behind the moving model', () => {
  for (const direction of [-1, 1] as const) {
    const q=beginIreliaQVisual(1, 150, 150 + direction * 200, 200, direction);
    assert.ok(Math.abs(ireliaQTravelTime(q) / (.105 + 200 / 2450) - 1.1) < 1e-9);
    const time=1.16, model=sampleIreliaQVisual(q,time)!;
    const leaves=sampleIreliaQPetals(q,time,88);
    assert.ok(leaves.length >= 5);
    assert.ok(leaves.every(p => (model.x - p.x) * direction > 0 && p.y < q.floor && p.alpha > 0));
    assert.ok(sampleIreliaQPetals(q,1.18,88)[0].y > leaves[0].y);
    assert.deepEqual(sampleIreliaQPetals(q,.99,88),[]);
    assert.deepEqual(sampleIreliaQPetals(q,2,88),[]);
  }
});

test('Q starts softly and still reaches the destination at the original visual finish time', () => {
  const q=beginIreliaQVisual(0, 0, 200, 100, 1);
  const travel=ireliaQTravelTime(q);
  const start=sampleIreliaQVisual(q, travel * .25)!;
  assert.ok(start.x > 0 && start.x < 16);
  const first=sampleIreliaQVisual(q, .016)!;
  assert.ok(first.bladeLead < .2 && first.lean < first.bladeLead);
  assert.equal(sampleIreliaQVisual(q, travel)?.x, 200);
});

test('Q faces along the dash until arrival, then faces back while the trail keeps its direction', () => {
  for (const direction of [-1, 1] as const) {
    const landingFacing = direction === 1 ? -1 : 1;
    const q = beginIreliaQVisual(0, 200, 200 + direction * 175, 100, direction, { x: 330, y: 58 }, landingFacing);
    assert.equal(sampleIreliaQVisual(q, .08)?.facing, direction);
    const landed = sampleIreliaQVisual(q, ireliaQTravelTime(q) + .01)!;
    assert.equal(landed.facing, landingFacing);
    assert.equal(landed.direction, direction);
  }
});

test('Irelia dash petals track their own bridge deck offset without changing logical samples', () => {
  const q = beginIreliaQVisual(0, 100, 300, 620, 1);
  const time = .16, size = 90;
  const positions: Array<[number,number]> = [];
  const noop = () => {};
  const canvas = { save:noop, restore:noop, translate:(x:number,y:number)=>positions.push([x,y]),
    rotate:noop,scale:noop,beginPath:noop,moveTo:noop,bezierCurveTo:noop,quadraticCurveTo:noop,fill:noop,globalAlpha:1 } as unknown as CanvasRenderingContext2D;
  const logical = sampleIreliaQPetals(q,time,size);
  assert.ok(logical.length > 0);
  drawIreliaQPetals(canvas,q,time,size,(x,y)=> {
    assert.equal(y,q.floor);
    return x/10;
  });
  assert.deepEqual(positions,logical.map(({x,y})=>[x,y+x/10]));
  assert.deepEqual(sampleIreliaQPetals(q,time,size),logical);
});
