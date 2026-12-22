import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import type { EnemyEntity } from '../src/game/types';
import { drawYasuoEMark, yasuoEMarkAnchor, YASUO_E_MARK_ICON, YASUO_E_MARK_SIZE } from '../src/game/systems/yasuoEMarkVisual';
import { ireliaMarkAnchor } from '../src/game/systems/ireliaMarkVisual';

test('Yasuo E head icon uses an actual skill image and a clockwise 12 o’clock sweep, with no text', () => {
  const e = { x: 210, y: 340, w: 58, h: 70, hp: 100, dead: false, markedByETimer: 1.5 } as EnemyEntity;
  assert.ok(existsSync('public' + YASUO_E_MARK_ICON));
  const calls: unknown[][] = [];
  const ctx = {
    save(){}, restore(){}, beginPath(){}, clip(){}, closePath(){}, fill(){}, stroke(){throw new Error("No border stroke");}, moveTo(){},
    drawImage(...args: unknown[]){calls.push(['image', ...args]);},
    arc(...args: unknown[]){calls.push(['arc', ...args]);},
  } as unknown as CanvasRenderingContext2D;
  const image = {} as CanvasImageSource;
  const { x,y } = yasuoEMarkAnchor(e);
  assert.equal(x, e.x+e.w/2);
  assert.ok(y+YASUO_E_MARK_SIZE/2 < e.y-31);
  drawYasuoEMark(ctx, e, 0, image);
  assert.ok(calls.some(c=>c[0]==='image' && c[1]===image && c[2]===x-9 && c[3]===y-9));
  assert.ok(calls.some(c=>c[0]==='arc' && c[4]===-Math.PI/2 && c[5]===Math.PI/2));
  const before = calls.length;
  drawYasuoEMark(ctx, {...e,markedByETimer:0}, 0, image);
  drawYasuoEMark(ctx, {...e,dead:true}, 0, image);
  assert.equal(calls.length,before);
  const both={...e,ireliaMarkTimer:2};
  assert.ok(yasuoEMarkAnchor(both).x-9 > ireliaMarkAnchor(both).x+13);
});
