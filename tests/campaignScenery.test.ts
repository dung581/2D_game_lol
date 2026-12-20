import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CAMPAIGN_SCENES } from '../src/game/systems/campaignScenery';
import { REGIONS } from '../src/game/worldData';

const regions = ['ionia_village', 'ionia_forest', 'noxus_bastion', 'shurima_ruins'] as const;

test('all four campaign regions use distinct, local, bundled WebP backgrounds', () => {
  const paths = new Set<string>();
  for (const key of regions) {
    const region = REGIONS[key];
    assert.ok(CAMPAIGN_SCENES[key], `rendering profile missing for ${key}`);
    assert.match(region.bgImage, /^\/assets\/terrain\/campaign\/[a-z-]+\.webp$/);
    const bytes = readFileSync(new URL(`../public${region.bgImage}`, import.meta.url));
    assert.equal(bytes.subarray(0, 4).toString(), 'RIFF');
    assert.equal(bytes.subarray(8, 12).toString(), 'WEBP');
    assert.ok(!paths.has(region.bgImage));
    paths.add(region.bgImage);
  }
  assert.equal(CAMPAIGN_SCENES.ionia_bridge, undefined, 'keep the existing spring-deck renderer');
  assert.equal(CAMPAIGN_SCENES.wasteland_prologue, undefined, 'keep the existing ravine renderer');
});
