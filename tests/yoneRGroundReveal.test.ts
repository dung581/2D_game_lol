import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drawYoneRGround, YONE_R_PETAL_LIFETIME, sampleYoneRWindupGlow, yoneRWindTravel } from '../src/game/champions/yoneRenderer';
import { YONE_MOVES } from '../src/game/yone';
import { REGIONS } from '../src/game/worldData';

test('Yone R reveals petals no farther than the advancing red trail, then lifts those same petals', () => {
  const strike = YONE_MOVES.r.strike;
  const p = { w: 40, h: 68 };
  const region = REGIONS.ionia_village;
  const rects: Array<[number, number]> = [];
  const paths: number[] = [];
  const texturesDrawn: number[] = [];
  let offset = 0, dir = 1;
  const petalPositions: Array<[number, number]> = [];
  const record = (...coords: number[]) => { for (let i = 0; i < coords.length; i += 2) paths.push(coords[i]); };
  let lastPoint: [number, number] = [0, 0];
  const noop = () => {};
  let petalRotationPending = false;
  const drawing = {
    save: noop, restore: noop, beginPath: noop, moveTo: record, stroke: noop,
    bezierCurveTo: record, quadraticCurveTo: record, lineTo: record, rotate: () => { petalRotationPending = true; },
    translate: (x: number, y: number) => { offset = x; lastPoint = [x, y]; },
    fill: () => { if (petalRotationPending) petalPositions.push(lastPoint); petalRotationPending = false; },
    scale: (x: number) => { dir = x; },
    drawImage: (_source: unknown, _x: number, _y: number, width: number) => texturesDrawn.push(offset, offset + width * dir),
    createLinearGradient: () => ({ addColorStop: noop }),
    fillRect: (x: number, _y: number, w: number) => rects.push([x, x + w]),
  } as unknown as CanvasRenderingContext2D;
  const draw = (elapsed: number, facing: 1 | -1, project?: (x:number,y:number)=>number) => {
    rects.length = paths.length = petalPositions.length = texturesDrawn.length = 0;
    petalRotationPending = false;
    drawYoneRGround(drawing, p, {
      kind: 'r', x: 680, y: region.groundY - p.h, facing, duration: YONE_MOVES.r.duration,
      elapsed, endX: 680 + 310 * facing, impacts: [],
    }, region, [{}, {}, {}] as CanvasImageSource[], project);
  };
  assert.equal(yoneRWindTravel(1), 1);
  assert.ok(yoneRWindTravel(1) - yoneRWindTravel(.8) > yoneRWindTravel(.2));
  for (const facing of [-1, 1] as const) {
    draw(0, facing);
    assert.equal(rects.length, 0);
    let lastCount = 0;
    let firstAnchor: [number, number] | undefined;
    for (const fraction of [.25, .75, .999]) {
      draw(strike.at * fraction, facing);
      const tip = 700 + facing * strike.reach * yoneRWindTravel(fraction);
      assert.ok(Math.abs(Math.min(...rects.map(r => r[0])) - Math.min(700, tip)) < 1e-8);
      assert.ok(Math.abs(Math.max(...rects.map(r => r[1])) - Math.max(700, tip)) < 1e-8);
      assert.ok(texturesDrawn.length > 0);
      assert.ok(texturesDrawn.every(x => x >= Math.min(700, tip) - 1e-8 && x <= Math.max(700, tip) + 1e-8));
      assert.ok(petalPositions.length > lastCount, 'more petals are revealed as the front moves');
      assert.ok(petalPositions.every(([x, y]) => x >= Math.min(700, tip) && x <= Math.max(700, tip) &&
        y >= region.groundY - 5 && y <= region.groundY - 2));
      firstAnchor ??= petalPositions[0];
      assert.deepEqual(petalPositions[0], firstAnchor, 'already revealed petals stay in place while charging');
      lastCount = petalPositions.length;
    }
    draw(strike.at, facing);
    assert.equal(rects.length, 0, 'the wind is gone as the slash starts');
    assert.equal(texturesDrawn.length, 0);
    assert.equal(petalPositions.length, 28);
    assert.deepEqual(petalPositions[0], firstAnchor, 'same first petal at cut time');
    draw(strike.at + .04, facing);
    const early = petalPositions[0];
    assert.ok(early);
    draw(strike.at + .22, facing);
    assert.equal(rects.length, 0);
    assert.equal(petalPositions.length, 28);
    assert.ok(petalPositions[0][1] < early[1]);
    assert.ok((petalPositions[0][0] - early[0]) * facing > 0);
    draw(strike.at + YONE_R_PETAL_LIFETIME + .001, facing);
    assert.equal(petalPositions.length, 0);
  }
  // Bridge projection uses each petal’s own anchor, not the caster’s height.
  draw(strike.at, 1);
  const flat = [...petalPositions];
  const projection = (x: number, y: number) => {
    assert.equal(y, region.groundY);
    return (x - 700) / 10;
  };
  draw(strike.at, 1, projection);
  assert.equal(petalPositions.length, flat.length);
  petalPositions.forEach(([x,y], i) => {
    assert.equal(x, flat[i][0]);
    assert.ok(Math.abs(y - flat[i][1] - projection(x,region.groundY)) < 1e-8);
  });

});

