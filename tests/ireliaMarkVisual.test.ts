import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import type { EnemyEntity } from '../src/game/types';
import { createChampionBot } from '../src/game/championBot';
import { drawIreliaMark, IRELIA_MARK_ICON, IRELIA_MARK_ICON_SIZE as SIZE, ireliaMarkAnchor } from '../src/game/systems/ireliaMarkVisual';
import { enemyControlLabelLayout } from '../src/game/systems/stunBirds';
import { skillChannelAnchor } from '../src/game/systems/skillChannel';
import { targetReticleSize } from '../src/game/systems/targetReticle';

function target(override: Partial<EnemyEntity> = {}) {
  return { x: 210, y: 340, w: 58, h: 70, hp: 100, dead: false, ireliaMarkTimer: 3, ...override } as EnemyEntity;
}

test('Irelia E/R mark is the red icon, with no text drawn on the enemy', () => {
  const e = target();
  assert.equal(readFileSync('public' + IRELIA_MARK_ICON).toString('ascii', 8, 12), 'WEBP');
  const image = {} as CanvasImageSource;
  const calls: unknown[][] = [];
  const ctx = { save(){}, restore(){}, imageSmoothingQuality: 'low', drawImage(this: { imageSmoothingQuality: string }, ...args: unknown[]) {
    assert.equal(this.imageSmoothingQuality, 'high');
    calls.push(args);
  } } as unknown as CanvasRenderingContext2D;
  assert.equal(SIZE, 26);
  const {x,y} = ireliaMarkAnchor(e);
  drawIreliaMark(ctx, e, 0, image);
  drawIreliaMark(ctx, { ...e, ireliaMarkTimer: 0 }, 0, image);
  drawIreliaMark(ctx, { ...e, dead: true }, 0, image);
  assert.deepEqual(calls, [[image,x-SIZE/2,y-SIZE/2,SIZE,SIZE]]);
});

test('Irelia mark clears the name, reticle, control label and charging label', () => {
  const e = target({ stunTimer: 1, airborneTimer: 0 });
  const anchor = ireliaMarkAnchor(e);
  const layout = enemyControlLabelLayout(e);
  assert.ok(anchor.y + SIZE/2 < layout.labelY - layout.iconSize/2);
  assert.ok(anchor.y + SIZE/2 < e.y + e.h * .46 - targetReticleSize(e) * Math.SQRT1_2);
  assert.ok(anchor.y + SIZE/2 < e.y - 31);
  const bot = createChampionBot('yone', 10);
  bot.action = { move: 'r', spec: {at:.6, duration:1, reach:10, power:1}, elapsed:.3, x:0,y:0,endX:0,endY:0,facing:1,impacts:[] };
  const charging = target({ bot, stunTimer: 0, airborneTimer: 0 });
  assert.ok(ireliaMarkAnchor(charging).y + SIZE/2 < skillChannelAnchor(charging).y - 8);
});
