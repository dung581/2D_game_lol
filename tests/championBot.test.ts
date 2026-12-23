import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HARD_DEV_YASUO_BOT_POLICY, chooseBotMove, createChampionBot } from '../src/game/championBot';

function baseSituation(overrides: Partial<Parameters<typeof chooseBotMove>[1]> = {}) {
  return {
    distance: 80,
    height: 10,
    opponentAirborne: false,
    opponentKnockedUp: false,
    opponentAttacking: false,
    opponentInvuln: 0,
    projectileInbound: false,
    executeReady: false,
    healthRatio: 1,
    ...overrides,
  };
}

test('createChampionBot initializes expected defaults', () => {
  const bot = createChampionBot('yasuo', 12);
  assert.equal(bot.champion, 'yasuo');
  assert.equal(bot.level, 12);
  assert.equal(bot.hpPotions, 2);
  assert.equal(bot.qStacks, 0);
  assert.equal(bot.spirit, null);
  assert.deepEqual(bot.cooldowns, { basic: 0, q: 0, w: 0, e: 0, r: 0 });
});

test('Yasuo bot prioritizes Wind Wall against inbound projectiles and R against knocked up targets', () => {
  const bot = createChampionBot('yasuo', 12);

  assert.equal(
    chooseBotMove(bot, baseSituation({ distance: 200, projectileInbound: true })),
    'w'
  );

  bot.cooldowns.w = 4;
  assert.equal(
    chooseBotMove(bot, baseSituation({ distance: 260, opponentKnockedUp: true, opponentInvuln: 0.2 })),
    'r'
  );

  // Invulnerable target or out-of-range R should not trigger R
  assert.notEqual(
    chooseBotMove(bot, baseSituation({ distance: 260, opponentKnockedUp: true, opponentInvuln: 0.7 })),
    'r'
  );
});

test('Yasuo bot executes EQ3/E gap-closers, Q3 tornado, Q1/Q2, and basic attacks by range', () => {
  const bot = createChampionBot('yasuo', 12);
  bot.qStacks = 2;
  assert.equal(chooseBotMove(bot, baseSituation({ distance: 150 })), 'eq3');

  bot.cooldowns.e = 2;
  assert.equal(chooseBotMove(bot, baseSituation({ distance: 300 })), 'q3');

  bot.qStacks = 0;
  bot.cooldowns.e = 0;
  assert.equal(chooseBotMove(bot, baseSituation({ distance: 160 })), 'eq1');
  bot.qStacks=1;assert.equal(chooseBotMove(bot, baseSituation({distance:160})), 'eq2');
  bot.qStacks=0;bot.cooldowns.q=.5;assert.equal(chooseBotMove(bot,baseSituation({distance:160})), 'e');bot.cooldowns.q=0;

  bot.cooldowns.e = 3;
  assert.equal(chooseBotMove(bot, baseSituation({ distance: 110 })), 'q1');

  bot.qStacks = 1;
  assert.equal(chooseBotMove(bot, baseSituation({ distance: 110 })), 'q2');

  bot.cooldowns.q = 0.5;
  assert.equal(chooseBotMove(bot, baseSituation({ distance: 70 })), 'basic');
});

test('Yone bot triggers recall on execute, low remaining spirit, or low HP', () => {
  const bot = createChampionBot('yone', 12);
  bot.spirit = { x: 100, y: 500, facing: 1, remaining: 2.5, damage: 180 };

  assert.equal(chooseBotMove(bot, baseSituation({ executeReady: true })), 'recall');

  bot.spirit.remaining = 0.25;
  assert.equal(chooseBotMove(bot, baseSituation({ executeReady: false })), 'recall');

  bot.spirit.remaining = 2.5;
  assert.equal(chooseBotMove(bot, baseSituation({ healthRatio: 0.20 })), 'recall');
});

