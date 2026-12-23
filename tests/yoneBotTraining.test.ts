import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chooseBotMove, createChampionBot, TRAINED_YONE_BOT_POLICY } from '../src/game/championBot';

test('trained Yone builds Q before E and W without discarding Q3 or confirmed R', () => {
  const bot = createChampionBot('yone', 30);
  const sense = {
    distance: 125, height: 10, opponentAirborne: false, opponentKnockedUp: false,
    opponentAttacking: false, opponentInvuln: 0, projectileInbound: false,
    executeReady: false, healthRatio: 1,
  };
  assert.equal(chooseBotMove(bot, sense), 'e');
  bot.yonePolicy = TRAINED_YONE_BOT_POLICY;
  assert.equal(chooseBotMove(bot, sense), 'q1');
  bot.qStacks = 1;
  assert.equal(chooseBotMove(bot, sense), 'q2');
  bot.qStacks = 2;
  assert.equal(chooseBotMove(bot, sense), 'q3');
  assert.equal(chooseBotMove(bot, {...sense, opponentAirborne: true, opponentKnockedUp: true}), 'r');
});
