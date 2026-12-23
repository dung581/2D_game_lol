import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { ALLY_CHAMPION_SKILLS } from '../src/game/champions/ioniaAlliesCombat';
import { CHAMPION_PORTRAITS, CHAMPION_PASSIVES, IRELIA_ICONS } from '../src/game/worldData';

test('Irelia has five distinct local LoL icons while preserving her portrait', () => {
  assert.equal(CHAMPION_PASSIVES.irelia.icon, IRELIA_ICONS.passive);
  assert.deepEqual(ALLY_CHAMPION_SKILLS.irelia.skills.map(s => s.icon),
    [IRELIA_ICONS.q, IRELIA_ICONS.w, IRELIA_ICONS.e, IRELIA_ICONS.r]);
  assert.equal(new Set(Object.values(IRELIA_ICONS)).size, 5);
  for (const url of Object.values(IRELIA_ICONS)) {
    const png = readFileSync('public' + url);
    assert.equal(png.toString('ascii', 1, 4), 'PNG');
    assert.equal(png.readUInt32BE(16), 64);
    assert.equal(png.readUInt32BE(20), 64);
  }
  assert.equal(CHAMPION_PORTRAITS.irelia, '/assets/aistudio/image_a3e267bf.png');
});
