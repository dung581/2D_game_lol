import assert from 'node:assert/strict';
import { test } from 'node:test';
import { YasuoGameEngine } from '../src/game/engine';
import { soundFX } from '../src/game/audio';
import { executeEnemyAttack } from '../src/game/systems/enemies';
import { updateProjectiles } from '../src/game/systems/projectiles';
import { resolveHomingTarget, steerHomingProjectile } from '../src/game/systems/homingProjectile';

test('reusable guidance picks centers by target and turns at a capped speed', () => {
  const p = { x: 10, y: 15, w: 20, h: 20 };
  const mob = { x: 20, y: 15, w: 30, h: 20, uid: 7, dead: false };
  assert.deepEqual(resolveHomingTarget({ kind: 'enemy', uid: 7 }, p, [mob]), { x: 35, y: 25 });
  assert.equal(resolveHomingTarget({ kind: 'enemy', uid: 7 }, p, [{ ...mob, dead: true }]), undefined);
  const shot = { x: 0, y: 0, vx: 100, vy: 0 };
  steerHomingProjectile(shot, { x: 0, y: 50 }, 2, .1);
  assert.ok(Math.abs(Math.atan2(shot.vy, shot.vx) - .2) < 1e-8);
  assert.ok(Math.abs(Math.hypot(shot.vx, shot.vy) - 100) < 1e-8);
});

test('Đèo Gió melee hurts, arrows track Yasuo, and the actual Wind Wall blocks them', () => {
  const w = globalThis.window, img = globalThis.Image;
  const mute = soundFX.isMuted(), noop = () => {};
  Object.assign(globalThis, { window: { innerWidth: 1280, innerHeight: 720, addEventListener: noop, removeEventListener: noop }, Image: class {} });
  soundFX.setMuted(true);
  const engine: any = new YasuoGameEngine({ clientWidth: 1280, clientHeight: 720, getContext: () => ({ setTransform: noop }) } as any,
    { onHudUpdate: noop, onGameStateChange: noop, onOpenNpc: noop, onToggleMap: noop, onToggleBag: noop });
  try {
    engine.startNewGame();
    const s = engine.state, p = s.player;
    const melee = s.enemies[0];
    p.x = melee.x - 14; p.y = melee.y + melee.h - p.h;
    executeEnemyAttack(s, melee);
    assert.equal(p.maxHp - p.hp, 20, 'melee still costs HP after the first passive shield');
    const archer = s.enemies.find((e: any) => e.kind === 'shadow_archer');
    p.x = archer.x - 230; p.y = archer.y + archer.h - p.h; p.onGround = true;
    p.facing = 1; p.invulnTimer = 0; p.hp = p.maxHp; p.passiveCd = 0; s.yone.shield = 0; s.yone.shieldTimer = 0;
    archer.facing = -1;
    executeEnemyAttack(s, archer);
    const arrow = s.projectiles[0];
    assert.equal(arrow.style, 'arrow');
    assert.equal(arrow.homing.target.kind, 'player');
    const initialVy = arrow.vy;
    p.y -= 52;
    for (let i = 0; i < 13; i++) updateProjectiles(s, 1 / 120);
    assert.ok(arrow.vy < initialVy - 15, 'arrow curves toward a moving target');
    for (let i = 0; i < 180 && s.projectiles.length; i++) updateProjectiles(s, 1 / 120);
    assert.equal(p.maxHp - p.hp, 26, 'arrow still costs HP after the first passive shield');
    p.y = archer.y + archer.h - p.h; p.invulnTimer = 0; p.hp = p.maxHp;
    engine.triggerSkillFromUi('W');
    assert.equal(s.windWalls.length, 1);
    executeEnemyAttack(s, archer);
    for (let i = 0; i < 180 && s.projectiles.length; i++) updateProjectiles(s, 1 / 120);
    assert.equal(s.projectiles.length, 0);
    assert.equal(p.hp, p.maxHp, 'Wind Wall absorbs the arrow before it reaches Yasuo');
  } finally {
    engine.destroy(); soundFX.setMuted(mute);
    Object.assign(globalThis, { window: w, Image: img });
  }
});

test('Đèo Gió melee can chase inside its ledge but turns back instead of following Yasuo off it', () => {
  const w = globalThis.window, img = globalThis.Image;
  const mute = soundFX.isMuted(), noop = () => {};
  Object.assign(globalThis, { window: { innerWidth: 1280, innerHeight: 720, addEventListener: noop, removeEventListener: noop }, Image: class {} });
  soundFX.setMuted(true);
  const engine: any = new YasuoGameEngine({ clientWidth: 1280, clientHeight: 720, getContext: () => ({ setTransform: noop }) } as any,
    { onHudUpdate: noop, onGameStateChange: noop, onOpenNpc: noop, onToggleMap: noop, onToggleBag: noop });
  try {
    engine.startNewGame();
    const s = engine.state, p = s.player;
    const mob = s.enemies[2];
    s.enemies = [mob];
    const floorY = mob.y + mob.h;
    mob.x = mob.patrolMinX - mob.w / 2;
    p.x = mob.patrolMaxX - p.w / 2; p.y = floorY - p.h; p.onGround = true;
    const origin = mob.x;
    for (let i = 0; i < 20; i++) engine.update(1 / 120);
    assert.ok(mob.x > origin + 12, 'still pursues Yasuo inside its lane');
    for (const side of [-1, 1]) {
      mob.x = (side === -1 ? mob.patrolMinX + 1 : mob.patrolMaxX - 1) - mob.w / 2;
      mob.vx = side * 108; mob.facing = side;
      p.x = (side === -1 ? mob.patrolMinX - 175 : mob.patrolMaxX + 155) - p.w / 2;
      p.y = floorY - p.h; p.vy = 0; p.onGround = false;
      for (let i = 0; i < 25; i++) {
        engine.update(1 / 120);
        const x = mob.x + mob.w / 2;
        assert.ok(x >= mob.patrolMinX && x <= mob.patrolMaxX);
        assert.equal(mob.y + mob.h, floorY);
        assert.equal(mob.onGround, true);
      }
      assert.equal(mob.facing, -side, 'turns back into the lane');
    }
  } finally {
    engine.destroy(); soundFX.setMuted(mute);
    Object.assign(globalThis, { window: w, Image: img });
  }
});
