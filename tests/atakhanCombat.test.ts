import assert from 'node:assert/strict';
import { test } from 'node:test';
import { YasuoGameEngine } from '../src/game/engine';
import { soundFX } from '../src/game/audio';
import { beginAtakhanAttack, updateAtakhanCombat } from '../src/game/systems/atakhanCombat';
import { spawnEnemyFromTemplate, updateEnemies } from '../src/game/systems/enemies';
import { updateProjectiles } from '../src/game/systems/projectiles';

function withFight(run: (state: any, enemy: any) => void) {
  const windowBefore = globalThis.window, imageBefore = globalThis.Image;
  const muted = soundFX.isMuted(), noop = () => {};
  Object.assign(globalThis, { window: { innerWidth: 1280, innerHeight: 720,
    addEventListener: noop, removeEventListener: noop }, Image: class {} });
  soundFX.setMuted(true);
  try {
    const engine: any = new YasuoGameEngine({
      clientWidth: 1280, clientHeight: 720, getContext: () => ({ setTransform: noop }),
    } as any, { onHudUpdate: noop, onGameStateChange: noop, onOpenNpc: noop, onToggleMap: noop, onToggleBag: noop });
    engine.startDevMode();
    const s = engine.state;
    s.dev.panelOpen = false;
    s.dev.enemyAiActive = true;
    s.dev.godMode = false;
    s.save.level = 3;
    s.enemies = [];
    spawnEnemyFromTemplate(s, -1, 'boss_azakana', 500, 700, 100, 1500);
    const e = s.enemies[0];
    e.atk = 100; e.onGround = true; e.attackCooldown = 0;
    s.player.x = 550; s.player.y = 700 - s.player.h;
    s.player.hp = s.player.maxHp = 1000; s.player.passiveCd = 99; s.player.invulnTimer = 0;
    run(s, e);
  } finally {
    Object.assign(globalThis, { window: windowBefore, Image: imageBefore });
    soundFX.setMuted(muted);
  }
}

test('Atakhan prioritizes melee nearby, warns first, and hits once per cast', () => withFight((s, e) => {
  updateAtakhanCombat(s, e, .01);
  assert.equal(e.atakhanAction.kind, 'cleave');
  updateAtakhanCombat(s, e, .6);
  assert.equal(s.player.hp, 1000);
  updateAtakhanCombat(s, e, .11);
  assert.ok(s.player.hp < 1000);
  const after = s.player.hp;
  s.player.invulnTimer = 0;
  updateAtakhanCombat(s, e, .1);
  assert.equal(s.player.hp, after);
  assert.equal(e.aiState, 'recover');
}));

test('melee facing is locked so moving behind Atakhan evades the strike', () => withFight((s, e) => {
  beginAtakhanAttack(s, e, 'cleave');
  s.player.x = e.x - 150;
  updateAtakhanCombat(s, e, .71);
  assert.equal(s.player.hp, 1000);
}));

test('ranged volley homes with limited turning, expires and is blocked by Wind Wall', () => withFight((s, e) => {
  s.player.x = 850;
  updateAtakhanCombat(s, e, .01);
  assert.equal(e.atakhanAction.kind, 'volley');
  updateAtakhanCombat(s, e, .86);
  assert.equal(s.projectiles.length, 3);
  const shot = s.projectiles[1];
  const angle = Math.atan2(shot.vy, shot.vx);
  s.player.y -= 200;
  updateProjectiles(s, .05);
  const turned = Math.atan2(shot.vy, shot.vx) - angle;
  assert.ok(turned < 0 && Math.abs(turned) <= 1.6 * .05 + 1e-6);
  s.windWalls = [{ x: shot.x - 15, y: shot.y - 100, w: 40, h: 200, life: 1, maxLife: 1, facing: 1 }];
  updateProjectiles(s, .01);
  assert.equal(s.projectiles.length, 0);
  s.windWalls = [];
  beginAtakhanAttack(s, e, 'volley');
  updateAtakhanCombat(s, e, .86);
  updateProjectiles(s, 3);
  assert.equal(s.projectiles.length, 0);
}));

test('rupture locks its ground zone and jumping clear avoids it; low HP increases zones and shots', () => withFight((s, e) => {
  beginAtakhanAttack(s, e, 'rupture');
  assert.equal(e.atakhanAction.zones.length, 1);
  const z = e.atakhanAction.zones[0];
  s.player.y = z.y - s.player.h - 1;
  updateAtakhanCombat(s, e, 1.06);
  assert.equal(s.player.hp, 1000);
  s.player.y = z.y + z.h - s.player.h;
  beginAtakhanAttack(s, e, 'rupture');
  updateAtakhanCombat(s, e, 1.06);
  assert.ok(s.player.hp < 1000, 'remaining in the marked ground zone takes damage');
  e.hp = e.maxHp * .5;
  beginAtakhanAttack(s, e, 'rupture');
  assert.equal(e.atakhanAction.zones.length, 3);
  assert.equal(e.atakhanAction.enraged, true);
  beginAtakhanAttack(s, e, 'volley');
  updateAtakhanCombat(s, e, .86);
  assert.equal(s.projectiles.length, 5);
}));

test('suspension and opening the Dev panel cancel pending attacks', () => withFight((s, e) => {
  beginAtakhanAttack(s, e, 'volley');
  e.suspendedTimer = 1;
  updateEnemies(s, .05);
  assert.equal(e.atakhanAction, undefined);
  assert.equal(s.projectiles.length, 0);
  e.suspendedTimer = 0;
  beginAtakhanAttack(s, e, 'cleave');
  s.dev.panelOpen = true;
  updateAtakhanCombat(s, e, 1);
  assert.equal(e.atakhanAction, undefined);
  assert.equal(s.player.hp, 1000);
}));

test('Shen can absorb damage from the new melee skill', () => withFight((s, e) => {
  s.bridgeAssist = { enemy: e, guardUntil: s.time + 2, guardHp: 1000 };
  beginAtakhanAttack(s, e, 'cleave');
  updateAtakhanCombat(s, e, .71);
  assert.equal(s.player.hp, 1000);
  assert.ok(s.bridgeAssist.guardHp < 1000);
}));
