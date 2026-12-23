import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drawSkillChannelBadge, skillChannelAnchor } from '../src/game/systems/skillChannel';

test('channel icon and text draw over the caster and follow the bridge offset', () => {
  const e = { x: 310, y: 410, w: 40, h: 70 };
  const anchor = skillChannelAnchor(e, 6);
  assert.equal(anchor.x, 330);
  assert.ok(anchor.y < e.y - 28);
  assert.equal(anchor.y - skillChannelAnchor(e).y, 6);
  const calls: unknown[][] = [];
  const ctx = {
    save(){}, restore(){}, measureText: () => ({ width: 42 }),
    fillRect(){ assert.fail('world label should not paint a background'); },
    strokeRect(){ assert.fail('world label should not paint a frame'); },
    drawImage: (...args: unknown[]) => { calls.push(args); },
    fillText: (...args: unknown[]) => { calls.push(args); },
  } as unknown as CanvasRenderingContext2D;
  const icon = {} as CanvasImageSource;
  drawSkillChannelBadge(ctx, e, undefined, 6, icon);
  assert.equal(calls.length, 0);
  drawSkillChannelBadge(ctx, e, {skill:'W Irelia', remaining:1}, 6, icon);
  assert.equal(calls[0][0], icon);
  assert.equal(calls[1][0], 'Đang vận');
  assert.equal(calls[1][2], anchor.y);
  assert.equal(calls[0][1], anchor.x - (42+13+4)/2);
});
