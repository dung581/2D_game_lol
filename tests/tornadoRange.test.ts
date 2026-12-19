import assert from 'node:assert/strict';
import { test } from 'node:test';
import { YASUO_TORNADO } from '../src/game/worldData';
import { updateTornadoes } from '../src/game/systems/projectiles';
import type { GameEngineContext } from '../src/game/systems/context';

test('Yasuo tornado travels 90% as far at 90% of its original speed', () => {
  assert.equal(YASUO_TORNADO.speed, 576);
  for (const dt of [1 / 30, 1 / 120]) {
    const tornado = { x: 10, y: 100, vx: YASUO_TORNADO.speed, life: YASUO_TORNADO.life, rotation: 0, radius: 48 };
    const ctx = { tornadoes: [tornado], enemies: [], windWalls: [] } as unknown as GameEngineContext;
    for (let i = 0; i < 120 && ctx.tornadoes.length; i++) updateTornadoes(ctx, dt);
    assert.equal(ctx.tornadoes.length, 0);
    assert.ok(Math.abs(tornado.x - 10 - 640 * 0.65 * 0.9) < 1e-8);
  }
});