test('R wind textures are local PNGs with recorded provenance', () => {
  for (const file of ['wisps.png', 'streaks.png', 'wake.png']) {
    const img = readFileSync(new URL('../public/assets/yone/r-wind/' + file, import.meta.url));
    assert.equal(img.toString('hex', 0, 8), '89504e470d0a1a0a');
  }
  assert.match(readFileSync(new URL('../public/assets/yone/r-wind/ATTRIBUTION.txt', import.meta.url), 'utf8'), /CommunityDragon/);
});

test('Yone R ships both windups and the three distinct follow-up cues with provenance', () => {
  const parts = ['charge', 'charge-alt', 'dash', 'hit', 'gust'];
  const bytes = parts.map(part => readFileSync(new URL('../public/assets/audio/yone/r-audio/' + part + '.ogg', import.meta.url)));
  for (const ogg of bytes) assert.equal(ogg.toString('ascii', 0, 4), 'OggS');
  assert.notDeepEqual(bytes[0], bytes[1]);
  assert.notDeepEqual(bytes[1], bytes[2]);
  assert.match(readFileSync(new URL('../public/assets/audio/yone/r-audio/ATTRIBUTION.txt', import.meta.url), 'utf8'), /Riot Games/);
});

test('Yone lights up before the ground trail and stops glowing exactly at the cut', () => {
  const cut = YONE_MOVES.r.strike.at;
  assert.ok(sampleYoneRWindupGlow(cut * .15) > .5);
  assert.equal(yoneRWindTravel(.15), 0);
  assert.ok(yoneRWindTravel(.30) > 0);
  assert.equal(sampleYoneRWindupGlow(cut), 0);
});

test('Yone R stays on one cast plane from a ledge or jump over uneven platforms', () => {
  const region = { ...REGIONS.ionia_village, groundY: 690, platforms: [
    { x: 100, y: 280, w: 120, h: 25 },
    { x: 220, y: 480, w: 115, h: 25 },
    { x: 335, y: 600, w: 280, h: 25 },
  ] };
  const rects: number[] = [];
  const translated: number[] = [];
  const noop = () => {};
  const drawing = {
    save: noop, restore: noop, beginPath: noop, moveTo: noop, lineTo: noop,
    quadraticCurveTo: noop, fill: noop, rotate: noop, stroke: noop,
    translate: (_x: number, y: number) => translated.push(y),
    createLinearGradient: () => ({ addColorStop: noop }),
    fillRect: (_x: number, y: number) => rects.push(y),
  } as unknown as CanvasRenderingContext2D;
  for (const rGroundedAtCast of [true, false]) {
    const foot = rGroundedAtCast ? 280 : 215;
    const action = { kind: 'r', x: 175, y: foot - 68, facing: 1, endX: 530, duration: 1.12, impacts: [],
      elapsed: .52, rGroundedAtCast } as const;
    rects.length = translated.length = 0;
    drawYoneRGround(drawing, { w: 40, h: 68 }, { ...action, impacts: [] }, region, []);
    assert.deepEqual(rects, [foot - 21]);
    assert.ok(translated.length > 14);
    assert.ok(translated.every(y => y >= foot - 5 && y <= foot - 2));
  }
});
