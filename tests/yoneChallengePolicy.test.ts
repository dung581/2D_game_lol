import assert from 'node:assert/strict';
import test from 'node:test';
import { chooseBotMove, createChampionBot, HARD_DEV_YONE_BOT_POLICY, TRAINED_YONE_BOT_POLICY } from '../src/game/championBot';

test('Yone challenge keeps the same ability rules but saves E at close range', () => {
  const bot = createChampionBot('yone', 30);
  bot.cooldowns.q = 1;
  bot.cooldowns.w = 1;
  const sense = {
    distance: 116, height: 0, opponentAirborne: false, opponentKnockedUp: false,
    opponentAttacking: false, opponentInvuln: 0, projectileInbound: false,
    executeReady: false, healthRatio: 1,
  };
  bot.yonePolicy = TRAINED_YONE_BOT_POLICY;
  assert.equal(chooseBotMove(bot, sense), 'e');
  bot.yonePolicy = HARD_DEV_YONE_BOT_POLICY;
  assert.equal(chooseBotMove(bot, sense), undefined);
  assert.equal(chooseBotMove(bot, { ...sense, distance: 154 }), 'e');
  assert.equal(chooseBotMove(bot, { ...sense, opponentKnockedUp: true, opponentAirborne: true }), 'r');
});
