import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { SlashArcEffect } from '../src/game/types';
import { getIreliaRMoveScale, IRELIA_R_FLIGHT_SECONDS, IRELIA_R_FLIGHT_SPEED, newIreliaRVolleyVisual, placeIreliaRVisual, sampleIreliaRWall } from '../src/game/systems/ireliaRVisual';

test('R draws a projected open U with taller near blades and an aligned far tip', () => {
  const near = sampleIreliaRWall('front');
  const far = sampleIreliaRWall('back');
  assert.equal(near.points.length + far.points.length, 23);
  assert.ok(near.points[0].y > 0 && far.points[0].y < 0);
  assert.ok(near.points[0].height > far.points[0].height);
  assert.ok(near.points[0].x < 0 && far.points[0].x < 0);
  assert.deepEqual(near.path.at(-1), far.path.at(-1));
  assert.ok(near.points.every((p, i) => i === 0 || p.x > near.points[i - 1].x));
});

test('same R volley cannot create a second visual wall and the opposing cast mirrors it', () => {
  const effects: SlashArcEffect[] = [];
  const left = newIreliaRVolleyVisual(-1);
  const target = {x:90,y:160,w:30,h:70};
  placeIreliaRVisual(effects, left, target);
  placeIreliaRVisual(effects, left, {...target,x:300});
  assert.equal(effects.length,1);
  assert.deepEqual([effects[0].facing,effects[0].x,effects[0].y],[-1,105,230]);
  placeIreliaRVisual(effects,newIreliaRVolleyVisual(1),target);
  assert.equal(effects[1].facing,1);
});

test('Irelia R wall slow keeps only the stronger multiplier, mirrors, and expires', () => {
  for (const facing of [-1, 1] as const) {
    const effects: SlashArcEffect[] = [];
    const target = { x: 300, y: 80, w: 30, h: 60 };
    const other = {};
    placeIreliaRVisual(effects, newIreliaRVolleyVisual(facing), target);
    placeIreliaRVisual(effects, newIreliaRVolleyVisual(facing), target);
    const [wall, overlap] = effects;
    assert.equal(wall.life, 2);
    const scale = (unit: object, x: number, y = wall.y, hostile = false) =>
      getIreliaRMoveScale(effects, unit, wall.x + x * facing, y, hostile);
    assert.equal(scale(target, 0), .1);
    assert.equal(scale(target, 190), .1, 'direct hit survives leaving the U');
    assert.equal(scale(other, 0), .5);
    assert.equal(scale(other, 145), .5);
    assert.equal(scale(other, 146), 1);
    assert.equal(scale(other, -120), 1);
    assert.equal(scale(other, 0, wall.y - 60), 1);
    assert.equal(scale(other, 0, wall.y, true), 1, 'same team ignores the wall');
    wall.life = overlap.life = 1.5;
    assert.equal(scale(target, 0), .5, 'fall back to the zone after exactly 0.5s');
    assert.equal(scale(target, 190), 1);
    wall.life = overlap.life = 0;
    assert.equal(scale(target, 0), 1);
  }
});

test('hostile wall slows the player side, not the bot side', () => {
  const effects: SlashArcEffect[] = [];
  const target = { x: 300, y: 80, w: 30, h: 60 };
  placeIreliaRVisual(effects, newIreliaRVolleyVisual(1), target, undefined, true);
  assert.equal(getIreliaRMoveScale(effects, target, 315, 140, true), .1);
  assert.equal(getIreliaRMoveScale(effects, target, 315, 140, false), 1);
  assert.ok(Math.abs(IRELIA_R_FLIGHT_SECONDS * IRELIA_R_FLIGHT_SPEED - 414.4) < 1e-8);
});