test('Yone bot selects E, R, Q3, W, Q1/Q2, and basic attack based on situation', () => {
  const bot = createChampionBot('yone', 12);

  assert.equal(chooseBotMove(bot, baseSituation({ distance: 180 })), 'e');

  bot.cooldowns.e = 5;
  assert.equal(
    chooseBotMove(bot, baseSituation({ distance: 260, opponentAirborne: true, opponentKnockedUp: true })),
    'r'
  );

  bot.cooldowns.r = 10;
  bot.qStacks = 2;
  assert.equal(chooseBotMove(bot, baseSituation({ distance: 200 })), 'q3');

  bot.qStacks = 0;
  bot.cooldowns.q = 0.5;
  assert.equal(chooseBotMove(bot, baseSituation({ distance: 130 })), 'w');

  bot.cooldowns.q = 0;
  bot.cooldowns.w = 4;
  assert.equal(chooseBotMove(bot, baseSituation({ distance: 150 })), 'q1');

  bot.cooldowns.q = 0.5;
  assert.equal(chooseBotMove(bot, baseSituation({ distance: 70 })), 'basic');
});

test('Yone holds R against a normal jump or an exposed attack and prioritizes Q3 over E', () => {
  const bot = createChampionBot('yone', 30);
  assert.notEqual(chooseBotMove(bot, baseSituation({ distance: 260, opponentAirborne: true })), 'r');
  assert.notEqual(chooseBotMove(bot, baseSituation({ distance: 260, opponentAttacking: true })), 'r');
  bot.qStacks = 2;
  assert.equal(chooseBotMove(bot, baseSituation({ distance: 200, opponentAttacking: true })), 'q3');
  assert.equal(chooseBotMove(bot, baseSituation({ distance: 200, opponentAirborne: true, opponentKnockedUp: true })), 'r');
  assert.notEqual(chooseBotMove(bot, baseSituation({ distance: 200, opponentKnockedUp: true, opponentInvuln: 0.6 })), 'r');
});

test('hard Yasuo can use E to close against a retreat only with safe footing', () => {
  const bot = createChampionBot('yasuo', 30);
  const situation = baseSituation({ distance: 230, height: 0, opponentForwardSpeed: 295, safeDashLane: true });
  assert.equal(chooseBotMove(bot, situation), undefined);
  bot.yasuoPolicy = HARD_DEV_YASUO_BOT_POLICY;
  assert.equal(chooseBotMove(bot, situation), 'e');
  assert.equal(chooseBotMove(bot, { ...situation, safeDashLane: false }), undefined);
  assert.equal(chooseBotMove(bot, { ...situation, opponentKnockedUp: true }), 'r');
});

test('hard Yasuo capitalizes on a visible opening without changing the normal Q reach', () => {
  const bot = createChampionBot('yasuo', 30);
  bot.cooldowns.e = 2;
  bot.yasuoPolicy = HARD_DEV_YASUO_BOT_POLICY;
  const situation = baseSituation({ distance: 138, opponentOpening: true });
  assert.equal(chooseBotMove(bot, situation), 'q1');
  assert.equal(chooseBotMove(bot, { ...situation, opponentOpening: false }), undefined);
  assert.equal(chooseBotMove(bot, { ...situation, opponentInvuln: 0.5 }), undefined);
});

test('Yasuo EQ1 and EQ2 require both cooldowns and safe dash landing; EQ3 still distinct',()=>{
 const b=createChampionBot('yasuo',30);
 const sense=baseSituation({distance:160,safeDashLane:true});
 for(let stacks=0;stacks<3;stacks++){
  b.qStacks=stacks;
  assert.equal(chooseBotMove(b,sense),['eq1','eq2','eq3'][stacks]);
  assert.ok(!chooseBotMove(b,{...sense,safeDashLane:false})?.startsWith('eq'));
  b.cooldowns.q=.3;assert.ok(!chooseBotMove(b,sense)?.startsWith('eq'));b.cooldowns.q=0;
  b.cooldowns.e=.3;assert.ok(!chooseBotMove(b,sense)?.startsWith('eq'));b.cooldowns.e=0;
 }
});
