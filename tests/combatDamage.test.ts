import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  computeChampionStats,
  computeIncomingDamage,
  computeOutgoingDamage,
  computePlayerDefense,
} from '../src/game/systems/combat';
import { CHAMPION_BASE_STATS, Q3_MIN_COOLDOWN } from '../src/game/worldData';

test('computeChampionStats and computePlayerDefense scale linearly with level', () => {
  const lvl1 = computeChampionStats(1, 'yasuo');
  assert.equal(lvl1.maxHp, CHAMPION_BASE_STATS.hp);
  assert.equal(lvl1.attack, CHAMPION_BASE_STATS.attack);
  assert.equal(lvl1.armor, CHAMPION_BASE_STATS.armor);
  assert.equal(lvl1.magicResist, CHAMPION_BASE_STATS.magicResist);
  assert.equal(computePlayerDefense(1, 'physical'), CHAMPION_BASE_STATS.armor);
  assert.equal(computePlayerDefense(1, 'magic'), CHAMPION_BASE_STATS.magicResist);

  const lvl10 = computeChampionStats(10, 'yasuo');
  assert.equal(lvl10.maxHp, Math.round(CHAMPION_BASE_STATS.hp + 9 * CHAMPION_BASE_STATS.hpPerLevel));
  assert.equal(lvl10.attack, Math.round(CHAMPION_BASE_STATS.attack + 9 * CHAMPION_BASE_STATS.attackPerLevel));
  assert.ok(lvl10.maxCdQ >= Q3_MIN_COOLDOWN);
});

test('computeOutgoingDamage applies crit, armor penetration, and echo rules', () => {
  const normal = computeOutgoingDamage({
    rawDamage: 100,
    forceCrit: false,
    hitType: 'basic',
    armorPenActive: false,
    randomValue: 0.4,
  });
  assert.equal(normal.isCrit, false);
  assert.equal(normal.finalDamage, 100);

  const randomCrit = computeOutgoingDamage({
    rawDamage: 100,
    forceCrit: false,
    hitType: 'basic',
    armorPenActive: false,
    randomValue: 0.2,
  });
  assert.equal(randomCrit.isCrit, true);
  assert.equal(randomCrit.finalDamage, 155);

  const armorPenCrit = computeOutgoingDamage({
    rawDamage: 100,
    forceCrit: false,
    hitType: 'skill',
    armorPenActive: true,
    randomValue: 0.4,
  });
  assert.equal(armorPenCrit.isCrit, true);
  assert.equal(armorPenCrit.finalDamage, Math.round(100 * 1.55 * 1.2));

  const echoHit = computeOutgoingDamage({
    rawDamage: 100,
    forceCrit: false,
    hitType: 'echo',
    armorPenActive: true,
    randomValue: 0.0,
  });
  assert.equal(echoHit.isCrit, false);
  assert.equal(echoHit.finalDamage, 120);
});

test('computeOutgoingDamage applies bot resistance, Yasuo bot passive, and Yone bot shield', () => {
  const botStats = computeChampionStats(1, 'yasuo');

  // Basic attack against ready Yasuo bot passive is 100% blocked
  const blockedBasic = computeOutgoingDamage({
    rawDamage: 100,
    forceCrit: false,
    hitType: 'basic',
    armorPenActive: false,
    randomValue: 0.9,
    bot: { champion: 'yasuo', level: 1, passiveCd: 0, shield: 0 },
  });
  assert.equal(blockedBasic.passiveTriggered, true);
  assert.equal(blockedBasic.finalDamage, 0);

  // Skill against ready Yasuo bot passive is reduced by 22% after armor mitigation
  const mitigatedBeforePassive = Math.max(1, Math.round(100 - botStats.armor * 0.55));
  const reducedSkill = computeOutgoingDamage({
    rawDamage: 100,
    forceCrit: false,
    hitType: 'skill',
    armorPenActive: false,
    randomValue: 0.9,
    bot: { champion: 'yasuo', level: 1, passiveCd: 0, shield: 0 },
  });
  assert.equal(reducedSkill.passiveTriggered, true);
  assert.equal(reducedSkill.passiveReduced, Math.round(mitigatedBeforePassive * 0.22));
  assert.equal(reducedSkill.finalDamage, mitigatedBeforePassive - reducedSkill.passiveReduced);

  // Magic damage uses magicResist and consumes shield on Yone bot
  const mitigatedMagic = Math.max(1, Math.round(100 - botStats.magicResist * 0.55));
  const shieldedHit = computeOutgoingDamage({
    rawDamage: 100,
    forceCrit: false,
    hitType: 'skill',
    kind: 'magic',
    armorPenActive: false,
    randomValue: 0.9,
    bot: { champion: 'yone', level: 1, passiveCd: 0, shield: 30 },
  });
  assert.equal(shieldedHit.passiveTriggered, false);
  assert.equal(shieldedHit.shieldAbsorbed, Math.min(30, mitigatedMagic));
  assert.equal(shieldedHit.finalDamage, mitigatedMagic - 30);
});

test('computeIncomingDamage enforces armor floor, Yasuo passive block/reduction, and Yone shield/execute', () => {
  // Minimum damage floor of 4 on heavily armored normal hits
  const floored = computeIncomingDamage({
    rawAtk: 10,
    hitType: 'basic',
    mode: 'normal',
    defense: 50,
    champion: 'yone',
    passiveCd: 0,
    yoneShield: 0,
  });
  assert.equal(floored.mitigated, 4);
  assert.equal(floored.finalDamage, 4);

  // Yasuo blocks basic attack when passive is ready
  const yasuoBlock = computeIncomingDamage({
    rawAtk: 120,
    hitType: 'basic',
    mode: 'normal',
    defense: 20,
    champion: 'yasuo',
    passiveCd: 0,
    yoneShield: 0,
  });
  assert.equal(yasuoBlock.passiveTriggered, true);
  assert.equal(yasuoBlock.passiveBlockedBasic, true);
  assert.equal(yasuoBlock.finalDamage, 0);

  // Yasuo reduces skill damage by 22% when passive is ready
  const yasuoSkill = computeIncomingDamage({
    rawAtk: 111,
    hitType: 'skill',
    mode: 'normal',
    defense: 20,
    champion: 'yasuo',
    passiveCd: 0,
    yoneShield: 0,
  });
  assert.equal(yasuoSkill.mitigated, 100);
  assert.equal(yasuoSkill.passiveReduced, 22);
  assert.equal(yasuoSkill.finalDamage, 78);

  // Yone shield absorbs normal/echo damage, but execute bypasses both defense and shield
  const yoneShielded = computeIncomingDamage({
    rawAtk: 80,
    hitType: 'skill',
    mode: 'echo',
    defense: 30,
    champion: 'yone',
    passiveCd: 0,
    yoneShield: 50,
  });
  assert.equal(yoneShielded.shieldAbsorbed, 50);
  assert.equal(yoneShielded.finalDamage, 30);

  const yoneExecute = computeIncomingDamage({
    rawAtk: 250,
    hitType: 'skill',
    mode: 'execute',
    defense: 30,
    champion: 'yone',
    passiveCd: 0,
    yoneShield: 200,
  });
  assert.equal(yoneExecute.shieldAbsorbed, 0);
  assert.equal(yoneExecute.finalDamage, 250);
});
