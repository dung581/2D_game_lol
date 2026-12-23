import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { drawCampaignTerrainDepth, getCampaignTerrainMaterial } from '../src/game/systems/campaignTerrainDepth';
import { REGIONS } from '../src/game/worldData';

const regions = ['ionia_village', 'ionia_forest', 'noxus_bastion', 'shurima_ruins'] as const;

test('campaign depth materials are separate offline WebP resources; earlier maps keep their renderer', () => {
  const paths = regions.map(id => getCampaignTerrainMaterial(id));
  assert.equal(new Set(paths).size, regions.length);
  for (const path of paths) {
    assert.match(path ?? '', /^\/assets\/terrain\/campaign\/materials\/[a-z\d-]+\.webp$/);
    const bytes = readFileSync(new URL(`../public${path}`, import.meta.url));
    assert.equal(bytes.subarray(0, 4).toString(), 'RIFF');
    assert.equal(bytes.subarray(8, 12).toString(), 'WEBP');
  }
  for (const id of ['wasteland_prologue', 'ionia_bridge'] as const) {
    assert.equal(getCampaignTerrainMaterial(id), undefined);
    assert.equal(drawCampaignTerrainDepth({} as CanvasRenderingContext2D, REGIONS[id].platforms[0], id, 0, 1000), false);
  }
});

test('painting campaign ground and elevated ledges does not modify support data or leave canvas state unbalanced', () => {
  let scopes = 0;
  let fills = 0;
  const noop = () => {};
  const mock = new Proxy({
    globalAlpha: 1,
    save() { scopes++; },
    restore() { scopes--; },
    fillRect() { fills++; },
    createLinearGradient() { return { addColorStop: noop }; },
  }, {
    get(target, key) { return key in target ? Reflect.get(target, key) : noop; },
  }) as unknown as CanvasRenderingContext2D;
  for (const id of regions) {
    for (const source of REGIONS[id].platforms) {
      const platform = Object.freeze({ ...source });
      const priorFills = fills;
      assert.equal(drawCampaignTerrainDepth(mock, platform, id, platform.x, 800), true);
      assert.deepEqual(platform, source);
      assert.ok(fills > priorFills, 'paints both ground and one-way platforms');
      assert.equal(scopes, 0);
    }
  }
  const before = fills;
  assert.equal(drawCampaignTerrainDepth(mock, REGIONS.ionia_village.platforms[1], 'ionia_village', 1800, 120), true);
  assert.equal(fills, before, 'offscreen platform draws nothing');
});
