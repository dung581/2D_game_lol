import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOT_MOVES, createChampionBot } from '../src/game/championBot';
import { updateChampionBot } from '../src/game/champions/championBotRunner';
import { updateYoneCombat } from '../src/game/champions/yoneCombat';
import { tornadoTouchesBody, yoneRReachesBody } from '../src/game/systems/attackGeometry';
import type { GameEngineContext } from '../src/game/systems/context';
import { canUseSecondJump } from '../src/game/systems/physics';
import { updateTornadoes } from '../src/game/systems/projectiles';
import { YONE_MOVES } from '../src/game/yone';

const body = (x = 250, y = 52) => ({
  uid: 3, x, y, w: 40, h: 68, kind: 'yasuo_bot', name: 'target', vx: 0, vy: -400,
  hp: 1000, maxHp: 1000, atk: 200, onGround: false, airborneTimer: 0, suspendedTimer: 0,
  dead: false, isDummy: false, passiveCd: 1, invulnTimer: 0, facing: 1,
});

function game(player = body(), enemies = [body()]): GameEngineContext {
  return {
    player, enemies, time: 1, save: { level: 30, currentRegion: 'ionia_village' },
    gameState: 'PLAYING', getChampion: () => 'yasuo',
    yone: { action: null, spirit: null, shield: 0, shieldTimer: 0 },
    dev: { isDevMode: true, enemyAiActive: true, panelOpen: false, godMode: false, damageLogs: [], logUid: 0,
      lastDamageDealt: 0, totalDamageDealt: 0, lastDamageTaken: 0, totalDamageTaken: 0 },
    particles: [], floatingTexts: [], slashArcs: [], tornadoes: [], windWalls: [],
    duelKnockup: 0, duelStunnedUntilLanding: false, emitHud: () => {},
    shakeIntensity: 0, shakeTimer: 0, hitstopTimer: 0,
  } as unknown as GameEngineContext;
}

test('tornado hits feet inside visible Q3 and misses after the whole body clears', () => {
  assert.ok(tornadoTouchesBody({ x: 20, y: 16, w: 40, h: 68 }, 0, 20, 175, 48));
  assert.equal(tornadoTouchesBody({ x: 20, y: 10, w: 40, h: 68 }, 0, 20, 175, 48), false);
  assert.equal(tornadoTouchesBody({ x: 100, y: 16, w: 40, h: 68 }, 0, 20, 175, 48), false);
  assert.ok(tornadoTouchesBody({ x: 20, y: 16, w: 40, h: 68 }, 140, -60, 175, 48));
});

test('Yasuo tornado clips airborne feet both for player and bot without hitting above its top', () => {
  for (const owner of [false, true]) {
    for (const [height, hits] of [[16, true], [10, false]] as const) {
      const target = body(20, height);
      const state = owner ? game(target) : game(body(), [target]);
      const wind = { x: 25, y: 175, vx: 400, radius: 48, life: 1, damage: 200, hitIds: new Set<number>(), rotation: 0 };
      state.tornadoes.push(owner ? { ...wind, owner: state.enemies[0] } : wind);
      updateTornadoes(state, 1 / 120);
      assert.equal(target.hp < 1000, hits);
      assert.equal(owner ? state.duelKnockup > 0 : target.airborneTimer > 0, hits);
    }
  }
});

test('R strike checks the body, respects direction and lets a high jump clear it', () => {
  assert.ok(yoneRReachesBody(body(), 120, 200, 1, 390, 86));
  assert.equal(yoneRReachesBody(body(250, 45), 120, 200, 1, 390, 86), false);
  assert.equal(yoneRReachesBody(body(), 120, 200, -1, 390, 86), false);
  assert.equal(yoneRReachesBody(body(511), 120, 200, 1, 390, 86), false);
});

test('player Yone R cuts a jumping enemy whose feet touch the attack but ignores an enemy above it', () => {
  const near = { ...body(250, 52), hp: 5000, maxHp: 5000 };
  const high = { ...body(250, 45), uid: 4 };
  const state = game(body(100, 166), [near, high]);
  state.getChampion = () => 'yone';
  state.yone.action = {
    kind: 'r', elapsed: .54, duration: 1.12, facing: 1, x: 100, y: 166,
    endX: 456, impacts: [],
  };
  updateYoneCombat(state, .02);
  assert.ok(near.hp < 5000);
  assert.ok(near.suspendedTimer > 0);
  assert.equal(high.hp, 1000);
});

test('bot Yone R uses the same airborne collision rule as the player', () => {
  for (const [height, hits] of [[52, true], [45, false]] as const) {
    const target = body(250, height);
    const state = game(target);
    const actor = state.enemies[0];
    Object.assign(actor, body(100, 166), { kind: 'yone_bot' });
    const bot = createChampionBot('yone', 30);
    const spec = BOT_MOVES.yone.r!;
    bot.action = { move: 'r', spec, elapsed: YONE_MOVES.r.strike.at - .01, x: 100, y: 166,
      endX: 456, endY: 166, facing: 1, impacts: [] };
    updateChampionBot(state, actor, bot, .02);
    assert.equal(target.hp < 1000, hits);
    assert.equal(state.duelKnockup > 0, hits);
  }
});

test('player cannot boost upward early or get two aerial jumps by stepping off a ledge', () => {
  assert.equal(canUseSecondJump(1, -1), false);
  assert.equal(canUseSecondJump(1, 0), true);
  assert.equal(canUseSecondJump(1, 220), true);
  assert.equal(canUseSecondJump(0, 220), false);
  assert.equal(canUseSecondJump(2, 220), false);
});

test('bot no longer auto double-jumps when opponent is above it', () => {
  const state = game(body(250, 20));
  const actor = state.enemies[0];
  Object.assign(actor, body(100, 225), { vy: -100 });
  const bot = createChampionBot('yasuo', 30);
  bot.jumpCount = 1;
  bot.jumpCooldown = 0;
  updateChampionBot(state, actor, bot, .01);
  assert.equal(bot.jumpCount, 1);
  assert.equal(actor.vy, -100);
});
